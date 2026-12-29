# Credits

The [MIT License](LICENSE) covers this project's own code. The material below keeps its own terms.

## Map and survey data

| Source | Used for | Terms |
| --- | --- | --- |
| [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) | Buildings, roads, walks, names | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Credit is required, and changed versions of the data must be shared under the same license |
| [USGS 3DEP](https://www.usgs.gov/3d-elevation-program) | Ground and building heights | US public domain |
| [USDA NAIP](https://naip-usdaonline.hub.arcgis.com/), through USGS | Aerial pictures behind ground colour, trees and roads | US public domain |
| UC San Diego campus GIS basemap | Outlines of lawns, beds, paving and roads, such as `src/world/sunGod/site.json` | See the publisher |
| [Esri World Imagery](https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9) | Checking positions, and tracing by hand what the basemap leaves blank. No pictures are included | See the publisher |
| [San Diego MTS](https://www.sdmts.com) and Triton Transit public data | Bus loops and stops | See each publisher |

Files made from OpenStreetMap include `data/raw/osm_ucsd.json`, `src/world/osmBuildings.ts`, `src/world/osmPaths.ts`, `src/world/roadAlignments.json`, `src/world/walkAlignments.json`, `src/world/marshallField/site.json` and the outdoor survey. These stay under the ODbL.

## Models, textures, sound and type

| Source | Used for | Terms |
| --- | --- | --- |
| [MakeHuman community](https://github.com/makehumancommunity) | Bodies, clothes and hair ([full list](docs/people.md)) | [CC0 1.0](public/people/LICENSE.md) |
| [Poly Haven](https://polyhaven.com) and [ambientCG](https://ambientcg.com) | Ground, leaf and bark scans ([full list](map-agents/areas/flora/refs/SOURCES.md)) | CC0 1.0 |
| [Kokoro-82M](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) | Voice that recorded the trolley announcements | Apache 2.0 |
| [Radio Canada Big](https://fonts.google.com/specimen/Radio+Canada+Big) | Typeface | [SIL OFL 1.1](public/fonts/radio-canada-big-OFL.txt) |

Reference photographs guided the shapes and colours of buildings. They are not included here. Pages of landLAB, ucsdtritons.com, KHS&S, C.W. Driver and Archinect were only viewed. Each area lists its sources in `map-agents/areas/<area>/refs/SOURCES.md`.

## Software

[three.js](https://threejs.org) (MIT), [postprocessing](https://github.com/pmndrs/postprocessing) (Zlib), [Vite](https://vite.dev) (MIT) and [TypeScript](https://www.typescriptlang.org) (Apache 2.0).

## Artworks and names

The Stuart Collection artworks and the buildings belong to their artists, architects and owners. They are modelled to show the real place. This project is unofficial and is not affiliated with or endorsed by UC San Diego.

Something missing or wrong? Please [open an issue](https://github.com/brianzliu/ucsd-simulator/issues/new/choose).
