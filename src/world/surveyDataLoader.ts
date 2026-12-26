import { decodeDem1mBuffer, setHighResDem1m } from './terrain';
import { preloadLandCover } from './landCover';
import { preloadPlants } from './understory';
import { preloadPlantTextures } from './vegetation/atlas';
import { fetchCampus, fetchCampusJson } from '../engine/download';
import { setCoastDem } from './coast/coastGround';
import { setTreeInventoryData, type TreeInventoryPayload } from './foliage';

const fetchDem = async (url: string) => decodeDem1mBuffer(await fetchCampus(url));

export interface SurveyPreloadStats {
  dem1mLoaded: boolean;
  dem1mSamples: number;
  treesLoaded: number;
}

/**
 * Preloads the 1m USGS bare-earth DEM (`public/data/ucsd_dem_1m.bin.gz`)
 * and the ~8,500 real-species tree inventory (`public/data/ucsd_trees.json`)
 * before world geometry is constructed. Fails gracefully to built-in fallbacks.
 */
export async function preloadCampusSurveyData(): Promise<SurveyPreloadStats> {
  const stats: SurveyPreloadStats = {
    dem1mLoaded: false,
    dem1mSamples: 0,
    treesLoaded: 0,
  };

  await Promise.all([
    preloadPlantTextures(),
    preloadLandCover().catch((err) => console.warn('Land cover preload skipped (using the 2 m raster):', err)),
    preloadPlants().catch((err) => console.warn('Plant preload skipped:', err)),
    (async () => {
      try {
        const [grid, coast] = await Promise.all([fetchDem('/data/ucsd_dem_1m.bin.gz'), fetchDem('/data/ucsd_dem_coast_north.bin.gz')]);
        setCoastDem(coast);
        setHighResDem1m(grid);
        stats.dem1mLoaded = true;
        stats.dem1mSamples = grid.cols * grid.rows;
      } catch (err) {
        console.warn('1m USGS DEM preload skipped (using NED10m + pilot patches):', err);
      }
    })(),
    (async () => {
      try {
        const payload = await fetchCampusJson<TreeInventoryPayload>('/data/ucsd_trees.json');
        if (Array.isArray(payload.trees) && payload.trees.length > 0) {
          setTreeInventoryData(payload);
          stats.treesLoaded = payload.trees.length;
        }
      } catch (err) {
        console.warn('Tree inventory preload skipped (using procedural groves):', err);
      }
    })(),
  ]);

  return stats;
}
