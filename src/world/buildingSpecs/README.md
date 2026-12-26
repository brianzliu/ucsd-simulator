# Surveyed building specs

Catalyst, Kaleidoscope, Mosaic and Tapestry are the first buildings authored with this format. Each JSON file describes the exterior over the registered survey footprint and LiDAR volume tiers in [northCampusTrace.json](../buildingMeshes/northCampusTrace.json). The compiler uses the simulator's 1 m terrain sampler at the building datum and each entrance. It runs through the same Blender GLB export, validation and asset index as the other surveyed buildings.

## Edit a building

- The `volumes` keys identify rings in the survey. The baseline supplies footprint, heights and floor count. The spec controls the facade, roof membrane and parapet.
- A volume's `facade` sets the default. An `edges` object can override individual edges by zero-based index in the resolved ring. The build's `report.json` lists the index, endpoints, height range, profile and evidence for each edge in `facadeReview`. `bayMeters` sets the desired bay spacing.
- Use `residential` for punched openings, `podium` for punched upper floors over ground-floor glazing, `storefront` for deep glazed bays, `curtain` for tall glazed bays, or `solid` for blank wall segments supported by evidence. An authored solid run longer than 8 m appears in the report.
- Assign `evidence` as `photo-fitted`, `inferred`, or `unknown`. A photo-fitted facade names a file in `references`. The four pilot specs use inferred patterns at facade-edge level because the available images do not pin down every bay.
- An elevated volume declares `overhang.treatment` as `extend-to-grade` or `covered`. The first fills unsupported spans with the assigned facade, where the span lies outside the configured entrance porch radius. The lower floor uses glazed bays. Both the GLB and wall colliders consume the same computed runs.
- A door refers to the surveyed entry and existing portal ID. Width, canopy depth and preferred landing depth are in metres. The exporter builds the threshold and closed glazing from the same edge as the door collision. A small walkable landing is added where the sampled grade fits. Where it would cut through the ground or sit too high, the report flags the grade and the recorded path still has to pass the walk test.

- `parts` adds shared facade parts to a volume, or to one edge inside an `edges` override: `slab-edge`, `fin`, `arcade`, `canopy` and `guard-rail`. A volume-level part can be limited with `edges: [indices]`, and any part with `range: [start, end]` as fractions of the edge. Each part carries `evidence` and an optional `reference` and `note`. Rails, arcade columns and fins near the ground get blocking colliders. Canopies and slab edges have none. See [the parts table](../../../docs/building-specs.md#facade-parts).
- `heightBase: "facility-grade"` measures roofs from the median ground around the survey facility outline instead of the ground at the site origin. All four Sixth specs use it.
- `dataWaivers` records why the survey footprint or LiDAR height is wrong for a building, with a written `reason`. Use it instead of loosening a threshold.

Each tower edge and authored edge override carries its source in GLB extras. Default podium edges share a mesh by volume to keep draw calls down. Each wall collider has its edge source.

## Build, check and review

```sh
building=sixth_catalyst
drafts=map-agents/building-runs/sixth-spec
npm run building-mesh -- build --building "$building" --out "$drafts/$building"
npm run building-mesh -- validate --building "$building" --out "$drafts/$building" --strict
node scripts/evaluate_survey_approaches.mjs --draft-root "$drafts" --north-routes "$building"
node scripts/review_survey_neighborhood.mjs --draft-root "$drafts" sixth oblique-sw sixth_catalyst_east
```

`validate` prints the footprint and height checks against the campus survey and LiDAR data. With `--strict` it exits non-zero on any `footprint-mismatch` or `height-mismatch`. The thresholds and the measured Sixth values are in [the spec guide](../../../docs/building-specs.md#footprint-and-height-checks).

Set `BLENDER_BIN` to the Blender executable when it is outside the usual install locations. The review command uses the existing published neighborhood as the baseline and loads available candidates only for the draft frames. For a whole-neighborhood review, build all four candidate directories under the same draft root. Review the aerial and entrance frames before running `npm run building-mesh -- publish --building "$building" --out "$drafts/$building"`. Imported models still use the existing `--model` build option.

## Pilot photo evidence

The [UC San Diego housing map](https://hdhughousing.ucsd.edu/_files/neighborhood-overview-sixth.pdf#page=1) locates the four buildings. The [UC San Diego photo tour](https://today.ucsd.edu/slideshows/ntplln) and [HKS project photographs](https://www.hksinc.com/what-we-do/projects/ucsd-north-torrey-pines-living-and-learning-neighborhood/) show the glazed lower floors, warm panel accents, pale residential tiers, and covered approaches. The local aerial and street references are in [the Sixth reference folder](../../../map-agents/areas/sixth/refs).

| Feature | Reference used | Fit |
| --- | --- | --- |
| Tower footprint and roof tiers | Survey rings and podium plus tower heights in the trace, checked against the neighborhood aerial | Surveyed |
| Low podium glazing and warm cladding | Street-level images `ntplln_3`, `ntplln_4` and `ntplln_8` | Photo-informed profile. Exact bay proportions and cladding extents are inferred. |
| Residential openings, panel bands and rails | Neighborhood aerial and residential facades visible from the quad | Photo-informed profile. Individual window and balcony placement is inferred. |
| Door frames and small canopies | Existing surveyed entry anchors and the ground-level photo tour | Doors remain at the surveyed anchors. Canopy dimensions and any facade beyond the visible corner are inferred. |

The Arts and Humanities building and the Jeannie's curved roof remain on their existing generators. The pilot reuses the campus survey and LiDAR baseline and does not infer new height tiers from imagery.
