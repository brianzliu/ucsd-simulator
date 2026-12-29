# Central campus references

The photographs stay in the git-ignored `map-agents/building-runs/central/refs/`. This file records where each came from, what it shows and what it was used for. Commons files open at `https://commons.wikimedia.org/wiki/Special:FilePath/<file>`.

## Photographs

| Source | Shows | Used for |
| --- | --- | --- |
| Commons `Center_Hall_Front,_UCSD.JPG`; https://live.staticflickr.com/4052/4253163098_a066207962_b.jpg | Center Hall north-west front | Towers, drum, breezeway, wing sections, colours, concrete spheres |
| Commons `Center_Hall_Back,_UCSD.JPG` | Center Hall courtyard side | Courtyard walls, posts, inset panels |
| https://live.staticflickr.com/775/22723109772_7caaf659ca_b.jpg | Looking up inside a Center Hall tower | Hollow tower, slots |
| Commons `Student_Services_Center,_UCSD.jpg` | Student Services Center, south-west corner | Louvre screens, sign tower, colonnade |
| Commons `UCSD_Student_Services_Center_1_2016-05-14.jpg` | North-west corner | Curtain wall, balcony, colonnade |
| https://live.staticflickr.com/8236/8439524495_38c41a9317_b.jpg | Student Services Center court at dusk | Link between the wings |
| Commons `Solis_Hall,_UCSD.jpg` | Solis Hall west front | Plaster parapet, clerestory strip, doors, name, north-west lobby |
| https://live.staticflickr.com/4049/4253163064_76519f5ed3_b.jpg | Student Center slatted building and concrete name wall | South building screens, name wall |
| https://live.staticflickr.com/4009/4617714181_48d6021af4_b.jpg | Red Student Center sign tower | Tower siding and sign |
| https://live.staticflickr.com/4052/4617713587_4a75ddf94a_b.jpg | Porter's Pub front | Diagonal siding, copper roof, entry and sign |
| https://live.staticflickr.com/3353/4617704193_b563e4ea0f_b.jpg | Career Services Center north entrance | Block walls, gridded window, name, patio tables |
| Commons `International_Center,_UCSD.JPG` | International Center from the grove steps | Ochre walls, brown eaves, name over a passage |
| https://live.staticflickr.com/7717/17041606397_438e1e4c92_b.jpg | International Center patio | Checked, not modelled: the shade sails belong north-west of this footprint |
| https://calisphere.org/item/ark:/20775/bb9935527q and the matching Calisphere trellis photograph | Faculty Club in 1988, from the south-west and in the dining court | Roof forms, wall boarding, trellis, tables |
| https://facclub.ucsd.edu/_images/homepage-sample/homepage-2.jpg | Faculty Club south front | Entrance hip, terrace umbrellas, hedge with red shrubs |
| https://today.ucsd.edu/story/chancellors-say-farewell-to-uc-san-diego-chancellors-complex | Chancellor's Complex courtyard, 2025 | Low siding offices, thin roofs, window frames |
| Commons `Library_Walk_South,_UCSD.JPG`, `Library_Walk_North,_UCSD.JPG`, `Ucsd-librarywalk.JPG`; https://live.staticflickr.com/4061/4617704963_780b22201b_b.jpg | Library Walk | Context |

## Center Hall courtyard

| Source | Shows | Used for |
| --- | --- | --- |
| https://commons.wikimedia.org/wiki/File:Center_Hall_Back,_UCSD.JPG | Block wall, clipped hedge, groundcover, gravel yard with small trees, two yellow-leaved trees | Everything in `src/world/districts/central/courtyard.ts` |
| https://commons.wikimedia.org/wiki/File:University_of_California,_San_Diego,_Center_Hall_1_2014-05-31.jpg | Center Hall in 2014 | Context |
| https://commons.wikimedia.org/wiki/File:University_of_California,_San_Diego,_Center_Hall_2_2014-05-31.jpg | Center Hall in 2014 | Context |
| USGS NAIP at 0.5 m | Wall line, gravel edge, tree positions | Plan of the yard |

Inferred: tree species and heights, the wall and hedge heights (scaled from the photograph), and the gravel's south edge, where the huts stood.

## Added for the 2026 rebuild

| Source | Shows | Used for |
| --- | --- | --- |
| https://studenthealth.ucsd.edu/_images/homepage/shs-building_cta.png | Student Health from Library Walk | Ribbed siding, timber trim, posts, hung screens, trellis, name, steps |
| https://live.staticflickr.com/4009/4617714181_48d6021af4_b.jpg | Student Center red tower | Tower and sign panel |
| https://live.staticflickr.com/3004/2436669713_c4968ee14b_b.jpg, `2414/2076081327_433587505d` | General Store Co-op | Timber slat screens, pierced block |
| https://live.staticflickr.com/4002/4527393664_49ca9d3bea_b.jpg | Food co-op front | Red posts, glass, boarded base |
| https://live.staticflickr.com/4049/4253163064_76519f5ed3_b.jpg | Name wall | Name wall |
| https://live.staticflickr.com/147/427494307_1fb0500c1b_b.jpg | Pub, north front | Entry, copper bay |
| https://live.staticflickr.com/3571/3482365092_c56f5f77f2_b.jpg, `3627/3481549773_5c1d6252aa` | International Center | Walls and eaves; its covered walk is not modelled because its place is unclear |
| https://universitycenters.ucsd.edu (`art-park-20191.jpg`, `artparkopen00.jpg`, `artparkopen02.jpg`) | Art Park | Boards on posts; the paintings are not copied |
| https://ucsdguardian.org (25 April 2016, original Student Center) | Text | Tenants |

## Survey data and documents

| Source | Used for |
| --- | --- |
| `data/raw/ucsd_footprints.geojson` | Footprints and measured heights (corrects Solis Hall from three storeys to one) |
| 1 m USGS DEM | Floor levels, exposed downhill walls, paving |
| https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer | Roof layout, skylights, plant screens, terraces, International Center footbridge and trellises |
| https://buildsd.org/projects/triton-center | Status of the Triton Center site |

## Inferred

- **Solis Hall**: every side except the west front and north-west lobby; roof units (no usable orthophoto).
- **Student Health Services**: the photographed side is the east end and the south trellis. The other sides repeat it. Rear canopy and window spacing are estimated.
- **Student Center**: window layout, the order of the shops along the court, the terrace stair, and the place of the red tower and the slatted building. The murals and the painted boards are our own designs.
- **The Pub**: the north front is photographed. The other sides and the fence and tables of the beer garden are estimated.
- **International Center**: the entrance passage and the bay beside it are photographed. Other sides repeat that bay.
- **Career Services Center**: the rear pergola, beds and tables are read from the air only; side and rear windows are estimated.
- **Faculty Club**: east side, pavilion windows and paving.
- **Chancellor's Complex and neighbouring offices**: shown as they stood in spring 2025. The newest Esri tiles show the site cleared, with only the large tree left, so they can be removed when Triton Center is modelled there. Window, door and walk positions are estimated, and the huts are read from the air.
- **Center Hall and Student Services Center**: east side of the services building and the far ends of Center Hall's wings.
