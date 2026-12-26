import './campusMap.css';
import { MAP_FONT, MAP_PALETTE } from './mapPalette';
import type { BugReport } from '../types/bugs';
import type { ObjectiveView, StudentState, TrafficVehicleState } from '../types/game';
import type { BuildingSpec, DistrictId, PathSurface, WorldCoord } from '../types/world';
import { BUILDINGS, DISTRICTS, PATHS, STUART_ARTWORKS } from '../world/campusData';
import { findNearestTree } from '../world/foliage';
import { distanceMeters2D, geoToWorld, worldToGeo } from '../world/projection';
import { OCEAN_Y, sampleElevation } from '../world/terrain';
import { PIER_DECK_Y } from '../world/districts/sio/pierLine';

export interface CampusWaypoint {
  coord: WorldCoord;
  label: string;
}

export interface CampusQuickJumpItem {
  id: string;
  name: string;
  subtitle: string;
  districtId: DistrictId;
  accentHex: string;
  coord: WorldCoord;
  buildingId?: string;
}

export interface MapBugReportContext {
  coord: WorldCoord;
  label: string;
  districtId: DistrictId | null;
  districtName: string;
  buildingId?: string;
  buildingName?: string;
  treeSpecies?: string;
}

export interface CampusMapCallbacks {
  onSetWaypoint?: (coord: WorldCoord, label: string) => void;
  onClearWaypoint?: () => void;
  onFastTravel?: (coord: WorldCoord, label: string, snapToWalkable: boolean) => void;
  onReportBug?: (ctx: MapBugReportContext) => void;
  onClose?: () => void;
}

interface MapBuilding {
  spec: BuildingSpec;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  cos: number;
  sin: number;
  isLandmark: boolean;
  isCoreNamed: boolean;
  polygons: { x: number; z: number }[][] | null;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  districtName: string;
}

