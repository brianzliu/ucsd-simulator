import { withScooterLanes } from './scooterLanes/paths';
import { withSunGodPaths } from './sunGod/paths';
import { applyNorthCampusSurvey } from './buildingMeshes/northCampusSurvey';
import type {
  BuildingSpec,
  DistrictZone,
  DoorPortalSpec,
  GroveSpec,
  PathSpec,
  StuartArtworkSpec,
} from '../types/world';
import { BLUE_LINE_LATLON, CENTRAL_CAMPUS_STATION, TROLLEY_STATIONS } from './blueLineAlignment';
import { SEVENTH_SUPERSEDED, updateSeventhBuilding } from './seventhSurvey';
import { SEVENTH_SITE_PATHS, conformSeventhPaths } from './seventhLandscape';
import { TRITON_SITE_PATHS } from './tritonCenterLandscape';
import { withCentralDoors } from './districts/central/doors';
import { withTheatreSurvey } from './districts/theatre/survey';
import { withEastSideSurvey } from './districts/eastSide/survey';
import { withHealthSurvey } from './districts/health/survey';
import { NORTH_BUILDINGS, withNorthSurvey } from './districts/north/doors';
import { withPepperCanyonDoors } from './districts/pepperCanyon/doors';
import { withMuirDoors } from './districts/muir/doors';
import { withWestMesaDoors } from './districts/westMesa/doors';
import { placeScrippsEntrance } from './districts/sio/entrances';
import { withWarrenHousingDoors } from './districts/warren/housing/doors';
import { OSM_BUILDINGS } from './osmBuildings';
import { updateWarrenResearchBuilding } from './warrenResearch';
import { updateMarshallBuilding } from './buildingMeshes/marshallSurvey';
import { updateRevelleBuilding } from './districts/revelle/survey';
import { applyTritonCenterSurvey } from './buildingMeshes/tritonCenterSurvey';
import { OSM_PATHS } from './osmPaths';
import marshallStairData from './marshallStairs.json';
import marshallWalks from './marshallWalks.json';
import { RIDGE_WALK, SCHOLARS_NORTH, SCHOLARS_SOUTH, TORREY_PINES_ROAD, VOIGT_DRIVE } from './northCampusSpines';
import { NORTH_CAMPUS_SITE_PATHS } from './northCampusLandscape';
import { conformPathsToBuildings } from './northCampusClearance';
import { catalystTowerFootprint, pilotFootprint } from './pilotBuildingFootprints';
import { priceWestStorePortals } from './priceWestStores';
import { worldToGeo } from './projection';
import { alignRoads } from './roadAlignment';
import { alignWalks, cutAtBridge, settleCrossings } from './walkAlignment';
import { generatedBuildingSpecs } from './buildingPipeline/recipe';
import { JACOBS_FOOTPRINT, JACOBS_ORIGIN, JACOBS_TOWER_HEIGHT, JACOBS_WING_HEIGHT } from './jacobsHallSurvey';
import { GEISEL_CENTER, GEISEL_GARDEN_WALKS, GEISEL_LIBRARY_WALK_STAIRS } from './geiselSite';

function portal(
  buildingId: string,
  suffix: string,
  label: string,
  localOffset: [number, number, number],
  facingYawRad: number
): DoorPortalSpec {
  return {
    id: `${buildingId}_${suffix}`,
    buildingId,
    label,
    localOffset,
    facingYawRad,
    interiorSceneId: `${buildingId}_interior`,
    spawnPointId: 'main_foyer',
    status: 'coming_soon',
  };
}

export const DISTRICTS: DistrictZone[] = [
  {
    id: 'central',
    name: 'Central Campus',
    subtitle: 'Geisel Library, Price Center & Library Walk',
    center: { lat: 32.8803, lon: -117.2374 },
    radiusMeters: 220,
    accentHex: '#182b49',
  },
  {
    id: 'revelle',
    name: 'Revelle College',
    subtitle: 'York Hall, Galbraith Hall & Revelle Plaza',
    center: { lat: 32.8748, lon: -117.241 },
    radiusMeters: 220,
    accentHex: '#2d5a88',
  },
  {
    id: 'muir',
    name: 'John Muir College',
    subtitle: 'Mandeville Center, Tioga, Tenaya & Sun God Lawn',
    center: { lat: 32.879, lon: -117.2424 },
    radiusMeters: 200,
    accentHex: '#4d7c47',
  },
  {
    id: 'marshall',
    name: 'Thurgood Marshall College',
    subtitle: 'Peterson Hall, Ridge Walk & Oceanview Terrace',
    center: { lat: 32.8814, lon: -117.2408 },
    radiusMeters: 200,
    accentHex: '#a63a33',
  },
  {
    id: 'warren',
    name: 'Earl Warren College',
    subtitle: 'Jacobs School of Engineering, CSE & Warren Mall',
    center: { lat: 32.881, lon: -117.2342 },
    radiusMeters: 270,
    accentHex: '#7c3b4c',
  },
  {
    id: 'erc',
    name: 'Eleanor Roosevelt College',
    subtitle: 'Great Hall, Asante & International Houses',
    center: { lat: 32.8834, lon: -117.2433 },
    radiusMeters: 190,
    accentHex: '#b85a32',
  },
  {
    id: 'sixth',
    name: 'Sixth College (NTPLLN)',
    subtitle: 'North Torrey Pines Living & Learning Neighborhood',
    center: { lat: 32.8805, lon: -117.2422 },
    radiusMeters: 155,
    accentHex: '#00859b',
  },
  {
    id: 'seventh',
    name: 'Seventh College & North Campus',
    subtitle: 'RIMAC Arena, Rady School & Seventh Towers',
    center: { lat: 32.886, lon: -117.2412 },
    radiusMeters: 240,
    accentHex: '#d4a024',
  },
  {
    id: 'eighth',
    name: 'Eighth College',
    subtitle: 'Theatre District Living & Learning Neighborhood',
    center: { lat: 32.8718, lon: -117.2412 },
    radiusMeters: 185,
    accentHex: '#3b7a75',
  },
  {
    id: 'pepper_canyon',
    name: 'Pepper Canyon & Transit',
    subtitle: 'Blue Line Trolley Viaduct & Epstein Amphitheater',
    center: { lat: 32.8774, lon: -117.2376 },
    radiusMeters: 190,
    accentHex: '#0066b2',
  },
  {
    id: 'sio',
    name: 'Scripps Institution of Oceanography',
    subtitle: 'Scripps Pier, Hubbs Hall & Coastal Bluffs',
    center: { lat: 32.8673, lon: -117.2542 },
    radiusMeters: 330,
    accentHex: '#1e7694',
  },
  {
    id: 'east_campus',
    name: 'East Campus & Medical Center',
    subtitle: 'Jacobs Medical Center, Thornton Hospital & Mesa Housing',
    center: { lat: 32.878, lon: -117.226 },
    radiusMeters: 520,
    accentHex: '#1e5c78',
  },
];

/** Mapped outline of Sankofa, which the curated `eighth_theatre_tower` entry models. */
const SANKOFA_OUTLINE = 'osm_sankofa_1078326951';

