# Photo-guided building iteration

Use this from the simulator root with Node, the project dependencies, and Chrome or Chromium. The model sees reference photos and fresh simulator captures. It proposes a recipe made from approved parts and materials. The renderer applies each trial to an isolated review scene so the saved map stays stable while the loop runs.

## Iterate on a building

Set `OPENROUTER_API_KEY` in the terminal environment, or supply a private file with `--key-file`. Choose a vision-capable OpenRouter model. Reference photos and local renders are sent to that provider. Select images you are permitted to share.

```sh
npm run building -- iterate \
  --building price_center_west \
  --model '~deepseek/deepseek-flash-latest' \
  --json-mode \
  --reference /path/to/courtyard.jpg \
  --reference /path/to/oblique.jpg \
  --brief 'Match the upper galleries, supports, stair joins and railings.'
```

A run captures the baseline first, drafts a recipe, then renders and reviews five drafts by default. Each review saves the screenshots, the rendered recipe, an ordered list of discrepancies, and the changes proposed for the following pass. A discrepancy names the view, real photo, location, expected feature, observed problem and proposed fix. A failed geometry validation is saved with the critique and fed into the next pass. The run keeps the highest-scoring rendered recipe. Scores are the model's visual judgment and the user can choose a different draft.

Use `--passes` for a shorter or longer run. The CLI makes one model call for the initial draft and one for each review. `--json-mode` is for models that support JSON object output. `--browser` or `CHROME_PATH` can select a different Chromium executable. Existing Price Center cameras are preconfigured. For other sites, two automatic viewpoints are available, or use `--views` to supply one to three matched camera positions. Camera positions and targets use world meters. See [reviewViews.json](../src/world/buildingPipeline/reviewViews.json).

## Apply and verify

```sh
npm run building -- validate --proposal /path/to/best-proposal.json
npm run building -- apply --proposal /path/to/best-proposal.json
node scripts/evaluate_map.mjs
```

The proposal is checked against the current building and recipe revision before it is applied. Running `plan` or `revise` makes a single model call without the capture loop. To add a new building, use an unused ID and `--site` with a trusted JSON record.

```json
{
  "name": "Example",
  "district": "central",
  "lat": 32.8804,
  "lon": -117.2366,
  "width": 22,
  "depth": 16,
  "height": 9,
  "rotationDeg": 0
}
```

By default an existing building retains its shell and map IDs. The model can add, remove, or refine recipe parts by ID. Use `iterate --replace-shell` to capture the current building as the baseline and start the draft with an empty recipe at the same site. The replacement must validate as a complete shell with at least one solid part. Inspect the draft at entrances and check its collision in game before applying it.

Hand-authored features outside a recipe, such as the curved Price Center lobby, can appear in critiques. Moving one into the recipe system requires a dedicated renderer change.

## Grow the asset library

The seed [catalog](../src/world/buildingPipeline/catalog.json) includes exterior wall and glass panels, slabs, columns, canopies, galleries, stair flights, and the existing photo-referenced building materials. Missing assets stay in the proposal queue.

- Use `generate-asset --proposal FILE --request ID --image-model MODEL` to generate one queued texture with a compatible OpenRouter image model. Optionally attach a material reference with `--reference`.
- Use `register-texture --id ID --file IMAGE --description TEXT` after reviewing the generated or sourced material. Materials become available in later runs.
- Use `register-part --id ID --file PRESET.json` to add a new named preset based on a supported renderer kind. A shape that needs a new renderer primitive remains a geometry request until that primitive is implemented.

The CLI records photographs by filename and digest, and stores captures and proposals under the ignored `map-agents/building-runs/` directory. An offline integration test can supply `initial.json` and numbered review replies through `--offline-replies`.