interface MapPath {
  id: string;
  name: string;
  surface: PathSurface;
  width: number;
  points: { x: number; z: number }[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface MapArtwork {
  id: string;
  title: string;
  artist: string;
  year: number;
  description: string;
  x: number;
  z: number;
}

interface MapDistrict {
  id: DistrictId;
  name: string;
  shortLabel: string;
  subtitle: string;
  x: number;
  z: number;
  radius: number;
  accentHex: string;
}

interface SelectedPin {
  coord: WorldCoord;
  label: string;
  sublabel: string;
  building?: MapBuilding;
}

const WORLD_CENTER_X = -450;
const WORLD_CENTER_Z = 250;
const WORLD_SIZE_METERS = 4200;
const WORLD_MIN_X = WORLD_CENTER_X - WORLD_SIZE_METERS * 0.5;
const WORLD_MIN_Z = WORLD_CENTER_Z - WORLD_SIZE_METERS * 0.5;

const MIN_ZOOM = 0.075;
const MAX_ZOOM = 2.6;

const DISTRICT_SHORT_LABELS: Record<DistrictId, string> = {
  central: 'Central',
  revelle: 'Revelle',
  muir: 'Muir',
  marshall: 'Marshall',
  warren: 'Warren',
  erc: 'Roosevelt',
  sixth: 'Sixth',
  seventh: 'Seventh',
  eighth: 'Eighth',
  pepper_canyon: 'Pepper Canyon',
  sio: 'Scripps',
  east_campus: 'East Campus',
};

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function pointInPolygon(px: number, pz: number, poly: readonly { x: number; z: number }[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const zi = poly[i].z;
    const xj = poly[j].x;
    const zj = poly[j].z;
    const intersect = zi > pz !== zj > pz && px < ((xj - xi) * (pz - zi)) / (zj - zi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildQuickJumpItems(): CampusQuickJumpItem[] {
  const offsetFromBuilding = (
    id: string,
    dx: number,
    dz: number,
    overrideY?: number
  ): WorldCoord => {
    const b = BUILDINGS.find((item) => item.id === id);
    if (!b) return { x: dx, y: overrideY ?? 0, z: dz };
    const w = geoToWorld(b.coord, 0);
    const x = w.x + dx;
    const z = w.z + dz;
    return { x, y: overrideY ?? sampleElevation(x, z), z };
  };

  const accent = (id: DistrictId): string =>
    DISTRICTS.find((d) => d.id === id)?.accentHex ?? '#182b49';

  return [
    {
      id: 'central_geisel',
      name: 'Geisel Library',
      subtitle: 'Central Campus, Library Walk',
      districtId: 'central',
      accentHex: accent('central'),
      coord: offsetFromBuilding('geisel', 0, 44),
      buildingId: 'geisel',
    },
    {
      id: 'central_pc',
      name: 'Price Center Plaza',
      subtitle: 'Central, Food Court & Bookstore',
      districtId: 'central',
      accentHex: accent('central'),
      coord: offsetFromBuilding('price_center_west', -16, -10),
      buildingId: 'price_center_west',
    },
    {
      id: 'muir_sungod',
      name: 'Muir & Sun God Lawn',
      subtitle: 'John Muir College, Mandeville',
      districtId: 'muir',
      accentHex: accent('muir'),
      coord: (() => {
        const w = geoToWorld({ lat: 32.8787, lon: -117.2401 }, 0);
        w.x += 12;
        w.z += 14;
        w.y = sampleElevation(w.x, w.z);
        return w;
      })(),
      buildingId: 'mandeville_center',
    },
    {
      id: 'warren_jacobs',
      name: 'Warren & Fallen Star',
      subtitle: 'Jacobs Hall, Engineering Mall',
      districtId: 'warren',
      accentHex: accent('warren'),
      coord: offsetFromBuilding('jacobs_hall', 0, 26),
      buildingId: 'jacobs_hall',
    },
    {
      id: 'sixth_ntplln',
      name: 'Sixth College',
      subtitle: 'Tapestry Hall, Ridge Walk',
      districtId: 'sixth',
      accentHex: accent('sixth'),
      coord: offsetFromBuilding('sixth_tapestry', 48, 0),
      buildingId: 'sixth_tapestry',
    },
    {
      id: 'marshall_peterson',
      name: 'Marshall College',
      subtitle: 'Peterson Hall, Ridge Walk',
      districtId: 'marshall',
      accentHex: accent('marshall'),
      coord: offsetFromBuilding('peterson_hall', 34, 0),
      buildingId: 'peterson_hall',
    },
    {
      id: 'erc_greathall',
      name: 'Eleanor Roosevelt College',
      subtitle: 'ERC Great Hall, Cafe Ventanas',
      districtId: 'erc',
      accentHex: accent('erc'),
      coord: offsetFromBuilding('erc_great_hall', 36, 0),
      buildingId: 'erc_great_hall',
    },
    {
      id: 'seventh_rimac',
      name: 'Seventh & RIMAC Arena',
      subtitle: 'North Campus, LionTree Arena',
      districtId: 'seventh',
      accentHex: accent('seventh'),
      coord: offsetFromBuilding('rimac_arena', 0, 44),
      buildingId: 'rimac_arena',
    },
    {
      id: 'revelle_plaza',
      name: 'Revelle College Plaza',
      subtitle: 'York Hall, Galbraith, Urey',
      districtId: 'revelle',
      accentHex: accent('revelle'),
      coord: (() => {
        const w = geoToWorld({ lat: 32.8748, lon: -117.241 }, 0);
        w.y = sampleElevation(w.x, w.z);
        return w;
      })(),
      buildingId: 'york_hall',
    },
    {
      id: 'eighth_theatre',
      name: 'Eighth College',
      subtitle: 'Theatre District, South Mesa',
      districtId: 'eighth',
      accentHex: accent('eighth'),
      coord: offsetFromBuilding('eighth_theatre_tower', 34, 6),
      buildingId: 'eighth_theatre_tower',
    },
    {
      id: 'pepper_canyon_trolley',
      name: 'Pepper Canyon & Trolley',
      subtitle: 'Blue Line station, amphitheater',
      districtId: 'pepper_canyon',
      accentHex: accent('pepper_canyon'),
      coord: offsetFromBuilding('trolley_station', -52, 14),
      buildingId: 'trolley_station',
    },
    {
      id: 'sio_scripps_pier',
      name: 'Scripps Pier',
      subtitle: 'Scripps Institution of Oceanography',
      districtId: 'sio',
      accentHex: accent('sio'),
      coord: offsetFromBuilding('scripps_pier', 145, 49, PIER_DECK_Y),
      buildingId: 'scripps_pier',
    },
  ];
}

/**
 * The campus map: pan, zoom, search for a place, set a waypoint or travel there.
 */
export class CampusMapModal {
  private readonly container: HTMLElement;
  private readonly callbacks: CampusMapCallbacks;
  private readonly backdrop: HTMLDialogElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;

  private readonly cursorReadoutEl: HTMLElement;
  private readonly tooltipEl: HTMLElement;
  private readonly selTitleEl: HTMLElement;
  private readonly selSubEl: HTMLElement;
  private readonly btnSetWaypoint: HTMLButtonElement;
  private readonly btnFastTravel: HTMLButtonElement;
  private readonly btnClearWaypoint: HTMLButtonElement;
  private readonly btnReportBug: HTMLButtonElement;
  private readonly bugBadgeEl: HTMLElement;
  private readonly sidebarEl: HTMLElement;
  private readonly sidebarToggleBtn: HTMLButtonElement;

  private readonly buildings: MapBuilding[];
  private readonly paths: MapPath[];
  private readonly artworks: MapArtwork[];
  private readonly districts: MapDistrict[];
  private readonly quickJumps: CampusQuickJumpItem[];

  private terrainLayerCanvas: HTMLCanvasElement | null = null;

  private opened = false;
  private sidebarCollapsed = window.matchMedia('(max-width: 720px)').matches;
  private readonly layers = { transit: false, art: false, reports: false };
  private selectedPlace: HTMLButtonElement | null = null;
  private viewCenterX = 0;
  private viewCenterZ = 120;
  private zoom = 0.42; // px per meter

  private canvasCssW = 900;
  private canvasCssH = 600;
  private dpr = 1;

  private panPointer: number | null = null;
  private panStartClientX = 0;
  private panStartClientY = 0;
  private panStartViewX = 0;
  private panStartViewZ = 0;
  private panMovedPx = 0;

  private hoverBuilding: MapBuilding | null = null;
  private hoverArtwork: MapArtwork | null = null;
  private hoverBug: BugReport | null = null;
  private selectedPin: SelectedPin | null = null;
  private bugReports: readonly BugReport[] = [];

  private latestPlayerState: StudentState | null = null;
  private latestTraffic: readonly TrafficVehicleState[] = [];
  private latestObjective: ObjectiveView | null = null;
  private latestWaypoint: CampusWaypoint | null = null;

  private readonly resizeObserver: ResizeObserver | null = null;
  private readonly onResizeBound: () => void;

  constructor(container: HTMLElement, callbacks: CampusMapCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    const districtNameById = new Map<DistrictId, string>(DISTRICTS.map((d) => [d.id, d.name]));

    this.districts = DISTRICTS.map((d) => {
      const w = geoToWorld(d.center, 0);
      return {
        id: d.id,
        name: d.name,
        shortLabel: DISTRICT_SHORT_LABELS[d.id] ?? d.name,
        subtitle: d.subtitle,
        x: w.x,
        z: w.z,
        radius: d.radiusMeters,
        accentHex: d.accentHex,
      };
    });

    this.buildings = BUILDINGS.map((b) => {
      const p = geoToWorld(b.coord, 0);
      const rad = (b.rotationDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);
      const halfW = b.width * 0.5;
      const halfD = b.depth * 0.5;

      let polygons: { x: number; z: number }[][] | null = null;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;

      if (b.footprint && b.footprint.length >= 3) {
        polygons = [b.footprint, ...(b.additionalFootprints ?? [])].map((ring) =>
          ring.map((pt) => {
            const wp = geoToWorld(pt, 0);
            if (wp.x < minX) minX = wp.x;
            if (wp.x > maxX) maxX = wp.x;
            if (wp.z < minZ) minZ = wp.z;
            if (wp.z > maxZ) maxZ = wp.z;
            return { x: wp.x, z: wp.z };
          })
        );
      } else {
        const corners: [number, number][] = [
          [-halfW, -halfD],
          [halfW, -halfD],
          [halfW, halfD],
          [-halfW, halfD],
        ];
        for (let c = 0; c < 4; c++) {
          const lx = corners[c][0];
          const lz = corners[c][1];
          const wx = p.x + lx * cos + lz * sin;
          const wz = p.z - lx * sin + lz * cos;
          if (wx < minX) minX = wx;
          if (wx > maxX) maxX = wx;
          if (wz < minZ) minZ = wz;
          if (wz > maxZ) maxZ = wz;
        }
      }

      return {
        spec: b,
        x: p.x,
        z: p.z,
        halfW,
        halfD,
        cos,
        sin,
        isLandmark: Boolean(b.landmarkKind || b.mapLandmark),
        isCoreNamed: !b.id.startsWith('osm_'),
        polygons,
        minX,
        maxX,
        minZ,
        maxZ,
        districtName: districtNameById.get(b.district) ?? b.district,
      };
    });

    this.paths = PATHS.map((p) => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      const pts = p.points.map((pt) => {
        const w = geoToWorld(pt, 0);
        if (w.x < minX) minX = w.x;
        if (w.x > maxX) maxX = w.x;
        if (w.z < minZ) minZ = w.z;
        if (w.z > maxZ) maxZ = w.z;
        return { x: w.x, z: w.z };
      });
      return {
        id: p.id,
        name: p.name,
        surface: p.surface,
        width: p.widthMeters,
        points: pts,
        minX,
        maxX,
        minZ,
        maxZ,
      };
    });

    this.artworks = STUART_ARTWORKS.map((a) => {
      const w = geoToWorld(a.coord, 0);
      return {
        id: a.id,
        title: a.title,
        artist: a.artist,
        year: a.year,
        description: a.description,
        x: w.x,
        z: w.z,
      };
    });

    this.quickJumps = buildQuickJumpItems();

    this.backdrop = document.createElement('dialog');
    this.backdrop.className = 'hud-map-backdrop';
    this.backdrop.setAttribute('aria-labelledby', 'hud-map-title');
    this.backdrop.innerHTML = this.buildMarkup();
    this.container.appendChild(this.backdrop);

    this.canvas = this.backdrop.querySelector('#hud-map-canvas') as HTMLCanvasElement;
    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to initialize 2D campus map context');
    this.ctx = ctx;

    this.cursorReadoutEl = this.backdrop.querySelector('#hud-map-cursor-readout') as HTMLElement;
    this.tooltipEl = this.backdrop.querySelector('#hud-map-tooltip') as HTMLElement;
    this.selTitleEl = this.backdrop.querySelector('#hud-map-sel-title') as HTMLElement;
    this.selSubEl = this.backdrop.querySelector('#hud-map-sel-sub') as HTMLElement;
    this.btnSetWaypoint = this.backdrop.querySelector('#hud-map-btn-waypoint') as HTMLButtonElement;
    this.btnFastTravel = this.backdrop.querySelector('#hud-map-btn-fast-travel') as HTMLButtonElement;
    this.btnClearWaypoint = this.backdrop.querySelector('#hud-map-btn-clear-wp') as HTMLButtonElement;
    this.btnReportBug = this.backdrop.querySelector('#hud-map-btn-report-bug') as HTMLButtonElement;
    this.bugBadgeEl = this.backdrop.querySelector('#hud-map-bug-badge') as HTMLElement;
    this.sidebarEl = this.backdrop.querySelector('#hud-map-sidebar') as HTMLElement;
    this.sidebarToggleBtn = this.backdrop.querySelector('#hud-map-sidebar-toggle') as HTMLButtonElement;

    this.setPlacesOpen(!this.sidebarCollapsed);
    this.populateQuickJumps();
    this.wireEvents();

    const viewportEl = this.backdrop.querySelector('#hud-map-viewport') as HTMLElement;
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.resizeCanvas());
      this.resizeObserver.observe(viewportEl);
    }
    this.onResizeBound = () => this.resizeCanvas();
    window.addEventListener('resize', this.onResizeBound);
  }

  private buildMarkup(): string {
    return `
      <div class="hud-map-shell">
        <header class="hud-map-header">
          <h2 id="hud-map-title" class="hud-map-title">Campus map</h2>
          <div class="hud-map-header-actions">
            <button id="hud-map-sidebar-toggle" class="button" type="button" aria-controls="hud-map-sidebar">Places</button>
            <button id="hud-map-close" class="button" type="button" autofocus>Close <kbd aria-hidden="true">G</kbd></button>
          </div>
        </header>
        <div class="hud-map-body">
          <div id="hud-map-viewport" class="hud-map-viewport">
            <canvas id="hud-map-canvas" tabindex="0" aria-label="Campus map"
              aria-describedby="hud-map-keyboard-help"></canvas>
            <span class="hud-map-reticle" aria-hidden="true"></span>
            <span id="hud-map-keyboard-help" hidden>Use arrow keys to pan, plus or minus to zoom, and Enter to select the center.</span>
            <div class="hud-map-toolbar" role="group" aria-label="Map view">
              <button id="hud-map-zoom-out" class="button hud-map-zoom-step" type="button" aria-label="Zoom out">−</button>
              <button id="hud-map-zoom-in" class="button hud-map-zoom-step" type="button" aria-label="Zoom in">+</button>
              <button id="hud-map-center-player" class="button" type="button">Find me</button>
              <button id="hud-map-fit-campus" class="button" type="button">Fit campus</button>
            </div>
            <details class="hud-map-key">
              <summary>Map key</summary>
              <div class="hud-map-legend">
                <span class="hud-map-legend-item"><span class="hud-map-dot" style="background:${MAP_PALETTE.player}"></span>You, or the place you picked</span>
                <span class="hud-map-legend-item"><span class="hud-map-dot" style="background:${MAP_PALETTE.waypoint}"></span>Waypoint</span>
                <span class="hud-map-legend-item"><span class="hud-map-dot" style="background:${MAP_PALETTE.objective}"></span>Quest</span>
                <span class="hud-map-legend-item"><span class="hud-map-dot" style="background:${MAP_PALETTE.giver}"></span>Someone who needs a hand</span>
              </div>
              <fieldset class="hud-map-layers">
                <legend>Show on map</legend>
                <label><input type="checkbox" data-map-layer="transit" /> Transit</label>
                <label><input type="checkbox" data-map-layer="art" /> Campus art</label>
                <label><input type="checkbox" data-map-layer="reports" /> Problem reports</label>
                <p id="hud-map-bug-badge" class="hud-map-bug-badge"></p>
              </fieldset>
              <p id="hud-map-cursor-readout" class="hud-map-coords" hidden></p>
            </details>
            <div id="hud-map-tooltip" class="hud-map-tooltip"></div>
          </div>
          <aside id="hud-map-sidebar" class="hud-map-sidebar" aria-label="Campus places">
            <div class="hud-map-sidebar-head">
              <label for="hud-map-search">Find a place</label>
              <input id="hud-map-search" class="field" type="search" placeholder="Building or landmark" autocomplete="off" />
            </div>
            <div id="hud-map-sidebar-list" class="hud-map-sidebar-list"></div>
          </aside>
        </div>
        <footer class="hud-map-action-bar">
          <div class="hud-map-sel-info" aria-live="polite">
            <div id="hud-map-sel-title" class="hud-map-sel-title"></div>
            <div id="hud-map-sel-sub" class="hud-map-sel-sub"></div>
          </div>
          <div class="hud-map-sel-buttons">
            <button id="hud-map-btn-clear-wp" class="button" type="button" hidden>Clear waypoint</button>
            <button id="hud-map-btn-report-bug" class="button" type="button" hidden>Report a problem</button>
            <button id="hud-map-btn-waypoint" class="button" type="button" hidden>Set waypoint</button>
            <button id="hud-map-btn-fast-travel" class="button primary" type="button" hidden>Fast travel</button>
          </div>
        </footer>
      </div>
    `;
  }

  private populateQuickJumps(): void {
    const list = this.backdrop.querySelector('#hud-map-sidebar-list') as HTMLElement;
    const search = this.backdrop.querySelector('#hud-map-search') as HTMLInputElement;
    const empty = document.createElement('p');
    empty.className = 'hud-map-empty';
    empty.textContent = 'No matching places.';
    empty.setAttribute('role', 'status');
    empty.hidden = true;

    const featured = this.quickJumps.map((item) => ({
      label: item.name,
      sublabel: item.subtitle,
      coord: item.coord,
      building: this.buildings.find((building) => building.spec.id === item.buildingId),
    }));
    const featuredIds = new Set(this.quickJumps.map((item) => item.buildingId));
    const buildings = this.buildings
      .filter((building) => !featuredIds.has(building.spec.id) && building.spec.doorPortals.length > 0 &&
        (building.isCoreNamed || building.isLandmark))
      .sort((a, b) => a.spec.name.localeCompare(b.spec.name))
      .map((building) => ({
        label: building.spec.name,
        sublabel: building.districtName,
        coord: this.getBuildingEntrance(building) ?? { x: building.x, y: sampleElevation(building.x, building.z), z: building.z },
        building,
      }));
    const places = [...featured, ...buildings].map((pin, index) => {
      const row = document.createElement('button');
      row.className = 'hud-place-row';
      row.type = 'button';
      const isFeatured = index < featured.length;
      row.hidden = !isFeatured;
      row.setAttribute('aria-pressed', 'false');
      row.innerHTML = `
        <span class="hud-place-name">${escapeHtml(pin.label)}</span>
        <span class="hud-place-sub">${escapeHtml(pin.sublabel)}</span>
      `;

      row.addEventListener('click', () => {
        this.selectPlace(row);
        this.viewCenterX = pin.coord.x;
        this.viewCenterZ = pin.coord.z;
        this.zoom = Math.max(this.zoom, 0.85);
        this.selectedPin = pin;
        if (window.matchMedia('(max-width: 720px)').matches) {
          this.setPlacesOpen(false);
          this.canvas.focus();
        }
        this.refreshActionBar();
        this.render();
      });

      list.appendChild(row);
      const spec = pin.building?.spec;
      return {
        row,
        isFeatured,
        terms: `${pin.label} ${pin.sublabel} ${spec?.name ?? ''} ${spec?.shortName ?? ''}`.toLowerCase(),
      };
    });

    list.appendChild(empty);
    search.addEventListener('input', () => {
      const query = search.value.trim().toLowerCase();
      const words = query.split(/\s+/);
      for (const { row, terms, isFeatured } of places) {
        row.hidden = query ? !words.every((word) => terms.includes(word)) : !isFeatured;
      }
      list.scrollTop = 0;
      empty.hidden = places.some(({ row }) => !row.hidden);
    });
  }

  private selectPlace(row: HTMLButtonElement | null): void {
    this.selectedPlace?.setAttribute('aria-pressed', 'false');
    this.selectedPlace = row;
    row?.setAttribute('aria-pressed', 'true');
  }

  private setPlacesOpen(open: boolean): void {
    this.sidebarCollapsed = !open;
    this.sidebarEl.hidden = !open;
    this.sidebarToggleBtn.setAttribute('aria-expanded', String(open));
    if (this.opened) this.resizeCanvas();
  }

  private wireEvents(): void {
    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) {
        this.close();
      }
    });