const BASE_BUILDINGS: BuildingSpec[] = [
  // ======================== CENTRAL CAMPUS ========================
  {
    id: 'geisel',
    name: 'Geisel Library',
    shortName: 'Geisel',
    district: 'central',
    // Centered on OSM way/159385495 & USGS 3DEP 1m DEM tower center (+6.52m E, +2.41m S of ORIGIN_GEO)
    coord: GEISEL_CENTER,
    width: 64.8,
    depth: 64.8,
    height: 35,
    rotationDeg: 0,
    stories: 8,
    style: 'brutalist',
    primaryColor: 0xb8b2a6,
    accentColor: 0x4b4742,
    glassColor: 0x4e6c78,
    landmarkKind: 'geisel',
    osmId: 'way/159385495',
    // OpenStreetMap way/159385495 stepped tower outline (replacing campus survey Facility 251 footprint)
    footprint: [
      { lat: 32.8812522, lon: -117.237927 }, { lat: 32.881253, lon: -117.2378604 },
      { lat: 32.881258, lon: -117.2378553 }, { lat: 32.8813034, lon: -117.237856 },
      { lat: 32.8813035, lon: -117.2378162 }, { lat: 32.8813077, lon: -117.2378108 },
      { lat: 32.8813285, lon: -117.2378109 }, { lat: 32.8813294, lon: -117.2377869 },
      { lat: 32.8813345, lon: -117.237782 }, { lat: 32.881367, lon: -117.2377821 },
      { lat: 32.8813674, lon: -117.2377294 }, { lat: 32.8813702, lon: -117.2377246 },
      { lat: 32.8814297, lon: -117.2377249 }, { lat: 32.8814304, lon: -117.237444 },
      { lat: 32.8813741, lon: -117.2374432 }, { lat: 32.8813689, lon: -117.2374378 },
      { lat: 32.8813692, lon: -117.2373839 }, { lat: 32.8813366, lon: -117.2373839 },
      { lat: 32.8813308, lon: -117.2373758 }, { lat: 32.8813314, lon: -117.2373531 },
      { lat: 32.8813133, lon: -117.2373527 }, { lat: 32.8813078, lon: -117.2373462 },
      { lat: 32.8813081, lon: -117.2373096 }, { lat: 32.8812652, lon: -117.2373093 },
      { lat: 32.8812581, lon: -117.2373026 }, { lat: 32.8812579, lon: -117.2372355 },
      { lat: 32.8810263, lon: -117.2372334 }, { lat: 32.8810247, lon: -117.2372964 },
      { lat: 32.8810187, lon: -117.2373061 }, { lat: 32.8809739, lon: -117.2373043 },
      { lat: 32.8809735, lon: -117.2373445 }, { lat: 32.8809676, lon: -117.2373516 },
      { lat: 32.8809483, lon: -117.2373502 }, { lat: 32.8809484, lon: -117.2373744 },
      { lat: 32.8809438, lon: -117.2373802 }, { lat: 32.880908, lon: -117.2373792 },
      { lat: 32.8809087, lon: -117.2374339 }, { lat: 32.8809035, lon: -117.2374393 },
      { lat: 32.880875, lon: -117.2374378 }, { lat: 32.8808468, lon: -117.2374364 },
      { lat: 32.8808464, lon: -117.2375273 }, { lat: 32.8808462, lon: -117.2375733 },
      { lat: 32.8808461, lon: -117.2376118 }, { lat: 32.8808466, lon: -117.2377171 },
      { lat: 32.8808734, lon: -117.2377174 }, { lat: 32.8809009, lon: -117.2377177 },
      { lat: 32.8809064, lon: -117.2377229 }, { lat: 32.8809061, lon: -117.2377773 },
      { lat: 32.8809398, lon: -117.2377788 }, { lat: 32.8809451, lon: -117.2377833 },
      { lat: 32.8809451, lon: -117.2378052 }, { lat: 32.880964, lon: -117.2378066 },
      { lat: 32.8809687, lon: -117.2378116 }, { lat: 32.8809692, lon: -117.2378489 },
      { lat: 32.8810118, lon: -117.2378496 }, { lat: 32.8810179, lon: -117.2378567 },
      { lat: 32.8810171, lon: -117.2379232 },
    ],
    doorPortals: [
      portal('geisel', 'south_forum', 'Geisel Library Main Entrance (Forum Level)', [0, 0, 31], 0),
      portal('geisel', 'east_entrance', 'Geisel East Terrace Entrance', [38.3, 0, 12.6], Math.PI / 2),
    ],
    description: 'Iconic William Pereira brutalist ziggurat library and center of UC San Diego.',
  },
  {
    id: 'price_center_west',
    name: 'Price Center West',
    shortName: 'PC West',
    district: 'central',
    coord: worldToGeo(72, 166),
    width: 114,
    depth: 117,
    height: 12.8, // UCSD Building Extrusions: 42 ft
    rotationDeg: 0,
    stories: 3,
    style: 'stucco_modern',
    primaryColor: 0xd6c7ae,
    accentColor: 0xb5aa95,
    glassColor: 0x5c8094,
    mapLandmark: true,
    facadeTexture: 'priceWestStone',
    omitGenericRoofEquipment: true,
    osmId: 'way/31819709',
    ...pilotFootprint('priceWest'),
    doorPortals: [
      portal('price_center_west', 'library_walk', 'Price Center West - Library Walk Plaza', [-57, 0, -38], -Math.PI / 2),
      portal('price_center_west', 'sun_court', 'Price Center Food Court', [16.9, 0, -17.6], -Math.PI / 2),
      ...priceWestStorePortals().map(({ suffix, label, localOffset, facingYawRad }) =>
        portal('price_center_west', suffix, label, localOffset, facingYawRad)),
    ],
    description: 'Student union hub with food court, Price Center Theater, and Triton Bookstore. An interior hallway connects to Price Center East.',
  },
  {
    id: 'price_center_east',
    name: 'Price Center East',
    shortName: 'PC East',
    district: 'central',
    coord: worldToGeo(158, 156),
    width: 79,
    depth: 102,
    height: 17.07, // UCSD Building Extrusions: 56 ft
    rotationDeg: 0,
    stories: 4,
    style: 'stucco_modern',
    primaryColor: 0xded2bd,
    accentColor: 0x3b6e78,
    glassColor: 0x62899c,
    windowBayWidth: 3.8,
    facadeTexture: 'priceEastStucco',
    roofColor: 0xd9dbd6,
    roofKind: 'membrane',
    curtainWallZones: [
      { x: -13, z: -50, radius: 7 },
      { x: -6, z: 15, radius: 8 },
      { x: 34, z: 25, radius: 7 },
    ],
    omitGenericRoofEquipment: true,
    ...pilotFootprint('priceEast'),
    doorPortals: [
      portal('price_center_east', 'plaza', 'Price Center East Ballroom Entrance', [-6.4, 0, 16.2], 0),
      portal('price_center_east', 'drive', 'Price Center East Atrium (Shuttle Drive)', [9, 0, -32.6], Math.PI),
    ],
    description: 'Eastern wing of Price Center featuring Cross-Cultural Center and ballrooms.',
  },
  {
    id: 'center_hall',
    name: 'Center Hall',
    shortName: 'Center Hall',
    district: 'central',
    coord: { lat: 32.877781, lon: -117.237162 },
    width: 69.8,
    depth: 101.3,
    height: 15,
    rotationDeg: 0.5,
    stories: 3,
    style: 'stucco_modern',
    primaryColor: 0xcab99e,
    accentColor: 0x5e5343,
    glassColor: 0x5a7684,
    osmId: 'way/31816858',
    footprint: [{ lat: 32.87817, lon: -117.236894 }, { lat: 32.878145, lon: -117.236887 }, { lat: 32.878167, lon: -117.236723 }, { lat: 32.87803, lon: -117.236698 }, { lat: 32.878017, lon: -117.236764 }, { lat: 32.877957, lon: -117.236753 }, { lat: 32.877907, lon: -117.237124 }, { lat: 32.877879, lon: -117.237163 }, { lat: 32.877497, lon: -117.23716 }, { lat: 32.877498, lon: -117.237192 }, { lat: 32.877452, lon: -117.237193 }, { lat: 32.877452, lon: -117.237164 }, { lat: 32.877466, lon: -117.237143 }, { lat: 32.877421, lon: -117.2371 }, { lat: 32.877401, lon: -117.237128 }, { lat: 32.877384, lon: -117.237126 }, { lat: 32.877383, lon: -117.23705 }, { lat: 32.877269, lon: -117.237049 }, { lat: 32.877268, lon: -117.237168 }, { lat: 32.877255, lon: -117.237168 }, { lat: 32.877264, lon: -117.237239 }, { lat: 32.877276, lon: -117.237268 }, { lat: 32.877256, lon: -117.237293 }, { lat: 32.877277, lon: -117.237321 }, { lat: 32.877301, lon: -117.237344 }, { lat: 32.877308, lon: -117.237341 }, { lat: 32.877336, lon: -117.237359 }, { lat: 32.877355, lon: -117.237333 }, { lat: 32.877385, lon: -117.237344 }, { lat: 32.877462, lon: -117.237342 }, { lat: 32.877463, lon: -117.237326 }, { lat: 32.877515, lon: -117.237324 }, { lat: 32.877516, lon: -117.237439 }, { lat: 32.877927, lon: -117.237443 }, { lat: 32.87793, lon: -117.237344 }, { lat: 32.877971, lon: -117.237332 }, { lat: 32.878002, lon: -117.237316 }, { lat: 32.878028, lon: -117.237289 }, { lat: 32.878043, lon: -117.237266 }, { lat: 32.878058, lon: -117.237216 }, { lat: 32.878124, lon: -117.237232 }],
    doorPortals: [
      portal('center_hall', 'north_arcade', 'Center Hall Lecture Arcade', [-3.27, 0, -40.67], 3.2934),
      portal('center_hall', 'south_plaza', 'Center Hall South Entrance', [-6.62, 0, 56.72], -0.2616),
    ],
    description: 'Large lecture hall complex anchoring the southern end of Library Walk.',
  },
  {
    id: 'solis_hall',
    name: 'Solis Hall',
    shortName: 'Solis Hall',
    district: 'central',
    coord: { lat: 32.880951, lon: -117.239673 },
    width: 40.6,
    depth: 34.5,
    height: 4.8,
    rotationDeg: 0.8,
    stories: 1,
    style: 'stucco_modern',
    primaryColor: 0xd4cbb8,
    accentColor: 0x4a4d50,
    glassColor: 0x5e7d8c,
    osmId: 'way/31816958',
    footprint: [{ lat: 32.881017, lon: -117.23949 }, { lat: 32.881018, lon: -117.239441 }, { lat: 32.88092, lon: -117.239439 }, { lat: 32.880918, lon: -117.239509 }, { lat: 32.880859, lon: -117.239511 }, { lat: 32.880846, lon: -117.239525 }, { lat: 32.880818, lon: -117.239705 }, { lat: 32.880794, lon: -117.239734 }, { lat: 32.880794, lon: -117.239766 }, { lat: 32.8808, lon: -117.239776 }, { lat: 32.8808, lon: -117.239871 }, { lat: 32.881041, lon: -117.239875 }, { lat: 32.881041, lon: -117.239785 }, { lat: 32.881105, lon: -117.239705 }, { lat: 32.881089, lon: -117.239502 }, { lat: 32.881079, lon: -117.239489 }],
    doorPortals: [
      portal('solis_hall', 'main', 'Solis Hall Lecture Lobby', [1.54, 0, 19.13], 0),
    ],
    description: 'General classroom and lecture hall west of Geisel Library.',
  },
  {
    id: 'pepper_canyon_hall',
    name: 'Pepper Canyon Hall',
    shortName: 'Pepper Canyon Hall',
    district: 'pepper_canyon',
    coord: { lat: 32.878327, lon: -117.23391 },
    width: 55.3,
    depth: 45.5,
    height: 17.07,
    rotationDeg: -81.1,
    stories: 4,
    style: 'stucco_modern',
    primaryColor: 0xc8b596,
    accentColor: 0x4f5b66,
    glassColor: 0x5b7c8f,
    osmId: 'relation/2076105',
    footprint: [{ lat: 32.878544, lon: -117.234187 }, { lat: 32.87857, lon: -117.233975 }, { lat: 32.878602, lon: -117.233728 }, { lat: 32.87828, lon: -117.233666 }, { lat: 32.878282, lon: -117.233652 }, { lat: 32.878144, lon: -117.233619 }, { lat: 32.878133, lon: -117.233687 }, { lat: 32.878107, lon: -117.233682 }, { lat: 32.878051, lon: -117.234095 }, { lat: 32.878249, lon: -117.234131 }],
    doorPortals: [
      portal('pepper_canyon_hall', 'west', 'Pepper Canyon Hall Entrance', [10.96, 0, 23.57], 0),
    ],
    description: 'Lecture and classroom building overlooking Pepper Canyon.',
  },

  // ======================== WARREN & ENGINEERING ========================
  {
    id: 'jacobs_hall',
    name: 'Jacobs Hall (EBU1)',
    shortName: 'Jacobs Hall',
    district: 'warren',
    coord: JACOBS_ORIGIN,
    width: 101.34,
    depth: 90,
    height: JACOBS_TOWER_HEIGHT,
    heightSource: 'ucsd_lidar',
    footprint: JACOBS_FOOTPRINT,
    rotationDeg: 0,
    stories: 7,
    style: 'glass_tech',
    primaryColor: 0xc8cdd1,
    accentColor: 0x2e5b88,
    glassColor: 0x6b9bb8,
    landmarkKind: 'jacobs_fallen_star',
    doorPortals: [
      portal('jacobs_hall', 'south_mall', 'Jacobs Hall - Warren Mall Entrance', [3.4, 0, 0.55], 0),
      portal('jacobs_hall', 'south_lobby', 'Jacobs Hall South Glazed Lobby', [-46.3, 0, 4.6], 0),
      portal('jacobs_hall', 'west_plaza', 'Jacobs Hall West Entrance', [-76.4, 0, -16.7], -Math.PI / 2),
      { ...portal('jacobs_hall', 'roof_lift', 'Lift to the Jacobs Hall lobby', [-27, 0, -1.9], 0), action: 'Take the lift to the lobby' },
      { ...portal('jacobs_hall', 'fallen_star', 'Fallen Star', [-32.29, 0, 6.12], 166 * Math.PI / 180), action: 'Go into Fallen Star' },
    ],
    description: 'Jacobs School of Engineering flagship building crowned by Do Ho Suh\'s Fallen Star.',
  },
  {
    id: 'cse_ebu3b',
    name: 'Computer Science & Engineering (EBU3B)',
    shortName: 'CSE Building',
    district: 'warren',
    coord: { lat: 32.881849, lon: -117.233778 },
    width: 89.1,
    depth: 76.4,
    height: 18,
    rotationDeg: 47.5,
    stories: 4,
    style: 'glass_tech',
    primaryColor: 0xcfc3ad,
    accentColor: 0x49443e,
    glassColor: 0x5b8299,
    osmId: 'way/38561158',
    footprint: [{ lat: 32.881373, lon: -117.233976 }, { lat: 32.881355, lon: -117.233923 }, { lat: 32.881374, lon: -117.233859 }, { lat: 32.881458, lon: -117.233779 }, { lat: 32.881474, lon: -117.233799 }, { lat: 32.881693, lon: -117.233557 }, { lat: 32.881684, lon: -117.23355 }, { lat: 32.881807, lon: -117.233435 }, { lat: 32.881798, lon: -117.233421 }, { lat: 32.881858, lon: -117.233331 }, { lat: 32.881871, lon: -117.233344 }, { lat: 32.881898, lon: -117.233311 }, { lat: 32.881976, lon: -117.233395 }, { lat: 32.881995, lon: -117.233372 }, { lat: 32.882041, lon: -117.233429 }, { lat: 32.882022, lon: -117.233451 }, { lat: 32.882317, lon: -117.233806 }, { lat: 32.882235, lon: -117.233901 }, { lat: 32.882288, lon: -117.233966 }, { lat: 32.882236, lon: -117.234028 }, { lat: 32.882207, lon: -117.233989 }, { lat: 32.882193, lon: -117.234004 }, { lat: 32.882205, lon: -117.234018 }, { lat: 32.882142, lon: -117.234115 }, { lat: 32.881984, lon: -117.233952 }, { lat: 32.881949, lon: -117.233816 }, { lat: 32.881931, lon: -117.233771 }, { lat: 32.881898, lon: -117.233775 }, { lat: 32.881881, lon: -117.233761 }, { lat: 32.881869, lon: -117.233738 }, { lat: 32.88168, lon: -117.233955 }, { lat: 32.881686, lon: -117.233961 }, { lat: 32.881655, lon: -117.234017 }, { lat: 32.881641, lon: -117.234005 }, { lat: 32.881622, lon: -117.23404 }, { lat: 32.881595, lon: -117.234022 }, { lat: 32.8816, lon: -117.234011 }, { lat: 32.88159, lon: -117.234005 }, { lat: 32.881569, lon: -117.234042 }, { lat: 32.881543, lon: -117.234021 }, { lat: 32.881549, lon: -117.23401 }, { lat: 32.88154, lon: -117.234004 }, { lat: 32.881518, lon: -117.234039 }, { lat: 32.88149, lon: -117.234013 }, { lat: 32.881499, lon: -117.234 }, { lat: 32.881493, lon: -117.233994 }, { lat: 32.881469, lon: -117.234022 }, { lat: 32.881434, lon: -117.233992 }, { lat: 32.881434, lon: -117.233979 }],
    doorPortals: [
      portal('cse_ebu3b', 'courtyard', 'CSE Basement & Atrium Entrance', [6.53, 0, -48.03], 3.1416),
    ],
    description: 'Home of the Department of Computer Science and Engineering near Bear Lawn.',
  },
  {
    id: 'atkinson_hall',
    name: 'Atkinson Hall (Qualcomm Institute)',
    shortName: 'Atkinson Hall',
    district: 'warren',
    coord: { lat: 32.882508, lon: -117.23475 },
    width: 127.8,
    depth: 96.5,
    height: 24,
    rotationDeg: -45.7,
    stories: 6,
    style: 'glass_tech',
    primaryColor: 0xd9dde0,
    accentColor: 0x26547c,
    glassColor: 0x6494b0,
    osmId: 'way/38561159',
    footprint: [{ lat: 32.882242, lon: -117.234154 }, { lat: 32.882265, lon: -117.23413 }, { lat: 32.882242, lon: -117.23409 }, { lat: 32.882353, lon: -117.233949 }, { lat: 32.88237, lon: -117.233968 }, { lat: 32.882421, lon: -117.233912 }, { lat: 32.882707, lon: -117.234251 }, { lat: 32.882697, lon: -117.234262 }, { lat: 32.882838, lon: -117.234577 }, { lat: 32.882749, lon: -117.234831 }, { lat: 32.882559, lon: -117.234921 }, { lat: 32.882776, lon: -117.23528 }, { lat: 32.882687, lon: -117.235499 }, { lat: 32.882598, lon: -117.235548 }, { lat: 32.882554, lon: -117.235496 }, { lat: 32.882551, lon: -117.235505 }, { lat: 32.882109, lon: -117.234994 }, { lat: 32.882442, lon: -117.234609 }, { lat: 32.882407, lon: -117.234588 }, { lat: 32.882426, lon: -117.234541 }, { lat: 32.882399, lon: -117.23452 }, { lat: 32.882442, lon: -117.234451 }],
    doorPortals: [
      portal('atkinson_hall', 'main', 'Atkinson Hall Auditorium Lobby', [-37.57, 0, 49.03], 0),
    ],
    description: 'Qualcomm Institute / Calit2 research center overlooking Warren and Pepper Canyon.',
  },
  {
    id: 'warren_hall',
    name: 'Warren Lecture Hall',
    shortName: 'WLH',
    district: 'warren',
    coord: { lat: 32.880582, lon: -117.234361 },
    width: 66.4,
    depth: 77.9,
    height: 14,
    rotationDeg: 0.7,
    stories: 3,
    style: 'stucco_modern',
    primaryColor: 0xc4b7a2,
    accentColor: 0x9e5b40,
    glassColor: 0x58788a,
    osmId: 'way/31844605',
    footprint: [{ lat: 32.880755, lon: -117.23406 }, { lat: 32.880686, lon: -117.234059 }, { lat: 32.880686, lon: -117.234043 }, { lat: 32.880615, lon: -117.234042 }, { lat: 32.880614, lon: -117.234106 }, { lat: 32.880438, lon: -117.234103 }, { lat: 32.880438, lon: -117.234078 }, { lat: 32.8804, lon: -117.234077 }, { lat: 32.880399, lon: -117.234189 }, { lat: 32.88034, lon: -117.234188 }, { lat: 32.880341, lon: -117.234019 }, { lat: 32.880224, lon: -117.234017 }, { lat: 32.88022, lon: -117.234432 }, { lat: 32.880245, lon: -117.234432 }, { lat: 32.880243, lon: -117.234672 }, { lat: 32.880713, lon: -117.234678 }, { lat: 32.880713, lon: -117.234693 }, { lat: 32.880912, lon: -117.234696 }, { lat: 32.880913, lon: -117.234547 }, { lat: 32.880896, lon: -117.234547 }, { lat: 32.880896, lon: -117.23448 }, { lat: 32.880884, lon: -117.23448 }, { lat: 32.880884, lon: -117.234431 }, { lat: 32.880896, lon: -117.234431 }, { lat: 32.880899, lon: -117.23427 }, { lat: 32.880924, lon: -117.23427 }, { lat: 32.880927, lon: -117.233986 }, { lat: 32.880755, lon: -117.233983 }],
    doorPortals: [
      portal('warren_hall', 'north', 'Warren Lecture Hall Foyer', [2.35, 0, -39.63], 3.1416),
    ],
    description: 'Primary engineering and undergraduate lecture halls along Warren Mall.',
  },
  {
    id: 'sme_building',
    name: 'Structural & Materials Engineering',
    shortName: 'SME',
    district: 'warren',
    coord: { lat: 32.879853, lon: -117.233047 },
    width: 45.6,
    depth: 136.9,
    height: 20,
    rotationDeg: -83.5,
    stories: 4,
    style: 'glass_tech',
    primaryColor: 0xbec4c9,
    accentColor: 0xa4543c,
    glassColor: 0x5a849c,
    osmId: 'way/275171539',
    footprint: [{ lat: 32.879807, lon: -117.232322 }, { lat: 32.879815, lon: -117.232312 }, { lat: 32.879865, lon: -117.232338 }, { lat: 32.879933, lon: -117.232402 }, { lat: 32.88002, lon: -117.232536 }, { lat: 32.880053, lon: -117.232636 }, { lat: 32.880062, lon: -117.232697 }, { lat: 32.880063, lon: -117.232789 }, { lat: 32.880041, lon: -117.233003 }, { lat: 32.880003, lon: -117.232995 }, { lat: 32.879988, lon: -117.23309 }, { lat: 32.880002, lon: -117.233093 }, { lat: 32.879916, lon: -117.2338 }, { lat: 32.879646, lon: -117.233749 }, { lat: 32.879754, lon: -117.232916 }, { lat: 32.879767, lon: -117.23292 }, { lat: 32.879782, lon: -117.232801 }, { lat: 32.879765, lon: -117.232736 }, { lat: 32.879699, lon: -117.232676 }, { lat: 32.879719, lon: -117.232596 }, { lat: 32.879677, lon: -117.232578 }, { lat: 32.879719, lon: -117.232454 }, { lat: 32.879683, lon: -117.232435 }, { lat: 32.879724, lon: -117.232321 }, { lat: 32.879771, lon: -117.23234 }, { lat: 32.87978, lon: -117.232308 }],
    doorPortals: [
      portal('sme_building', 'west', 'SME High-Bay & Lobby Entrance', [17.01, 0, -19.86], 1.5708),
    ],
    description: 'Engineering laboratories, structural testing bays, and visual arts studios.',
  },
  {
    id: 'canyonview_aquatics',
    name: 'Canyonview Aquatic & Climbing Center',
    shortName: 'Canyonview',
    district: 'warren',
    coord: { lat: 32.880614, lon: -117.231864 },
    width: 48,
    depth: 34.3,
    height: 10,
    rotationDeg: -82,
    stories: 2,
    style: 'athletic_metal',
    primaryColor: 0xd1ccc2,
    accentColor: 0x248ea6,
    glassColor: 0x6ba0b8,
    osmId: 'way/31819686',
    footprint: [{ lat: 32.880716, lon: -117.231823 }, { lat: 32.88072, lon: -117.231796 }, { lat: 32.880658, lon: -117.231785 }, { lat: 32.880668, lon: -117.231706 }, { lat: 32.880629, lon: -117.231699 }, { lat: 32.880633, lon: -117.231673 }, { lat: 32.880565, lon: -117.231662 }, { lat: 32.880561, lon: -117.231693 }, { lat: 32.880455, lon: -117.231675 }, { lat: 32.880416, lon: -117.232007 }, { lat: 32.880547, lon: -117.232029 }, { lat: 32.880555, lon: -117.23196 }, { lat: 32.880852, lon: -117.23201 }, { lat: 32.880871, lon: -117.231849 }],
    doorPortals: [
      portal('canyonview_aquatics', 'west', 'Canyonview Front Desk', [-19.84, 0, -5.98], -1.5708),
    ],
    description: 'Olympic-size outdoor aquatics pools and Outback Adventures climbing center.',
  },

  // ======================== MUIR COLLEGE ========================
  {
    id: 'tioga_hall',
    name: 'Tioga Hall',
    shortName: 'Tioga',
    district: 'muir',
    coord: { lat: 32.879062, lon: -117.243393 },
    width: 31.6,
    depth: 41.1,
    height: 32,
    rotationDeg: -0.1,
    stories: 10,
    style: 'residential_tower',
    primaryColor: 0xaba396,
    accentColor: 0x59483b,
    glassColor: 0x4c6875,
    osmId: 'way/31802078',
    footprint: [{ lat: 32.879115, lon: -117.243298 }, { lat: 32.878993, lon: -117.243298 }, { lat: 32.878993, lon: -117.243224 }, { lat: 32.878877, lon: -117.243224 }, { lat: 32.878877, lon: -117.243557 }, { lat: 32.879001, lon: -117.243556 }, { lat: 32.879001, lon: -117.243474 }, { lat: 32.879123, lon: -117.243473 }, { lat: 32.879123, lon: -117.243562 }, { lat: 32.879248, lon: -117.243562 }, { lat: 32.879247, lon: -117.243235 }, { lat: 32.879115, lon: -117.243235 }],
    doorPortals: [
      portal('tioga_hall', 'south', 'Tioga Hall Lobby', [9.26, 0, 2.92], 1.5725),
    ],
    description: 'Ten-story brutalist residence tower in John Muir College.',
  },
  {
    id: 'tenaya_hall',
    name: 'Tenaya Hall',
    shortName: 'Tenaya',
    district: 'muir',
    coord: { lat: 32.879427, lon: -117.243015 },
    width: 41.5,
    depth: 31.3,
    height: 28,
    rotationDeg: 0.9,
    stories: 9,
    style: 'residential_tower',
    primaryColor: 0xaea69a,
    accentColor: 0x5b5444,
    glassColor: 0x4c6875,
    osmId: 'way/31844680',
    footprint: [{ lat: 32.879573, lon: -117.242795 }, { lat: 32.879298, lon: -117.24279 }, { lat: 32.879296, lon: -117.242942 }, { lat: 32.879364, lon: -117.242943 }, { lat: 32.879362, lon: -117.243084 }, { lat: 32.879287, lon: -117.243082 }, { lat: 32.879285, lon: -117.243234 }, { lat: 32.879558, lon: -117.24324 }, { lat: 32.87956, lon: -117.243096 }, { lat: 32.879493, lon: -117.243095 }, { lat: 32.879495, lon: -117.242934 }, { lat: 32.879571, lon: -117.242935 }],
    doorPortals: [
      portal('tenaya_hall', 'east', 'Tenaya Hall Quad Entrance', [-2.23, 0, 9.38], -0.0157),
    ],
    description: 'Nine-story brutalist Muir residence hall facing Muir Quad.',
  },
  {
    id: 'mandeville_center',
    name: 'Mandeville Center',
    shortName: 'Mandeville',
    district: 'muir',
    coord: { lat: 32.877779, lon: -117.240073 },
    width: 86.5,
    depth: 154.7,
    height: 13,
    rotationDeg: -89.8,
    stories: 2,
    style: 'brutalist',
    primaryColor: 0xa39d93,
    accentColor: 0x9c4b32,
    glassColor: 0x4c6670,
    osmId: 'way/31816297',
    footprint: [{ lat: 32.877914, lon: -117.239971 }, { lat: 32.877914, lon: -117.239905 }, { lat: 32.877898, lon: -117.239905 }, { lat: 32.877898, lon: -117.239801 }, { lat: 32.87796, lon: -117.239802 }, { lat: 32.877962, lon: -117.239154 }, { lat: 32.877654, lon: -117.239154 }, { lat: 32.877653, lon: -117.239731 }, { lat: 32.877704, lon: -117.239731 }, { lat: 32.877704, lon: -117.239973 }, { lat: 32.877449, lon: -117.239972 }, { lat: 32.877448, lon: -117.240679 }, { lat: 32.87767, lon: -117.240679 }, { lat: 32.87767, lon: -117.240809 }, { lat: 32.877899, lon: -117.240809 }, { lat: 32.877899, lon: -117.240584 }, { lat: 32.878105, lon: -117.240585 }, { lat: 32.878106, lon: -117.240227 }, { lat: 32.877974, lon: -117.240226 }, { lat: 32.877974, lon: -117.240167 }, { lat: 32.877905, lon: -117.240167 }, { lat: 32.877905, lon: -117.24007 }, { lat: 32.878229, lon: -117.240071 }, { lat: 32.878229, lon: -117.239972 }],
    doorPortals: [
      portal('mandeville_center', 'east_auditorium', 'Mandeville Auditorium Lobby', [-17.28, 0, -77.66], 4.7089),
    ],
    description: 'Performing arts auditorium, visual arts galleries, and concert venue in Muir.',
  },
  {
    id: 'applied_physics_math',
    name: 'Applied Physics & Mathematics (AP&M)',
    shortName: 'AP&M',
    district: 'muir',
    coord: { lat: 32.879211, lon: -117.241068 },
    width: 71.6,
    depth: 79.7,
    height: 26,
    rotationDeg: -89.8,
    stories: 7,
    style: 'brutalist',
    primaryColor: 0xb0a99d,
    accentColor: 0x444548,
    glassColor: 0x4f6875,
    osmId: 'way/31819246',
    footprint: [{ lat: 32.879574, lon: -117.241148 }, { lat: 32.879575, lon: -117.24099 }, { lat: 32.879513, lon: -117.240989 }, { lat: 32.879513, lon: -117.240939 }, { lat: 32.879193, lon: -117.240936 }, { lat: 32.879192, lon: -117.240985 }, { lat: 32.879183, lon: -117.240988 }, { lat: 32.879181, lon: -117.241025 }, { lat: 32.879109, lon: -117.241029 }, { lat: 32.87911, lon: -117.240998 }, { lat: 32.879136, lon: -117.240995 }, { lat: 32.879132, lon: -117.240716 }, { lat: 32.87893, lon: -117.240713 }, { lat: 32.878929, lon: -117.241006 }, { lat: 32.878938, lon: -117.241005 }, { lat: 32.878941, lon: -117.241566 }, { lat: 32.879133, lon: -117.241562 }, { lat: 32.879132, lon: -117.241104 }, { lat: 32.879185, lon: -117.241106 }, { lat: 32.879186, lon: -117.241144 }, { lat: 32.879199, lon: -117.241144 }, { lat: 32.879199, lon: -117.241195 }, { lat: 32.879508, lon: -117.241199 }, { lat: 32.879511, lon: -117.241149 }],
    doorPortals: [
      portal('applied_physics_math', 'south', 'AP&M Sun God Lawn Entrance', [28.06, 0, -0.12], 1.5673),
    ],
    description: 'Seven-story Muir academic tower overlooking Sun God Lawn.',
  },

  // ======================== MARSHALL COLLEGE ========================
  {
    id: 'peterson_hall',
    name: 'Peterson Hall',
    shortName: 'Peterson',
    district: 'marshall',
    coord: { lat: 32.879987, lon: -117.240247 },
    width: 47.8,
    depth: 37,
    height: 10,
    rotationDeg: 0.4,
    stories: 2,
    style: 'brutalist',
    primaryColor: 0xb8b0a2,
    accentColor: 0x9e3b33,
    glassColor: 0x54707d,
    osmId: 'way/31807101',
    footprint: [{ lat: 32.880144, lon: -117.240104 }, { lat: 32.880113, lon: -117.240104 }, { lat: 32.880113, lon: -117.240077 }, { lat: 32.880084, lon: -117.240039 }, { lat: 32.880061, lon: -117.240039 }, { lat: 32.880061, lon: -117.239985 }, { lat: 32.879906, lon: -117.239985 }, { lat: 32.879905, lon: -117.240036 }, { lat: 32.879883, lon: -117.240036 }, { lat: 32.879851, lon: -117.240073 }, { lat: 32.879851, lon: -117.240102 }, { lat: 32.879835, lon: -117.240102 }, { lat: 32.879834, lon: -117.240201 }, { lat: 32.879821, lon: -117.240217 }, { lat: 32.87982, lon: -117.240251 }, { lat: 32.879834, lon: -117.240269 }, { lat: 32.879833, lon: -117.240459 }, { lat: 32.87991, lon: -117.24046 }, { lat: 32.87991, lon: -117.240495 }, { lat: 32.87997, lon: -117.240496 }, { lat: 32.879971, lon: -117.240458 }, { lat: 32.879987, lon: -117.240458 }, { lat: 32.879987, lon: -117.240496 }, { lat: 32.880048, lon: -117.240497 }, { lat: 32.880048, lon: -117.240458 }, { lat: 32.880143, lon: -117.240459 }, { lat: 32.880144, lon: -117.24027 }, { lat: 32.880154, lon: -117.240255 }, { lat: 32.880154, lon: -117.24022 }, { lat: 32.880143, lon: -117.240205 }],
    doorPortals: [
      portal('peterson_hall', 'east', 'Peterson Hall Plaza Entrance', [26.24, 0, 7.4], 1.5708),
      portal('peterson_hall', 'west', 'Peterson Hall Ridge Walk Doors', [-25.05, 0, 7.4], -1.5708),
    ],
    description: 'Primary lecture hall complex of Thurgood Marshall College along Ridge Walk.',
  },
  // 'marshall_res_1' was an unsurveyed placeholder box with no UCSD Facilities
  // survey footprint or LiDAR height at its location; removed (see marshall trace).
  {
    id: 'oceanview_terrace',
    name: 'Oceanview Terrace',
    shortName: 'OVT',
    district: 'marshall',
    coord: { lat: 32.883158, lon: -117.242722 },
    width: 37.4,
    depth: 41.9,
    height: 12,
    rotationDeg: -89.8,
    stories: 3,
    style: 'glass_tech',
    primaryColor: 0xd6cbb8,
    accentColor: 0x507685,
    glassColor: 0x6794a8,
    osmId: 'way/31809598',
    footprint: [{ lat: 32.882979, lon: -117.242525 }, { lat: 32.882976, lon: -117.242791 }, { lat: 32.883029, lon: -117.242791 }, { lat: 32.88303, lon: -117.242856 }, { lat: 32.883085, lon: -117.242857 }, { lat: 32.883084, lon: -117.242922 }, { lat: 32.883118, lon: -117.242922 }, { lat: 32.883133, lon: -117.242946 }, { lat: 32.883156, lon: -117.242963 }, { lat: 32.883183, lon: -117.242972 }, { lat: 32.883227, lon: -117.242968 }, { lat: 32.883247, lon: -117.242957 }, { lat: 32.883275, lon: -117.242926 }, { lat: 32.883313, lon: -117.242925 }, { lat: 32.883314, lon: -117.242526 }],
    doorPortals: [
      portal('oceanview_terrace', 'east', 'Oceanview Terrace Dining Entrance', [-19.04, 0, -5.86], -1.5708),
      portal('oceanview_terrace', 'bridge', 'Oceanview Terrace from the Footbridge', [20.6, 8.2, -12.23], 2.682),
      { ...portal('oceanview_terrace', 'north_bridge', 'Oceanview Terrace from the Residence Halls', [-17.4, 0, 8.46], -1.5708), floorY: 14.05 },
    ],
    description: 'Marshall College dining hall and ocean-facing terrace.',
  },
  {
    id: 'cog_sci_building',
    name: 'Cognitive Science Building',
    shortName: 'CSB',
    district: 'marshall',
    coord: { lat: 32.880506, lon: -117.239346 },
    width: 66.1,
    depth: 75.7,
    height: 12,
    rotationDeg: -44.3,
    stories: 3,
    style: 'stucco_modern',
    primaryColor: 0xcbbda5,
    accentColor: 0x4e565e,
    glassColor: 0x587a8c,
    osmId: 'way/31818271',
    footprint: [{ lat: 32.880653, lon: -117.23931 }, { lat: 32.880702, lon: -117.239255 }, { lat: 32.880615, lon: -117.239145 }, { lat: 32.880708, lon: -117.239038 }, { lat: 32.880571, lon: -117.238871 }, { lat: 32.880549, lon: -117.238897 }, { lat: 32.880494, lon: -117.238832 }, { lat: 32.880329, lon: -117.239031 }, { lat: 32.880346, lon: -117.239052 }, { lat: 32.880315, lon: -117.239089 }, { lat: 32.880344, lon: -117.239123 }, { lat: 32.880302, lon: -117.239173 }, { lat: 32.880266, lon: -117.239173 }, { lat: 32.880266, lon: -117.239253 }, { lat: 32.880441, lon: -117.239463 }, { lat: 32.880269, lon: -117.239665 }, { lat: 32.880443, lon: -117.239874 }, { lat: 32.880788, lon: -117.23948 }],
    doorPortals: [
      portal('cog_sci_building', 'south', 'Cognitive Science Lobby', [32.62, 0, 13.1], 1.5708),
    ],
    description: 'Home to the world\'s first Department of Cognitive Science.',
  },

  // ======================== SIXTH COLLEGE (NTPLLN) ========================
  {
    id: 'sixth_catalyst',
    name: 'Sixth College Catalyst Hall',
    shortName: 'Catalyst',
    district: 'sixth',
    coord: { lat: 32.880725, lon: -117.241814 },
    width: 83.5,
    depth: 42.6,
    height: 6.096,
    rotationDeg: 0.5,
    stories: 2,
    style: 'residential_tower',
    primaryColor: 0xe4d8c2,
    accentColor: 0x00859b,
    glassColor: 0x6c9cb0,
    osmId: 'way/893580776',
    ...pilotFootprint('catalyst'),
    upperVolume: { footprint: catalystTowerFootprint, height: 33.528, stories: 11 },
    omitGenericRoofEquipment: true,
    windowBayWidth: 3.1,
    facadeTexture: 'catalystPanels',
    doorPortals: [
      portal('sixth_catalyst', 'east', 'Catalyst Hall Lobby', [23, 0, -24], 3.1416),
    ],
    description: 'Concrete and wood-panel residential hall in the NTPLLN neighborhood.',
  },
  {
    id: 'sixth_kaleidoscope',
    name: 'Sixth College Kaleidoscope Hall',
    shortName: 'Kaleidoscope',
    district: 'sixth',
    coord: { lat: 32.880683, lon: -117.243039 },
    width: 55.3,
    depth: 86,
    height: 30,
    rotationDeg: -89.3,
    stories: 9,
    style: 'residential_tower',
    primaryColor: 0xd2b38c,
    accentColor: 0x00859b,
    glassColor: 0x6c9cb0,
    osmId: 'way/893580774',
    footprint: [{ lat: 32.880874, lon: -117.243475 }, { lat: 32.880882, lon: -117.242577 }, { lat: 32.880453, lon: -117.24257 }, { lat: 32.880457, lon: -117.242771 }, { lat: 32.880673, lon: -117.242775 }, { lat: 32.880671, lon: -117.242921 }, { lat: 32.880523, lon: -117.242919 }, { lat: 32.880516, lon: -117.243103 }, { lat: 32.880669, lon: -117.243106 }, { lat: 32.880664, lon: -117.243137 }, { lat: 32.880622, lon: -117.243258 }, { lat: 32.880382, lon: -117.243255 }, { lat: 32.880376, lon: -117.24346 }, { lat: 32.880659, lon: -117.243463 }, { lat: 32.880725, lon: -117.243495 }, { lat: 32.880734, lon: -117.243469 }],
    doorPortals: [
      portal('sixth_kaleidoscope', 'east', 'Kaleidoscope Dining & Lobby', [-23.48, 0, 12.43], -1.5708),
    ],
    description: 'Nine-story Sixth College tower above Craft Center & dining halls.',
  },
  {
    id: 'sixth_mosaic',
    name: 'Sixth College Mosaic Hall',
    shortName: 'Mosaic',
    district: 'sixth',
    coord: { lat: 32.879958, lon: -117.241919 },
    width: 54.4,
    depth: 67.3,
    height: 21,
    rotationDeg: 89.7,
    stories: 6,
    style: 'glass_tech',
    primaryColor: 0xd6cfc3,
    accentColor: 0x00859b,
    glassColor: 0x6696a8,
    osmId: 'way/911401513',
    footprint: [{ lat: 32.879732, lon: -117.241596 }, { lat: 32.879734, lon: -117.242258 }, { lat: 32.880225, lon: -117.242267 }, { lat: 32.88017, lon: -117.241879 }, { lat: 32.880185, lon: -117.241877 }, { lat: 32.880127, lon: -117.241548 }, { lat: 32.87976, lon: -117.24155 }, { lat: 32.879761, lon: -117.241595 }],
    doorPortals: [
      portal('sixth_mosaic', 'west', 'Mosaic Lecture & Commons', [-26.75, 0, 0.96], -1.5708),
    ],
    description: 'Academic classrooms, Ridge Walk plaza, and Sixth College commons.',
  },
  {
    id: 'sixth_tapestry',
    name: 'Sixth College Tapestry Hall',
    shortName: 'Tapestry',
    district: 'sixth',
    coord: { lat: 32.879926, lon: -117.243049 },
    width: 47.4,
    depth: 84.6,
    height: 33,
    rotationDeg: -89.4,
    stories: 10,
    style: 'residential_tower',
    primaryColor: 0xcfa87e,
    accentColor: 0x00859b,
    glassColor: 0x6c9cb0,
    osmId: 'way/893580775',
    footprint: [{ lat: 32.879903, lon: -117.242603 }, { lat: 32.879867, lon: -117.242587 }, { lat: 32.879863, lon: -117.242601 }, { lat: 32.879748, lon: -117.242599 }, { lat: 32.879746, lon: -117.242805 }, { lat: 32.879761, lon: -117.242806 }, { lat: 32.87976, lon: -117.242917 }, { lat: 32.879753, lon: -117.242954 }, { lat: 32.879746, lon: -117.242954 }, { lat: 32.87974, lon: -117.243491 }, { lat: 32.880167, lon: -117.243496 }, { lat: 32.880168, lon: -117.243291 }, { lat: 32.879935, lon: -117.243289 }, { lat: 32.879936, lon: -117.243143 }, { lat: 32.880098, lon: -117.243144 }, { lat: 32.880099, lon: -117.24296 }, { lat: 32.879937, lon: -117.242958 }, { lat: 32.879989, lon: -117.242806 }, { lat: 32.880161, lon: -117.242809 }, { lat: 32.880163, lon: -117.242604 }],
    doorPortals: [
      portal('sixth_tapestry', 'south', 'Tapestry Hall Main Entrance', [13.1, 0, 43.33], 0),
    ],
    description: 'Ten-story centerpiece tower of Sixth College with Pacific Ocean views.',
  },

  // ======================== ERC, SEVENTH, RADY & RIMAC ========================
  {
    id: 'rimac_arena',
    name: 'RIMAC Arena (LionTree Arena)',
    shortName: 'RIMAC',
    district: 'seventh',
    coord: { lat: 32.8853, lon: -117.2392 },
    width: 95,
    depth: 72,
    height: 22,
    rotationDeg: 0,
    stories: 3,
    style: 'athletic_metal',
    primaryColor: 0xbec5cc,
    accentColor: 0x182b49,
    glassColor: 0x5c85a3,
    landmarkKind: 'rimac',
    doorPortals: [
      { ...portal('rimac_arena', 'south_concourse', 'LionTree Arena', [0, 0, 36.5], 0), interiorSceneId: 'liontree_arena', status: 'ready' },
      // Whichever door they come in by, people walk through to the concourse, and leave by the same door.
      { ...portal('rimac_arena', 'west_fitness', 'West lobby', [-48, 0, 0], -Math.PI / 2), interiorSceneId: 'liontree_arena', status: 'ready' },
      { ...portal('rimac_arena', 'north_access', 'North doors', [0, 0, -36.5], Math.PI), interiorSceneId: 'liontree_arena', status: 'ready' },
    ],
    description: 'Triton athletics arena, recreation center, and Ridge Walk northern terminus.',
  },
  {
    id: 'hopkins_parking',
    name: 'Hopkins Parking Structure',
    shortName: 'Hopkins',
    district: 'seventh',
    coord: { lat: 32.883804, lon: -117.239359 },
    width: 103.5,
    depth: 60.8,
    height: 20,
    rotationDeg: 0.5,
    stories: 6,
    style: 'brutalist',
    primaryColor: 0xa8a59e,
    accentColor: 0x464a4e,
    osmId: 'way/39623389',
    footprint: [{ lat: 32.884058, lon: -117.239916 }, { lat: 32.884066, lon: -117.238808 }, { lat: 32.883565, lon: -117.238803 }, { lat: 32.883564, lon: -117.238906 }, { lat: 32.883517, lon: -117.238906 }, { lat: 32.883517, lon: -117.238956 }, { lat: 32.883568, lon: -117.238957 }, { lat: 32.883568, lon: -117.238975 }, { lat: 32.883549, lon: -117.238975 }, { lat: 32.883542, lon: -117.23991 }],
    doorPortals: [
      portal('hopkins_parking', 'west_stair', 'Hopkins Structure West Stairwell', [20.69, 0, -30.41], 3.1416),
    ],
    description: 'Multi-level concrete parking structure south of RIMAC Arena.',
  },
  {
    id: 'rady_otterson',
    name: 'Rady School of Management (Otterson Hall)',
    shortName: 'Rady School',
    district: 'seventh',
    coord: { lat: 32.886927, lon: -117.240994 },
    width: 40,
    depth: 32.8,
    height: 18,
    rotationDeg: -89.7,
    stories: 4,
    style: 'glass_tech',
    primaryColor: 0xd6cab6,
    accentColor: 0x47423c,
    glassColor: 0x618ca3,
    osmId: 'relation/15054706',
    footprint: [{ lat: 32.886958, lon: -117.241192 }, { lat: 32.887066, lon: -117.241193 }, { lat: 32.887066, lon: -117.241145 }, { lat: 32.88709, lon: -117.241145 }, { lat: 32.887091, lon: -117.240842 }, { lat: 32.886732, lon: -117.24084 }, { lat: 32.886732, lon: -117.24095 }, { lat: 32.886792, lon: -117.240951 }, { lat: 32.886792, lon: -117.241036 }, { lat: 32.88673, lon: -117.241035 }, { lat: 32.886731, lon: -117.241122 }, { lat: 32.886952, lon: -117.241119 }, { lat: 32.886958, lon: -117.241123 }],
    doorPortals: [
      portal('rady_otterson', 'east', 'Rady Otterson Hall Courtyard', [-19.93, 0, -4.46], -1.5708),
    ],
    description: 'Graduate school of management overlooking North Torrey Pines Road.',
  },
  {
    id: 'seventh_tower',
    name: 'Seventh College East Tower',
    shortName: 'Seventh Tower',
    district: 'seventh',
    coord: { lat: 32.8863, lon: -117.2415 },
    width: 42,
    depth: 38,
    height: 48,
    rotationDeg: 0,
    stories: 15,
    style: 'residential_tower',
    primaryColor: 0xd8cdb9,
    accentColor: 0x2d6488,
    glassColor: 0x6891a8,
    doorPortals: [
      portal('seventh_tower', 'south', 'Seventh East Tower Lobby', [0, 0, -20.8], 3.1416),
    ],
    description: 'Fifteen-story residential high-rise in Seventh College.',
  },
  {
    id: 'erc_great_hall',
    name: 'ERC Great Hall & Asante',
    shortName: 'ERC Great Hall',
    district: 'erc',
    coord: { lat: 32.883924, lon: -117.241939 },
    width: 25.3,
    depth: 40.4,
    height: 14,
    rotationDeg: -76.4,
    stories: 3,
    style: 'stucco_modern',
    primaryColor: 0xd4a679,
    accentColor: 0x9e4b30,
    glassColor: 0x5c7f91,
    osmId: 'way/31842034',
    footprint: [{ lat: 32.883883, lon: -117.242191 }, { lat: 32.883918, lon: -117.242159 }, { lat: 32.883958, lon: -117.242111 }, { lat: 32.883992, lon: -117.242046 }, { lat: 32.884022, lon: -117.24196 }, { lat: 32.884058, lon: -117.241798 }, { lat: 32.883837, lon: -117.241732 }, { lat: 32.883833, lon: -117.242111 }],
    doorPortals: [
      portal('erc_great_hall', 'east', 'ERC Great Hall Plaza', [-13.03, 0, -10.46], -1.5708),
    ],
    description: 'Warm terracotta civic hall and Cafe Ventanas plaza in Eleanor Roosevelt College.',
  },
  {
    id: 'erc_earth_hall',
    name: 'ERC Earth & North America Halls',
    shortName: 'ERC Res',
    district: 'erc',
    coord: { lat: 32.884922, lon: -117.242829 },
    width: 19,
    depth: 71.1,
    height: 22,
    rotationDeg: 9.1,
    stories: 6,
    style: 'residential_tower',
    primaryColor: 0xd1b38a,
    accentColor: 0x964c34,
    glassColor: 0x5c7e8f,
    osmId: 'way/31807920',
    footprint: [{ lat: 32.88518, lon: -117.242798 }, { lat: 32.88518, lon: -117.242775 }, { lat: 32.885071, lon: -117.242764 }, { lat: 32.88507, lon: -117.242786 }, { lat: 32.884982, lon: -117.242775 }, { lat: 32.884982, lon: -117.242755 }, { lat: 32.884877, lon: -117.24273 }, { lat: 32.884871, lon: -117.242753 }, { lat: 32.884785, lon: -117.24273 }, { lat: 32.884788, lon: -117.242711 }, { lat: 32.884687, lon: -117.24268 }, { lat: 32.884681, lon: -117.242706 }, { lat: 32.884635, lon: -117.242688 }, { lat: 32.884595, lon: -117.242842 }, { lat: 32.884649, lon: -117.242862 }, { lat: 32.884653, lon: -117.242844 }, { lat: 32.884759, lon: -117.242878 }, { lat: 32.884757, lon: -117.242893 }, { lat: 32.884849, lon: -117.242917 }, { lat: 32.884852, lon: -117.2429 }, { lat: 32.884961, lon: -117.242921 }, { lat: 32.884959, lon: -117.242933 }, { lat: 32.885064, lon: -117.242949 }, { lat: 32.885065, lon: -117.242935 }, { lat: 32.885172, lon: -117.242947 }, { lat: 32.885172, lon: -117.242961 }, { lat: 32.885228, lon: -117.242963 }, { lat: 32.885232, lon: -117.242801 }],
    doorPortals: [
      portal('erc_earth_hall', 'south', 'ERC Residence Courtyard', [11.11, 0, -24.82], 1.5708),
    ],
    description: 'Residential towers in Eleanor Roosevelt College.',
  },

  // ======================== REVELLE, EIGHTH & PEPPER CANYON ========================
  {
    id: 'york_hall',
    name: 'York Hall',
    shortName: 'York Hall',
    district: 'revelle',
    coord: { lat: 32.874531, lon: -117.239976 },
    width: 61,
    depth: 96,
    height: 17.1,
    rotationDeg: 0,
    stories: 4,
    style: 'midcentury_modern',
    primaryColor: 0xd9d1c3,
    accentColor: 0x3e5d75,
    glassColor: 0x5d8299,
    landmarkKind: 'york_arcade',
    doorPortals: [
      portal('york_hall', 'south_arcade', 'York Hall Midcentury Arcade', [-31.2, 0, 12], -Math.PI / 2),
    ],
    description: 'Historic midcentury Revelle College chemistry & biology hall with iconic colonnade.',
  },
  {
    id: 'galbraith_hall',
    name: 'Galbraith Hall',
    shortName: 'Galbraith',
    district: 'revelle',
    coord: { lat: 32.873838, lon: -117.240949 },
    width: 62,
    depth: 62,
    height: 12.8,
    rotationDeg: 0,
    stories: 3,
    style: 'midcentury_modern',
    primaryColor: 0xdcd4c6,
    accentColor: 0x8f7444,
    glassColor: 0x628699,
    landmarkKind: 'galbraith',
    doorPortals: [
      portal('galbraith_hall', 'north_plaza', 'Galbraith Hall Revelle Plaza Entrance', [0, 0, -32.0], Math.PI),
    ],
    description: 'Midcentury humanities & theatre hall anchoring the south side of Revelle Plaza.',
  },
  {
    id: 'urey_hall',
    name: 'Urey Hall',
    shortName: 'Urey Hall',
    district: 'revelle',
    coord: { lat: 32.875454, lon: -117.24125 },
    width: 63.3,
    depth: 79.6,
    height: 26,
    rotationDeg: -89.9,
    stories: 7,
    style: 'midcentury_modern',
    primaryColor: 0xc9c2b4,
    accentColor: 0x4d565e,
    glassColor: 0x547688,
    osmId: 'way/31818876',
    footprint: [{ lat: 32.875715, lon: -117.241009 }, { lat: 32.875679, lon: -117.241006 }, { lat: 32.875682, lon: -117.240901 }, { lat: 32.875549, lon: -117.240901 }, { lat: 32.87555, lon: -117.240979 }, { lat: 32.875448, lon: -117.240977 }, { lat: 32.875447, lon: -117.240954 }, { lat: 32.875473, lon: -117.240926 }, { lat: 32.875475, lon: -117.240904 }, { lat: 32.875144, lon: -117.240906 }, { lat: 32.875144, lon: -117.241243 }, { lat: 32.875212, lon: -117.241169 }, { lat: 32.875215, lon: -117.24155 }, { lat: 32.875343, lon: -117.241549 }, { lat: 32.875341, lon: -117.241452 }, { lat: 32.875397, lon: -117.241453 }, { lat: 32.875397, lon: -117.241539 }, { lat: 32.875442, lon: -117.241538 }, { lat: 32.875442, lon: -117.241637 }, { lat: 32.875548, lon: -117.241637 }, { lat: 32.875548, lon: -117.241753 }, { lat: 32.875599, lon: -117.241751 }, { lat: 32.875599, lon: -117.241638 }, { lat: 32.875671, lon: -117.241638 }, { lat: 32.875673, lon: -117.241612 }, { lat: 32.87571, lon: -117.241612 }],
    doorPortals: [
      portal('urey_hall', 'south', 'Urey Hall Chemistry Entrance', [36.24, 0, -4.78], 1.5708),
    ],
    description: 'Seven-story original UC San Diego science tower on Revelle Plaza.',
  },
  {
    id: 'gilman_parking',
    name: 'Gilman Parking Structure',
    shortName: 'Gilman Parking',
    district: 'revelle',
    coord: { lat: 32.877584, lon: -117.233683 },
    width: 62.2,
    depth: 87.1,
    height: 19,
    rotationDeg: 9.9,
    stories: 6,
    style: 'brutalist',
    primaryColor: 0xb2ada4,
    accentColor: 0x4a4f54,
    osmId: 'way/38019912',
    footprint: [{ lat: 32.877915, lon: -117.234052 }, { lat: 32.877983, lon: -117.233588 }, { lat: 32.877944, lon: -117.23358 }, { lat: 32.877965, lon: -117.233441 }, { lat: 32.877267, lon: -117.233295 }, { lat: 32.877257, lon: -117.233357 }, { lat: 32.877222, lon: -117.233349 }, { lat: 32.877193, lon: -117.233548 }, { lat: 32.877244, lon: -117.233902 }, { lat: 32.877285, lon: -117.23391 }, { lat: 32.87728, lon: -117.233949 }, { lat: 32.877463, lon: -117.233983 }, { lat: 32.877459, lon: -117.23401 }, { lat: 32.877791, lon: -117.234071 }, { lat: 32.877796, lon: -117.234028 }],
    doorPortals: [
      portal('gilman_parking', 'west', 'Gilman Parking West Elevator Core', [-28.64, 0, 30.33], -0.1728),
    ],
    description: 'Major campus parking structure between Revelle College and Gilman Drive.',
  },
  {
    id: 'eighth_theatre_tower',
    name: 'Sankofa (Eighth College Tower)',
    shortName: 'Sankofa',
    district: 'eighth',
    coord: { lat: 32.872630, lon: -117.241950 },
    width: 88,
    depth: 59,
    height: 67,
    rotationDeg: 0,
    stories: 21,
    style: 'residential_tower',
    primaryColor: 0x99938a,
    accentColor: 0xc9582a,
    glassColor: 0x6b97a8,
    doorPortals: [
      portal('eighth_theatre_tower', 'north', 'Eighth College Main Lobby', [0, 0, 19.8], 0),
    ],
    description: 'Twenty-one-storey residential tower in Eighth College, across Scholars Drive from La Jolla Playhouse.',
  },
  {
    id: 'epstein_amphitheater',
    name: 'Epstein Family Amphitheater',
    shortName: 'Amphitheater',
    district: 'pepper_canyon',
    coord: { lat: 32.878881, lon: -117.233267 },
    width: 60,
    depth: 58,
    height: 14,
    rotationDeg: 18,
    stories: 2,
    style: 'brutalist',
    primaryColor: 0xc0b49c,
    accentColor: 0x3c4045,
    glassColor: 0x608294,
    landmarkKind: 'epstein_amphitheater',
    doorPortals: [
      portal('epstein_amphitheater', 'east_stage', 'Epstein Amphitheater Box Office', [51.36, 0, -8.23], 1.2566),
    ],
    description: 'Open-air concert venue in Pepper Canyon, with terraced seating around a translucent shell beside the Blue Line Trolley.',
  },
  {
    id: 'trolley_station',
    name: 'UC San Diego Central Campus Trolley Station',
    shortName: 'Trolley Station',
    district: 'pepper_canyon',
    coord: CENTRAL_CAMPUS_STATION.coord,
    width: 24,
    depth: 86,
    height: 11,
    rotationDeg: CENTRAL_CAMPUS_STATION.rotationDeg,
    stories: 2,
    style: 'glass_tech',
    primaryColor: 0xb8bec2,
    accentColor: 0x0066b2,
    glassColor: 0x76a3bd,
    landmarkKind: 'trolley_station',
    doorPortals: [
      portal('trolley_station', 'north_platform', 'Blue Line Platform Stairs (SY-bound)', [-5.5, 0, -46], Math.PI),
    ],
    description: 'Elevated MTS Blue Line Light Rail station serving Pepper Canyon and Central Campus.',
  },
  ...TROLLEY_STATIONS.filter(({ id }) => id !== CENTRAL_CAMPUS_STATION.id).map(({ id, name, coord, rotationDeg }): BuildingSpec => ({
    id, name: `${name} Trolley Station`, shortName: `${name.replace('UC San Diego ', '')} Station`, district: 'east_campus', coord,
    width: 24, depth: 86, height: 11, rotationDeg, stories: 2, style: 'glass_tech', primaryColor: 0xb8bec2, accentColor: 0x0066b2, glassColor: 0x76a3bd,
    landmarkKind: 'trolley_station', doorPortals: [], description: 'Elevated station on the UC San Diego Blue Line.',
  })),

  // ======================== SCRIPPS INSTITUTION OF OCEANOGRAPHY ========================
  {
    id: 'scripps_pier',
    name: 'Ellen Browning Scripps Memorial Pier',
    shortName: 'Scripps Pier',
    district: 'sio',
    coord: { lat: 32.866615, lon: -117.255752 },
    width: 330,
    depth: 6.8,
    height: 7,
    rotationDeg: -18.75,
    stories: 1,
    style: 'coastal_wood',
    primaryColor: 0xb8aa94,
    accentColor: 0x2c5c70,
    landmarkKind: 'scripps_pier',
    doorPortals: [
      portal('scripps_pier', 'east_gate', 'Scripps Pier Shore Gate', [163.6, 0, 0], Math.PI / 2),
    ],
    description: 'Iconic 330-meter research pier extending directly out over the Pacific Ocean at SIO.',
  },
  {
    id: 'sio_hubbs_hall',
    name: 'Hubbs Hall (Scripps Oceanography)',
    shortName: 'Hubbs Hall',
    district: 'sio',
    coord: { lat: 32.867459, lon: -117.253422 },
    width: 33.5,
    depth: 62.9,
    height: 14,
    rotationDeg: 0.2,
    stories: 3,
    style: 'coastal_wood',
    primaryColor: 0x9e7154,
    accentColor: 0x446873,
    glassColor: 0x6a96a8,
    osmId: 'way/31816189',
    footprint: [{ lat: 32.867175, lon: -117.253601 }, { lat: 32.867659, lon: -117.253602 }, { lat: 32.867742, lon: -117.253602 }, { lat: 32.867743, lon: -117.253244 }, { lat: 32.867734, lon: -117.253244 }, { lat: 32.867176, lon: -117.253243 }, { lat: 32.867176, lon: -117.25327 }],
    doorPortals: [
      portal('sio_hubbs_hall', 'west_ocean', 'Hubbs Hall Marine Biology Entrance', [-18.57, 0, -12.58], -1.5708),
    ],
    description: 'Oceanfront marine biology research building overlooking Scripps Pier and La Jolla Shores.',
  },
  ...OSM_BUILDINGS.filter(({ id }) => !SEVENTH_SUPERSEDED.has(id) && id !== SANKOFA_OUTLINE).map(withMuirDoors).map(withPepperCanyonDoors),
  ...generatedBuildingSpecs,
  ...NORTH_BUILDINGS,
];

