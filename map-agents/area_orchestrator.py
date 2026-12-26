"""
Area-Splitting Orchestrator Workflow.
Splits the 1:1 UCSD campus into 12 districts, hands each area to a builder agent
that models facades, captures screenshots, compares against NAIP aerial imagery,
and fixes what looks wrong.

Run via `run_workflow` with ScriptPath="map-agents/area_orchestrator.py".
Optional Args:
  - areas: list of districtIds (defaults to all 12 districts)
  - builder_model: "inherit" (default) | "flash"
"""

import json
import subprocess

AREA_RESULT_SCHEMA = {
    "type": "object",
    "properties": {
        "districtId": {"type": "string"},
        "status": {"type": "string"},
        "buildingsDetailed": {"type": "array", "items": {"type": "string"}},
        "visualFindings": {"type": "array", "items": {"type": "string"}},
        "fixesApplied": {"type": "array", "items": {"type": "string"}},
        "aerialScore": {"type": "number"},
    },
    "required": ["districtId", "status", "buildingsDetailed", "visualFindings", "fixesApplied"],
}

BUILDER_MODEL = (args.get("builder_model") if isinstance(args, dict) else None) or "inherit"
REQUESTED_AREAS = args.get("areas") if isinstance(args, dict) else None

phase("Phase 1: Orchestrator — Split Campus into 12 Areas & Prepare Aerial References")
subprocess.run(["python3", "scripts/prepare_area_worksheets.py"], check=True)
index_data = json.loads(open("map-agents/areas/index.json").read())
area_ids = [a["id"] for a in index_data["areas"]]
if isinstance(REQUESTED_AREAS, list) and REQUESTED_AREAS:
    area_ids = [a for a in area_ids if a in REQUESTED_AREAS]

log(f"Orchestrator dispatching {len(area_ids)} Area Builder Agents: {area_ids}")

phase("Phase 2: Parallel Area Builder Agents — Facade Modeling & Aerial Verification")


async def build_area(district_id: str):
    return await agent(
        prompt=(
            f"You are the Area Builder Agent for UCSD district `{district_id}`.\n"
            "Read `map-agents/prompts/area_builder.md`, `map-agents/areas/"
            f"{district_id}/manifest.json`, and `map-agents/areas/{district_id}/aerial_ref.png`.\n"
            f"1. Run `node scripts/capture_area_screenshots.mjs --area {district_id}`.\n"
            f"2. Inspect `map-agents/areas/{district_id}/render_aerial.png`, `render_oblique.png`, "
            "and `comparison.png` against `aerial_ref.png`.\n"
            "3. Model/refine signature facades and fix any footprint, height, or ground-seating issues "
            "for buildings in your district.\n"
            f"4. Re-capture `node scripts/capture_area_screenshots.mjs --area {district_id}`, verify "
            "the updated screenshots, and run `npm run typecheck`."
        ),
        schema=AREA_RESULT_SCHEMA,
        role=f"Area Builder: {district_id}",
        model=BUILDER_MODEL,
    )


area_results = await parallel(area_ids, build_area)

phase("Phase 3: Cross-Area Build & Quantitative Evaluation")
subprocess.run(["npm", "run", "build"], check=True)
eval_json = subprocess.check_output(["node", "scripts/evaluate_map.mjs"], text=True)

summary = {
    "areasCompleted": len(area_results),
    "areaResults": area_results,
    "evaluation": json.loads(eval_json),
}
print(json.dumps(summary, indent=2))
