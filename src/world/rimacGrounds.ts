import * as THREE from 'three';
import { makeSurfaceProcedural } from '../engine/proceduralSurface';
import type { UcsdTextureSet } from '../engine/textures';
import type { ColliderBox } from '../types/world';
import { sampleElevation } from './terrain';
import trace from './buildingMeshes/northCampusTrace.json';
import { BUILDINGS } from './campusData';
import { geoToWorld } from './projection';
import { roadNetwork } from './roadNetwork';

type Point = readonly [number, number];
const fieldFeatures = trace.rimac.photoFeatures.fields;
const mapped = (label: string): Point[] =>
  fieldFeatures.find(({ name }) => name === label)!.points.map(([x, z]) => [x, z]);

/** Terrain-seated recreation surfaces digitized on the north-campus aerial. */
export function buildRimacGrounds(_textures?: UcsdTextureSet): THREE.Group {
  const scene = new THREE.Group();
  const solids: ColliderBox[] = [];
  scene.name = 'rimac_and_triton_athletic_grounds';
  const material = (color: number, map: THREE.Texture | null = null) => new THREE.MeshStandardMaterial({
    color, map, roughness: .92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  const grass = makeSurfaceProcedural(material(0xffffff), 'lawn');
  grass.vertexColors = true;
  const lines = material(0xe4e5d4);
  const track = material(0xb05242);
  const dirt = material(0xb98455);
  const tennis = material(0x26728d);
  const courtEdge = material(0x346060);
  const fence = material(0x2a5361);
  const yellow = material(0xf1c80f);
  const metal = material(0xd4d8d8);
  const timber = material(0x7a5230);
  const concrete = material(0xb9b4a8);
  const pole = material(0x69737a);
  const groundCache = new Map<string, number>();
  function ground(x: number, z: number) {
    const key = `${x.toFixed(3)}/${z.toFixed(3)}`;
    const prior = groundCache.get(key);
    if (prior !== undefined) return prior;
    const y = sampleElevation(x, z);
    groundCache.set(key, y);
    return y;
  }
  function mesh(name: string, position: number[], uv: number[], mat: THREE.Material, colors?: number[]) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    if (colors) geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const result = new THREE.Mesh(geo, mat);
    result.name = name;
    result.receiveShadow = true;
    scene.add(result);
  }
  function surface(name: string, outline: Point[], mat: THREE.Material, lift: number) {
    const position: number[] = [];
    const uv: number[] = [];
    const colors: number[] = [];
    const tint = new THREE.Color();
    function triangle(a: Point, b: Point, c: Point, depth: number) {
      if (depth > 0) {
        const ab: Point = [(a[0]+b[0])/2,(a[1]+b[1])/2];
        const bc: Point = [(b[0]+c[0])/2,(b[1]+c[1])/2];
        const ca: Point = [(c[0]+a[0])/2,(c[1]+a[1])/2];
        for (const points of [[a,ab,ca],[ab,b,bc],[ca,bc,c],[ab,bc,ca]] as const) triangle(...points, depth-1);
        return;
      }
      for (const [x,z] of [c,b,a]) {
        position.push(x, ground(x,z)+lift, z);
        uv.push(x/5,z/5);
        // Mown stripes plus slow hashed patchiness (photo: banded outfield turf).
        const stripe = Math.sin(x / 3.1) > 0 ? 1.07 : .95;
        const patch = 1 + .07 * Math.sin(x * .21 + Math.cos(z * .17) * 2) * Math.sin(z * .23 - x * .09);
        tint.setRGB(.36 * stripe * patch, .55 * stripe * patch, .22 * stripe * patch);
        colors.push(tint.r, tint.g, tint.b);
      }
    }
    const contour = outline.map(([x,z]) => new THREE.Vector2(x,z));
    for (const [a,b,c] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const span = Math.max(contour[a].distanceTo(contour[b]), contour[b].distanceTo(contour[c]), contour[c].distanceTo(contour[a]));
      triangle(outline[a],outline[b],outline[c],Math.max(0,Math.ceil(Math.log2(span/3.5))));
    }
    mesh(name, position, uv, mat, mat === grass ? colors : undefined);
  }
  const markPositions: number[] = [];
  const markUVs: number[] = [];
  function mark(points: Point[], width: number, lift: number) {
    for (let i = 0; i+1 < points.length; i++) {
      const [ax,az] = points[i];
      const [bx,bz] = points[i+1];
      const distance = Math.hypot(bx-ax,bz-az);
      if (!distance) continue;
      const dx = (bz-az)/distance*width*.5;
      const dz = -(bx-ax)/distance*width*.5;
      const segments = Math.max(1,Math.ceil(distance/2));
      for (let s = 0; s < segments; s++) {
        const a = s/segments, b = (s+1)/segments;
        const [x,z] = [ax+(bx-ax)*a,az+(bz-az)*a];
        const [nx,nz] = [ax+(bx-ax)*b,az+(bz-az)*b];
        for (const [vx,vz] of [[x+dx,z+dz],[nx-dx,nz-dz],[nx+dx,nz+dz],
          [x+dx,z+dz],[x-dx,z-dz],[nx-dx,nz-dz]]) {
          markPositions.push(vx,ground(vx,vz)+lift,vz);
          markUVs.push(0,0);
        }
      }
    }
  }
  const unit = new THREE.BoxGeometry();
  const props: { a: THREE.Vector3; b: THREE.Vector3; width: number; mat: THREE.Material }[] = [];
  function bar(a: THREE.Vector3,b: THREE.Vector3,width: number,mat: THREE.Material) {
    props.push({a,b,width,mat});
  }
  const rect = (x: number,z: number,w: number,d: number): Point[] =>
    [[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2],[x-w/2,z-d/2]];
  const arc = (cx: number,cz: number,r: number,start = 0,end = Math.PI*2,count = 48): Point[] =>
    Array.from({length:count+1},(_,i) => [cx+r*Math.cos(start+(end-start)*i/count),cz+r*Math.sin(start+(end-start)*i/count)]);

  const southCurb = trace.rimac.photoFeatures.rimac_arena.find(({ name }) => name === 'south loading curb');
  if (southCurb) {
    for (let i = 1; i < southCurb.points.length; i++) {
      const [ax, az] = southCurb.points[i - 1];
      const [bx, bz] = southCurb.points[i];
      const segments = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5);
      const point = (t: number) => {
        const x = THREE.MathUtils.lerp(ax, bx, t), z = THREE.MathUtils.lerp(az, bz, t);
        return new THREE.Vector3(x, ground(x, z) + .11, z);
      };
      for (let j = 0; j < segments; j++) bar(point(j / segments), point((j + 1) / segments), .17, concrete);
    }
  }

  // The field façade photo shows narrow green terraces with exposed edges.
  // Use the registered planting strips and seat their risers on the 1 m DEM.
  const terraces = trace.rimac.surroundings.filter(({ id }) => id.startsWith('rimac_north_berm_bed_'));
  for (const { id, points } of terraces) {
    const [westTop, eastTop, eastBottom, westBottom] = points;
    if (!westBottom) continue;
    const along = (a: readonly number[], b: readonly number[], t: number): Point =>
      [THREE.MathUtils.lerp(a[0], b[0], t), THREE.MathUtils.lerp(a[1], b[1], t)];
    for (let course = 0; course < 3; course++) {
      const high = course / 3, low = (course + 1) / 3;
      const a = along(westTop, westBottom, high), b = along(eastTop, eastBottom, high);
      const c = along(eastTop, eastBottom, low), d = along(westTop, westBottom, low);
      surface(`${id} terrace ${course + 1}`, [a, b, c, d], grass, .18);
      const count = Math.max(1, Math.ceil(Math.hypot(c[0] - d[0], c[1] - d[1]) / 1.25));
      const edge = (t: number) => {
        const [x, z] = along(c, d, t);
        return new THREE.Vector3(x, ground(x, z) + .13, z);
      };
      for (let i = 0; i < count; i++) bar(edge(i / count), edge((i + 1) / count), .15, concrete);
    }
  }

  surface('RIMAC sports turf', mapped('RIMAC turf perimeter'), grass, .11);
  // Skinned infield as mown and dragged on the aerial: round, and dirt right up to the padded wall and the dugouts.
  surface('Triton softball infield', [[-252.4, -566], [-249.6, -566], [-249, -552.7], [-243, -552.6], [-239, -554.6], [-234, -555.5], [-229, -555.2], [-224, -553], [-220, -550], [-216.5, -545.5], [-215, -540],
    [-215, -536], [-216.4, -530], [-216.6, -524.3], [-205, -524.2], [-205, -522], [-218.6, -519.2], [-233.6, -519.2], [-234.9, -517.5], [-243.4, -517.4], [-252.3, -525.3], [-252.5, -549]], dirt, .15);
  const outfield = mapped('softball perimeter');
  const boundary = outfield.slice(0,5);
  for (let i = 0; i+1 < boundary.length; i++) {
    const [x,z] = boundary[i];
    const [nx,nz] = boundary[i+1];
    const segments = Math.ceil(Math.hypot(nx-x,nz-z)/3);
    for (let j=0;j<segments;j++) {
      const t=j/segments, u=(j+1)/segments;
      const px=THREE.MathUtils.lerp(x,nx,t), pz=THREE.MathUtils.lerp(z,nz,t);
      const qx=THREE.MathUtils.lerp(x,nx,u), qz=THREE.MathUtils.lerp(z,nz,u);
      const y=ground(px,pz), qy=ground(qx,qz);
      bar(new THREE.Vector3(px,y+.43,pz),new THREE.Vector3(qx,qy+.43,qz),.27,yellow);
      bar(new THREE.Vector3(px,y,pz),new THREE.Vector3(px,y+1.03,pz),.061,yellow);
    }
  }
  for (const [x,z] of [[-226,-756],[-162,-759],[-224,-639],[-157,-639]]) {
    const length = 103;
    const width = 59;
    mark(rect(x,z,width,length),.13,.19);
    mark([[x-width/2,z],[x+width/2,z]],.13,.19);
    mark(arc(x,z,8.4),.13,.19);
    for (const sign of [-1,1]) {
      const goal = z+sign*length/2;
      mark(rect(x,goal-sign*8.25,35.5,16.5),.13,.19);
      mark(rect(x,goal-sign*2.75,18.3,5.5),.13,.19);
      const y=ground(x,goal)+.2;
      for (const p of [x-3.66,x+3.66]) bar(new THREE.Vector3(p,y,goal),new THREE.Vector3(p,y+2.44,goal),.095,metal);
      bar(new THREE.Vector3(x-3.66,y+2.44,goal),new THREE.Vector3(x+3.66,y+2.44,goal),.095,metal);
      for (let u=-3.58;u<=3.58;u+=.29) {
        bar(new THREE.Vector3(x+u,y+2.39,goal),new THREE.Vector3(x+u,y+.11,goal+sign*1.65),.015,metal);
      }
    }
  }
  surface('Triton Track', mapped('track exterior'), track, .13);
  surface('Triton Track turf', mapped('track green'), grass, .17);
  for (let lane=0;lane<=8;lane++) {
    const r=30.1+lane*1.23;
    const north=arc(-186.3,-1012,r,Math.PI,Math.PI*2,36);
    const south=arc(-183.8,-915.5,r,0,Math.PI,36);
    mark([...north,...south,north[0]],.095,.2);
  }
  for (let lane=0;lane<8;lane++) {
    const x=-216.33-lane*1.23;
    mark([[x,-922],[x-1.23,-922]],.14,.205);
    mark([[x,-985+lane*.43],[x-1.23,-985+lane*.43]],.14,.205);
  }
  for (const [label,count] of [['north tennis enclosure',3],['south tennis enclosure',4]] as const) {
    const outline=mapped(label);
    surface(label,outline,courtEdge,.13);
    const xs=outline.map((p)=>p[0]),zs=outline.map((p)=>p[1]);
    const west=Math.min(...xs),east=Math.max(...xs),z=(Math.min(...zs)+Math.max(...zs))/2;
    for (let i=0;i<count;i++) {
      const x=west+(i+.5)*(east-west)/count;
      surface('blue hard court',rect(x,z,16.8,31),tennis,.17);
      mark(rect(x,z,10.97,23.77),.07,.2);
      for (const side of [-1,1]) {
        mark([[x+side*4.115,z-11.885],[x+side*4.115,z+11.885]],.07,.2);
        mark([[x-4.115,z+side*6.4],[x+4.115,z+side*6.4]],.07,.2);
      }
      mark([[x,z-6.4],[x,z+6.4]],.07,.2);
      const y=ground(x,z)+.2;
      for (const side of [-1,1]) bar(new THREE.Vector3(x+side*6,y,z),new THREE.Vector3(x+side*6,y+1.05,z),.07,fence);
      bar(new THREE.Vector3(x-6,y+.93,z),new THREE.Vector3(x+6,y+.93,z),.065,metal);
      for (let s=-6;s<6;s+=.23) bar(new THREE.Vector3(x+s,y,z),new THREE.Vector3(x+s,y+.91,z),.019,fence);
    }
  }
  mesh('athletic surface markings',markPositions,markUVs,lines);
  // Photo-fitted athletic floodlights (tall poles with lamp banks) round the
  // north field, taken from the Commons panorama of the fields.
  const turf = mapped('RIMAC turf perimeter');
  for (let i = 0; i < turf.length; i++) {
    const [ax, az] = turf[i];
    const [bx, bz] = turf[(i + 1) % turf.length];
    const length = Math.hypot(bx - ax, bz - az);
    if (length < 60) continue;
    const count = Math.max(1, Math.round(length / 72));
    for (let k = 0; k < count; k++) {
      const t = (k + .5) / count;
      const x = ax + (bx - ax) * t + (Math.abs(bx - ax) < 5 ? 2.4 : 0), z = az + (bz - az) * t;
      const y = ground(x, z);
      bar(new THREE.Vector3(x, y, z), new THREE.Vector3(x, y + 20, z), .34, pole);
      bar(new THREE.Vector3(x - 1.5, y + 20.4, z), new THREE.Vector3(x + 1.5, y + 20.4, z), 1.1, metal);
    }
  }
  // Entrances for Sixth College and RIMAC: timber benches, low planters and
  // lamp standards flanking each approach walk (positions derive from the
  // registered portals so they move with them).
  const furnished = ['rimac_arena', 'osm_rimac_annex_280216854', 'sixth_catalyst', 'sixth_kaleidoscope',
    'sixth_mosaic', 'sixth_tapestry', 'osm_arts_and_humanities_893580777', 'osm_the_jeannie_911401512'];
  /** Mosaic and Tapestry open straight onto a street, which leaves no room for the full set. */
  const inStreet = (x: number, z: number) => (roadNetwork()?.edgeAt(x, z) ?? 9) < 1.2;
  const shrubMat = material(0x4f6b3a);
  const shrubGeo = new THREE.IcosahedronGeometry(1, 1);
  const wayfinding = trace.sixth.photoFeatures.quad.find(({ name }) => name === 'Sixth College wayfinding post');
  if (wayfinding && typeof document !== 'undefined') {
    const [[x, z]] = wayfinding.points;
    const sign = new THREE.Group();
    sign.name = 'sixth_college_wayfinding_post';
    sign.position.set(x, ground(x, z), z);
    const column = new THREE.Mesh(unit, material(0x63615e));
    column.position.y = 1.24;
    column.scale.set(.42, 2.48, .18);
    column.castShadow = true;
    sign.add(column);
    const plaque = new THREE.Mesh(unit, material(0x172331));
    plaque.position.set(.14, 2.09, .107);
    plaque.scale.set(.71, .41, .07);
    sign.add(plaque);
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 208;
    const ink = canvas.getContext('2d');
    if (ink) {
      ink.fillStyle = '#172331';
      ink.fillRect(0, 0, 360, 208);
      ink.fillStyle = '#f4f5f6';
      ink.font = 'bold 45px sans-serif';
      ink.fillText('Sixth', 30, 84);
      ink.fillText('College', 30, 135);
      const face = new THREE.CanvasTexture(canvas);
      face.colorSpace = THREE.SRGBColorSpace;
      const lettered = new THREE.Mesh(new THREE.PlaneGeometry(.71, .41), material(0xffffff, face));
      lettered.position.set(.14, 2.09, .144);
      sign.add(lettered);
    }
    scene.add(sign);
  }
  for (const building of BUILDINGS.filter(({ id }) => furnished.includes(id))) {
    const origin = geoToWorld(building.coord);
    for (const portal of building.doorPortals) {
      const [lx, , lz] = portal.localOffset;
      const yaw = portal.facingYawRad;
      const fx = Math.sin(yaw), fz = Math.cos(yaw), sx = Math.cos(yaw), sz = -Math.sin(yaw);
      const at = (d: number, w: number): [number, number] => [origin.x + lx + fx * d + sx * w, origin.z + lz + fz * d + sz * w];
      const place = (d: number, w: number, lift: number, width: number, height: number, depth: number, mat: THREE.Material) => {
        const [x, z] = at(d, w);
        if (inStreet(x, z)) return;
        const m = new THREE.Mesh(unit, mat);
        m.position.set(x, ground(x, z) + lift + height / 2, z);
        m.rotation.y = yaw;
        m.scale.set(width, height, depth);
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
      };
      for (const side of [-1, 1]) {
        // Benches sit beside, not on, the 2.8 m approach walk; seat 0.45 m.
        place(6.2, side * 4.4, .42, 2.1, .07, .52, timber);
        place(6.2, side * 4.4, -.3, 1.9, .72, .1, concrete);
        place(6.2, side * 4.4, -.3, .1, .72, .42, concrete);
        // Lamp standard.
        const [px, pz] = at(3.4, side * 3.7);
        if (inStreet(px, pz)) continue;
        const py = ground(px, pz);
        bar(new THREE.Vector3(px, py, pz), new THREE.Vector3(px, py + 4.3, pz), .12, pole);
        bar(new THREE.Vector3(px, py + 4.3, pz), new THREE.Vector3(px + fx * .7, py + 4.3, pz + fz * .7), .1, pole);
      }
      // Low planter with shrubs on the left of the walk.
      place(8.6, -5.4, 0, 3.2, .55, .9, concrete);
      for (const u of [-1, 0, 1]) {
        const [x, z] = at(8.6, -5.4 + u * 1.0);
        if (inStreet(at(8.6, -5.4)[0], at(8.6, -5.4)[1])) break;
        const shrub = new THREE.Mesh(shrubGeo, shrubMat);
        shrub.position.set(x, ground(x, z) + .78, z);
        shrub.scale.set(.55, .4, .5);
        shrub.castShadow = true;
        scene.add(shrub);
      }
    }
  }
  // Photo-fitted (Commons "LionTree Arena exterior"): clipped hedge terraces
  // step up the grass bank in front of the south facade, with a large planter
  // pot at the end of the stair. Rows sit 6-11 m off the facade and leave the
  // door approach walks open.
  const arenaSpec = BUILDINGS.find(({ id }) => id === 'rimac_arena');
  if (arenaSpec) {
    const origin = geoToWorld(arenaSpec.coord);
    const doorX = origin.x - 45;
    const hedge = material(0x3f6a34);
    const hedgeGeo = new THREE.BoxGeometry(1, 1, 1);
    for (const [index, depth] of [6.4, 8.9, 11.4].entries()) {
      for (let x = origin.x - 74; x < origin.x - 12; x += 1.6) {
        if (Math.abs(x - doorX) < 7.5) continue;
        const z = origin.z + 36.4 + depth;
        const m = new THREE.Mesh(hedgeGeo, hedge);
        m.position.set(x, ground(x, z) + .38 + index * .02, z);
        m.scale.set(1.62, .76, 1.05);
        m.castShadow = true;
        m.receiveShadow = true;
        scene.add(m);
      }
    }
  }
  // Photo-fitted Sixth College wayfinding monolith (Commons "Sixth College at UC
  // San Diego"): a ~3.2 m charcoal concrete pillar with a black sign plate near
  // the top. Located beside the Jeannie entrance; its true position is unverified.
  const jeannie = BUILDINGS.find(({ id }) => id === 'osm_the_jeannie_911401512');
  if (jeannie) {
    const origin = geoToWorld(jeannie.coord);
    const portal = jeannie.doorPortals[0];
    const yaw = portal.facingYawRad;
    const mx = origin.x + portal.localOffset[0] + Math.sin(yaw) * 5.5 + Math.cos(yaw) * 5.2;
    const mz = origin.z + portal.localOffset[2] + Math.cos(yaw) * 5.5 - Math.sin(yaw) * 5.2;
    const my = ground(mx, mz);
    const pillar = new THREE.Mesh(unit, material(0x4c4a48));
    pillar.position.set(mx, my + 1.6, mz);
    pillar.scale.set(.62, 3.2, .62);
    pillar.rotation.y = yaw;
    pillar.castShadow = true;
    scene.add(pillar);
    const plate = new THREE.Mesh(unit, material(0x15171a));
    plate.position.set(mx + Math.sin(yaw) * .33, my + 2.55, mz + Math.cos(yaw) * .33);
    plate.scale.set(1.5, .72, .05);
    plate.rotation.y = yaw;
    scene.add(plate);
    solids.push({ id: 'sixth_wayfinding_monolith', cx: mx, cy: my + 1.6, cz: mz, halfW: .31, halfH: 1.6,
      halfD: .31, rotY: yaw, walkableTop: false });
  }
  scene.userData.colliders = solids;
  const dummy = new THREE.Object3D();
  for (const mat of [fence,metal,yellow,timber,concrete,pole]) {
    const batch=props.filter((item)=>item.mat===mat);
    const instance=new THREE.InstancedMesh(unit,mat,batch.length);
    batch.forEach(({a,b,width},i)=>{
      const offset=b.clone().sub(a);
      dummy.position.copy(a).lerp(b,.5);
      dummy.quaternion.setFromUnitVectors(THREE.Object3D.DEFAULT_UP,offset.clone().normalize());
      dummy.scale.set(width,offset.length(),width);
      dummy.updateMatrix();
      instance.setMatrixAt(i,dummy.matrix);
    });
    instance.castShadow=true;
    scene.add(instance);
  }
  return scene;
}