export const BUILDINGS: BuildingSpec[] = BASE_BUILDINGS
  .map(updateWarrenResearchBuilding)
  .map(applyNorthCampusSurvey)
  .map(updateSeventhBuilding)
  .map(updateMarshallBuilding)
  .map(updateRevelleBuilding)
  .map(applyTritonCenterSurvey)
  .map(placeScrippsEntrance)
  .map(withCentralDoors)
  .map(withEastSideSurvey)
  .map(withHealthSurvey)
  .map(withNorthSurvey)
  .map(withTheatreSurvey)
  .map(withWestMesaDoors)
  .map(withWarrenHousingDoors);

const SIXTH_UNMODELLED_UPPER_STAIRS = new Set([
  'osm_steps_987878128', 'osm_steps_987878130', 'osm_steps_1164023397',
  'osm_steps_1164023346', 'osm_steps_1164023348',
]);

/** Mapped steps, and one walk, that the drawn buildings and terraces cover. Only scraps of treads stuck out of their walls. */
const OVERBUILT_STAIRS = new Set([
  'osm_steps_139958505', // terrace of the Student Center
  'osm_steps_769202620', // corner of Atkinson Hall
  'osm_steps_1036975551', 'osm_steps_1036975564', // terraces of Price Center East
  'osm_steps_1069084349', // wall of the Computer Science and Engineering Building
  'osm_steps_1122512059', // corner of Asante Hall
  'osm_steps_1126381483', // ramp of the Conrad Prebys Music Center
  'osm_steps_1125443380', 'osm_footway_1125443381', // terrace of the RIMAC Annex, which has this stair itself
]);

