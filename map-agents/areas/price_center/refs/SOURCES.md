# Price Center photographs

Photographs used for `src/world/priceCenter/`. They are not committed; local copies go in `map-agents/building-runs/price-center/refs/`.

| Source | What it shows | Used for |
| --- | --- | --- |
| https://universitycenters.ucsd.edu/events-and-reservations/room-guide-pages/price-center-plaza.html (PriceCenterPlaza 1-5, TableSetUp 1-6; the display in one is dated February 2025) | The renovated plaza from above and at eye level | Promenade paving, steel planters, pergolas, ochre floor, curved steps and landing, terraces, maroon awnings, signs, display, parasols |
| https://commons.wikimedia.org/wiki/Category:Price_Center (2006 to 2026), in particular "Price Center West Fountain, UCSD", "Price Center 3 2016-08-05", "Price Center 1-6 2014-11-01" | Plaza, cascade, stair tower and lobby before and after the renovation | Stair tower, fountain cascade, broad steps, set-back upper storeys |
| Same category: "Price Center East - North Entrance, UCSD", "Price Center East - South Entrance, UCSD", "Price Center East Triton, UCSD", "UCSD Price Center 1 and 2 2013-07-30" | Price Center East outdoors | Stucco, seating steps, Triton fountain, drive entrance |
| https://www.cannondesign.com/our-work/work/university-of-california-san-diego-price-center-east/ (images 01-13) | Price Center East when new, with sections and floor plans | Framed box ends, folded roof, atrium, bridge, window pattern, floor levels |
| https://d7consulting.com/project/university-of-california-san-diego-price-center/ | Oblique aerial of Price Center East | Roof slopes, skylights and the kitchen roof well |
| https://sgpa.com/project/uc-san-diego-price-center-tenant-improvements/ | Bookstore and shop interiors | Checked, not modelled |

Footprints are from the campus survey (`src/world/pilotBuildingFootprints.ts`) and heights from lidar.

## Read from photographs, not measured

- Depth of the setbacks behind the plaza terraces (4.5 m at the bookstore, 3 m at the theater).
- Positions of planters, pergolas, trees and tables. They follow the photographs but were placed by eye.
- Outdoor side of the food court facing the plaza. No straight view of it was found.
- Lower parts of the east wall of Price Center East, over the service road.

## Rebuilding the Price Center West mesh

The generator extrudes the ground-floor outline, so after publishing the mesh again run
`node scripts/setback_price_west.mjs` once. It moves the two plaza walls back behind their terraces.
