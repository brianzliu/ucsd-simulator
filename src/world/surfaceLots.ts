import type { DistrictModule } from './districts';
import { parkCars, type ParkingRow } from './parkedCars';

/**
 * Rows of stalls traced on the NAIP aerial over the campus survey kerbs: x, z to x, z along the kerb or the line where cars meet.
 * The stalls lie to the right of that direction, or on both sides with a 2.
 */
const ROWS: readonly ParkingRow[] = [
  // Scholars Drive South, west of Ridge Walk: north lot, middle lot and south lot.
  [-491, -126.7, -491, -175.8, 1], [-472.9, -171.7, -472.9, -132.2, 2], [-453.1, -170.4, -453.1, -129.2, 1], [-463.3, -120.3, -480.7, -120.3, 1],
  [-490, -58, -490, -93, 1], [-471.8, -87, -471.8, -65.2, 2], [-452.4, -89.4, -452.4, -60, 1], [-468.3, -51.8, -484, -51.8, 1],
  [-452.6, -58, -452.6, -18, 1], [-491, -45.5, -469.6, -45.5, 1], [-498.7, -27.3, -469.6, -27.3, 2], [-511.6, -17.8, -511.6, -30.7, 1], [-460.8, -8.3, -505.6, -8.3, 1],
  // South of Peterson Hall.
  [-418, -38, -361.7, -38, 1], [-422, -20, -362.5, -20, 2], [-357, -1.7, -428, -1.7, 1], [-434, -7.5, -434, -37.5, 1],
  // Faculty Club and Mandeville.
  [-245.6, 209, -243.9, 173, 1], [-225.2, 168.8, -226.6, 203.3, 2], [-206.3, 168.3, -207.4, 195, 1],
  // South of Career Services.
  [-69, 393, -69, 358.8, 1], [-51.1, 360.6, -51.1, 389, 1], [-48.4, 387.6, -48.4, 358.5, 1], [-31, 349, -31, 389, 1], [-30.4, 393.4, -30.4, 399.4, 1], [-56, 342, -38.6, 342, 1], [-36, 405.4, -62.9, 405.4, 1],
  // Eucalyptus lot south of Main Gym.
  [-202.4, 521.7, -216.2, 496.7, 1], [-199.5, 487.5, -179.4, 525, 1],
  // Revelle, beside Scholars Drive.
  [-49.5, 657, -10.5, 643.7, 1], [0.4, 648.3, 12.3, 682.7, 1], [-17.7, 660.4, -5.4, 696.4, 1], [-5.8, 686.3, -15.3, 659, 1],
  [-37.8, 666.7, -22.3, 712.5, 1], [-19, 713.8, -35, 665.8, 1], [-36.3, 727.8, -57.8, 665.5, 1], [-10.3, 725.3, -28.8, 731.4, 1],
  // Scripps, at the south entrance.
  [-1526.7, 1931.7, -1526.7, 1891, 1], [-1509.8, 1896.7, -1509.8, 1932, 2], [-1491.8, 1888.3, -1491.8, 1940.8, 1], [-1497.5, 1945.7, -1521.3, 1945.7, 1],
  [-1577.3, 1944, -1574.6, 1916.7, 1], [-1564, 1926.7, -1551, 1926.7, 2], [-1538.9, 1925, -1538.9, 1940, 1], [-1546, 1944.8, -1574, 1944.8, 1],
];

/** Neighbouring car parks share meshes: Scholars Drive, Mandeville with Main Gym, Revelle and Scripps. */
const lot = ([x, z]: ParkingRow): string => x < -1000 ? 'scripps' : x < -300 ? 'scholars' : z < 600 ? 'mandeville' : 'revelle';

/** Painted stalls and parked cars of the open car parks in the west and centre of campus. */
export const surfaceLots: DistrictModule = {
  id: 'surface_lots',
  facades: {},
  buildLandscape: (_textures, materials) => parkCars(ROWS, materials, { id: 'surface_lots', area: lot, full: 0.8, lamps: false, seed: 4711 }),
};