/** Walks and stairs of the Ridge Walk North site that OpenStreetMap has gained since the snapshot (trace/site/build_walks.py). */
const MARSHALL_SITE_PATHS: PathSpec[] = marshallWalks.map(({ id, width, points, onPaving, stairs, steps }: {
  id: string; width: number; points: number[][]; onPaving?: boolean; stairs?: boolean; steps?: number }): PathSpec => ({
  id, name: id.replaceAll('_', ' '), surface: 'concrete', widthMeters: width, points: points.map(([x, z]) => worldToGeo(x, z)),
  ...(onPaving ? { onPaving } : {}), ...(stairs ? { stairs, stepCount: steps } : {}),
}));
/** First sketches of that site in the snapshot, since redrawn as built. */
// The stairs south of Solis Hall are part of the building.
const MARSHALL_REMAPPED = new Set(['osm_steps_614396150', 'osm_pedestrian_1511793948', 'osm_pedestrian_1511793952', 'osm_footway_1511793949',
  'osm_footway_1511793951', 'osm_steps_1511793947', 'osm_footway_566764797']);
const MARSHALL_REPLACED_STAIR_IDS = new Set(
  (marshallStairData.flights as Array<{ osmPath?: string }>).flatMap((flight) => (flight.osmPath ? [flight.osmPath] : [])),
);

