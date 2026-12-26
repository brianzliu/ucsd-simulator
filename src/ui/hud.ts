import {
  type ChatMessage,
  type NpcPersona,
  OPENROUTER_MODEL_OPTIONS,
  OpenRouterNpcChatClient,
  generateNpcPersona,
  getNpcDialogueChoices,
} from '../game/npcChat';
import { clockText } from '../game/story/engine';
import type {
  LocomotionMode,
  ObjectiveView,
  PedestrianState,
  StudentState,
  TrafficVehicleState,
} from '../types/game';
import type { PathSurface, WorldCoord } from '../types/world';
import { BUILDINGS, DISTRICTS, PATHS } from '../world/campusData';
import { findNearestTree } from '../world/foliage';
import { geoToWorld, worldToGeo } from '../world/projection';
import { OCEAN_Y, sampleElevation } from '../world/terrain';
import { BugReportClient } from './bugReportClient';
import { BugReportModal } from './bugReportPanel';
import { CampusMapModal } from './campusMapModal';
import { hasOwnName } from '../world/buildingNames';
import { buildChangelogMarkup } from './changelog';
import { buildControlsMarkup } from './controls';
import { buildCreditsMarkup } from './credits';
import { sendKey, tapKey } from './touch';
import { MAP_FONT, MAP_PALETTE } from './mapPalette';
import './gameUi.css';

const RADAR_SHORE_CACHE = new Map<number, number>();

function getRadarShoreX(wz: number): number {
  const bucketZ = Math.round(wz / 25) * 25;
  const cached = RADAR_SHORE_CACHE.get(bucketZ);
  if (cached !== undefined) return cached;
  let lo = -1950;
  let hi = -1350;
  for (let i = 0; i < 12; i++) {
    const mid = (lo + hi) * 0.5;
    if (sampleElevation(mid, bucketZ) <= OCEAN_Y + 0.05) {
      lo = mid;
    } else {
      hi = mid;
    }
  }
  const shoreX = (lo + hi) * 0.5;
  RADAR_SHORE_CACHE.set(bucketZ, shoreX);
  return shoreX;
}

