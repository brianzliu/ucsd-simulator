import type {
  BugReport,
  BugReportCameraPose,
  BugReportCategory,
  BugReportDraft,
  BugReportSeverity,
} from '../types/bugs';
import type { DistrictId, GeoCoord, WorldCoord } from '../types/world';
import type { BugReportClient } from './bugReportClient';

export interface BugReportTargetContext {
  worldCoord: WorldCoord;
  geoCoord: GeoCoord;
  districtId: DistrictId | null;
  districtName: string;
  nearestBuildingId?: string;
  nearestBuildingName?: string;
  nearestTreeSpecies?: string;
  cameraPose?: BugReportCameraPose;
  screenshotDataUrl?: string;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ value: BugReportCategory; label: string }> = [
  { value: 'floating_building', label: 'Building floats or is buried' },
  { value: 'facade_mismatch', label: 'Building looks wrong' },
  { value: 'wrong_height', label: 'Building height is wrong' },
  { value: 'terrain_seam', label: 'Gap or step in the ground' },
  { value: 'tree_placement', label: 'Tree in the wrong place' },
  { value: 'portal_blocked', label: 'Blocked door or stairs' },
  { value: 'road_alignment', label: 'Road or sidewalk is off' },
  { value: 'other', label: 'Something else' },
];

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export class BugReportModal {
  private readonly backdrop: HTMLDialogElement;
  private readonly client: BugReportClient;
  private readonly onCloseCb?: () => void;
  private readonly onSubmittedCb?: (report: BugReport) => void;

  private readonly ctxBoxEl: HTMLElement;
  private readonly titleInputEl: HTMLInputElement;
  private readonly catSelectEl: HTMLSelectElement;
  private readonly sevSelectEl: HTMLSelectElement;
  private readonly descInputEl: HTMLTextAreaElement;
  private readonly previewWrapEl: HTMLElement;
  private readonly previewImgEl: HTMLImageElement;
  private readonly submitBtnEl: HTMLButtonElement;
  private readonly statusMsgEl: HTMLElement;

  private currentCtx: BugReportTargetContext | null = null;
  private opened = false;
  private submitting = false;

  constructor(
    container: HTMLElement,
    client: BugReportClient,
    hooks: {
      onClose?: () => void;
      onSubmitted?: (report: BugReport) => void;
    } = {}
  ) {
    this.client = client;
    this.onCloseCb = hooks.onClose;
    this.onSubmittedCb = hooks.onSubmitted;

    this.backdrop = document.createElement('dialog');
    this.backdrop.className = 'sheet hud-bug';
    this.backdrop.setAttribute('aria-labelledby', 'hud-bug-heading');
    this.backdrop.innerHTML = `
      <header class="sheet-head">
        <h2 id="hud-bug-heading">Report a problem</h2>
        <button id="hud-bug-close" class="button" type="button">Cancel <kbd aria-hidden="true">Esc</kbd></button>
      </header>
      <div class="sheet-body">
        <p id="hud-bug-ctx" class="hud-bug-ctx"></p>
        <div>
          <label for="hud-bug-title-in">What’s wrong?</label>
          <input id="hud-bug-title-in" class="field" type="text" maxlength="120" />
        </div>
        <div class="hud-bug-row">
          <div>
            <label for="hud-bug-cat">Kind of problem</label>
            <select id="hud-bug-cat" class="field">
              ${CATEGORY_OPTIONS.map((o) => `<option value="${o.value}">${escapeHtml(o.label)}</option>`).join('')}
            </select>
          </div>
          <div>
            <label for="hud-bug-sev">How bad?</label>
            <select id="hud-bug-sev" class="field">
              <option value="high">Very</option>
              <option value="medium" selected>Somewhat</option>
              <option value="low">A little</option>
            </select>
          </div>
        </div>
        <div>
          <label for="hud-bug-desc-in">Details</label>
          <textarea id="hud-bug-desc-in" class="field" maxlength="1500" placeholder="What does the real place look like?"></textarea>
        </div>
        <figure id="hud-bug-shot-wrap" class="hud-bug-shot" hidden>
          <figcaption>This picture goes with it</figcaption>
          <img id="hud-bug-shot-img" alt="The view when you opened this report" />
        </figure>
      </div>
      <footer class="hud-bug-foot">
        <p id="hud-bug-status" role="status"></p>
        <button id="hud-bug-submit" class="button primary" type="button">Send report</button>
      </footer>
    `;
    container.appendChild(this.backdrop);

    this.ctxBoxEl = this.backdrop.querySelector('#hud-bug-ctx') as HTMLElement;
    this.titleInputEl = this.backdrop.querySelector('#hud-bug-title-in') as HTMLInputElement;
    this.catSelectEl = this.backdrop.querySelector('#hud-bug-cat') as HTMLSelectElement;
    this.sevSelectEl = this.backdrop.querySelector('#hud-bug-sev') as HTMLSelectElement;
    this.descInputEl = this.backdrop.querySelector('#hud-bug-desc-in') as HTMLTextAreaElement;
    this.previewWrapEl = this.backdrop.querySelector('#hud-bug-shot-wrap') as HTMLElement;
    this.previewImgEl = this.backdrop.querySelector('#hud-bug-shot-img') as HTMLImageElement;
    this.submitBtnEl = this.backdrop.querySelector('#hud-bug-submit') as HTMLButtonElement;
    this.statusMsgEl = this.backdrop.querySelector('#hud-bug-status') as HTMLElement;

    this.wireEvents();
  }

  private wireEvents(): void {
    const stopKeys = (e: KeyboardEvent) => {
      if (e.code === 'Escape') return;
      e.stopPropagation();
    };
    this.backdrop.addEventListener('keydown', stopKeys);
    this.backdrop.addEventListener('keyup', stopKeys);
    this.backdrop.addEventListener('keypress', stopKeys);

    this.backdrop.addEventListener('click', (e) => {
      if (e.target === this.backdrop) this.close();
    });
    this.backdrop.addEventListener('cancel', (event) => {
      event.preventDefault();
      this.close();
    });
    this.backdrop.querySelector('#hud-bug-close')?.addEventListener('click', () => {
      this.close();
    });
    this.submitBtnEl.addEventListener('click', () => {
      void this.handleSubmit();
    });
  }

  isOpen(): boolean {
    return this.opened;
  }

  open(ctx: BugReportTargetContext): void {
    this.currentCtx = ctx;
    this.opened = true;
    this.submitting = false;
    this.submitBtnEl.disabled = false;
    this.statusMsgEl.textContent = '';

    const near = [ctx.nearestBuildingName, ctx.nearestTreeSpecies].filter(Boolean);
    this.ctxBoxEl.textContent = `${ctx.districtName}${near.length ? `, near ${near.join(' and ')}` : ''} (${ctx.geoCoord.lat.toFixed(5)}°, ${ctx.geoCoord.lon.toFixed(5)}°)`;

    this.titleInputEl.value = ctx.nearestBuildingName
      ? `${ctx.nearestBuildingName}: `
      : `${ctx.districtName}: `;
    this.descInputEl.value = '';

    if (ctx.screenshotDataUrl) {
      this.previewImgEl.src = ctx.screenshotDataUrl;
      this.previewWrapEl.hidden = false;
    } else {
      this.previewWrapEl.hidden = true;
      this.previewImgEl.removeAttribute('src');
    }

    this.backdrop.showModal();
    window.setTimeout(() => this.titleInputEl.focus(), 20);
  }

  close(): void {
    if (!this.opened) return;
    this.opened = false;
    this.backdrop.close();
    this.onCloseCb?.();
  }

  private async handleSubmit(): Promise<void> {
    if (!this.currentCtx || this.submitting) return;
    const title = this.titleInputEl.value.trim();
    if (!title) {
      this.statusMsgEl.textContent = 'Say what’s wrong first.';
      this.titleInputEl.focus();
      return;
    }

    this.submitting = true;
    this.submitBtnEl.disabled = true;
    this.statusMsgEl.textContent = 'Sending…';

    const draft: BugReportDraft = {
      category: this.catSelectEl.value as BugReportCategory,
      severity: this.sevSelectEl.value as BugReportSeverity,
      title,
      description: this.descInputEl.value.trim() || title,
      worldCoord: this.currentCtx.worldCoord,
      geoCoord: this.currentCtx.geoCoord,
      districtId: this.currentCtx.districtId,
      nearestBuildingId: this.currentCtx.nearestBuildingId,
      nearestBuildingName: this.currentCtx.nearestBuildingName,
      nearestTreeSpecies: this.currentCtx.nearestTreeSpecies,
      cameraPose: this.currentCtx.cameraPose,
      screenshotDataUrl: this.currentCtx.screenshotDataUrl,
    };

    try {
      const report = await this.client.submit(draft);
      this.opened = false;
      this.backdrop.close();
      this.onSubmittedCb?.(report);
    } catch (err) {
      this.submitting = false;
      this.submitBtnEl.disabled = false;
      console.error('Bug report failed', err);
      this.statusMsgEl.textContent = 'The report didn’t send. Your text is still here, so try again.';
    }
  }

  dispose(): void {
    this.backdrop.remove();
  }
}