// OSM footways and steps that start or end on top of an authored Geisel walk or stair. That
// vertex moves to the edge of the walk they join so the two ribbons do not overlap and flicker.
const GEISEL_OSM_PATH_ENDS: Record<string, [number, number]> = {
  osm_footway_1052752537: [-42.85, 48.86], // meets osm_footway_39159745
};
const GEISEL_OSM_PATH_STARTS: Record<string, [number, number]> = {
  osm_footway_1052752537: [-3, 70.75], // west Library Walk stair head
  osm_footway_154262342: [17.9, 67.1], // east garden walk
  osm_steps_1125963681: [40.81, 66.4], // north edge of osm_footway_154262342
  osm_footway_560422833: [-49.8, 8.45], // across the west berm walk
  osm_footway_560422834: [-46.5, 18.5], // end of the west berm walk
  osm_steps_154262341: [81.75, -40.15], // south edge of osm_cycleway_120370094
};

const RAW_PATHS: PathSpec[] = [
  // ======================== MAJOR ROADS (ASPHALT) ========================
  {
    id: 'north_torrey_pines_rd',
    name: 'North Torrey Pines Road',
    surface: 'asphalt',
    widthMeters: 22,
    points: TORREY_PINES_ROAD,
  },
  {
    id: 'la_jolla_shores_dr',
    name: 'La Jolla Shores Drive',
    surface: 'asphalt',
    widthMeters: 11.5,
    // OpenStreetMap centreline, North Torrey Pines Road to El Paseo Grande.
    points: [
      { lat: 32.8756389, lon: -117.243601 }, { lat: 32.8755491, lon: -117.2437472 }, { lat: 32.8754917, lon: -117.2438388 },
      { lat: 32.8754705, lon: -117.2438687 }, { lat: 32.8753486, lon: -117.2440411 }, { lat: 32.8753193, lon: -117.2440728 },
      { lat: 32.8752089, lon: -117.2441924 }, { lat: 32.875186, lon: -117.2442173 }, { lat: 32.8750277, lon: -117.2443749 },
      { lat: 32.8749686, lon: -117.2444328 }, { lat: 32.8748444, lon: -117.2445268 }, { lat: 32.8746638, lon: -117.2446556 },
      { lat: 32.8744087, lon: -117.244787 }, { lat: 32.8742449, lon: -117.2448468 }, { lat: 32.8741517, lon: -117.2448727 },
      { lat: 32.8739652, lon: -117.2449191 }, { lat: 32.8732292, lon: -117.2451425 }, { lat: 32.8725154, lon: -117.2454213 },
      { lat: 32.8722655, lon: -117.2455189 }, { lat: 32.8720481, lon: -117.2456273 }, { lat: 32.871887, lon: -117.245739 },
      { lat: 32.8718249, lon: -117.2457923 }, { lat: 32.8717259, lon: -117.2459561 }, { lat: 32.8716239, lon: -117.246188 },
      { lat: 32.8715854, lon: -117.24634 }, { lat: 32.8715761, lon: -117.2464972 }, { lat: 32.8715645, lon: -117.2466917 },
      { lat: 32.8715295, lon: -117.2469344 }, { lat: 32.8714791, lon: -117.2471206 }, { lat: 32.8714038, lon: -117.247318 },
      { lat: 32.8713645, lon: -117.247406 }, { lat: 32.871295, lon: -117.2475153 }, { lat: 32.8712164, lon: -117.2476321 },
      { lat: 32.8711188, lon: -117.2477385 }, { lat: 32.8709858, lon: -117.2478516 }, { lat: 32.8707906, lon: -117.2479734 },
      { lat: 32.8694873, lon: -117.2484701 }, { lat: 32.8693925, lon: -117.2485169 }, { lat: 32.8693012, lon: -117.2485988 },
      { lat: 32.869229, lon: -117.2486917 }, { lat: 32.8691746, lon: -117.2487951 }, { lat: 32.8691416, lon: -117.248904 },
      { lat: 32.8691288, lon: -117.2489795 }, { lat: 32.8691225, lon: -117.2490768 }, { lat: 32.869132, lon: -117.2491847 },
      { lat: 32.8691616, lon: -117.2492991 }, { lat: 32.8692161, lon: -117.2494295 }, { lat: 32.8692875, lon: -117.2495317 },
      { lat: 32.8693728, lon: -117.2496078 }, { lat: 32.8694678, lon: -117.2496598 }, { lat: 32.8699891, lon: -117.2498322 },
      { lat: 32.8700971, lon: -117.2498815 }, { lat: 32.8701954, lon: -117.2499367 }, { lat: 32.8708477, lon: -117.2504025 },
      { lat: 32.870966, lon: -117.2505397 }, { lat: 32.8710222, lon: -117.2506507 }, { lat: 32.8710609, lon: -117.2507874 },
      { lat: 32.8710721, lon: -117.250955 }, { lat: 32.8710492, lon: -117.2510905 }, { lat: 32.8710104, lon: -117.2512002 },
      { lat: 32.8709422, lon: -117.2513184 }, { lat: 32.8708381, lon: -117.2514162 }, { lat: 32.8707802, lon: -117.2514625 },
      { lat: 32.8707258, lon: -117.2514886 }, { lat: 32.8706196, lon: -117.2515235 }, { lat: 32.8703196, lon: -117.2515591 },
      { lat: 32.8702322, lon: -117.2515699 }, { lat: 32.8700099, lon: -117.2515972 }, { lat: 32.8696189, lon: -117.2516431 },
      { lat: 32.8691352, lon: -117.2516983 }, { lat: 32.8689252, lon: -117.251731 }, { lat: 32.8682384, lon: -117.2519011 },
      { lat: 32.8680094, lon: -117.2519578 }, { lat: 32.867934, lon: -117.2519741 }, { lat: 32.8677059, lon: -117.2520288 },
      { lat: 32.8666323, lon: -117.2522861 }, { lat: 32.8663743, lon: -117.2523109 }, { lat: 32.8661313, lon: -117.2523006 },
      { lat: 32.8658244, lon: -117.2522713 }, { lat: 32.8656567, lon: -117.2522557 }, { lat: 32.8653045, lon: -117.2522399 },
      { lat: 32.8650403, lon: -117.2522371 }, { lat: 32.8648967, lon: -117.252255 }, { lat: 32.8646272, lon: -117.2523216 },
      { lat: 32.8644562, lon: -117.2523986 }, { lat: 32.8642533, lon: -117.2525334 }, { lat: 32.8642004, lon: -117.2525745 },
      { lat: 32.8638286, lon: -117.2528636 }, { lat: 32.8635249, lon: -117.2531055 }, { lat: 32.8634234, lon: -117.2531708 },
    ],
  },
  {
    id: 'gilman_drive',
    name: 'Gilman Drive',
    surface: 'asphalt',
    widthMeters: 10,
    points: [
      { lat: 32.8760091, lon: -117.2392115 },
      { lat: 32.8760722, lon: -117.239203 },
      { lat: 32.8762117, lon: -117.2391736 },
      { lat: 32.8763423, lon: -117.2391327 },
      { lat: 32.8764575, lon: -117.2390802 },
      { lat: 32.8765952, lon: -117.2389719 },
      { lat: 32.8767117, lon: -117.2388558 },
      { lat: 32.8768007, lon: -117.2387458 },
      { lat: 32.8768886, lon: -117.238605 },
      { lat: 32.876958, lon: -117.2384618 },
      { lat: 32.877001, lon: -117.2383511 },
      { lat: 32.8770235, lon: -117.2382798 },
      { lat: 32.8770331, lon: -117.2382449 },
      { lat: 32.8770691, lon: -117.2381112 },
      { lat: 32.8770924, lon: -117.2379479 },
      { lat: 32.8770993, lon: -117.2378525 },
      { lat: 32.8771051, lon: -117.2375314 },
      { lat: 32.8771064, lon: -117.2374347 },
      { lat: 32.8771088, lon: -117.2369585 },
      { lat: 32.8771091, lon: -117.236918 },
      { lat: 32.8771104, lon: -117.2367475 },
      { lat: 32.8771119, lon: -117.236495 },
      { lat: 32.8771086, lon: -117.2361664 },
      { lat: 32.8771085, lon: -117.2360506 },
      { lat: 32.8771084, lon: -117.2359396 },
      { lat: 32.8771093, lon: -117.2359141 },
      { lat: 32.8771095, lon: -117.2359037 },
      { lat: 32.8771149, lon: -117.2356556 },
      { lat: 32.8771142, lon: -117.235031 },
      { lat: 32.8771078, lon: -117.2347351 },
      { lat: 32.8770974, lon: -117.2345103 },
      { lat: 32.8770872, lon: -117.23435 },
      { lat: 32.8770694, lon: -117.2341681 },
      { lat: 32.8770568, lon: -117.2340513 },
      { lat: 32.877044, lon: -117.233955 },
      { lat: 32.877039, lon: -117.2339213 },
      { lat: 32.8770097, lon: -117.233727 },
      { lat: 32.8769737, lon: -117.233493 },
      { lat: 32.8769557, lon: -117.2333911 },
      { lat: 32.8769391, lon: -117.2333024 },
      { lat: 32.8769328, lon: -117.2332692 },
      { lat: 32.8768122, lon: -117.2327437 },
    ],
  },
  {
    id: 'villa_la_jolla_dr',
    name: 'Villa La Jolla Drive',
    surface: 'asphalt',
    widthMeters: 14,
    points: [
      { lat: 32.8708, lon: -117.2352 },
      { lat: 32.8742, lon: -117.2356 },
      { lat: 32.8768, lon: -117.2358 },
      { lat: 32.879, lon: -117.2358 },
    ],
  },
  {
    id: 'voigt_drive',
    name: 'Voigt Drive',
    surface: 'asphalt',
    widthMeters: 13,
    points: VOIGT_DRIVE,
  },
  {
    id: 'scholars_drive_north',
    name: 'Scholars Drive North',
    surface: 'asphalt',
    widthMeters: 12,
    points: SCHOLARS_NORTH,
  },
  {
    id: 'scholars_drive_south',
    name: 'Scholars Drive South',
    surface: 'asphalt',
    widthMeters: 12,
    points: SCHOLARS_SOUTH,
  },
  {
    id: 'matthews_lane',
    name: 'Matthews Lane',
    surface: 'asphalt',
    widthMeters: 7,
    points: [
      { lat: 32.8801554, lon: -117.2356914 },
      { lat: 32.8801481, lon: -117.2356517 },
      { lat: 32.8801461, lon: -117.235607 },
      { lat: 32.8801464, lon: -117.235529 },
      { lat: 32.880146, lon: -117.2353483 },
      { lat: 32.8801425, lon: -117.2352469 },
      { lat: 32.8801333, lon: -117.2349819 },
      { lat: 32.8801274, lon: -117.2348122 },
      { lat: 32.8801253, lon: -117.234753 },
      { lat: 32.8801238, lon: -117.2347151 },
      { lat: 32.880093, lon: -117.2339413 },
      { lat: 32.8800858, lon: -117.2336206 },
      { lat: 32.8800883, lon: -117.2335572 },
      { lat: 32.8800991, lon: -117.233503 },
      { lat: 32.880108, lon: -117.2334588 },
      { lat: 32.8801414, lon: -117.2333517 },
      { lat: 32.8801965, lon: -117.2332541 },
      { lat: 32.8802664, lon: -117.2331635 },
      { lat: 32.8803197, lon: -117.2330978 },
      { lat: 32.8803396, lon: -117.2330734 },
      { lat: 32.8803949, lon: -117.2330075 },
    ],
  },

  // ======================== PEDESTRIAN SPINES ========================
  {
    id: 'library_walk',
    name: 'Library Walk',
    surface: 'concrete',
    widthMeters: 9.144, // University Centers Library Walk diagram: 30 ft, excluding the dentils.
    // Centerline pulled 1.10 m west of the OSM way so the 30 ft paver field lands flush on the
    // surveyed class-stone row (libraryWalkStones.json) instead of leaving a dirt strip.
    points: [
      { lat: 32.877152, lon: -117.2375436 },
      { lat: 32.8771623, lon: -117.2375437 },
      { lat: 32.8771913, lon: -117.237544 },
      { lat: 32.8774619, lon: -117.2375472 },
      { lat: 32.8775365, lon: -117.2375481 },
      { lat: 32.8778289, lon: -117.2375515 },
      { lat: 32.8781562, lon: -117.2375553 },
      { lat: 32.8785909, lon: -117.2375603 },
      { lat: 32.8787317, lon: -117.237562 },
      { lat: 32.8787679, lon: -117.2375624 },
      { lat: 32.879042, lon: -117.2375656 },
      { lat: 32.8791074, lon: -117.2375663 },
      { lat: 32.8791656, lon: -117.237567 },
      { lat: 32.879235, lon: -117.2375678 },
      { lat: 32.8793128, lon: -117.2375687 },
      { lat: 32.8799328, lon: -117.237576 },
      { lat: 32.8800158, lon: -117.2375769 },
      { lat: 32.8802319, lon: -117.2375794 },
      { lat: 32.8802458, lon: -117.2375796 },
      { lat: 32.88049, lon: -117.2375818 },
      { lat: 32.88072, lon: -117.2375878 },
      { lat: 32.88085, lon: -117.2375918 },
      worldToGeo(5.7, 30.5),
    ],
  },
  {
    id: 'ridge_walk',
    name: 'Ridge Walk',
    surface: 'ridge_paver',
    widthMeters: 8,
    points: RIDGE_WALK,
  },
  {
    id: 'warren_mall',
    name: 'Warren Mall',
    surface: 'concrete',
    widthMeters: 7.5,
    points: [
      { lat: 32.8812744, lon: -117.2359078 },
      { lat: 32.8812816, lon: -117.235469 },
      { lat: 32.8812849, lon: -117.2351702 },
      { lat: 32.8812874, lon: -117.2349449 },
      { lat: 32.8812914, lon: -117.2346204 },
      { lat: 32.8812932, lon: -117.2341816 },
      { lat: 32.8812936, lon: -117.2340989 },
      { lat: 32.8812928, lon: -117.2338875 },
      { lat: 32.8813231, lon: -117.2338491 },
      { lat: 32.8813202, lon: -117.2338084 },
    ],
  },
  {
    id: 'snake_path',
    name: 'Snake Path',
    surface: 'snake_slate',
    widthMeters: 3.048, // 10 ft, per the Stuart Collection.
    // Warren Mall to the inlaid head on Geisel's east terrace, via the garden loop.
    points: [
      { lat: 32.8812744, lon: -117.2359078 },
      { lat: 32.8813004, lon: -117.2360885 },
      { lat: 32.8813215, lon: -117.2362339 },
      { lat: 32.8813101, lon: -117.23624 },
      { lat: 32.8812984, lon: -117.2362563 },
      { lat: 32.8812929, lon: -117.2362742 },
      { lat: 32.881282, lon: -117.2362835 },
      { lat: 32.8812536, lon: -117.2362851 },
      { lat: 32.8812386, lon: -117.2362894 },
      { lat: 32.8812121, lon: -117.2363019 },
      { lat: 32.8811983, lon: -117.2363035 },
      { lat: 32.8811619, lon: -117.2362965 },
      { lat: 32.8811439, lon: -117.2362961 },
      { lat: 32.8811271, lon: -117.2363039 },
      { lat: 32.8811127, lon: -117.2363173 },
      { lat: 32.8811031, lon: -117.236332 },
      { lat: 32.8810958, lon: -117.2363629 },
      { lat: 32.8810951, lon: -117.2363871 },
      { lat: 32.8811063, lon: -117.2364338 },
      { lat: 32.8811077, lon: -117.2364481 },
      { lat: 32.8811024, lon: -117.2364741 },
      { lat: 32.8811047, lon: -117.2364853 },
      { lat: 32.8811239, lon: -117.236513 },
      { lat: 32.8811606, lon: -117.2365412 },
      { lat: 32.8811769, lon: -117.2365644 },
      { lat: 32.8811826, lon: -117.2365787 },
      { lat: 32.8811838, lon: -117.2365931 },
      { lat: 32.8811779, lon: -117.2366159 },
      { lat: 32.8811695, lon: -117.2366275 },
      { lat: 32.8811569, lon: -117.2366353 },
      { lat: 32.8811321, lon: -117.2366373 },
      { lat: 32.8811191, lon: -117.2366459 },
      { lat: 32.8811001, lon: -117.2366696 },
      { lat: 32.8810917, lon: -117.2366742 },
      { lat: 32.8810583, lon: -117.2366818 },
      { lat: 32.8810425, lon: -117.2366931 },
      { lat: 32.8810297, lon: -117.2367193 },
      { lat: 32.8810257, lon: -117.2367445 },
      { lat: 32.8810309, lon: -117.2367861 },
      { lat: 32.8810369, lon: -117.2367976 },
      { lat: 32.8810467, lon: -117.2368166 },
      { lat: 32.8810616, lon: -117.236829 },
      { lat: 32.8810765, lon: -117.2368351 },
      { lat: 32.8810923, lon: -117.2368353 },
      { lat: 32.8811073, lon: -117.2368296 },
      { lat: 32.8811199, lon: -117.2368185 },
      { lat: 32.881129, lon: -117.2368031 },
      { lat: 32.8811336, lon: -117.2367852 },
      { lat: 32.8811331, lon: -117.2367664 },
      { lat: 32.8811259, lon: -117.2367467 },
      { lat: 32.8811165, lon: -117.2367328 },
      { lat: 32.8811021, lon: -117.2367229 },
      { lat: 32.8810858, lon: -117.2367192 },
      { lat: 32.8810694, lon: -117.2367221 },
      { lat: 32.8810548, lon: -117.2367314 },
      { lat: 32.8810436, lon: -117.236746 },
      { lat: 32.8810371, lon: -117.2367642 },
      { lat: 32.8810309, lon: -117.2367861 },
      { lat: 32.8810291, lon: -117.2368118 },
      { lat: 32.8810309, lon: -117.2368318 },
      { lat: 32.8810379, lon: -117.2368523 },
      { lat: 32.881046, lon: -117.2368767 },
      { lat: 32.8810528, lon: -117.236914 },
      { lat: 32.8810517, lon: -117.2369527 },
      { lat: 32.8810239, lon: -117.2370414 },
    ],
  },
  ...(['west', 'east'] as const).flatMap((side): PathSpec[] => {
    const { foot } = GEISEL_LIBRARY_WALK_STAIRS[side];
    return [
      {
        id: `geisel_garden_walk_${side}`,
        name: 'Geisel Garden Walk',
        surface: 'concrete',
        widthMeters: 2.55,
        points: GEISEL_GARDEN_WALKS[side].map(([x, z]) => worldToGeo(x, z)),
      },
      {
        id: `geisel_stair_approach_${side}`,
        name: 'Geisel Stair Approach',
        surface: 'concrete',
        widthMeters: 2.65,
        // Ends at the edge of Library Walk (x 1.9 to 11.1 here) so the two pavings do not overlap.
        points: [worldToGeo(foot[0], foot[1]), side === 'west' ? worldToGeo(1.2, 86.16) : worldToGeo(11.6, 85.5)],
      },
    ];
  }),
  {
    id: 'geisel_west_berm_walk',
    name: 'Geisel West Garden Walk',
    surface: 'concrete',
    widthMeters: 2.5,
    points: [[-54.5, -36], [-52.3, -26], [-51.8, -16], [-50.6, -8], [-49, -2],
      [-48.85, 0.3], [-48.85, 5.7], [-47.9, 10.5], [-46.1, 15], [-43.2, 18]]
      .map(([x, z]) => worldToGeo(x, z)),
  },
  {
    // The aerial shows a paved walk on the east light-court rim. It carries the canyon stair
    // (osm_steps_154262341) to the east bridge, where the stair previously ended in the bank.
    id: 'geisel_east_rim_walk',
    name: 'Geisel East Court Rim Walk',
    surface: 'concrete',
    widthMeters: 2.4,
    points: [[62.9, -10.1], [62.6, -4], [62, 3], [61.5, 9], [61.3, 14.2]]
      .map(([x, z]) => worldToGeo(x, z)),
  },
  {
    // Guides walkers over the asphalt yard between the shore buildings.
    id: 'scripps_boardwalk',
    name: 'Scripps Coastal Walk',
    surface: 'asphalt_walk',
    widthMeters: 4,
    onPaving: true,
    points: [
      { lat: 32.86671, lon: -117.25347 },
      { lat: 32.86618, lon: -117.25403 },
    ],
  },

  // ======================== BLUE LINE TROLLEY VIADUCT ========================
  {
    id: 'blue_line_trolley',
    name: 'UC San Diego Blue Line Trolley Viaduct',
    surface: 'trolley_track',
    widthMeters: 8,
    isElevatedTrack: true,
    points: BLUE_LINE_LATLON.map(([lat, lon]) => ({ lat, lon })),
  },
  ...NORTH_CAMPUS_SITE_PATHS,
  ...MARSHALL_SITE_PATHS,
  ...OSM_PATHS.filter((p) => p.id !== 'osm_snake_path_830832357' &&
    // The authored Library Walk flights and east forum stair already cover these runs.
    p.id !== 'osm_steps_1046306427' && p.id !== 'osm_steps_1046306428' &&
    p.id !== 'osm_steps_1046306433' &&
    // OSM traces the Geisel forum walkway and its corner steps at ground level. The recipe forum
    // deck, aprons and stairs model that level, so the draped copies only showed in the light wells.
    p.id !== 'osm_footway_1117919113' && p.id !== 'osm_steps_1125959293' &&
    p.id !== 'osm_steps_1125959295' && p.id !== 'osm_steps_1125959296' && p.id !== 'osm_steps_1046306434' &&
    // The Bonner and Mayer court stairs are built in districts/revelle/landscape.ts.
    p.id !== 'osm_steps_1073256040' && p.id !== 'osm_steps_1073256041' &&
    // Marshall stairs are rebuilt with measured risers, rails and graded ground in marshallStairs.ts.
    !MARSHALL_REPLACED_STAIR_IDS.has(p.id) &&
    p.id !== 'osm_footway_141178843' && p.id !== 'osm_footway_141178936' &&
    !MARSHALL_REMAPPED.has(p.id) &&
    // A 4.6 m stub lying wholly inside osm_footway_560589223 (Marshall Upper Apartments walk).
    p.id !== 'osm_footway_1125942539' &&
    // Sixth: flights traced against the Jeannie and Ridge Walk Academic Complex walls. The 1 m DEM is
    // flat under each (< 0.3 m change for 14-28 mapped risers), so they climb to upper terraces or
    // bridges that are not modelled. Draped at grade they were stair-shaped blocks pressed against the
    // walls and could not be walked. See map-agents/areas/sixth/README.md.
    !OVERBUILT_STAIRS.has(p.id) && !SIXTH_UNMODELLED_UPPER_STAIRS.has(p.id)).map((p) => {
    const geiselStart = GEISEL_OSM_PATH_STARTS[p.id];
    if (geiselStart) p = { ...p, points: [worldToGeo(...geiselStart), ...p.points.slice(1)] };
    const geiselEnd = GEISEL_OSM_PATH_ENDS[p.id];
    if (geiselEnd) p = { ...p, points: [...p.points.slice(0, -1), worldToGeo(...geiselEnd)] };
    if (
      p.id === 'osm_pedestrian_55556461' ||
      p.id === 'osm_pedestrian_558930961' ||
      p.id === 'osm_pedestrian_101920146' ||
      p.id === 'osm_pedestrian_769202617' ||
      p.id === 'osm_footway_560422833'
    ) {
      return {
        ...p,
        surface: 'concrete' as const,
        widthMeters: p.id === 'osm_pedestrian_55556461' ? 4.5 : p.widthMeters,
      };
    }
    return p;
  }),
];