interface RadarBuilding {
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  cos: number;
  sin: number;
  polygons: { x: number; z: number }[][] | null;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface RadarPath {
  surface: PathSurface;
  width: number;
  isElevated: boolean;
  points: { x: number; z: number }[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface FastTravelDestination {
  id: string;
  name: string;
  subtitle: string;
  accentHex: string;
  coord: WorldCoord;
  snapToWalkable: boolean;
}

export interface HudCallbacks {
  onTeleport?: (coord: WorldCoord, label: string, snapToWalkable: boolean) => void;
  onCycleQuality?: () => void;
  onAdjustTimeOfDay?: (deltaHours: number) => void;
  onToggleMute?: () => boolean;
  onModalStateChange?: (modalOpen: boolean) => void;
  onTalkToNpc?: () => void;
  onDapNpc?: (ped: PedestrianState) => void;
  onNpcConversationChange?: (pedId: string | null) => void;
  onNpcSpeechUpdate?: (pedId: string | null, mouthOpen: number) => void;
  onWaypointChange?: (coord: WorldCoord | null, label: string | null) => void;
  onCaptureScreenshot?: () => string | undefined;
  onSelectLocomotion?: (mode: LocomotionMode) => void;
}

/** What a notice reports: something neutral, something finished, or something wrong. */
export type ToastTone = 'info' | 'good' | 'warn';

const RADAR_SIZE = 180;
const RADAR_RADIUS_PX = RADAR_SIZE / 2;
const RADAR_RANGE_METERS = 260;

interface GearEntry {
  mode: LocomotionMode;
  key: string;
  label: string;
  icon: string;
}

const GEAR_ENTRIES: GearEntry[] = [
  {
    mode: 'foot',
    key: '1',
    label: 'Walk',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12.4" cy="4.3" r="2.1" />
      <path d="M12.1 6.7 11.2 12.3 13.6 15.1 12.9 19.8" />
      <path d="M11.2 12.3 8.7 15.5 7.3 19.8" />
      <path d="M11.8 8.7 15.2 10.6 16.9 13.8" />
      <path d="M11.8 8.7 8.5 10.2 6.7 8.5" />
    </svg>`,
  },
  {
    mode: 'skateboard',
    key: '2',
    label: 'Skateboard',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M3.2 15.1c2.6-2.1 15-2.1 17.6 0" />
      <circle cx="7.6" cy="18.4" r="1.8" />
      <circle cx="16.4" cy="18.4" r="1.8" />
    </svg>`,
  },
  {
    mode: 'scooter',
    key: '3',
    label: 'Scooter',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M4 15.3h9.2" />
      <path d="M13.2 18.1 12.1 6.9" />
      <path d="M10.2 6.9h3.8" />
      <circle cx="5.2" cy="18.1" r="1.8" />
      <circle cx="13.2" cy="18.1" r="1.8" />
    </svg>`,
  },
  {
    mode: 'jetpack',
    key: '4',
    label: 'Jetpack',
    icon: `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="6.3" y="3.4" width="4.5" height="10.8" rx="2.2" />
      <rect x="13.2" y="3.4" width="4.5" height="10.8" rx="2.2" />
      <path d="M8.55 14.6 7.3 19.6 8.55 18.6 9.8 19.6Z" />
      <path d="M15.45 14.6 14.2 19.6 15.45 18.6 16.7 19.6Z" />
    </svg>`,
  },
];

function buildGearMarkup(): string {
  return GEAR_ENTRIES.map(
    (gear) => `<button
        class="hud-gear${gear.mode === 'foot' ? ' active' : ''}"
        type="button"
        data-mode="${gear.mode}"
        aria-pressed="${gear.mode === 'foot'}"
        aria-keyshortcuts="${gear.key}"
        title="${gear.label} (${gear.key})"
      ><span class="hud-gear-num" aria-hidden="true">${gear.key}</span>${gear.icon}<span class="hud-gear-label">${gear.label}</span></button>`
  ).join('');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Everything on screen while playing, except what the story draws: place, time, movement, prompts, notices, passer-by chat and panels. */
export class CampusHud {
  private readonly container: HTMLElement;
  private readonly root: HTMLDivElement;
  private readonly radarCanvas: HTMLCanvasElement;
  private readonly radarCtx: CanvasRenderingContext2D;
  private readonly radarWrapEl: HTMLElement;

  private readonly clockEl: HTMLElement;
  private readonly speedEl: HTMLElement;
  private readonly gearBtnEls = new Map<LocomotionMode, HTMLButtonElement>();

  private readonly roamEl: HTMLElement;
  private readonly roamFactsEl: HTMLElement;
  private readonly portalPromptEl: HTMLElement;
  private readonly npcPromptEl: HTMLElement;
  private readonly toastEl: HTMLElement;
  private readonly toastTitleEl: HTMLElement;
  private readonly toastSubEl: HTMLElement;

  private readonly placeEl: HTMLElement;
  private readonly arrivalEl: HTMLElement;
  private readonly arrivalNameEl: HTMLElement;
  private readonly arrivalSubEl: HTMLElement;
  private readonly hintBarEl: HTMLElement;

  private readonly helpModalEl: HTMLDialogElement;
  private readonly campusMapModal: CampusMapModal;
  private readonly bugReportClient = new BugReportClient();
  private readonly bugReportModal: BugReportModal;
  private unsubscribeBugs: (() => void) | null = null;
  private lastCameraYaw = 0;

  // NPC Dialogue Widget DOM refs
  private readonly npcModalEl: HTMLElement;
  private readonly npcNameEl: HTMLElement;
  private readonly npcMetaEl: HTMLElement;
  private readonly npcDapBtnEl: HTMLButtonElement;
  private readonly npcSettingsBtnEl: HTMLButtonElement;
  private readonly npcSettingsPanelEl: HTMLElement;
  private readonly npcKeyInputEl: HTMLInputElement;
  private readonly npcModelSelectEl: HTMLSelectElement;
  private readonly npcCustomModelInputEl: HTMLInputElement;
  private readonly npcSpeechEl: HTMLElement;
  private readonly npcYouEchoEl: HTMLElement;
  private readonly npcSpeechTextEl: HTMLElement;
  private readonly npcNoteEl: HTMLElement;
  private readonly npcQuickPromptsEl: HTMLElement;
  private readonly npcCustomRowEl: HTMLElement;
  private readonly npcChatInputEl: HTMLInputElement;
  private readonly npcChatSendBtnEl: HTMLButtonElement;
  private readonly npcCancelCustomBtnEl: HTMLButtonElement;

  private readonly npcClient = new OpenRouterNpcChatClient();
  private readonly npcHistories = new Map<string, ChatMessage[]>();
  private readonly personaCache = new Map<string, NpcPersona>();

  private readonly radarBuildings: RadarBuilding[];
  private readonly radarPaths: RadarPath[];
  private callbacks: HudCallbacks;

  public customWaypoint: WorldCoord | null = null;
  private customWaypointLabel: string | null = null;

  private nearbyNpc: PedestrianState | null = null;
  private activeNpcPed: PedestrianState | null = null;
  private activeNpcPersona: NpcPersona | null = null;
  private currentChoices: [string, string, string] = ['', '', ''];
  private npcChatOpen = false;
  private npcChatSending = false;
  private npcSettingsOpen = false;
  private npcCustomMode = false;
  private typewriterRafId: number | null = null;
  private typewriterTargetText = '';
  private typewriterDone = true;

  private lastStudentState: StudentState | null = null;
  private lastTrafficVehicles: readonly TrafficVehicleState[] = [];
  private lastActiveObjective: ObjectiveView | null = null;

  private lastDistrictId: string | null = null;
  private arrivalTimer = 0;
  private toastTimer = 0;
  private hintTimer = 0;
  private radarElapsed = 1 / 24;

  private lastClockText = '';
  private lastSpeedText = '';
  private lastFactsText = '';
  private lastPortalId: string | null = null;
  private lastNearbyNpcId: string | null = null;

  private helpOpen = false;
  private pointerLocked = false;
  private currentMode: StudentState['mode'] = 'foot';

  private readonly onKeyDownBound: (e: KeyboardEvent) => void;

  constructor(container: HTMLElement, callbacks: HudCallbacks = {}) {
    this.container = container;
    this.callbacks = callbacks;

    this.radarBuildings = BUILDINGS.map((b) => {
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
        x: p.x,
        z: p.z,
        halfW,
        halfD,
        cos,
        sin,
        polygons,
        minX,
        maxX,
        minZ,
        maxZ,
      };
    });

    const pathLayerOrder = (p: RadarPath): number => {
      if (p.isElevated || p.surface === 'trolley_track') return 3;
      if (p.surface === 'asphalt') return 0;
      if (p.surface === 'concrete') return 1;
      return 2;
    };

    this.radarPaths = PATHS.map((p) => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      const points = p.points.map((pt) => {
        const w = geoToWorld(pt, 0);
        if (w.x < minX) minX = w.x;
        if (w.x > maxX) maxX = w.x;
        if (w.z < minZ) minZ = w.z;
        if (w.z > maxZ) maxZ = w.z;
        return { x: w.x, z: w.z };
      });
      return {
        surface: p.surface,
        width: p.widthMeters,
        isElevated: Boolean(p.isElevatedTrack),
        points,
        minX,
        maxX,
        minZ,
        maxZ,
      };
    }).sort((a, b) => pathLayerOrder(a) - pathLayerOrder(b));

    this.root = document.createElement('div');
    this.root.className = 'hud-root';
    this.root.innerHTML = this.buildMarkup();
    this.container.appendChild(this.root);

    this.radarWrapEl = this.root.querySelector('#hud-radar') as HTMLElement;
    this.radarCanvas = this.root.querySelector('#hud-radar-canvas') as HTMLCanvasElement;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.radarCanvas.width = RADAR_SIZE * dpr;
    this.radarCanvas.height = RADAR_SIZE * dpr;
    const ctx = this.radarCanvas.getContext('2d');
    if (!ctx) throw new Error('Failed to initialize 2D radar context');
    ctx.scale(dpr, dpr);
    this.radarCtx = ctx;

    this.clockEl = this.root.querySelector('#hud-clock') as HTMLElement;
    this.speedEl = this.root.querySelector('#hud-speed') as HTMLElement;
    for (const gear of GEAR_ENTRIES) {
      const btn = this.root.querySelector(
        `#hud-gears [data-mode="${gear.mode}"]`
      ) as HTMLButtonElement | null;
      if (btn) this.gearBtnEls.set(gear.mode, btn);
    }
    this.roamEl = this.root.querySelector('#hud-roam') as HTMLElement;
    this.roamFactsEl = this.root.querySelector('#hud-roam-facts') as HTMLElement;
    this.portalPromptEl = this.root.querySelector('#hud-portal-prompt') as HTMLElement;
    this.npcPromptEl = this.root.querySelector('#hud-npc-prompt') as HTMLElement;
    this.toastEl = this.root.querySelector('#hud-toast') as HTMLElement;
    this.toastTitleEl = this.root.querySelector('#hud-toast-title') as HTMLElement;
    this.toastSubEl = this.root.querySelector('#hud-toast-sub') as HTMLElement;

    this.placeEl = this.root.querySelector('#hud-place') as HTMLElement;
    this.arrivalEl = this.root.querySelector('#hud-arrival') as HTMLElement;
    this.arrivalNameEl = this.root.querySelector('#hud-arrival-name') as HTMLElement;
    this.arrivalSubEl = this.root.querySelector('#hud-arrival-sub') as HTMLElement;
    this.hintBarEl = this.root.querySelector('#hud-hint') as HTMLElement;

    this.helpModalEl = this.root.querySelector('#hud-help-modal') as HTMLDialogElement;

    this.npcModalEl = this.root.querySelector('#hud-npc-modal') as HTMLElement;
    this.npcNameEl = this.root.querySelector('#hud-npc-name') as HTMLElement;
    this.npcMetaEl = this.root.querySelector('#hud-npc-meta') as HTMLElement;
    this.npcDapBtnEl = this.root.querySelector('#hud-npc-dap-btn') as HTMLButtonElement;
    this.npcSettingsBtnEl = this.root.querySelector('#hud-npc-settings-btn') as HTMLButtonElement;
    this.npcSettingsPanelEl = this.root.querySelector('#hud-npc-settings') as HTMLElement;
    this.npcKeyInputEl = this.root.querySelector('#hud-npc-key-input') as HTMLInputElement;
    this.npcModelSelectEl = this.root.querySelector('#hud-npc-model-select') as HTMLSelectElement;
    this.npcCustomModelInputEl = this.root.querySelector('#hud-npc-custom-model') as HTMLInputElement;
    this.npcSpeechEl = this.root.querySelector('#hud-npc-speech') as HTMLElement;
    this.npcYouEchoEl = this.root.querySelector('#hud-npc-you-echo') as HTMLElement;
    this.npcSpeechTextEl = this.root.querySelector('#hud-npc-speech-text') as HTMLElement;
    this.npcNoteEl = this.root.querySelector('#hud-npc-note') as HTMLElement;
    this.npcQuickPromptsEl = this.root.querySelector('#hud-npc-quick-prompts') as HTMLElement;
    this.npcCustomRowEl = this.root.querySelector('#hud-npc-custom') as HTMLElement;
    this.npcChatInputEl = this.root.querySelector('#hud-npc-input') as HTMLInputElement;
    this.npcChatSendBtnEl = this.root.querySelector('#hud-npc-send') as HTMLButtonElement;
    this.npcCancelCustomBtnEl = this.root.querySelector('#hud-npc-cancel-custom') as HTMLButtonElement;

    this.campusMapModal = new CampusMapModal(this.root, {
      onSetWaypoint: (coord, label) => {
        this.setCustomWaypoint(coord, label);
        this.showToast('Waypoint set', label);
      },
      onClearWaypoint: () => {
        this.setCustomWaypoint(null);
        this.showToast('Waypoint cleared');
      },
      onFastTravel: (coord, label, snapToWalkable) => {
        this.callbacks.onTeleport?.(coord, label, snapToWalkable);
      },
      onReportBug: (ctx) => {
        this.campusMapModal.close();
        this.bugReportModal.open({
          worldCoord: ctx.coord,
          geoCoord: worldToGeo(ctx.coord.x, ctx.coord.z),
          districtId: ctx.districtId,
          districtName: ctx.districtName,
          nearestBuildingId: ctx.buildingId,
          nearestBuildingName: ctx.buildingName,
          nearestTreeSpecies: ctx.treeSpecies,
        });
        this.syncModalState();
      },
      onClose: () => {
        this.syncModalState();
      },
    });

    this.bugReportModal = new BugReportModal(this.root, this.bugReportClient, {
      onClose: () => {
        this.syncModalState();
      },
      onSubmitted: (report) => {
        this.syncModalState();
        this.showToast('Report sent', report.title, 'good');
      },
    });

    this.unsubscribeBugs = this.bugReportClient.subscribe((reports) => {
      this.campusMapModal.setBugReports(reports);
    });
    void this.bugReportClient.refresh();

    this.wireModalActions();
    this.wireNpcChatActions();

    this.onKeyDownBound = this.handleKeyDown.bind(this);
    window.addEventListener('keydown', this.onKeyDownBound);
    this.refreshHintBar();
  }

  private buildMarkup(): string {
    return `
      <div class="hud-now">
        <div id="hud-roam" class="hud-roam">
          <h2><span class="tape">Explore UC San Diego</span></h2>
          <p><span id="hud-roam-facts" class="tape ink"></span></p>
        </div>
        <div id="hud-toast" class="hud-toast" role="status">
          <p class="hud-toast-title"><span id="hud-toast-title" class="tape blue"></span></p>
          <p id="hud-toast-sub-row"><span id="hud-toast-sub" class="tape"></span></p>
        </div>
      </div>

      <div class="hud-menu">
        <button id="hud-help-open" type="button" aria-keyshortcuts="H">Controls <kbd aria-hidden="true">H</kbd></button>
      </div>

      <div class="hud-where">
        <div id="hud-arrival" class="hud-arrival" aria-hidden="true">
          <h2><span id="hud-arrival-name" class="tape blue"></span></h2>
          <p><span id="hud-arrival-sub" class="tape"></span></p>
        </div>
        <p><span id="hud-clock" class="tape ink hud-clock"></span><span id="hud-place" class="tape"></span></p>
        <button id="hud-radar" class="hud-radar" type="button" aria-label="Open campus map" aria-keyshortcuts="G">
          <canvas id="hud-radar-canvas" aria-hidden="true"></canvas>
          <kbd aria-hidden="true">G</kbd>
        </button>
      </div>

      <div class="hud-moving">
        <p id="hud-hint" class="hud-hint"><span class="tape ink"></span></p>
        <p id="hud-speed" hidden><span class="tape"></span></p>
        <div id="hud-gears" class="hud-gears" role="group" aria-label="How to move">
          ${buildGearMarkup()}
        </div>
      </div>

      <div class="hud-prompts">
        <div id="hud-portal-prompt" class="key-prompt"></div>
        <div id="hud-npc-prompt" class="key-prompt"></div>
        <div id="hud-hint-prompt" class="key-prompt"></div>
      </div>

      <dialog id="hud-help-modal" class="sheet" aria-labelledby="hud-help-title">
        <header class="sheet-head">
          <h2 id="hud-help-title">Controls</h2>
          <button id="hud-help-close" class="button" type="button">Close <kbd aria-hidden="true">H</kbd></button>
        </header>
        <div class="sheet-body">${buildControlsMarkup(true)}${buildCreditsMarkup()}<h2 class="game-changelog-title">What’s new</h2>${buildChangelogMarkup()}</div>
      </dialog>

      <div id="hud-npc-modal" class="hud-npc">
      <section class="talk" role="dialog" aria-labelledby="hud-npc-name">
        <header>
          <div id="hud-npc-name" class="talk-name"></div>
          <div id="hud-npc-meta" class="talk-role"></div>
        </header>
        <div class="hud-npc-tools">
          <button id="hud-npc-dap-btn" class="button" type="button" aria-keyshortcuts="R">Dap up <kbd aria-hidden="true">R</kbd></button>
          <button id="hud-npc-settings-btn" class="button" type="button" aria-expanded="false" aria-controls="hud-npc-settings">AI replies</button>
          <button id="hud-npc-close-btn" class="button" type="button">Leave <kbd aria-hidden="true">Esc</kbd></button>
        </div>

        <div id="hud-npc-settings" class="hud-npc-settings">
          <p id="hud-npc-ai-state"></p>
          <div class="hud-npc-settings-row">
            <label for="hud-npc-key-input">API key</label>
            <input id="hud-npc-key-input" class="field" type="password" placeholder="OpenRouter key, kept in this browser" />
            <button id="hud-npc-save-key" class="button primary" type="button">Save</button>
            <button id="hud-npc-clear-key" class="button" type="button">Clear</button>
          </div>
          <div class="hud-npc-settings-row">
            <label for="hud-npc-model-select">Model</label>
            <select id="hud-npc-model-select" class="field"></select>
            <input id="hud-npc-custom-model" class="field" type="text" aria-label="Model ID" placeholder="provider/model-id" hidden />
          </div>
        </div>

        <div id="hud-npc-speech">
          <div id="hud-npc-you-echo" class="hud-npc-said"></div>
          <div id="hud-npc-speech-text" class="talk-line"></div>
          <div id="hud-npc-note" class="hud-npc-note"></div>
        </div>

        <div id="hud-npc-quick-prompts" class="talk-replies hud-npc-choices"></div>

        <div id="hud-npc-custom" class="hud-npc-custom">
          <input id="hud-npc-input" class="field" type="text" aria-label="Your reply" placeholder="Say something" maxlength="240" />
          <button id="hud-npc-send" class="button primary" type="button">Send</button>
          <button id="hud-npc-cancel-custom" class="button" type="button">Back</button>
        </div>
      </section>
      </div>
    `;
  }

  private wireModalActions(): void {
    this.radarWrapEl.addEventListener('click', (e) => {
      e.stopPropagation();
      this.setDirectoryOpen(true);
    });
    this.radarWrapEl.addEventListener('keydown', (event) => {
      if (event.code === 'Space' || event.code === 'Enter') event.stopPropagation();
    });

    for (const [mode, btn] of this.gearBtnEls) {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        if (this.isAnyModalOpen()) return;
        this.callbacks.onSelectLocomotion?.(mode);
      });
      btn.addEventListener('keydown', (event) => {
        if (event.code === 'Space' || event.code === 'Enter') event.stopPropagation();
      });
    }

