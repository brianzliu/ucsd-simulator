"""
Autonomous Live-Map Bug-Fix & Ship Orchestrator.
Drains open bug reports from `data/bug_reports.json` (filed via the live [G] map or [B] in-game),
dispatches parallel bug-fix worker agents per batch, verifies with `evaluate_map.mjs` + `npm run build`,
and ships resolved reports back to the live map.

Run via `run_workflow` with ScriptPath="map-agents/bug_fix_orchestrator.py".
Optional Args:
  - batch_size: int (default 6)
  - max_rounds: int (default 5)
  - worker_model: "inherit" (default) | "flash"
"""

import json
import subprocess

FIX_SCHEMA = {
    "type": "object",
    "properties": {
        "bugId": {"type": "string"},
        "status": {"type": "string"},
        "filesModified": {"type": "array", "items": {"type": "string"}},
        "fixSummary": {"type": "string"},
    },
    "required": ["bugId", "status", "filesModified", "fixSummary"],
}

BATCH_SIZE = int((args.get("batch_size") if isinstance(args, dict) else None) or 6)
MAX_ROUNDS = int((args.get("max_rounds") if isinstance(args, dict) else None) or 5)
WORKER_MODEL = (args.get("worker_model") if isinstance(args, dict) else None) or "inherit"

all_fixed = []

for round_idx in range(1, MAX_ROUNDS + 1):
    raw = subprocess.check_output(["node", "scripts/bug_triage.mjs", "list", "--status", "open"], text=True)
    open_reports = json.loads(raw).get("reports", [])
    if not open_reports:
        log(f"Round {round_idx}: No open live-map bug reports remaining.")
        break

    batch = open_reports[:BATCH_SIZE]
    phase(f"Round {round_idx}: Dispatching {len(batch)} Bug-Fix Agents")

    async def fix_one(report: dict):
        bug_json = json.dumps(report, indent=2)
        return await agent(
            prompt=(
                f"Fix Live Map Bug `{report['id']}`.\n"
                "Read `map-agents/prompts/bug_fixer.md` and follow every step.\n\n"
                f"Bug Report:\n{bug_json}\n\n"
                "Claim the bug, fix the root cause in the 3D world/data, verify with "
                "`npm run typecheck && node scripts/evaluate_map.mjs`, and resolve it."
            ),
            schema=FIX_SCHEMA,
            role=f"Bug Fixer: {report['id']}",
            model=WORKER_MODEL,
        )

    results = await parallel(batch, fix_one)
    all_fixed.extend(results)

    phase(f"Round {round_idx}: Verification & Ship")
    subprocess.run(["npm", "run", "build"], check=True)
    subprocess.run(["node", "scripts/bug_triage.mjs", "ship-all"], check=True)

print(json.dumps({"fixedCount": len(all_fixed), "results": all_fixed}, indent=2))
