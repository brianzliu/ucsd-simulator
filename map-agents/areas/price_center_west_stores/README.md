# Price Center West tenants (Target, The Trove, Starbucks, UCSD Bookstore)

Generator: `scripts/model_price_west_stores.py` (Blender, called from `scripts/export_survey_mesh.py`),
data and portals: `src/world/priceWestStores.ts`, forecourt furniture: `buildPriceWestStoreProps()`
(called from `src/world/priceCenterWest.ts`). Published mesh: `public/building-meshes/price_center_west-*.glb`.
Review renders (mesh vs legacy): `map-agents/building-runs/survey-mesh/price_center_west/`.

## Tenant verification

| Tenant | Level / room | Source (verified claim) | Facade used in the model |
| --- | --- | --- | --- |
| Target | L2, room 218 (2.101 since 2024) | https://blink.ucsd.edu/facilities/real-estate/retail/target.html (primary entrance on Library Walk); 2023 and 2026 directory floor plans: the only exterior opening is in the short **west** wall of the room; `triton_target_2020_kristina_stahl.jpg`: door at the viewer's left, red wall, dark block at the corner, then a sidewalk running away along the south side | West wall of the south wing, ring edge `(25.2,207.4)->(25.2,224.8)`, about 3.5 m |
| The Trove Mail Services (UCSD mail center + parcel lockers) | L2, room 200 | https://ipps.ucsd.edu/services/thetrove/hours-services.html ("entrance ... on the northeast corner of Library Walk, directly across from Geisel Library"; Blue Kiosk left of the entrance, Gold Kiosk right); https://universitycenters.ucsd.edu/dining-and-retail/index.html; directory SU23 (200); https://adminrecords.ucsd.edu/Notices/2021/2021-6-3-2.html (mail center moved into The Trove, 2021) | West face of the north wing, NW corner (`(20.7,122.3)->(20.5,115.9)`) |
| Starbucks | L1, room 108 (1.301 since 2024) | https://universitycenters.ucsd.edu/visit/directory.html; 2023 and 2026 floor plans: the room fills the north tip, with one opening in the rounded northeast corner and one from the food court corridor, and a solid diagonal wall along the terrace; campus survey shuttle stop "Price Center - Starbucks" at `(118.5,117.1)` | Door in the northeast corner edge `(117.0,114.9)->(118.0,116.5)`; windows and lettering on the diagonal; food court corridor doors at `(98.8,126.3)` |
| UCSD Bookstore | L1, room 114 | directory SU23 (The Bookstore 114); https://universitycenters.ucsd.edu/dining-and-retail/index.html; 2006 Wikimedia photo (navy "UCSD BOOKSTORE" awning on the plaza face) | Plaza (north) face of the south wing, lettering only; glazing and navy awnings already exist in `buildPriceWestCourtyard` |

Not used because no source placed them on an exterior facade: Sunshine Market (130), University Credit Union (129),
Triton Box Office (105), The Zone (106), Library Walk Office (204). Triton Dining names (Panda Express, etc.) sit in the
interior food court, with no exterior storefront.

The 2026 directory is https://universitycenters.ucsd.edu/_files/visit-us-files/PC_Directories11X17SU26__FNL.pdf.

Rebuilding needs Blender, or its Python module: point `--blender` at a wrapper that runs the script with a Python that has `bpy`.

## Photos in `refs/` (all fetched from the URLs below)