    this.root.querySelector('#hud-help-open')?.addEventListener('click', () => {
      this.setHelpOpen(true);
    });
    this.root.querySelector('#hud-help-close')?.addEventListener('click', () => {
      this.setHelpOpen(false);
    });
    this.helpModalEl.addEventListener('click', (e) => {
      if (e.target === this.helpModalEl) this.setHelpOpen(false);
      const code = (e.target as Element).closest<HTMLElement>('[data-press]')?.dataset.press;
      if (!code) return;
      this.setHelpOpen(false);
      if (code !== 'KeyU') return tapKey(code);
      sendKey(code, true);
      window.setTimeout(() => sendKey(code, false), 3000);
    });
    this.helpModalEl.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.setHelpOpen(false);
    });
  }

  private wireNpcChatActions(): void {
    // Populate model selector
    for (const opt of OPENROUTER_MODEL_OPTIONS) {
      const optionEl = document.createElement('option');
      optionEl.value = opt.id;
      optionEl.textContent = opt.label;
      this.npcModelSelectEl.appendChild(optionEl);
    }
    const customOpt = document.createElement('option');
    customOpt.value = '__custom__';
    customOpt.textContent = 'Custom model ID...';
    this.npcModelSelectEl.appendChild(customOpt);

    this.syncOpenRouterSettingsUi();

    // Prevent keystrokes inside NPC chat modal from leaking to player movement/shortcuts
    const stopBubble = (e: KeyboardEvent) => {
      if (e.code === 'Escape') return;
      e.stopPropagation();
    };
    this.npcModalEl.addEventListener('keydown', stopBubble);
    this.npcModalEl.addEventListener('keyup', stopBubble);
    this.npcModalEl.addEventListener('keypress', stopBubble);

    this.npcModalEl.addEventListener('click', (e) => {
      if (e.target === this.npcModalEl) this.closeNpcChat();
    });

    this.root.querySelector('#hud-npc-close-btn')?.addEventListener('click', () => {
      this.closeNpcChat();
    });

    this.npcDapBtnEl.addEventListener('click', () => {
      this.dapActiveNpc();
    });

    this.root.querySelector('#hud-npc-settings-btn')?.addEventListener('click', () => {
      this.npcSettingsOpen = !this.npcSettingsOpen;
      this.npcSettingsPanelEl.classList.toggle('open', this.npcSettingsOpen);
      this.npcSettingsBtnEl.setAttribute('aria-expanded', String(this.npcSettingsOpen));
      if (this.npcSettingsOpen) {
        this.syncOpenRouterSettingsUi();
      }
    });

    this.npcSpeechEl.addEventListener('click', () => {
      if (!this.typewriterDone) {
        this.finishTypewriter();
      }
    });

    this.npcCancelCustomBtnEl.addEventListener('click', () => {
      this.setNpcCustomMode(false);
    });

    this.root.querySelector('#hud-npc-save-key')?.addEventListener('click', () => {
      this.npcClient.setApiKey(this.npcKeyInputEl.value);
      this.syncOpenRouterSettingsUi();
      this.showToast(this.npcClient.hasApiKey() ? 'AI replies on' : 'AI replies off');
    });

    this.root.querySelector('#hud-npc-clear-key')?.addEventListener('click', () => {
      this.npcKeyInputEl.value = '';
      this.npcClient.setApiKey('');
      this.syncOpenRouterSettingsUi();
    });

    this.npcModelSelectEl.addEventListener('change', () => {
      const val = this.npcModelSelectEl.value;
      if (val === '__custom__') {
        this.npcCustomModelInputEl.hidden = false;
        this.npcCustomModelInputEl.focus();
      } else {
        this.npcCustomModelInputEl.hidden = true;
        this.npcClient.setModel(val);
      }
    });

    this.npcCustomModelInputEl.addEventListener('change', () => {
      if (this.npcCustomModelInputEl.value.trim()) {
        this.npcClient.setModel(this.npcCustomModelInputEl.value.trim());
      }
    });

    this.npcChatSendBtnEl.addEventListener('click', () => {
      void this.submitNpcMessage(this.npcChatInputEl.value);
    });

    this.npcChatInputEl.addEventListener('keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.setNpcCustomMode(false);
        return;
      }
      if (e.code === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        void this.submitNpcMessage(this.npcChatInputEl.value);
      }
    });
  }

  private syncOpenRouterSettingsUi(): void {
    const hasKey = this.npcClient.hasApiKey();
    const key = this.npcClient.getApiKey();
    this.npcKeyInputEl.value = key;
    this.root.querySelector('#hud-npc-ai-state')!.textContent = hasKey
      ? 'People answer in their own words.'
      : 'People use their written lines. Add an OpenRouter key and they answer in their own words.';

    const model = this.npcClient.getModel();
    const isPreset = OPENROUTER_MODEL_OPTIONS.some((m) => m.id === model);
    if (isPreset) {
      this.npcModelSelectEl.value = model;
      this.npcCustomModelInputEl.hidden = true;
    } else {
      this.npcModelSelectEl.value = '__custom__';
      this.npcCustomModelInputEl.hidden = false;
      this.npcCustomModelInputEl.value = model;
    }
  }

  private getPersonaForPed(ped: PedestrianState): NpcPersona {
    const cacheKey = `${ped.id}:${ped.role}`;
    let persona = this.personaCache.get(cacheKey);
    if (!persona) {
      persona = generateNpcPersona(ped);
      this.personaCache.set(cacheKey, persona);
    }
    return persona;
  }

  setVisible(visible: boolean): void {
    this.root.hidden = !visible;
  }

  /** Adds the story's tracker above the notices and its button beside Controls. */
  mountStory(tracker: HTMLElement, journalButton: HTMLElement): void {
    this.roamEl.before(tracker);
    this.root.querySelector('#hud-help-open')!.before(journalButton);
  }

  /** Clears the prompts and shortcuts out of the way of a conversation. */
  setTalking(talking: boolean): void {
    this.root.classList.toggle('npc-talking', talking || this.npcChatOpen);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.root.hidden) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

    if (e.code === 'Escape' && !e.repeat) {
      if (this.bugReportModal.isOpen()) {
        this.bugReportModal.close();
        return;
      }
      if (this.npcChatOpen) {
        this.closeNpcChat();
        return;
      }
      if (this.campusMapModal.isOpen()) {
        this.setDirectoryOpen(false);
        return;
      }
      if (this.helpOpen) {
        this.setHelpOpen(false);
        return;
      }
    }

    if (isTyping || e.repeat) return;

    // Shortcuts 1..3 (choices), 4 (Other custom reply), Space/Enter (skip typewriter) while NPC widget is open
    if (this.npcChatOpen) {
      if (
        (e.code === 'Space' || e.code === 'Enter') &&
        !this.typewriterDone &&
        !this.npcCustomMode
      ) {
        e.preventDefault();
        this.finishTypewriter();
        return;
      }

      if (e.code === 'Digit1' || e.code === 'Numpad1') {
        const prompt = this.currentChoices[0];
        if (prompt && !this.npcChatSending) {
          e.preventDefault();
          void this.submitNpcMessage(prompt);
        }
      } else if (e.code === 'Digit2' || e.code === 'Numpad2') {
        const prompt = this.currentChoices[1];
        if (prompt && !this.npcChatSending) {
          e.preventDefault();
          void this.submitNpcMessage(prompt);
        }
      } else if (e.code === 'Digit3' || e.code === 'Numpad3') {
        const prompt = this.currentChoices[2];
        if (prompt && !this.npcChatSending) {
          e.preventDefault();
          void this.submitNpcMessage(prompt);
        }
      } else if (e.code === 'Digit4' || e.code === 'Numpad4') {
        if (!this.npcChatSending) {
          e.preventDefault();
          this.setNpcCustomMode(true);
        }
      } else if (e.code === 'KeyR' && !this.npcCustomMode) {
        if (!this.npcChatSending) {
          e.preventDefault();
          this.dapActiveNpc();
        }
      }
      return;
    }

    if (e.code === 'KeyE' && !this.isAnyModalOpen() && this.nearbyNpc) {
      if (this.callbacks.onTalkToNpc) {
        this.callbacks.onTalkToNpc();
      } else if (this.lastStudentState) {
        this.openNpcChat(this.nearbyNpc, this.lastStudentState);
      }
      return;
    }

    if (e.code === 'KeyR' && !this.isAnyModalOpen() && this.nearbyNpc) {
      this.callbacks.onDapNpc?.(this.nearbyNpc);
      return;
    }

    if (e.code === 'KeyG') {
      this.setDirectoryOpen(!this.campusMapModal.isOpen());
    } else if (e.code === 'KeyB' && !this.isAnyModalOpen()) {
      this.openQuickBugReport();
    } else if (e.code === 'KeyH') {
      this.setHelpOpen(!this.helpOpen);
    } else if (e.code === 'KeyO') {
      this.callbacks.onCycleQuality?.();
    } else if (e.code === 'KeyT') {
      this.callbacks.onAdjustTimeOfDay?.(-1);
    } else if (e.code === 'KeyY') {
      this.callbacks.onAdjustTimeOfDay?.(1);
    }
  }

  isAnyModalOpen(): boolean {
    return this.campusMapModal.isOpen() || this.helpOpen || this.npcChatOpen || this.bugReportModal.isOpen();
  }

  private openQuickBugReport(): void {
    const state = this.lastStudentState;
    if (!state) return;
    this.releasePointerLock();
    const pos = state.position;
    let nearestBld: (typeof BUILDINGS)[number] | undefined;
    let bestDist = 45;
    for (const b of BUILDINGS) {
      const wp = geoToWorld(b.coord, 0);
      const d = Math.hypot(wp.x - pos.x, wp.z - pos.z);
      if (d < bestDist) {
        bestDist = d;
        nearestBld = b;
      }
    }
    const nearTree = findNearestTree(pos.x, pos.z, 22);
    const screenshotDataUrl = this.callbacks.onCaptureScreenshot?.();
    this.bugReportModal.open({
      worldCoord: { ...pos },
      geoCoord: worldToGeo(pos.x, pos.z),
      districtId: state.currentDistrict,
      districtName: state.currentDistrictLabel,
      nearestBuildingId: nearestBld?.id,
      nearestBuildingName: nearestBld?.name,
      nearestTreeSpecies: nearTree ? `${nearTree.commonName} (${nearTree.botanicalName})` : undefined,
      cameraPose: { position: [pos.x, pos.y, pos.z], yaw: this.lastCameraYaw },
      screenshotDataUrl,
    });
    this.syncModalState();
  }

  private syncModalState(): void {
    this.callbacks.onModalStateChange?.(this.isAnyModalOpen());
  }

  private releasePointerLock(): void {
    if (document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  setCustomWaypoint(coord: WorldCoord | null, label?: string): void {
    this.customWaypoint = coord ? { ...coord } : null;
    this.customWaypointLabel = coord ? (label ?? 'Waypoint') : null;
    this.callbacks.onWaypointChange?.(this.customWaypoint, this.customWaypointLabel);
  }

  /** A key that is worth pressing right now, or null. */
  setHint(hint: { key: string; text: string } | null): void {
    const text = hint ? `<span><kbd>${escapeHtml(hint.key)}</kbd>${escapeHtml(hint.text)}</span>` : '';
    if (text === this.hint) return;
    this.hint = text;
    const el = this.root.querySelector('#hud-hint-prompt')!;
    if (hint) el.innerHTML = text;
    el.classList.toggle('visible', hint !== null);
  }
  private hint = '';

  /** Names the building the player is in, or null outdoors. */
  setIndoors(name: string | null, note = ''): void {
    if (name === this.indoors) return;
    this.indoors = name;
    if (name) this.showDistrictBanner(name, note); else this.lastDistrictId = null;
  }
  private indoors: string | null = null;

  setNearbyNpc(ped: PedestrianState | null): void {
    this.nearbyNpc = ped;
    const nextId = ped?.id ?? null;
    if (nextId === this.lastNearbyNpcId) return;
    this.lastNearbyNpcId = nextId;

    if (ped) {
      const persona = this.getPersonaForPed(ped);
      this.npcPromptEl.innerHTML =
        `<span><kbd>E</kbd>Talk to ${escapeHtml(persona.name)}</span><span><kbd>R</kbd>Dap up</span>`;
      this.npcPromptEl.classList.add('visible');
    } else {
      this.npcPromptEl.classList.remove('visible');
    }
  }

  openNpcChat(ped: PedestrianState, state: StudentState): void {
    this.lastStudentState = state;
    this.activeNpcPed = ped;
    const persona = this.getPersonaForPed(ped);
    this.activeNpcPersona = persona;

    // Close competing modals & unlock cursor
    if (this.campusMapModal.isOpen()) this.campusMapModal.close();
    if (this.helpOpen) {
      this.helpOpen = false;
      this.helpModalEl.close();
    }
    this.releasePointerLock();

    const firstVisit = !this.npcHistories.has(ped.id);
    if (firstVisit) {
      this.npcHistories.set(ped.id, [
        {
          role: 'assistant',
          content: persona.greeting,
          timestamp: Date.now(),
        },
      ]);
    }

    const history = this.npcHistories.get(ped.id) ?? [];
    let lastUserMsg = '';
    let lastAssistantMsg = persona.greeting;
    for (let i = history.length - 1; i >= 0; i--) {
      if (!lastUserMsg && history[i].role === 'user') {
        lastUserMsg = history[i].content;
      }
      if (history[i].role === 'assistant') {
        lastAssistantMsg = history[i].content;
        if (lastUserMsg || firstVisit) break;
      }
    }

    this.npcNameEl.textContent = persona.name;
    this.npcMetaEl.textContent = persona.shortMeta.replace(' · ', ', ');
    this.npcSettingsOpen = false;
    this.npcSettingsPanelEl.classList.remove('open');
    this.npcSettingsBtnEl.setAttribute('aria-expanded', 'false');
    this.npcNoteEl.textContent = '';
    this.npcYouEchoEl.textContent = lastUserMsg ? `You: ${lastUserMsg}` : '';
    this.syncOpenRouterSettingsUi();
    this.setNpcCustomMode(false);
    this.currentChoices = getNpcDialogueChoices(
      persona,
      state,
      history,
      this.lastActiveObjective
    );
    this.renderQuickPrompts();

    this.npcChatOpen = true;
    this.root.classList.add('npc-talking');
    this.npcModalEl.classList.add('open');
    this.startTypewriter(lastAssistantMsg, !firstVisit);
    this.callbacks.onNpcConversationChange?.(ped.id);
    this.syncModalState();
  }

  closeNpcChat(): void {
    if (!this.npcChatOpen) return;
    this.cancelTypewriter();
    this.npcChatOpen = false;
    this.npcChatSending = false;
    this.npcCustomMode = false;
    this.root.classList.remove('npc-talking');
    this.npcModalEl.classList.remove('open');
    this.callbacks.onNpcConversationChange?.(null);
    this.syncModalState();
  }

  /** Closes the dialogue and plays the physical dap-up with the person being talked to. */
  private dapActiveNpc(): void {
    const ped = this.activeNpcPed;
    if (!ped || this.npcChatSending) return;
    this.closeNpcChat();
    this.callbacks.onDapNpc?.(ped);
  }

  isNpcChatOpen(): boolean {
    return this.npcChatOpen;
  }

  isMapOpen(): boolean {
    return this.campusMapModal.isOpen();
  }

  private setNpcCustomMode(open: boolean): void {
    this.npcCustomMode = open;
    this.npcQuickPromptsEl.classList.toggle('hidden', open);
    this.npcCustomRowEl.classList.toggle('open', open);
    if (open) {
      this.npcChatInputEl.focus();
    } else {
      this.npcChatInputEl.blur();
    }
  }

  private cancelTypewriter(): void {
    if (this.typewriterRafId !== null) {
      window.cancelAnimationFrame(this.typewriterRafId);
      this.typewriterRafId = null;
    }
    this.callbacks.onNpcSpeechUpdate?.(this.activeNpcPed?.id ?? null, 0);
  }

  private finishTypewriter(): void {
    this.cancelTypewriter();
    this.typewriterDone = true;
    this.npcSpeechTextEl.textContent = this.typewriterTargetText;
    this.callbacks.onNpcSpeechUpdate?.(this.activeNpcPed?.id ?? null, 0);
  }

  private startTypewriter(text: string, immediate = false): void {
    this.cancelTypewriter();
    this.typewriterTargetText = text;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (immediate || prefersReduced || text.length === 0) {
      this.typewriterDone = true;
      this.npcSpeechTextEl.textContent = text;
      this.callbacks.onNpcSpeechUpdate?.(this.activeNpcPed?.id ?? null, 0);
      return;
    }

    const activePedId = this.activeNpcPed?.id ?? null;
    const charMouthOpen = (ch: string): number => {
      const lower = ch.toLowerCase();
      if ('ao'.includes(lower)) return 0.95;
      if ('eiu'.includes(lower)) return 0.72;
      if ('y'.includes(lower)) return 0.56;
      if ('mbp'.includes(lower)) return 0.08;
      if ('fv'.includes(lower)) return 0.24;
      if (lower >= 'a' && lower <= 'z') return 0.44;
      return 0;
    };

    this.typewriterDone = false;
    this.npcSpeechTextEl.innerHTML = '';
    const textNode = document.createTextNode('');
    const caret = document.createElement('span');
    caret.className = 'hud-type-caret';
    caret.setAttribute('aria-hidden', 'true');
    this.npcSpeechTextEl.appendChild(textNode);
    this.npcSpeechTextEl.appendChild(caret);
    // The words to come already take up their place, so no button moves away from under a finger.
    const rest = document.createElement('span');
    rest.style.visibility = 'hidden';
    rest.textContent = text;
    this.npcSpeechTextEl.appendChild(rest);

    let shown = 0;
    let progress = 0;
    let pauseTimer = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      if (!this.npcChatOpen || this.npcChatSending) {
        this.typewriterRafId = null;
        this.callbacks.onNpcSpeechUpdate?.(activePedId, 0);
        return;
      }

      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      if (pauseTimer > 0) {
        pauseTimer -= dt;
        this.callbacks.onNpcSpeechUpdate?.(activePedId, 0);
      } else {
        progress += 70 * dt;
        const nextShown = Math.min(text.length, Math.floor(progress));
        if (nextShown > shown) {
          const lastChar = text[nextShown - 1];
          shown = nextShown;
          textNode.textContent = text.slice(0, shown);
          rest.textContent = text.slice(shown);
          this.callbacks.onNpcSpeechUpdate?.(activePedId, charMouthOpen(lastChar));
          if (lastChar === '.' || lastChar === '!' || lastChar === '?') {
            pauseTimer = 0.085;
          } else if (lastChar === ',' || lastChar === '—') {
            pauseTimer = 0.04;
          }
        }
      }

      if (shown >= text.length) {
        this.finishTypewriter();
        return;
      }

      this.typewriterRafId = window.requestAnimationFrame(step);
    };

    this.typewriterRafId = window.requestAnimationFrame(step);
  }

  private renderQuickPrompts(): void {
    this.npcQuickPromptsEl.innerHTML = '';

    this.currentChoices.forEach((promptText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
            btn.disabled = this.npcChatSending;
      btn.innerHTML = `<kbd>${idx + 1}</kbd><span>${escapeHtml(promptText)}</span>`;
      btn.addEventListener('click', () => {
        void this.submitNpcMessage(promptText);
      });
      this.npcQuickPromptsEl.appendChild(btn);
    });

    const otherBtn = document.createElement('button');
    otherBtn.type = 'button';
        otherBtn.disabled = this.npcChatSending;
    otherBtn.innerHTML =
      '<kbd>4</kbd><span>Say something else</span>';
    otherBtn.addEventListener('click', () => {
      this.setNpcCustomMode(true);
    });
    this.npcQuickPromptsEl.appendChild(otherBtn);
  }

  private showNpcThinking(): void {
    this.cancelTypewriter();
    this.typewriterDone = true;
    this.npcNoteEl.textContent = '';
    this.npcSpeechTextEl.innerHTML =
      '<span class="hud-npc-thinking" aria-label="Replying"><span></span><span></span><span></span></span>';
  }

  private async submitNpcMessage(rawText: string): Promise<void> {
    const text = rawText.trim();
    if (!text || this.npcChatSending || !this.activeNpcPed || !this.activeNpcPersona) return;
    const state = this.lastStudentState;
    if (!state) return;

    const pedId = this.activeNpcPed.id;
    const persona = this.activeNpcPersona;
    const history = this.npcHistories.get(pedId) ?? [];
    const priorHistory = [...history];

    history.push({ role: 'user', content: text, timestamp: Date.now() });
    this.npcHistories.set(pedId, history);

    if (this.npcChatInputEl.value.trim() === text) {
      this.npcChatInputEl.value = '';
    }

    this.setNpcCustomMode(false);
    this.npcYouEchoEl.textContent = `You: ${text}`;
    this.npcChatSending = true;
    this.npcChatSendBtnEl.disabled = true;
    this.renderQuickPrompts();
    this.showNpcThinking();

    const result = await this.npcClient.sendMessage(
      persona,
      state,
      priorHistory,
      text,
      this.lastActiveObjective
    );

    const updatedHistory = this.npcHistories.get(pedId) ?? [];
    updatedHistory.push({
      role: 'assistant',
      content: result.reply,
      timestamp: Date.now(),
      usedOpenRouter: result.usedOpenRouter,
    });
    this.npcHistories.set(pedId, updatedHistory);

    this.npcChatSending = false;
    this.npcChatSendBtnEl.disabled = false;
    if (this.npcChatOpen && this.activeNpcPed?.id === pedId) {
      this.currentChoices = getNpcDialogueChoices(
        persona,
        state,
        updatedHistory,
        this.lastActiveObjective
      );
      this.renderQuickPrompts();
      this.npcNoteEl.textContent = result.errorNote ?? '';
      this.startTypewriter(result.reply, false);
    }
  }

  setDirectoryOpen(open: boolean): void {
    if (open) {
      this.helpOpen = false;
      this.helpModalEl.close();
      this.closeNpcChat();
      this.releasePointerLock();
      const state = this.lastStudentState ?? {
        position: { x: 0, y: 0, z: 75 },
        velocity: { x: 0, y: 0, z: 0 },
        yaw: Math.PI,
        grounded: true,
        sprinting: false,
        mode: 'foot',
        tritonCash: 150,
        gpa: 3.65,
        stressStars: 0,
        timeOfDayHours: 14.5,
        currentDistrict: 'central',
        currentDistrictLabel: 'Central Campus',
        nearbyPortal: null,
        activeObjectiveIndex: 0,
        completedObjectives: [],
        discoveredLandmarks: [],
        distanceTraveledMeters: 0,
      };
      this.campusMapModal.open(
        state,
        this.lastTrafficVehicles,
        this.lastActiveObjective,
        this.customWaypoint
          ? { coord: this.customWaypoint, label: this.customWaypointLabel ?? 'Waypoint' }
          : null
      );
    } else {
      this.campusMapModal.close();
    }
    this.syncModalState();
  }

  setHelpOpen(open: boolean): void {
    if (open === this.helpOpen) return;
    this.helpOpen = open;
    if (open) {
      this.campusMapModal.close();
      this.closeNpcChat();
      this.releasePointerLock();
    }
    if (open) this.helpModalEl.showModal();
    else {
      this.helpModalEl.close();
      // The button that opened the panel would otherwise keep the keyboard.
      (document.activeElement as HTMLElement | null)?.blur();
    }
    this.syncModalState();
  }

  setPointerLocked(locked: boolean): void {
    if (this.pointerLocked === locked) return;
    this.pointerLocked = locked;
    this.refreshHintBar();
  }

  /** Shows how to use the current way of moving for a few seconds. */
  private refreshHintBar(): void {
    const gearHint = {
      jetpack: 'Space to rise, Q to sink, Shift to boost',
      skateboard: 'Hold Shift to push',
      scooter: 'Hold Shift to boost',
      foot: 'Hold Shift to sprint',
    }[this.currentMode];
    const pointerHint = this.pointerLocked ? 'Esc frees the mouse' : 'Click or drag to look';
    this.hintBarEl.firstElementChild!.textContent = `${gearHint}. ${pointerHint}.`;
    this.hintBarEl.classList.remove('faded');
    this.hintTimer = 9;
  }

  showDistrictBanner(name: string, subtitle: string): void {
    this.placeEl.textContent = name;
    this.arrivalNameEl.textContent = name;
    this.arrivalSubEl.textContent = subtitle;
    this.arrivalEl.classList.add('visible');
    this.arrivalTimer = 4.2;
  }

  showToast(title: string, subtitle = '', tone: ToastTone = 'info'): void {
    this.toastTitleEl.textContent = title;
    this.toastTitleEl.className = `tape ${{ info: 'blue', good: 'green', warn: 'red' }[tone]}`;
    this.toastSubEl.textContent = subtitle;
    this.toastSubEl.hidden = !subtitle;
    this.toastEl.classList.add('visible');
    this.toastTimer = 3.8;
  }

  update(
    dt: number,
    state: StudentState,
    cameraYaw: number,
    activeObjective: ObjectiveView | null,
    trafficVehicles?: readonly TrafficVehicleState[]
  ): void {
    this.lastStudentState = state;
    this.lastCameraYaw = cameraYaw;
    this.lastActiveObjective = activeObjective;
    if (trafficVehicles) {
      this.lastTrafficVehicles = trafficVehicles;
    }

    // 1. Take away what has been up long enough
    if (this.hintTimer > 0) {
      this.hintTimer -= dt;
      if (this.hintTimer <= 0) this.hintBarEl.classList.add('faded');
    }
    if (this.arrivalTimer > 0) {
      this.arrivalTimer -= dt;
      if (this.arrivalTimer <= 0) {
        this.arrivalEl.classList.remove('visible');
      }
    }
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) {
        this.toastEl.classList.remove('visible');
      }
    }

    // 2. Name a district on arrival
    if (!this.indoors && state.currentDistrict !== this.lastDistrictId) {
      this.lastDistrictId = state.currentDistrict;
      const d = DISTRICTS.find((item) => item.id === state.currentDistrict);
      if (d) {
        this.showDistrictBanner(d.name, d.subtitle);
      }
    }

    // 3. Time and movement, written only when they change
    const time = clockText(state.timeOfDayHours);
    if (time !== this.lastClockText) {
      this.lastClockText = time;
      this.clockEl.textContent = time;
    }

    if (state.mode !== this.currentMode) {
      this.currentMode = state.mode;
      for (const [mode, btn] of this.gearBtnEls) {
        const active = mode === state.mode;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      }
      this.refreshHintBar();
    }

    const speed =
      state.mode === 'jetpack'
        ? Math.hypot(state.velocity.x, state.velocity.y, state.velocity.z)
        : Math.hypot(state.velocity.x, state.velocity.z);
    const kmh = `${Math.round(speed * 3.6)} km/h`;
    const speedText = state.mode === 'foot' ? '' : state.mode === 'jetpack' ? `${kmh}, ${Math.round(state.position.y - sampleElevation(state.position.x, state.position.z))} m up` : kmh;
    if (speedText !== this.lastSpeedText) {
      this.lastSpeedText = speedText;
      this.speedEl.hidden = !speedText;
      this.speedEl.firstElementChild!.textContent = speedText;
    }

    // 4. Free-roam summary (the story shows its own tracker) and nearby doors
    this.roamEl.hidden = Boolean(activeObjective);
    if (!activeObjective) {
      const found = state.discoveredLandmarks.length;
      const facts = `${found} ${found === 1 ? 'place' : 'places'} found, ${(state.distanceTraveledMeters / 1000).toFixed(1)} km traveled`;
      if (facts !== this.lastFactsText) {
        this.lastFactsText = facts;
        this.roamFactsEl.textContent = facts;
      }
    }

    // The way out has the id of the door outside, but another prompt.
    const portalId = state.nearbyPortal ? `${state.nearbyPortal.spec.id} ${state.nearbyPortal.spec.action ?? ''}` : null;
    if (portalId !== this.lastPortalId) {
      this.lastPortalId = portalId;
      if (state.nearbyPortal) {
        const { action } = state.nearbyPortal.spec, verb = state.nearbyPortal.spec.status === 'ready' ? 'Go into' : 'Try the door of';
        this.portalPromptEl.innerHTML = `<span><kbd>F</kbd>${action ? escapeHtml(action) : `${verb} ${escapeHtml(hasOwnName(state.nearbyPortal.buildingName) ? state.nearbyPortal.buildingName : 'this building')}`}</span>`;
        this.portalPromptEl.classList.add('visible');
      } else {
        this.portalPromptEl.classList.remove('visible');
      }
    }

    // 5. Minimap, turned so that ahead is up
    this.radarElapsed += dt;
    const radarInterval = 1 / 24;
    if (this.radarElapsed >= radarInterval) {
      this.radarElapsed %= radarInterval;
      this.renderRadar(state, cameraYaw, activeObjective, trafficVehicles);
    }

    // 6. Keep interactive campus map live when open
    if (this.campusMapModal.isOpen()) {
      this.campusMapModal.render(
        state,
        trafficVehicles,
        activeObjective,
        this.customWaypoint
          ? { coord: this.customWaypoint, label: this.customWaypointLabel ?? 'Waypoint' }
          : null
      );
    }
  }

  private renderRadar(
    state: StudentState,
    cameraYaw: number,
    activeObjective: ObjectiveView | null,
    trafficVehicles?: readonly TrafficVehicleState[]
  ): void {
    const ctx = this.radarCtx;
    const cx = RADAR_RADIUS_PX;
    const cy = RADAR_RADIUS_PX;
    const scale = RADAR_RADIUS_PX / RADAR_RANGE_METERS;
    const px = state.position.x;
    const pz = state.position.z;

    const sinY = Math.sin(cameraYaw);
    const cosY = Math.cos(cameraYaw);

    const toRadarX = (wx: number, wz: number): number => {
      const dx = wx - px;
      const dz = wz - pz;
      const rightProj = dx * cosY - dz * sinY;
      return cx + rightProj * scale;
    };
    const toRadarY = (wx: number, wz: number): number => {
      const dx = wx - px;
      const dz = wz - pz;
      const forwardProj = -dx * sinY - dz * cosY;
      return cy - forwardProj * scale;
    };

    ctx.clearRect(0, 0, RADAR_SIZE, RADAR_SIZE);

    // Base mesa ground
    ctx.fillStyle = MAP_PALETTE.land;
    ctx.fillRect(0, 0, RADAR_SIZE, RADAR_SIZE);

    // Draw Pacific Ocean polygon on west edge if within ~1000m of coast
    if (px < -1050) {
      ctx.fillStyle = MAP_PALETTE.water;
      ctx.beginPath();
      const stepZ = 90;
      const startZ = pz - RADAR_RANGE_METERS * 1.6;
      const endZ = pz + RADAR_RANGE_METERS * 1.6;
      let first = true;
      for (let wz = startZ; wz <= endZ; wz += stepZ) {
        const shoreX = getRadarShoreX(wz);
        const rx = toRadarX(shoreX, wz);
        const ry = toRadarY(shoreX, wz);
        if (first) {
          ctx.moveTo(rx, ry);
          first = false;
        } else {
          ctx.lineTo(rx, ry);
        }
      }
      ctx.lineTo(toRadarX(-2800, endZ), toRadarY(-2800, endZ));
      ctx.lineTo(toRadarX(-2800, startZ), toRadarY(-2800, startZ));
      ctx.closePath();
      ctx.fill();
    }

    // Draw Campus Roads, Walkways & Blue Line Trolley Viaduct
    // The corners of the square reach further than its sides.
    const cullPad = RADAR_RANGE_METERS * Math.SQRT2 + 30;
    const cullMinX = px - cullPad;
    const cullMaxX = px + cullPad;
    const cullMinZ = pz - cullPad;
    const cullMaxZ = pz + cullPad;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < this.radarPaths.length; i++) {
      const path = this.radarPaths[i];
      if (
        path.maxX < cullMinX ||
        path.minX > cullMaxX ||
        path.maxZ < cullMinZ ||
        path.minZ > cullMaxZ
      ) {
        continue;
      }
      const road = path.surface === 'asphalt';
      const rail = path.surface === 'trolley_track';
      ctx.strokeStyle = rail ? MAP_PALETTE.transit : road ? MAP_PALETTE.road : MAP_PALETTE.walk;
      ctx.lineWidth = road ? Math.max(1.2, path.width * scale * 0.62) : Math.max(0.7, path.width * scale * 0.38);
      ctx.setLineDash(rail ? [3, 3] : []);
      ctx.beginPath();
      for (let j = 0; j < path.points.length; j++) {
        const pt = path.points[j];
        const rx = toRadarX(pt.x, pt.z);
        const ry = toRadarY(pt.x, pt.z);
        if (j === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw Building footprints (OSM polygon footprints with oriented-box fallback)
    for (let i = 0; i < this.radarBuildings.length; i++) {
      const b = this.radarBuildings[i];
      if (b.maxX < cullMinX || b.minX > cullMaxX || b.maxZ < cullMinZ || b.minZ > cullMaxZ) {
        continue;
      }

      ctx.beginPath();
      if (b.polygons) {
        for (const ring of b.polygons) {
          for (let p = 0; p < ring.length; p++) {
            const rx = toRadarX(ring[p].x, ring[p].z);
            const ry = toRadarY(ring[p].x, ring[p].z);
            if (p === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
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
          const rx = toRadarX(wx, wz);
          const ry = toRadarY(wx, wz);
          if (c === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
      }
      ctx.closePath();
      ctx.fillStyle = MAP_PALETTE.building;
      ctx.fill();
      ctx.strokeStyle = MAP_PALETTE.buildingEdge;
      ctx.lineWidth = 0.45;
      ctx.stroke();
    }

    // Draw Blue Line Trolley & Triton Shuttles on radar
    if (trafficVehicles) {
      for (let i = 0; i < trafficVehicles.length; i++) {
        const v = trafficVehicles[i];
        if (v.kind !== 'blue_line_trolley' && v.kind !== 'campus_shuttle') continue;
        const rx = toRadarX(v.position.x, v.position.z);
        const ry = toRadarY(v.position.x, v.position.z);
        ctx.fillStyle = MAP_PALETTE.transit;
        ctx.beginPath();
        ctx.arc(rx, ry, v.kind === 'blue_line_trolley' ? 3.5 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Draw the waypoint (held at the edge when out of range)
    if (this.customWaypoint) {
      const wx = toRadarX(this.customWaypoint.x, this.customWaypoint.z);
      const wy = toRadarY(this.customWaypoint.x, this.customWaypoint.z);
      const dx = wx - cx;
      const dy = wy - cy;
      const distPx = Math.max(Math.abs(dx), Math.abs(dy));
      const maxEdge = RADAR_RADIUS_PX - 11;
      const clampScale = distPx > maxEdge ? maxEdge / distPx : 1;
      const bx = cx + dx * clampScale;
      const by = cy + dy * clampScale;

      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = MAP_PALETTE.waypoint;
      ctx.strokeStyle = MAP_PALETTE.outline;
      ctx.lineWidth = 1.8;
      ctx.fillRect(-4.2, -4.2, 8.4, 8.4);
      ctx.strokeRect(-4.2, -4.2, 8.4, 8.4);
      ctx.restore();
    }

    // Quest blips. The current target is clamped to the rim, the rest only show in range.
    const markers = activeObjective?.markers ?? [];
    for (let i = markers.length - 1; i >= 0; i--) {
      const marker = markers[i];
      const giver = marker.kind === 'giver';
      const guard = marker.kind === 'guard';
      const dx = toRadarX(marker.at.x, marker.at.z) - cx;
      const dy = toRadarY(marker.at.x, marker.at.z) - cy;
      const distPx = Math.max(Math.abs(dx), Math.abs(dy));
      const maxEdge = RADAR_RADIUS_PX - 11;
      const primary = i === 0 && !giver && !guard;
      if (distPx > maxEdge && !primary) continue;
      const clampScale = distPx > maxEdge ? maxEdge / distPx : 1;
      const bx = cx + dx * clampScale;
      const by = cy + dy * clampScale;

      ctx.fillStyle = giver ? MAP_PALETTE.giver : guard ? MAP_PALETTE.guard : MAP_PALETTE.objective;
      ctx.strokeStyle = MAP_PALETTE.outline;
      ctx.lineWidth = 2;
      if (guard && marker.yaw !== undefined) {
        // A wedge shows where they are looking.
        const facing = Math.atan2(toRadarY(marker.at.x + Math.sin(marker.yaw), marker.at.z + Math.cos(marker.yaw)) - cy - dy,
          toRadarX(marker.at.x + Math.sin(marker.yaw), marker.at.z + Math.cos(marker.yaw)) - cx - dx);
        ctx.save();
        ctx.globalAlpha = 0.45;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.arc(bx, by, 20, facing - 0.62, facing + 0.62);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      if (marker.radius) {
        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.beginPath();
        ctx.arc(cx + dx, cy + dy, marker.radius * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.beginPath();
      if (giver) {
        ctx.moveTo(bx, by - 5);
        ctx.lineTo(bx + 5, by);
        ctx.lineTo(bx, by + 5);
        ctx.lineTo(bx - 5, by);
        ctx.closePath();
      } else {
        ctx.arc(bx, by, primary ? 4.8 : 3.2, 0, Math.PI * 2);
      }
      ctx.fill();
      ctx.stroke();
    }

    // Center player arrow (rotated relative to camera)
    const fwdWorldX = Math.sin(state.yaw);
    const fwdWorldZ = Math.cos(state.yaw);
    const arrowRight = fwdWorldX * cosY - fwdWorldZ * sinY;
    const arrowUp = -fwdWorldX * sinY - fwdWorldZ * cosY;
    const arrowAngle = Math.atan2(arrowRight, arrowUp);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(arrowAngle);
    ctx.fillStyle = MAP_PALETTE.player;
    ctx.strokeStyle = MAP_PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // North, on the edge of the map
    const reach = (RADAR_RADIUS_PX - 10) / Math.max(Math.abs(sinY), Math.abs(cosY));
    ctx.fillStyle = MAP_PALETTE.ink;
    ctx.font = `700 14px ${MAP_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = MAP_PALETTE.outline;
    ctx.strokeText('N', cx + sinY * reach, cy - cosY * reach);
    ctx.fillText('N', cx + sinY * reach, cy - cosY * reach);
  }

  dispose(): void {
    this.cancelTypewriter();
    window.removeEventListener('keydown', this.onKeyDownBound);
    this.unsubscribeBugs?.();
    this.bugReportModal.dispose();
    this.campusMapModal.dispose();
    this.root.remove();
  }
}
