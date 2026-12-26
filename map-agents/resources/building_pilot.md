# UCSD exterior rebuild pilot

The pilot covers Geisel Library, Price Center East and West, and Catalyst Hall. The current catalog has 790 game building records. The inventory linked 782 records to the local OpenStreetMap snapshot and 167 to the campus survey by reviewed ID or unique name and location. Another 228 game records have nearby UCSD candidates for review. The inventory also records source features that still need a match. A candidate or an unmatched source feature can represent a duplicate, a different level of the same structure, a building outside the playable catalog, or a real omission.

## Geometry and material references

| Building | Evidence and decisions |
| --- | --- |
| Geisel Library | UCSD footprint 251. The structural study gives a 35 m above-grade height and describes the four bents on each side. The current model retains an approximate arrangement of lower terraces, ramps, and entrances. The new concrete material uses a UCSD exterior photograph as its reference. The glass color and roughness are authored separately from the concrete. |
| Price Center West | UCSD footprint 430 and 42 ft extrusion height. The user supplied a campus-map screenshot and a plaza photograph. Use both West parts and preserve the open plaza. Keep the hallway connection to East as an interior feature. The photograph informed the banded limestone texture and the curtain-wall treatment facing the plaza. |
| Price Center East | UCSD footprint 795 and 56 ft extrusion height. The facilities report describes stucco, punched windows on the long faces, glazing on short ends, and sloped roof portions. The model uses the mapped exterior outline, visible glazing zones, and an approximate roof profile. The texture uses the north entrance photo by Tktktk as its visual reference. |
| Catalyst Hall | UCSD footprint 1001808 and NTPLLN extrusion records for CAAN 7392. They show a 20 ft two-story podium and a 130 ft 13-story tower. The building has two ground parts and a separate elevated tower volume. The Catalyst exterior photo informed the off-white and timber panel texture. The façade bay spacing is an estimate. |

[Geisel structural study](https://link.springer.com/article/10.1007/s13349-024-00889-4) · [UCSD Geisel photograph](https://today.ucsd.edu/story/us_news_and_world_report_again_names_uc_san_diego_one_of_nations_top_10) · [Price Center East facilities report](https://universitycenters.ucsd.edu/about-us/PCE_6862_UCSD_FCA_Report.pdf) · [Price Center East photo by Tktktk, CC BY 3.0](https://commons.wikimedia.org/wiki/File:Price_Center_East_-_North_Entrance,_UCSD.JPG) · [Catalyst reference photograph](https://04sravya.github.io/sp24-cse110-lab3/catalyst.jpeg)

The material tiles in `public/textures/campus/` are original generated images based on the reference photographs. They have been resized to 512 × 512 and encoded as WebP for the game. The textures supply base color. Three.js applies surface lighting and the existing time-of-day system controls window emission.

## Terrain and verification

Price Center and Catalyst use the 2024 USGS San Diego County bare-earth tiles 11SMS477637 and 11SMS477638. The 0.5 m raster is sampled into 4 m game grids and blended into the existing terrain over 16 m at the edges. The display mesh has extra vertices at the same grid lines used by the terrain sampler. Geisel's existing gameplay plaza still differs from the survey at several sample points and needs a dedicated terrace and stair survey.

[USGS terrain dataset](https://www.fisheries.noaa.gov/inport/item/80431) · [Independent comparison points](pilot_ground_samples.json)

To regenerate the terrain patches, download the two GeoTIFFs from the USGS archive and run this with GDAL installed.

```sh
gdalbuildvrt pilot-ground.vrt USGS_OPR_CA_SanDiegoCo_D24_11SMS477637.tif USGS_OPR_CA_SanDiegoCo_D24_11SMS477638.tif
node scripts/generate_pilot_terrain.mjs pilot-ground.vrt
```

```sh
node scripts/evaluate_map.mjs
```

The evaluator tests model volume counts and heights, texture files, the walk across the West plaza, and approaches to all six pilot portals using game physics. The heights come from campus extrusion data and the published Geisel study. The roof surfaces and many doorway elevations have not been independently measured. The next district batch should start with the rest of central campus, then follow with Sixth using the existing NTPLLN height layer and the inventory candidates.

## Price Center West visual case study

The first pass matched the campus footprint and passed the portal checks. At player height, the flat extrusions and repeated window strips still read as an office complex. The defining features in the reference are the bowed ballroom glazing and its metal ribs, two stairs rising to the upper level, the semicircular seating, the storefronts under the balcony, and the split between the two-story north wing and the taller east and south wings. The revised model builds those features as separate geometry. The ballroom glass follows the mapped inside corner between the east and south wings, with straight storefronts continuing along the plaza. Its local terrain grading smooths the raster in the court where the stairs and terraces define the pedestrian surface.

The user-supplied photo defines the look of this pass. UCSD's facilities assessment confirms the courtyard and façade arrangement, and the completion report documents a later plaza renovation. Keep the photo-era umbrellas and the current renovation details distinct when updating the scene. The widths, risers, balcony grade, glass stands, and decorative details in this pass are photo estimates. The interior walkway connection to East is outside this exterior review.

[Price Center West facilities assessment](https://universitycenters.ucsd.edu/about-us/PCW_6701_UCSD_FCA_Report.pdf) · [UCSD Price Center West renovation](https://plandesignbuild.ucsd.edu/projects/completed.html#Price-Center-West-Food-Court-Re)

### Repeatable build and review

1. **Gather a source set.** Record a target date, a mapped footprint, known elevations, and several exterior photographs that cover the main approach and an oblique angle. Give each dimension an evidence status. Start with drawings, surveys, and published dimensions when available. Photogrammetry can help reconstruct complicated geometry if we have overlapping, reusable photos and reliable scale controls.
2. **List recognizable features before modeling.** For each view, identify the shapes that have to read first. Build wings and level changes, then distinctive façade geometry, then apply material textures. Price Center's curved glazing has mullions, a sloped glazed crown, and a flanking stair on each side. Glass and frames are modeled separately from the tiled stone. Use the generic footprint renderer for ordinary background buildings and retain it as the base where it fits.
3. **Check from fixed in-game cameras.** Run the game with `?buildingReview=price-west-plaza` and `?buildingReview=price-west-balcony`. Those views use the same world and renderer as gameplay, a fixed 12:30 sun, and no HUD, traffic, or portals. Compare both captures with their reference angles. Review the silhouette, which elements occlude others, floor and landing alignment, opening positions, and material transitions. Recheck after a revision from the same camera.
4. **Pass both reviews before scaling.** Run `node scripts/evaluate_map.mjs` for the required component geometry, both stair climbs, the cross-plaza route, and the existing build and portal checks. The manual visual review independently records what matches, what is estimated, and what still needs source material. Resolve missing signature features before final polish or repeat generation across a district.

[Price Center courtyard builder](../../src/world/priceCenterWest.ts) · [Map evaluator](../../scripts/evaluate_map.mjs)