| File | URL | Used for |
| --- | --- | --- |
| `triton_target_2020_kristina_stahl.jpg` | https://i0.wp.com/triton.news/wp-content/uploads/2020/12/target.jpg (The Triton, Kristina Stahl) | Target exterior: red vertical metal panel wall, white lowercase "target" + white-ring bullseye, glazed entry with black frames, dark charcoal block at one end, concrete bench blocks, red blade sign, tree-lined walk |
| `Traget-Kimberly-Novobilsky-scaled-1-900x505.jpg` | https://ucsdguardian.org/wp-content/uploads/2020/11/Traget-Kimberly-Novobilsky-scaled-1-900x505.jpg | Target interior: red fixtures, pale floor, self-checkout pylons |
| `trove_geisel_wide_james_hern.jpg` | https://blink.ucsd.edu/facilities/_images/logistics/trove_geisel_wide_james_hern.jpg | Trove exterior: cream limestone, navy sloped awning with gold "THE TROVE", paired glass doors in white frames, navy vinyl sidelights, blue USPS box, view to Geisel |
| `22438324900_a0a255d075_z.jpg` | https://ucsdguardian.org/wp-content/uploads/2015/10/22438324900_a0a255d075_z.jpg (Kenji Bennett) | Starbucks interior: dark counter, menu boards, warm pendant lamps |
| `wikimedia_price_center_ucsd_2006.jpg` | https://upload.wikimedia.org/wikipedia/commons/4/4c/Price_Center%2C_UCSD.jpg (CC BY 2.0, Alex Hansen) | Plaza, blue umbrellas, navy awnings, Bookstore/Sunshine fronts (pre-2018 remodel) |
| `wikimedia_price_center_1_2019-04-16_fastily.jpg` | https://upload.wikimedia.org/wikipedia/commons/1/16/Price_Center_1_2019-04-16.jpg (CC BY-SA 4.0, Fastily) | Cream raised lowercase "bookstore" lettering on stone |
| `wikimedia_price_center_2_2019-04-16_fastily.jpg`, `wikimedia_price_center_1_2016-08-05_fastily.jpg` | https://upload.wikimedia.org/wikipedia/commons/4/48/Price_Center_2_2019-04-16.jpg, .../a/aa/Price_Center_1_2016-08-05.jpg | Plaza elevation, navy umbrellas and awnings |
| `wikimedia_price_center_west_exterior_2011_tktktk.jpg` | https://upload.wikimedia.org/wikipedia/commons/2/28/Price_Center_West_Exterior%2C_UCSD.JPG (CC BY 3.0) | North-wing plaza storefront awnings (context) |
| `ucen_price_center_directory_SU23.pdf` | https://universitycenters.ucsd.edu/_images/visit-us-images/PC_Directories11X17SU23_FNL.pdf | Room numbers and floor plans used to place each tenant on the surveyed footprint (scale about 5.4 px/m; building corners matched to the survey ring) |

Raw originals of the Wikimedia photos were about 9 MB and were downscaled to 1600 px.

## Photo-fitted vs unverified

Photo-fitted (reference shows it): Target red panel wall, white wordmark and bullseye, black-framed glass entry,
dark end block, concrete benches, red blade sign; Trove navy awning, gold lettering, white-framed double doors,
navy sidelights, blue USPS box, Blue/Gold kiosks inside; Starbucks counter, menu boards, pendants (interior photo);
Bookstore lettering style (cream, raised, lowercase).

Measured: tenant positions on the facade (directory floor plan registered to the survey footprint), floor levels and
door sill heights (1 m DEM, forecourt graded to 3.25 m), facade edge lengths.

Unverified, flagged as assumptions:
- Starbucks exterior: no exterior photo was found. Green fascia (#00704A), white "STARBUCKS" lettering,
  black-framed glazing and navy terrace umbrellas are standard-brand and campus-plaza assumptions.
- Trove: door side/awning width follow the one photo; the face it sits on (west) is inferred from "northeast corner
  of Library Walk" and the floor plan, not from a second view.
- Bookstore: the lettering position on the plaza face and the door/portal position (x = 67.5 m, east of the pergola)
  are assumptions; the 2019 photo does not show where on the building the sign is mounted.
- Interior contents are simplified shells (visible through translucent glass), not surveyed rooms.
- The 2018 Guardian/Triton Target photo (Mike Kalasnik) is a generic suburban store and was not used.