/** Paths before roads get their full-resolution centrelines (input of scripts/build_road_alignments.mjs). */
export const SOURCE_PATHS: PathSpec[] = [
  ...conformSeventhPaths(conformPathsToBuildings(RAW_PATHS, BUILDINGS)),
  ...SEVENTH_SITE_PATHS,
  ...TRITON_SITE_PATHS,
];

/** Input of scripts/build_walk_alignments.mjs. */
export const WALK_SOURCE: PathSpec[] = settleCrossings(alignRoads(SOURCE_PATHS));

export const PATHS: PathSpec[] = withScooterLanes(withSunGodPaths(cutAtBridge(alignWalks(WALK_SOURCE))));

export const STUART_ARTWORKS: StuartArtworkSpec[] = [
  {
    id: 'sun_god',
    title: 'Sun God',
    artist: 'Niki de Saint Phalle',
    year: 1983,
    coord: { lat: 32.878587, lon: -117.239742 },
    kind: 'sun_god',
    description: 'Fourteen-foot fiberglass winged figure atop a concrete arch on Sun God Lawn.',
  },
  {
    id: 'fallen_star',
    title: 'Fallen Star',
    artist: 'Do Ho Suh',
    year: 2012,
    coord: { lat: 32.881389, lon: -117.235350 },
    elevationOffset: JACOBS_WING_HEIGHT,
    kind: 'fallen_star',
    description: 'Tilted blue cottage perched precariously on the seventh-floor corner of Jacobs Hall.',
  },
  {
    id: 'bear',
    title: 'Bear',
    artist: 'Tim Hawkinson',
    year: 2005,
    // Sculpture position checked against satellite imagery and the mapped artwork point.
    coord: { lat: 32.8819722, lon: -117.2341130 },
    kind: 'bear',
    description: 'Tim Hawkinson’s 23-foot 6-inch sculpture of eight granite boulders in the Academic Courtyard.',
  },
  {
    id: 'snake_path_art',
    title: 'Snake Path',
    artist: 'Alexis Smith',
    year: 1992,
    coord: worldToGeo(81, 8),
    kind: 'snake_path',
    description: '560-foot winding slate mosaic serpent path leading toward Geisel Library.',
  },
  {
    id: 'lead_trees',
    title: 'Trees',
    artist: 'Terry Allen',
    year: 1986,
    // In the grove south of the Cognitive Science Building, clear of its walls and the surveyed trees.
    coord: { lat: 32.880096, lon: -117.238848 },
    kind: 'lead_trees',
    description: 'Three lead-clad eucalyptus trees hidden in the grove west of Geisel Library.',
  },
  {
    id: 'violet_v',
    title: 'Two Running Violet V Forms',
    artist: 'Robert Irwin',
    year: 1983,
    // OSM node 3337559863 in the grove between Faculty Club and Price Center.
    coord: { lat: 32.878666, lon: -117.238822 },
    kind: 'violet_v',
    description: 'Two towering purple-tinted stainless steel mesh V-walls suspended in the eucalyptus grove.',
  },
  {
    id: 'la_jolla_project',
    title: 'La Jolla Project',
    artist: 'Richard Fleischner',
    year: 1984,
    coord: worldToGeo(-241, 928),
    kind: 'elsewhere',
    description: 'Seventy-one blocks of pink and grey granite on the lawn south of the Humanities Library Building, like a quiet Stonehenge.',
  },
  {
    id: 'vices_and_virtues',
    title: 'Vices and Virtues',
    artist: 'Bruce Nauman',
    year: 1988,
    // Runs round the top of the Powell laboratory, so it is found from the streets on every side.
    coord: worldToGeo(251.2, 54),
    radiusMeters: 45,
    kind: 'elsewhere',
    description: 'Seven pairs of neon words, seven feet high, flashing round the top of the Powell Structural Systems Laboratory.',
  },
  {
    id: 'standing',
    title: 'Standing',
    artist: 'Kiki Smith',
    year: 1998,
    coord: worldToGeo(180.5, 636),
    kind: 'elsewhere',
    description: 'A bronze woman with open hands on a column cast from a eucalyptus trunk, above a pool at the School of Medicine.',
  },
  {
    id: 'read_write_think_dream',
    title: 'READ/WRITE/THINK/DREAM',
    artist: 'John Baldessari',
    year: 2001,
    coord: worldToGeo(0, 33),
    radiusMeters: 18,
    kind: 'elsewhere',
    description: 'Coloured glass and four words over the doors of Geisel Library.',
  },
  {
    id: 'what_hath_god_wrought',
    title: 'What Hath God Wrought',
    artist: 'Mark Bradford',
    year: 2018,
    coord: worldToGeo(-290.7, 613.5),
    kind: 'elsewhere',
    description: 'A pole 195 feet tall whose lamp blinks the first message ever sent by telegraph, in Morse code.',
  },
];

