"""
Multi-agent closed-loop UCSD map builder, evaluator, and prompt/resource reviser workflow.
Run via the `run_workflow` tool with ScriptPath="map-agents/workflow.py".
Supports optional Args:
  - start_from: "iter1_terrain" (default) | "iter1_paths" | "iter1_eval" | "iter3_revise"
  - eval_model: "flash" (default) | "inherit"
  - build_model: "inherit" (default) | "flash"
  - prior_eval_findings: optional string with evaluator findings when start_from == "iter3_revise"
"""

import json
import subprocess

BUILDER_SCHEMA = {
    "type": "object",
    "properties": {
        "builder": {"type": "string"},
        "status": {"type": "string"},
        "filesModified": {"type": "array", "items": {"type": "string"}},
        "summary": {"type": "string"},
    },
    "required": ["builder", "status", "filesModified", "summary"],
}

EVAL_SCHEMA = {
    "type": "object",
    "properties": {
        "evaluator": {"type": "string"},
        "scoreOutOf100": {"type": "number"},
        "passed": {"type": "boolean"},
        "metrics": {"type": "object"},
        "issues": {"type": "array", "items": {"type": "string"}},
        "recommendedResourceRevisions": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["evaluator", "scoreOutOf100", "passed", "issues", "recommendedResourceRevisions"],
}

REVISER_SCHEMA = {
    "type": "object",
    "properties": {
        "revisedFiles": {"type": "array", "items": {"type": "string"}},
        "changesSummary": {"type": "string"},
        "builderInstructionsUpdated": {"type": "array", "items": {"type": "string"}},
    },
    "required": ["revisedFiles", "changesSummary", "builderInstructionsUpdated"],
}

START_FROM = (args.get("start_from") if isinstance(args, dict) else None) or "iter1_terrain"
EVAL_MODEL = (args.get("eval_model") if isinstance(args, dict) else None) or "flash"
BUILD_MODEL = (args.get("build_model") if isinstance(args, dict) else None) or "inherit"
PRIOR_FINDINGS = (args.get("prior_eval_findings") if isinstance(args, dict) else None) or ""


async def run_builder_pipeline(iteration: int, reviser_notes: str = "", start_step: str = "terrain"):
    extra = (
        f"\n\nREVISER FEEDBACK FOR ITERATION {iteration}:\n{reviser_notes}\n"
        if reviser_notes
        else ""
    )
    results = []

    if start_step == "terrain":
        b1 = await agent(
            prompt=(
                f"Iteration {iteration} — Terrain & Elevation Builder.\n"
                "Read `map-agents/prompts/builders/01_terrain_elevation_builder.md`, "
                "`map-agents/resources/build_config.json`, and `data/raw/usgs_ned10m_dem.json`.\n"
                "Implement or refine the real USGS NED 10m elevation terrain (`src/world/projection.ts`, "
                "`src/world/terrainData.ts`, `src/world/terrain.ts`), satellite worldscape foliage (`src/world/foliage.ts`), "
                "and landmark seating/ramps + sea-level offsets (`src/world/landmarks.ts`, `src/game/missions.ts`, `src/game/traffic.ts`). "
                "Do NOT modify `src/world/buildings.ts`, `src/ui/hud.ts`, or `src/world/campusData.ts` in this step; "
                "export `OCEAN_Y` cleanly from `src/world/terrain.ts`.\n"
                "Run `npm run typecheck` before finishing."
                + extra
            ),
            schema=BUILDER_SCHEMA,
            role=f"Iter {iteration}: Terrain Builder",
            model=BUILD_MODEL,
        )
        log(f"[Iter {iteration}] Terrain Builder: {b1['status']} — {b1['summary']}")
        results.append(b1)

    if start_step in ("terrain", "buildings"):
        b2 = await agent(
            prompt=(
                f"Iteration {iteration} — OSM Buildings & Polygon Builder.\n"
                "Read `map-agents/prompts/builders/02_buildings_osm_builder.md`, "
                "`map-agents/resources/build_config.json`, `map-agents/resources/style_mapping_rules.json`, "
                "and `data/raw/osm_ucsd.json`.\n"
                "Implement or refine `src/types/world.ts`, `scripts/generate_osm_world.mjs`, `src/world/osmBuildings.ts`, "
                "and `src/world/buildings.ts` (including polygon footprint extrusion, deep terrain-aware plinths, "
                "`OCEAN_Y + 7.0` for `scripps_pier` portals/base, and shared material caching). "
                "Also ensure `scripts/generate_osm_world.mjs` generates `src/world/osmPaths.ts` cleanly, and wire "
                "`OSM_BUILDINGS` into `BUILDINGS` in `src/world/campusData.ts`.\n"
                "Run `node scripts/generate_osm_world.mjs` and `npm run typecheck` before finishing."
                + extra
            ),
            schema=BUILDER_SCHEMA,
            role=f"Iter {iteration}: Buildings Builder",
            model=BUILD_MODEL,
        )
        log(f"[Iter {iteration}] Buildings Builder: {b2['status']} — {b2['summary']}")
        results.append(b2)

    b3 = await agent(
        prompt=(
            f"Iteration {iteration} — OSM Paths, Transit & Radar Builder.\n"
            "Read `map-agents/prompts/builders/03_paths_transit_builder.md`, "
            "`map-agents/resources/build_config.json`, and `data/raw/osm_ucsd.json`.\n"
            "Ensure `scripts/generate_osm_world.mjs` generates high-quality `src/world/osmPaths.ts`, "
            "wire `OSM_PATHS` into `PATHS` in `src/world/campusData.ts` without breaking any `CampusTrafficManager` "
            "route IDs, update `src/ui/campusMapModal.ts` line ~286 if `-93.0` is still hardcoded for `scripps_pier` "
            "(replace with `OCEAN_Y + 7.0`), and update `src/ui/hud.ts` to render polygon `footprint` shapes "
            "on the rotating circular radar minimap (falling back to oriented boxes when absent).\n"
            "Run `node scripts/generate_osm_world.mjs`, `npm run typecheck`, and `npm run build` before finishing."
            + extra
        ),
        schema=BUILDER_SCHEMA,
        role=f"Iter {iteration}: Paths & Radar Builder",
        model=BUILD_MODEL,
    )
    log(f"[Iter {iteration}] Paths Builder: {b3['status']} — {b3['summary']}")
    results.append(b3)

    return results


async def run_evaluator_team(iteration: int):
    eval_prompts = [
        (
            "Geospatial OSM Evaluator",
            "map-agents/prompts/evaluators/01_geospatial_evaluator.md",
        ),
        (
            "Elevation & Physics Evaluator",
            "map-agents/prompts/evaluators/02_elevation_physics_evaluator.md",
        ),
        (
            "Gameplay & Render Evaluator",
            "map-agents/prompts/evaluators/03_gameplay_render_evaluator.md",
        ),
    ]

    results = await parallel(
        eval_prompts,
        lambda item: agent(
            prompt=(
                f"Iteration {iteration} — {item[0]}.\n"
                f"Read `{item[1]}` and follow every inspection step. "
                "Run `node scripts/evaluate_map.mjs` and inspect the relevant source files directly "
                "(do NOT edit any source files—you are a read-only evaluator). "
                "Return exact metrics from `evaluate_map.mjs`, concrete defects/gaps, and specific "
                "recommendations for revising `map-agents/resources/build_config.json`, "
                "`map-agents/resources/style_mapping_rules.json`, or `map-agents/prompts/builders/*.md`."
            ),
            schema=EVAL_SCHEMA,
            role=f"Iter {iteration}: {item[0]}",
            model=EVAL_MODEL,
        ),
    )

    for res in results:
        log(
            f"[Iter {iteration}] {res['evaluator']}: score={res['scoreOutOf100']}, "
            f"passed={res['passed']}, issues={len(res['issues'])}"
        )
    return results


# ======================== WORKFLOW EXECUTION ========================

if START_FROM == "iter3_revise":
    phase("Iteration 3: Prompt & Resource Revision (Major Map Overhaul)")
    eval_output = subprocess.check_output(["node", "scripts/evaluate_map.mjs"], text=True)
    revision = await agent(
        prompt=(
            "Prompt & Resource Reviser (Iteration 3 — Major Map Revision).\n"
            "Read `map-agents/prompts/reviser/prompt_reviser.md`, `map-agents/resources/build_config.json`, "
            "`map-agents/resources/style_mapping_rules.json`, `map-agents/prompts/builders/*.md`, "
            "and `map-agents/resources/revision_log.md`.\n\n"
            "Latest `evaluate_map.mjs` output:\n"
            f"{eval_output}\n\n"
            "Detailed Evaluator Findings & Recommendations to Resolve:\n"
            f"{PRIOR_FINDINGS}\n\n"
            "Revise `build_config.json` (v3), `style_mapping_rules.json` (v3), AND all three builder prompts "
            "(`map-agents/prompts/builders/*.md`) so Iteration 3 Builders perform a major, high-impact revision:\n"
            "1. Un-swallow Argo Hall & International Center West and align offset landmarks/curated buildings "
            "(galbraith_hall, york_hall, price_center_west, jacobs_hall, epstein_amphitheater, seventh_tower, "
            "eighth_theatre_tower, pepper_canyon_west_tower, price_center_east, marshall_res_1, gilman_parking) "
            "to true OSM positions/districts without overlapping real OSM buildings (reducing overlappingBuildingPairsCount toward 0).\n"
            "2. Fix district boundaries (`seventh` north to ~32.8880,-117.2418, `erc` to ~32.8842,-117.2422, strict I-5 `east_campus` check).\n"
            "3. Update `style_mapping_rules.json` (`sixth`/`seventh`/`eighth` defaultStyle, `university`, "
            "`supercomputer|conference|extended studies|dance`, `rya|vela`) and raise `maxBuildings` to `950` "
            "(cutting `maxOffCampusUnnamedBuildings` to `25` and filtering overlapping roof/courtyard sub-sheds).\n"
            "4. Fix `portalsInsideColliderCount` to `0` (including nested courtyard wings like `osm_print_labs` & `osm_scripps_seaside_forum`), "
            "add `york_hall`/`galbraith_hall` corner plinths + `addSegmentedRampColliders()` flush ramp alignment in `landmarks.ts`, "
            "and ensure `osm_scholars_parking_structure` / coastal uphill buildings are not buried.\n"
            "5. Enhance the NAIP satellite-driven worldscape: distinguish dark asphalt parking lots/roads vs concrete plazas in `terrain.ts` "
            "splat shader using `uMacroOrtho` luminance, and increase `foliage.ts` satellite canopy sampling density (e.g. 18m grid, cap ~950 trees).\n"
            "6. Align curated road polylines (`north_torrey_pines_rd`, `gilman_drive`, `voigt_drive`, `ridge_walk`) or widen same-name "
            "trimming to eliminate dual-carriageway road duplicates, and include named service loops (`Mandeville Loop`, `Campus Services Way`).\n\n"
            "Append the Iteration 3 plan summary to `map-agents/resources/revision_log.md`. Do NOT edit `src/` directly."
        ),
        schema=REVISER_SCHEMA,
        role="Iter 3: Prompt & Resource Reviser",
        model=BUILD_MODEL,
    )
    log(f"[Iter 3] Reviser updated: {revision['revisedFiles']} — {revision['changesSummary']}")

    phase("Iteration 3: Builder Team (Major Map Revision)")
    build_3 = await run_builder_pipeline(3, revision["changesSummary"], start_step="terrain")

    phase("Iteration 3: Evaluator Team (Final Verification)")
    eval_3 = await run_evaluator_team(3)
    avg_3 = sum(e["scoreOutOf100"] for e in eval_3) / len(eval_3)
    log(f"Iteration 3 Average Evaluator Score: {avg_3:.1f}")
    summary = {
        "revision": revision,
        "iteration3": {"builders": build_3, "evaluators": eval_3, "avgScore": avg_3},
    }
    print(json.dumps(summary, indent=2))
else:
    build_1 = []
    if START_FROM == "iter1_terrain":
        phase("Iteration 1: Builder Team")
        build_1 = await run_builder_pipeline(1, start_step="terrain")
    elif START_FROM == "iter1_paths":
        phase("Iteration 1: Builder Team (Completing Paths & Radar)")
        build_1 = await run_builder_pipeline(1, start_step="paths")

    phase("Iteration 1: Evaluator Team")
    eval_1 = await run_evaluator_team(1)

    phase("Prompt & Resource Revision")
    eval_1_json = json.dumps(eval_1, indent=2)
    revision = await agent(
        prompt=(
            "Prompt & Resource Reviser.\n"
            "Read `map-agents/prompts/reviser/prompt_reviser.md`, `map-agents/resources/build_config.json`, "
            "`map-agents/resources/style_mapping_rules.json`, `map-agents/prompts/builders/*.md`, "
            "and `map-agents/resources/revision_log.md`.\n\n"
            "Here are the Iteration 1 Evaluator Team findings:\n"
            f"{eval_1_json}\n\n"
            "Revise the workspace resources (`build_config.json`, `style_mapping_rules.json`) AND the builder "
            "prompts (`map-agents/prompts/builders/*.md`) to address every actionable issue and boost geospatial, "
            "elevation, ground-seating, and render quality. Append the Iteration 1 metrics and revision summary "
            "to `map-agents/resources/revision_log.md`. Do NOT edit `src/` files directly—only revise the "
            "workspace prompts and resources so Iteration 2 builders apply them."
        ),
        schema=REVISER_SCHEMA,
        role="Prompt & Resource Reviser",
        model=BUILD_MODEL,
    )
    log(f"Reviser updated: {revision['revisedFiles']} — {revision['changesSummary']}")

    phase("Iteration 2: Builder Team (Using Revised Prompts & Resources)")
    build_2 = await run_builder_pipeline(2, revision["changesSummary"], start_step="terrain")

    phase("Iteration 2: Evaluator Team (Final Verification)")
    eval_2 = await run_evaluator_team(2)

    avg_1 = sum(e["scoreOutOf100"] for e in eval_1) / len(eval_1)
    avg_2 = sum(e["scoreOutOf100"] for e in eval_2) / len(eval_2)
    log(f"Average Evaluator Score improved: {avg_1:.1f} -> {avg_2:.1f}")

    summary = {
        "iteration1": {"builders": build_1, "evaluators": eval_1, "avgScore": avg_1},
        "revision": revision,
        "iteration2": {"builders": build_2, "evaluators": eval_2, "avgScore": avg_2},
    }
    print(json.dumps(summary, indent=2))
