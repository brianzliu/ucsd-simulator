import * as THREE from 'three';
import type { DistrictModule } from '../districts';
import { buildGliderport, buildWindsocks } from './gliderport';
import { beachFolk, buildLayouts, GLIDERPORT_FOLK } from './folk';
import { Cast, Eye } from './cast';
import { GliderTraffic } from './gliders';
import { buildLots } from './lot';
import { buildRim } from './rim';
import { buildRocks } from './rocks';

const HOME = new THREE.Vector3(-1300, 0, -950);

/** Torrey Pines Gliderport, the bluffs below it and Black's Beach. The ground itself is shaded by coastMaterial.ts. */
export const coast: DistrictModule = {
  id: 'coast',
  facades: {},
  buildLandscape(_textures, materials) {
    const group = new THREE.Group(), eye = new Eye(), colliders = [];
    group.name = 'coast';
    // Pilots, windsocks and people here only move while the player is near, so sampling would miss them.
    eye.userData.moves = true;
    group.add(eye);
    for (const site of [buildGliderport(materials), buildRim(materials)]) {
      site.finish();
      eye.add(site.batch.finish());
      colliders.push(...site.colliders);
    }
    const traffic = new GliderTraffic(eye), socks = buildWindsocks(), rocks = buildRocks(), lots = buildLots(), layouts = buildLayouts(traffic.fabric, traffic.cord);
    const casts = [new Cast('gliderport_folk', GLIDERPORT_FOLK, eye, traffic.skyline), new Cast('beach_folk', beachFolk(), eye)];
    eye.watchers.push(() => rocks.cull(eye));
    for (const part of [traffic, socks, rocks, lots, layouts, ...casts]) eye.add(part.group);
    for (const part of [rocks, lots, layouts, ...casts]) colliders.push(...part.colliders);

    let last = 0;
    return { group, colliders, animatedCallbacks: [(t) => {
      const dt = Math.min(0.25, Math.max(0, t - last));
      last = t;
      // Far inland none of this can be seen.
      if (eye.distance(HOME) > 2600) return;
      traffic.update(t, dt);
      socks.animate(t);
      for (const cast of casts) cast.update(dt);
    }] };
  },
};
