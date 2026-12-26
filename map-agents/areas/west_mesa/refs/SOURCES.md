# West mesa references

Photographs stay out of the repository. They were only looked at, and lived in the git-ignored `map-agents/building-runs/west-mesa/refs/`.

| Source | Shows | Used for |
| --- | --- | --- |
| https://upload.wikimedia.org/wikipedia/commons/7/77/Audrey_Geisel_University_House.jpg | University House from its forecourt | White one-storey walls, timber posts, brown garage doors, asphalt court |
| https://cms.curatorhotelsandresorts.com (assets 4656, 2221, 4655, 4626) | Estancia La Jolla: lobby, gardens, patio | Brick lobby under dark tile, cream stucco, red barrel tile, cupola chimneys, dark lintels |
| https://hdhughousing.ucsd.edu/_files/neighborhood-overview-thurgood-marshall.pdf and room-photos-marshall.pdf | Drawn map and room photos of the Marshall halls | Cream stepped blocks, triple windows with blue frames, stacked south balconies |
| https://hdhughousing.ucsd.edu/_files/ neighborhood overviews for Warren, Pepper Canyon, Sixth and Muir | Drawn neighbourhood maps | Check that no generic residence was left there |
| https://services.arcgisonline.com/arcgis/rest/services/World_Imagery/MapServer | Aerial | Roof colours, drives, lawns, pools, courts, solar rows, forecourts |
| USGS 3DEP point cloud `CA_SanDiegoQL2_2014` | Lidar, 2014 | Eaves, ridges, flat roof levels, hedges |
| `data/raw/osm_ucsd.json`, `data/raw/ucsd_footprints.geojson` | Outlines | Plans, courts, service roads |

## How the data was made

`src/world/districts/westMesa/homes.json` and `campus.json` hold turned rectangles fitted to each mapped outline. The lidar gives each one its eaves and ridge, and whether its roof is flat, gabled or hipped. `grounds.json` holds drives (OpenStreetMap service roads, or a line from the garage to the street), pools and lawns (traced from the colour of the aerial where the lidar is flat), courts and roadside hedges.

## Privacy

The houses are private homes. The data has no names, house numbers or street addresses, and no photograph of a home was used. Windows, doors, garage positions, wall colours, chimneys and most solar panels follow rules and random choices, not observation.

## Inferred

- Every wall of the houses, the shops, the laboratories by Genesee Avenue, the fire station and offices A to P. Only their plans, heights and roofs were measured.
- Center for Memory and Recording Research and the Data Science Institute: massing and roofs are measured. Window rows follow the aerial, whose tilt shows only the south and east walls.
- About 20 buildings newer than the lidar have assumed heights, including the fire station, the switch station, the tent beside Transit Operations and the grandstand by the track.