export const GROVES: GroveSpec[] = [
  {
    id: 'grove_geisel_north',
    center: { lat: 32.8822, lon: -117.2378 },
    radiusMeters: 75,
    count: 42,
    kind: 'eucalyptus',
  },
  {
    id: 'grove_geisel_muir',
    center: { lat: 32.8805, lon: -117.2391 },
    radiusMeters: 65,
    count: 36,
    kind: 'eucalyptus',
  },
  {
    id: 'grove_sun_god_mandeville',
    center: { lat: 32.8781, lon: -117.2414 },
    radiusMeters: 55,
    count: 26,
    kind: 'eucalyptus',
  },
  {
    id: 'grove_revelle_east',
    center: { lat: 32.8758, lon: -117.2396 },
    radiusMeters: 55,
    count: 24,
    kind: 'eucalyptus',
  },
  {
    id: 'grove_warren_canyon',
    center: { lat: 32.8826, lon: -117.2356 },
    radiusMeters: 65,
    count: 32,
    kind: 'eucalyptus',
  },
  {
    id: 'grove_rimac_seventh',
    center: { lat: 32.8866, lon: -117.2396 },
    radiusMeters: 70,
    count: 34,
    kind: 'eucalyptus',
  },
  {
    id: 'grove_pepper_canyon',
    center: { lat: 32.877, lon: -117.2362 },
    radiusMeters: 50,
    count: 22,
    kind: 'eucalyptus',
  },
  {
    id: 'grove_torrey_pines_bluffs',
    center: { lat: 32.881, lon: -117.2468 },
    radiusMeters: 120,
    count: 38,
    kind: 'torrey_pine',
  },
  {
    id: 'grove_torrey_pines_gliderport',
    center: { lat: 32.887, lon: -117.2475 },
    radiusMeters: 130,
    count: 36,
    kind: 'torrey_pine',
  },
  {
    id: 'grove_sio_palms',
    center: { lat: 32.8678, lon: -117.253 },
    radiusMeters: 75,
    count: 28,
    kind: 'palm',
  },
];