    this.backdrop.querySelector('#hud-map-close')?.addEventListener('click', () => {
      this.close();
    });

    this.sidebarToggleBtn.addEventListener('click', () => {
      this.setPlacesOpen(this.sidebarCollapsed);
    });

    this.backdrop.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    this.backdrop.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.code === 'KeyG' && !event.repeat && !(event.target instanceof HTMLInputElement)) {
        this.close();
      }
    });

    for (const input of this.backdrop.querySelectorAll<HTMLInputElement>('[data-map-layer]')) {
      const layer = input.dataset.mapLayer as keyof typeof this.layers;
      input.addEventListener('change', () => {
        this.layers[layer] = input.checked;
        this.tooltipEl.classList.remove('visible');
        this.render();
      });
    }

    this.backdrop.querySelector('#hud-map-zoom-in')?.addEventListener('click', () => {
      this.setZoom(this.zoom * 1.35);
    });
    this.backdrop.querySelector('#hud-map-zoom-out')?.addEventListener('click', () => {
      this.setZoom(this.zoom / 1.35);
    });
    this.backdrop.querySelector('#hud-map-center-player')?.addEventListener('click', () => {
      if (this.latestPlayerState) {
        this.viewCenterX = this.latestPlayerState.position.x;
        this.viewCenterZ = this.latestPlayerState.position.z;
        this.zoom = Math.max(this.zoom, 0.65);
        this.render();
      }
    });
    this.backdrop.querySelector('#hud-map-fit-campus')?.addEventListener('click', () => {
      this.fitCampus();
    });

    this.btnSetWaypoint.addEventListener('click', () => {
      if (!this.selectedPin) return;
      this.latestWaypoint = { coord: { ...this.selectedPin.coord }, label: this.selectedPin.label };
      this.callbacks.onSetWaypoint?.(this.selectedPin.coord, this.selectedPin.label);
      this.refreshActionBar();
      this.render();
    });

    this.btnFastTravel.addEventListener('click', () => {
      if (!this.selectedPin) return;
      const pin = this.selectedPin;
      this.callbacks.onFastTravel?.(pin.coord, pin.label, true);
      this.close();
    });

    this.btnClearWaypoint.addEventListener('click', () => {
      this.latestWaypoint = null;
      this.callbacks.onClearWaypoint?.();
      this.refreshActionBar();
      this.canvas.focus();
      this.render();
    });

    this.btnReportBug.addEventListener('click', () => {
      if (!this.selectedPin) return;
      const pin = this.selectedPin;
      const dist = this.findDistrictAt(pin.coord.x, pin.coord.z);
      const tree = findNearestTree(pin.coord.x, pin.coord.z, 22);
      this.callbacks.onReportBug?.({
        coord: { ...pin.coord },
        label: pin.label,
        districtId: pin.building?.spec.district ?? dist?.id ?? null,
        districtName: pin.building?.districtName ?? dist?.name ?? 'UCSD Campus',
        buildingId: pin.building?.spec.id,
        buildingName: pin.building?.spec.name,
        treeSpecies: tree ? `${tree.commonName} (${tree.botanicalName})` : undefined,
      });
    });

    const viewportEl = this.backdrop.querySelector('#hud-map-viewport') as HTMLElement;

    const startPan = (event: PointerEvent) => {
      this.panPointer = event.pointerId;
      this.panStartClientX = event.clientX;
      this.panStartClientY = event.clientY;
      this.panStartViewX = this.viewCenterX;
      this.panStartViewZ = this.viewCenterZ;
      this.panMovedPx = 0;
    };
    // Two fingers zoom around the point between them.
    let pinch: { first: PointerEvent; second: PointerEvent } | null = null;
    let firstFinger: PointerEvent | null = null;

    this.canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || pinch) return;
      if (this.panPointer !== null) {
        if (event.pointerType === 'mouse' || !firstFinger) return;
        this.canvas.setPointerCapture(event.pointerId);
        pinch = { first: firstFinger, second: event };
        return;
      }
      firstFinger = event;
      this.canvas.setPointerCapture(event.pointerId);
      startPan(event);
    });

    this.canvas.addEventListener('pointermove', (event) => {
      if (event.pointerId === firstFinger?.pointerId) firstFinger = event;
      if (pinch) {
        const { first, second } = pinch;
        if (event.pointerId === first.pointerId) pinch.first = event;
        else if (event.pointerId === second.pointerId) pinch.second = event;
        else return;
        const apart = (a: PointerEvent, b: PointerEvent) => Math.max(20, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY));
        const rect = this.canvas.getBoundingClientRect();
        const middle = (key: 'clientX' | 'clientY') => (pinch!.first[key] + pinch!.second[key]) / 2;
        this.setZoomAroundScreenPoint(this.zoom * apart(pinch.first, pinch.second) / apart(first, second),
          middle('clientX') - rect.left, middle('clientY') - rect.top);
        return;
      }
      if (event.pointerId === this.panPointer) {
        const dx = event.clientX - this.panStartClientX;
        const dy = event.clientY - this.panStartClientY;
        this.panMovedPx = Math.max(this.panMovedPx, Math.hypot(dx, dy));
        if (this.panMovedPx < 5) return;
        viewportEl.classList.add('panning');
        this.moveCenter(this.panStartViewX - dx / this.zoom, this.panStartViewZ - dy / this.zoom);
      } else if (this.panPointer === null && event.pointerType !== 'touch') {
        this.updateHover(event.clientX, event.clientY);
      }
    });

    const endPan = (event: PointerEvent) => {
      if (pinch) {
        const { first, second } = pinch;
        if (event.pointerId !== first.pointerId && event.pointerId !== second.pointerId) return;
        // The finger that stays goes on moving the map.
        pinch = null;
        firstFinger = event.pointerId === first.pointerId ? second : first;
        startPan(firstFinger);
        this.panMovedPx = 5;
        return;
      }
      if (event.pointerId !== this.panPointer) return;
      this.panPointer = null;
      firstFinger = null;
      viewportEl.classList.remove('panning');
      if (event.type === 'pointerup' && this.panMovedPx < 5) {
        this.handleMapClick(event.clientX, event.clientY);
      }
    };
    this.canvas.addEventListener('pointerup', endPan);
    this.canvas.addEventListener('pointercancel', endPan);
    this.canvas.addEventListener('lostpointercapture', endPan);

    this.canvas.addEventListener('keydown', (event) => {
      const step = 48 / this.zoom;
      switch (event.key) {
        case 'ArrowLeft': this.moveCenter(this.viewCenterX - step, this.viewCenterZ); break;
        case 'ArrowRight': this.moveCenter(this.viewCenterX + step, this.viewCenterZ); break;
        case 'ArrowUp': this.moveCenter(this.viewCenterX, this.viewCenterZ - step); break;
        case 'ArrowDown': this.moveCenter(this.viewCenterX, this.viewCenterZ + step); break;
        case '+':
        case '=': this.setZoom(this.zoom * 1.35); break;
        case '-': this.setZoom(this.zoom / 1.35); break;
        case 'Enter':
          this.selectMapPoint(this.screenToWorld(this.canvasCssW / 2, this.canvasCssH / 2));
          break;
        default: return;
      }
      event.preventDefault();
    });

    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (!this.opened) return;
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const sx = e.clientX - rect.left;
        const sy = e.clientY - rect.top;
        const factor = e.deltaY < 0 ? 1.16 : 1 / 1.16;
        this.setZoomAroundScreenPoint(this.zoom * factor, sx, sy);
      },
      { passive: false }
    );

    this.canvas.addEventListener('pointerleave', () => {
      this.tooltipEl.classList.remove('visible');
    });
  }

  private moveCenter(x: number, z: number): void {
    this.viewCenterX = clamp(x, -2600, 1700);
    this.viewCenterZ = clamp(z, -1900, 2400);
    this.tooltipEl.classList.remove('visible');
    this.render();
  }

  private ensureTerrainLayer(): HTMLCanvasElement {
    if (this.terrainLayerCanvas) return this.terrainLayerCanvas;

    const size = 420;
    const offscreen = document.createElement('canvas');
    offscreen.width = size;
    offscreen.height = size;
    const octx = offscreen.getContext('2d');
    if (!octx) {
      this.terrainLayerCanvas = offscreen;
      return offscreen;
    }

    const img = octx.createImageData(size, size);
    const data = img.data;
    const step = WORLD_SIZE_METERS / size;
    for (let py = 0; py < size; py++) {
      const z = WORLD_MIN_Z + (py + 0.5) * step;
      for (let px = 0; px < size; px++) {
        const x = WORLD_MIN_X + (px + 0.5) * step;
        const elevation = sampleElevation(x, z);
        const i = (py * size + px) * 4;
        const water = elevation <= OCEAN_Y + 0.2 || (x < -1545 && elevation < OCEAN_Y + 1.2);
        const highGround = clamp((elevation - OCEAN_Y) / 135, 0, 1);
        data[i] = water ? 156 : 218 + highGround * 12;
        data[i + 1] = water ? 198 : 226 + highGround * 10;
        data[i + 2] = water ? 222 : 215 + highGround * 12;
        data[i + 3] = 255;
      }
    }

    octx.putImageData(img, 0, 0);
    this.terrainLayerCanvas = offscreen;
    return offscreen;
  }

  private resizeCanvas(): void {
    const viewportEl = this.backdrop.querySelector('#hud-map-viewport') as HTMLElement | null;
    if (!viewportEl) return;
    const rect = viewportEl.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;

    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvasCssW = rect.width;
    this.canvasCssH = rect.height;
    this.canvas.width = Math.round(rect.width * this.dpr);
    this.canvas.height = Math.round(rect.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    if (this.opened) {
      this.render();
    }
  }

  private screenToWorld(sx: number, sy: number): WorldCoord {
    const wx = this.viewCenterX + (sx - this.canvasCssW * 0.5) / this.zoom;
    const wz = this.viewCenterZ + (sy - this.canvasCssH * 0.5) / this.zoom;
    return { x: wx, y: sampleElevation(wx, wz), z: wz };
  }

  private worldToScreenX(wx: number): number {
    return this.canvasCssW * 0.5 + (wx - this.viewCenterX) * this.zoom;
  }

  private worldToScreenY(wz: number): number {
    return this.canvasCssH * 0.5 + (wz - this.viewCenterZ) * this.zoom;
  }

  private setZoom(nextZoom: number): void {
    this.setZoomAroundScreenPoint(nextZoom, this.canvasCssW * 0.5, this.canvasCssH * 0.5);
  }

  private setZoomAroundScreenPoint(nextZoom: number, sx: number, sy: number): void {
    const clamped = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
    const before = this.screenToWorld(sx, sy);
    this.zoom = clamped;
    this.viewCenterX = before.x - (sx - this.canvasCssW * 0.5) / this.zoom;
    this.viewCenterZ = before.z - (sy - this.canvasCssH * 0.5) / this.zoom;
    this.render();
  }

  private fitCampus(): void {
    this.viewCenterX = -320;
    this.viewCenterZ = 220;
    const fitW = (this.canvasCssW * 0.88) / 3100;
    const fitH = (this.canvasCssH * 0.88) / 3100;
    this.zoom = clamp(Math.min(fitW, fitH), MIN_ZOOM, MAX_ZOOM);
    this.render();
  }

  private findBuildingAt(wx: number, wz: number): MapBuilding | null {
    // Prefer core named/landmark buildings first if footprints overlap
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.buildings.length; i++) {
        const b = this.buildings[i];
        if (pass === 0 && !b.isCoreNamed && !b.isLandmark) continue;
        if (pass === 1 && (b.isCoreNamed || b.isLandmark)) continue;
        if (wx < b.minX || wx > b.maxX || wz < b.minZ || wz > b.maxZ) continue;

        if (b.polygons) {
          if (b.polygons.some((ring) => pointInPolygon(wx, wz, ring))) return b;
        } else {
          const dx = wx - b.x;
          const dz = wz - b.z;
          const lx = dx * b.cos - dz * b.sin;
          const lz = dx * b.sin + dz * b.cos;
          if (Math.abs(lx) <= b.halfW && Math.abs(lz) <= b.halfD) {
            return b;
          }
        }
      }
    }
    return null;
  }

  private findArtworkNear(wx: number, wz: number): MapArtwork | null {
    const hitRadiusM = Math.max(16, 14 / this.zoom);
    let best: MapArtwork | null = null;
    let bestDist = hitRadiusM;
    for (let i = 0; i < this.artworks.length; i++) {
      const a = this.artworks[i];
      const d = Math.hypot(wx - a.x, wz - a.z);
      if (d < bestDist) {
        bestDist = d;
        best = a;
      }
    }
    return best;
  }

  setBugReports(reports: readonly BugReport[]): void {
    this.bugReports = reports;
    const openCnt = reports.filter((r) => r.status === 'open' || r.status === 'in_progress').length;
    const shippedCnt = reports.filter((r) => r.status === 'fixed' || r.status === 'shipped').length;
    this.bugBadgeEl.textContent = `${openCnt} open, ${shippedCnt} fixed`;
    if (this.opened) this.render();
  }

  private findBugNear(wx: number, wz: number): BugReport | null {
    const hitRadiusM = Math.max(14, 14 / this.zoom);
    let best: BugReport | null = null;
    let bestDist = hitRadiusM;
    for (let i = 0; i < this.bugReports.length; i++) {
      const r = this.bugReports[i];
      const d = Math.hypot(wx - r.worldCoord.x, wz - r.worldCoord.z);
      if (d < bestDist) {
        bestDist = d;
        best = r;
      }
    }
    return best;
  }

  private findDistrictAt(wx: number, wz: number): MapDistrict | null {
    let best: MapDistrict | null = null;
    let bestScore = Infinity;
    for (let i = 0; i < this.districts.length; i++) {
      const d = this.districts[i];
      const dist = Math.hypot(wx - d.x, wz - d.z);
      const norm = dist / Math.max(1, d.radius);
      if (norm < bestScore) {
        bestScore = norm;
        best = d;
      }
    }
    return bestScore <= 2.4 ? best : null;
  }

  private updateHover(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const world = this.screenToWorld(sx, sy);

    this.hoverBug = this.layers.reports ? this.findBugNear(world.x, world.z) : null;
    this.hoverArtwork = this.layers.art && !this.hoverBug ? this.findArtworkNear(world.x, world.z) : null;
    this.hoverBuilding = this.zoom < 0.6 || this.hoverBug || this.hoverArtwork ? null : this.findBuildingAt(world.x, world.z);
    const nearTree = this.zoom >= 1.15 ? findNearestTree(world.x, world.z, 12) : null;

    const geo = worldToGeo(world.x, world.z);
    const elevStr = world.y <= OCEAN_Y + 0.3 ? 'sea level' : `${Math.round(world.y - OCEAN_Y)} m above the sea`;
        this.cursorReadoutEl.hidden = false;
    this.cursorReadoutEl.textContent =
      `${geo.lat.toFixed(5)}°, ${geo.lon.toFixed(5)}°, ${elevStr}`;

    if (this.hoverBug) {
      const r = this.hoverBug;
      const statusLabel = r.status.replace('_', ' ');
      this.tooltipEl.innerHTML = `
        <div class="hud-map-tooltip-name">${escapeHtml(r.title)}</div>
        <div class="hud-map-tooltip-meta">Report ${escapeHtml(r.id)}, ${escapeHtml(statusLabel)}</div>
        ${r.fixNotes ? `<div>${escapeHtml(r.fixNotes)}</div>` : ''}
      `;
      this.positionTooltip(sx, sy);
    } else if (this.hoverArtwork) {
      const a = this.hoverArtwork;
      this.tooltipEl.innerHTML = `
        <div class="hud-map-tooltip-name">${escapeHtml(a.title)}</div>
        <div class="hud-map-tooltip-meta">Stuart Collection, ${escapeHtml(a.artist)} (${a.year})</div>
        <div>${escapeHtml(a.description)}</div>
      `;
      this.positionTooltip(sx, sy);
    } else if (this.hoverBuilding) {
      const b = this.hoverBuilding;
      this.tooltipEl.innerHTML = `
        <div class="hud-map-tooltip-name">${escapeHtml(b.spec.name)}</div>
        <div class="hud-map-tooltip-meta">${escapeHtml(b.districtName)}, ${b.spec.stories} ${b.spec.stories === 1 ? 'floor' : 'floors'}, ${Math.round(b.spec.height)} m tall</div>
        ${b.spec.description ? `<div>${escapeHtml(b.spec.description)}</div>` : ''}
      `;
      this.positionTooltip(sx, sy);
    } else if (nearTree) {
      this.tooltipEl.innerHTML = `
        <div class="hud-map-tooltip-name">${escapeHtml(nearTree.commonName)}</div>
        <div class="hud-map-tooltip-meta"><i>${escapeHtml(nearTree.botanicalName)}</i>, ${Math.round(nearTree.heightMeters)} m tall</div>
      `;
      this.positionTooltip(sx, sy);
    } else {
      this.tooltipEl.classList.remove('visible');
    }

    this.render();
  }

  private positionTooltip(sx: number, sy: number): void {
    this.tooltipEl.classList.add('visible');
    const left = Math.max(8, Math.min(sx + 16, this.canvasCssW - this.tooltipEl.offsetWidth - 8));
    const top = Math.max(8, Math.min(sy + 16, this.canvasCssH - this.tooltipEl.offsetHeight - 8));
    this.tooltipEl.style.left = `${left}px`;
    this.tooltipEl.style.top = `${top}px`;
  }

  private handleMapClick(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    this.selectMapPoint(this.screenToWorld(sx, sy));
  }

  private selectMapPoint(world: WorldCoord): void {
    this.selectPlace(null);

    const art = this.layers.art ? this.findArtworkNear(world.x, world.z) : null;
    const bld = art ? null : this.findBuildingAt(world.x, world.z);
    const dist = this.findDistrictAt(world.x, world.z);

    let label = 'Dropped pin';
    let sublabel = 'La Jolla';
    let targetCoord: WorldCoord = world;

    if (art) {
      label = art.title;
      sublabel = `Stuart Collection, ${art.artist} (${art.year})`;
      targetCoord = { x: art.x, y: sampleElevation(art.x, art.z), z: art.z };
    } else if (bld) {
      label = bld.spec.name;
      sublabel = bld.districtName;
      targetCoord = this.getBuildingEntrance(bld) ?? world;
    } else if (world.x < -1545 || world.y <= OCEAN_Y + 0.25) {
      label = 'Pacific Ocean';
      sublabel = 'Off La Jolla Shores';
    } else if (dist) {
      label = dist.name;
      sublabel = dist.subtitle;
    }

    this.selectedPin = {
      coord: targetCoord,
      label,
      sublabel,
      building: bld ?? undefined,
    };

    this.refreshActionBar();
    this.render();
  }

  private getBuildingEntrance(building: MapBuilding): WorldCoord | null {
    const entrance = building.spec.doorPortals[0];
    if (!entrance) return null;
    const [offsetX, , offsetZ] = entrance.localOffset;
    const x = building.x + offsetX * building.cos + offsetZ * building.sin;
    const z = building.z - offsetX * building.sin + offsetZ * building.cos;
    return { x, y: sampleElevation(x, z), z };
  }

  private refreshActionBar(): void {
    const hasPin = Boolean(this.selectedPin);
    this.btnSetWaypoint.hidden = !hasPin;
    this.btnFastTravel.hidden = !hasPin;
    this.btnReportBug.hidden = !hasPin;
    this.btnClearWaypoint.hidden = !this.latestWaypoint;

    if (this.selectedPin) {
      const distStr = this.latestPlayerState
        ? `, ${Math.round(distanceMeters2D(this.latestPlayerState.position, this.selectedPin.coord))} m from you`
        : '';
      this.selTitleEl.textContent = this.selectedPin.label;
      const waypoint = this.latestWaypoint?.coord;
      const isWaypoint = waypoint && distanceMeters2D(waypoint, this.selectedPin.coord) < 0.01;
      this.selSubEl.textContent = `${this.selectedPin.sublabel}${distStr}${isWaypoint ? ', waypoint set' : ''}`;
    } else {
      this.selTitleEl.textContent = this.latestWaypoint ? `Waypoint: ${this.latestWaypoint.label}` : 'Choose a destination';
      this.selSubEl.textContent = 'Select a place or a point on the map.';
    }
  }

  open(
    playerState: StudentState,
    trafficVehicles?: readonly TrafficVehicleState[],
    activeObjective?: ObjectiveView | null,
    customWaypoint?: CampusWaypoint | null
  ): void {
    this.latestPlayerState = playerState;
    this.latestTraffic = trafficVehicles ?? [];
    this.latestObjective = activeObjective ?? null;
    this.latestWaypoint = customWaypoint ?? null;

    this.selectedPin = null;
    this.selectPlace(null);
    if (!this.opened) this.backdrop.showModal();
    this.opened = true;
    this.resizeCanvas();

    // Center comfortably near player at an informative campus zoom on open
    this.viewCenterX = playerState.position.x;
    this.viewCenterZ = playerState.position.z;
    this.zoom = clamp(this.zoom, 0.34, 0.72);

    this.refreshActionBar();
    this.render(playerState, trafficVehicles, activeObjective, customWaypoint);
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    if (this.panPointer !== null && this.canvas.hasPointerCapture(this.panPointer)) {
      this.canvas.releasePointerCapture(this.panPointer);
    }
    this.panPointer = null;
    this.canvas.parentElement?.classList.remove('panning');
    this.backdrop.close();
    this.tooltipEl.classList.remove('visible');
    this.callbacks.onClose?.();
  }

  isOpen(): boolean {
    return this.opened;
  }

  render(
    playerState?: StudentState,
    trafficVehicles?: readonly TrafficVehicleState[],
    activeObjective?: ObjectiveView | null,
    customWaypoint?: CampusWaypoint | null
  ): void {
    if (playerState !== undefined) this.latestPlayerState = playerState;
    if (trafficVehicles !== undefined) this.latestTraffic = trafficVehicles;
    if (activeObjective !== undefined) this.latestObjective = activeObjective;
    if (customWaypoint !== undefined) {
      this.latestWaypoint = customWaypoint;
      this.btnClearWaypoint.hidden = !this.latestWaypoint;
    }

    if (!this.opened) return;

    const ctx = this.ctx;
    const w = this.canvasCssW;
    const h = this.canvasCssH;

    // 1. Background ocean fill
    ctx.fillStyle = MAP_PALETTE.water;
    ctx.fillRect(0, 0, w, h);

    // The survey stops short of the edges when zoomed out, and there is only land to the east.
    const inland = this.worldToScreenX(-1500);
    ctx.fillStyle = '#e4ebe1';
    ctx.fillRect(inland, 0, Math.max(0, w - inland), h);

    // 2. Topographic terrain & Pacific Ocean bluffs layer (4200m x 4200m)
    const terrainImg = this.ensureTerrainLayer();
    const tLeft = this.worldToScreenX(WORLD_MIN_X);
    const tTop = this.worldToScreenY(WORLD_MIN_Z);
    const tSizePx = WORLD_SIZE_METERS * this.zoom;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(terrainImg, tLeft, tTop, tSizePx, tSizePx);

    const viewMinW = this.screenToWorld(0, 0);
    const viewMaxW = this.screenToWorld(w, h);

    if (viewMinW.x < -1500) {
      ctx.fillStyle = '#1d4d74';
      ctx.font = `600 17px ${MAP_FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('Pacific Ocean', this.worldToScreenX(-1950), this.worldToScreenY(600));
    }

    // Roads remain visible in the overview. Smaller paths appear as the map zooms in.
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < this.paths.length; i++) {
      const path = this.paths[i];
      if (
        path.maxX + 30 < viewMinW.x ||
        path.minX - 30 > viewMaxW.x ||
        path.maxZ + 30 < viewMinW.z ||
        path.minZ - 30 > viewMaxW.z
      ) {
        continue;
      }

      const road = path.surface === 'asphalt';
      const rail = path.surface === 'trolley_track';
      if ((rail && !this.layers.transit) || (!road && !rail && this.zoom < 0.24)) continue;

      ctx.strokeStyle = rail ? MAP_PALETTE.transit : road ? MAP_PALETTE.road : MAP_PALETTE.walk;
      ctx.lineWidth = rail ? 1.5 : road ? Math.max(1.3, path.width * this.zoom * 0.62) : Math.max(0.65, path.width * this.zoom * 0.38);
      ctx.setLineDash(rail ? [4, 4] : []);
      ctx.beginPath();
      for (let j = 0; j < path.points.length; j++) {
        const sx = this.worldToScreenX(path.points[j].x);
        const sy = this.worldToScreenY(path.points[j].z);
        if (j === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Building footprints share a single style until selected.
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (
        b.maxX < viewMinW.x ||
        b.minX > viewMaxW.x ||
        b.maxZ < viewMinW.z ||
        b.minZ > viewMaxW.z
      ) {
        continue;
      }

      const isSelected = this.selectedPin?.building === b;

      ctx.beginPath();
      if (b.polygons) {
        for (const ring of b.polygons) {
          for (let p = 0; p < ring.length; p++) {
            const sx = this.worldToScreenX(ring[p].x);
            const sy = this.worldToScreenY(ring[p].z);
            if (p === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.closePath();
        }
      } else {
        const corners: [number, number][] = [
          [-b.halfW, -b.halfD],
          [b.halfW, -b.halfD],
          [b.halfW, b.halfD],
          [-b.halfW, b.halfD],
        ];
        for (let c = 0; c < 4; c++) {
          const lx = corners[c][0];
          const lz = corners[c][1];
          const wx = b.x + lx * b.cos + lz * b.sin;
          const wz = b.z - lx * b.sin + lz * b.cos;
          const sx = this.worldToScreenX(wx);
          const sy = this.worldToScreenY(wz);
          if (c === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
      }
      ctx.closePath();

      ctx.fillStyle = isSelected ? MAP_PALETTE.selection : MAP_PALETTE.building;
      ctx.fill();
      ctx.strokeStyle = isSelected ? MAP_PALETTE.ink : MAP_PALETTE.buildingEdge;
      ctx.lineWidth = isSelected ? 1.5 : 0.45;
      ctx.stroke();
    }

    this.drawPlaceLabels(ctx, w, h);

    // 8. Stuart Collection Artworks
    for (let i = 0; this.layers.art && i < this.artworks.length; i++) {
      const a = this.artworks[i];
      const sx = this.worldToScreenX(a.x);
      const sy = this.worldToScreenY(a.z);
      if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;

      const r = this.hoverArtwork === a ? 6.5 : 4.5;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = MAP_PALETTE.art;
      ctx.strokeStyle = MAP_PALETTE.outline;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.restore();

      if (this.zoom >= 0.45) {
        ctx.font = `700 12px ${MAP_FONT}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = MAP_PALETTE.art;
        ctx.fillText(a.title, sx + 8, sy + 3);
      }
    }

    // 9. Live Traffic: Blue Line Trolley & Triton Shuttles
    for (let i = 0; this.layers.transit && i < this.latestTraffic.length; i++) {
      const v = this.latestTraffic[i];
      const sx = this.worldToScreenX(v.position.x);
      const sy = this.worldToScreenY(v.position.z);
      if (sx < -20 || sx > w + 20 || sy < -20 || sy > h + 20) continue;

      if (v.kind === 'blue_line_trolley') {
        ctx.fillStyle = MAP_PALETTE.transit;
        ctx.strokeStyle = MAP_PALETTE.outline;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (v.kind === 'campus_shuttle') {
        ctx.fillStyle = MAP_PALETTE.outline;
        ctx.strokeStyle = MAP_PALETTE.transit;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(sx, sy, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // 10. Dashed GPS line from Player to Custom Waypoint
    if (this.latestPlayerState && this.latestWaypoint) {
      const px = this.worldToScreenX(this.latestPlayerState.position.x);
      const py = this.worldToScreenY(this.latestPlayerState.position.z);
      const wx = this.worldToScreenX(this.latestWaypoint.coord.x);
      const wy = this.worldToScreenY(this.latestWaypoint.coord.z);
      ctx.save();
      ctx.strokeStyle = MAP_PALETTE.waypoint;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 6]);
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.restore();
    }

    // 11. Quest markers, with the current target on top
    for (const [index, marker] of [...(this.latestObjective?.markers.entries() ?? [])].reverse()) {
      const x = this.worldToScreenX(marker.at.x);
      const y = this.worldToScreenY(marker.at.z);
      ctx.fillStyle = marker.kind === 'giver' ? MAP_PALETTE.giver : marker.kind === 'guard' ? MAP_PALETTE.guard : MAP_PALETTE.objective;
      ctx.strokeStyle = MAP_PALETTE.outline;
      ctx.lineWidth = 2;
      if (marker.radius) {
        ctx.save();
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.arc(x, y, marker.radius * this.zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      if (marker.kind === 'giver') {
        ctx.moveTo(x, y - 7);
        ctx.lineTo(x + 7, y);
        ctx.lineTo(x, y + 7);
        ctx.lineTo(x - 7, y);
        ctx.closePath();
      } else {
        ctx.arc(x, y, index === 0 ? 7 : 4.5, 0, Math.PI * 2);
      }
      ctx.stroke();
      ctx.fill();
    }

    // 12. Custom GPS Waypoint Pin
    if (this.latestWaypoint) {
      const gx = this.worldToScreenX(this.latestWaypoint.coord.x);
      const gy = this.worldToScreenY(this.latestWaypoint.coord.z);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = MAP_PALETTE.waypoint;
      ctx.strokeStyle = MAP_PALETTE.outline;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-4, -4, 8, 8);
      ctx.strokeRect(-4, -4, 8, 8);
      ctx.restore();

    }

    // 13. Selected destination
    if (this.selectedPin) {
      const sx = this.worldToScreenX(this.selectedPin.coord.x);
      const sy = this.worldToScreenY(this.selectedPin.coord.z);
      ctx.fillStyle = MAP_PALETTE.selection;
      ctx.strokeStyle = MAP_PALETTE.outline;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // 13b. Live Bug Report Pins
    for (let i = 0; this.layers.reports && i < this.bugReports.length; i++) {
      const r = this.bugReports[i];
      const bx = this.worldToScreenX(r.worldCoord.x);
      const by = this.worldToScreenY(r.worldCoord.z);
      if (bx < -20 || bx > w + 20 || by < -20 || by > h + 20) continue;

      const isResolved = r.status === 'fixed' || r.status === 'shipped';
      const isProgress = r.status === 'in_progress';
      const fill = isResolved ? '#11694a' : isProgress ? '#b34700' : '#b3201c';
      ctx.fillStyle = fill;
      ctx.strokeStyle = MAP_PALETTE.outline;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(bx, by, 4.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (this.zoom >= 0.65 || this.hoverBug === r) {
        ctx.font = `700 12px ${MAP_FONT}`;
        ctx.textAlign = 'left';
        ctx.fillStyle = fill;
        ctx.fillText(r.id, bx + 7, by + 3);
      }
    }

    // 14. Live Player Arrow
    if (this.latestPlayerState) {
      const px = this.worldToScreenX(this.latestPlayerState.position.x);
      const py = this.worldToScreenY(this.latestPlayerState.position.z);
      const yaw = this.latestPlayerState.yaw;
      const angle = Math.atan2(Math.sin(yaw), -Math.cos(yaw));

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.fillStyle = MAP_PALETTE.player;
      ctx.strokeStyle = MAP_PALETTE.outline;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 7);
      ctx.lineTo(0, 3.5);
      ctx.lineTo(-7, 7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 15. Scale Bar & North Compass Indicator
    this.drawScaleAndCompass(ctx, w, h);
  }

  private drawPlaceLabels(ctx: CanvasRenderingContext2D, width: number, height: number): void {
    const boxes: { left: number; right: number; top: number; bottom: number }[] = [];
    for (const marker of [this.latestPlayerState?.position, this.latestObjective?.markers[0]?.at,
      this.latestWaypoint?.coord, this.selectedPin?.coord]) {
      if (!marker) continue;
      const sx = this.worldToScreenX(marker.x);
      const sy = this.worldToScreenY(marker.z);
      boxes.push({ left: sx - 9, right: sx + 9, top: sy - 9, bottom: sy + 9 });
    }

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.fillStyle = MAP_PALETTE.ink;
    ctx.strokeStyle = MAP_PALETTE.land;

    const drawLabel = (text: string, x: number, z: number) => {
      const sx = this.worldToScreenX(x);
      const sy = this.worldToScreenY(z);
      if (sx < 0 || sx > width || sy < 62 || sy > height - 44) return;

      const half = ctx.measureText(text).width / 2 + 6;
      const box = { left: sx - half, right: sx + half, top: sy - 9, bottom: sy + 9 };
      if (box.left < 8 || box.right > width - 8 || boxes.some((other) =>
        box.left < other.right && box.right > other.left && box.top < other.bottom && box.bottom > other.top
      )) return;

      ctx.strokeText(text, sx, sy);
      ctx.fillText(text, sx, sy);
      boxes.push(box);
    };

    if (this.zoom < 0.85) {
      ctx.font = `700 13px ${MAP_FONT}`;
      for (const district of this.districts) {
        drawLabel(district.shortLabel, district.x, district.z + 16 / this.zoom);
      }
    } else {
      ctx.font = `650 13px ${MAP_FONT}`;
      for (const building of this.buildings) {
        if (building.isLandmark || (this.zoom >= 1.2 && building.isCoreNamed)) {
          drawLabel(building.spec.shortName, building.x, building.z);
        }
      }
    }
    ctx.restore();
  }

  private drawScaleAndCompass(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    // Pick a clean metric scale bar length (50, 100, 200, 500, 1000m)
    const candidates = [50, 100, 200, 500, 1000];
    let scaleMeters = candidates[candidates.length - 1];
    for (const c of candidates) {
      const px = c * this.zoom;
      if (px >= 64 && px <= 165) {
        scaleMeters = c;
        break;
      }
    }
    const barPx = scaleMeters * this.zoom;
    const bx = 16;
    const by = h - 18;

    ctx.strokeStyle = MAP_PALETTE.ink;
    ctx.fillStyle = MAP_PALETTE.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + barPx, by);
    ctx.stroke();
    ctx.font = `600 14px ${MAP_FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(`${scaleMeters} m`, bx, by - 8);

    // North is up
    ctx.textAlign = 'right';
    ctx.font = `700 16px ${MAP_FONT}`;
    ctx.fillText('N', w - 18, by + 2);
    ctx.beginPath();
    ctx.moveTo(w - 23.5, by - 24);
    ctx.lineTo(w - 18.5, by - 13);
    ctx.lineTo(w - 28.5, by - 13);
    ctx.closePath();
    ctx.fill();
  }

  dispose(): void {
    window.removeEventListener('resize', this.onResizeBound);
    this.resizeObserver?.disconnect();
    this.backdrop.remove();
  }
}
