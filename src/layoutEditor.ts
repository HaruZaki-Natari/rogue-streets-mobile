/** Topic 13: Customizable Mobile Touch Layout Editor (drag / resize / opacity / hide / snap-8 / presets / lock) */
import { HUD_LAYOUT_CONFIG } from './game/config';

export interface ButtonLayoutItem {
  dx: number;
  dy: number;
  scale: number;
  opacity: number;
  hidden?: boolean;
}

type LayoutMap = Record<string, ButtonLayoutItem>;

function loadLayout(): LayoutMap {
  try {
    const raw = localStorage.getItem(HUD_LAYOUT_CONFIG.storageKey);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return typeof parsed === 'object' && parsed ? parsed : {};
  } catch {
    return {};
  }
}

function saveLayout(map: LayoutMap) {
  try {
    localStorage.setItem(HUD_LAYOUT_CONFIG.storageKey, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function presetCompact(): LayoutMap {
  return {
    'tbtn-melee': { dx: 0, dy: 8, scale: 0.9, opacity: 0.9 },
    'tbtn-dash': { dx: 4, dy: 8, scale: 0.9, opacity: 0.9 },
    'tbtn-bomb': { dx: 8, dy: 12, scale: 0.85, opacity: 0.85 },
    'tbtn-swap': { dx: 8, dy: 4, scale: 0.85, opacity: 0.85 },
    'tbtn-heal': { dx: 12, dy: 12, scale: 0.85, opacity: 0.85 },
    'tbtn-skill': { dx: 12, dy: 16, scale: 0.85, opacity: 0.85 },
    'tbtn-sneak': { dx: 8, dy: 0, scale: 0.85, opacity: 0.85 },
    'hotbar': { dx: 0, dy: 6, scale: 0.9, opacity: 0.92 },
  };
}

function presetLeftHand(): LayoutMap {
  return {
    'tbtn-sneak': { dx: -8, dy: -8, scale: 1.0, opacity: 0.95 },
    'tbtn-heal': { dx: -16, dy: 8, scale: 1.0, opacity: 0.95 },
    'tbtn-swap': { dx: -8, dy: 0, scale: 1.05, opacity: 0.95 },
    'hotbar': { dx: 0, dy: -6, scale: 1.0, opacity: 0.95 },
  };
}

export class HudLayoutEditor {
  private layout: LayoutMap = loadLayout();
  private active = false;
  private snap = true;
  private selectedId: string | null = null;
  private bar!: HTMLDivElement;
  private selLbl!: HTMLSpanElement;
  private scaleInput!: HTMLInputElement;
  private opInput!: HTMLInputElement;
  private hideBtn!: HTMLButtonElement;
  private snapBtn!: HTMLButtonElement;
  private cleanups: (() => void)[] = [];
  private onExit?: () => void;

  constructor(onExit?: () => void) {
    this.onExit = onExit;
    this.buildBar();
    this.applyAll();
  }

  public isActive() {
    return this.active;
  }

  public applyAll() {
    for (const id of HUD_LAYOUT_CONFIG.editableIds) {
      const el = document.getElementById(id);
      if (!el) continue;
      const item = this.layout[id];
      if (!item) {
        el.style.translate = '';
        el.style.scale = '';
        el.style.opacity = '';
        el.classList.remove('layout-opt-hidden');
        continue;
      }
      el.style.translate = `${Math.round(item.dx)}px ${Math.round(item.dy)}px`;
      el.style.scale = item.scale !== 1 ? String(item.scale) : '';
      el.style.opacity = item.opacity !== 1 ? String(item.opacity) : '';
      el.classList.toggle('layout-opt-hidden', Boolean(item.hidden) && !this.active);
    }
  }

  private getItem(id: string): ButtonLayoutItem {
    if (!this.layout[id]) {
      this.layout[id] = { dx: 0, dy: 0, scale: 1, opacity: 1, hidden: false };
    }
    return this.layout[id];
  }

  private select(id: string) {
    this.selectedId = id;
    for (const k of HUD_LAYOUT_CONFIG.editableIds) {
      document.getElementById(k)?.classList.toggle('layout-selected', k === id);
    }
    const item = this.getItem(id);
    this.selLbl.textContent = id.replace('tbtn-', '').toUpperCase();
    this.scaleInput.value = String(item.scale);
    this.opInput.value = String(item.opacity);
    const isOpt = (HUD_LAYOUT_CONFIG.optionalIds as readonly string[]).includes(id);
    this.hideBtn.disabled = !isOpt;
    this.hideBtn.textContent = item.hidden ? 'SHOW' : 'HIDE';
  }

  private buildBar() {
    const bar = document.createElement('div');
    bar.id = 'layout-editor-bar';
    bar.className = 'hidden';
    bar.innerHTML = `
      <div class="le-top">
        <b>EDIT BUTTONS</b>
        <span id="le-sel-lbl">TAP A BUTTON</span>
        <button id="le-snap" class="btn sm primary">SNAP 8px</button>
        <button id="le-hide" class="btn sm" disabled>HIDE</button>
      </div>
      <div class="le-sliders">
        <label>SIZE <input id="le-scale" type="range" min="${HUD_LAYOUT_CONFIG.minScale}" max="${HUD_LAYOUT_CONFIG.maxScale}" step="0.05" value="1" /></label>
        <label>OPACITY <input id="le-opacity" type="range" min="${HUD_LAYOUT_CONFIG.minOpacity}" max="1" step="0.05" value="1" /></label>
      </div>
      <div class="le-actions">
        <button id="le-pre-def" class="btn sm">DEFAULT</button>
        <button id="le-pre-lh" class="btn sm">ALT</button>
        <button id="le-pre-cmp" class="btn sm">COMPACT</button>
        <button id="le-reset" class="btn sm">RESET</button>
        <button id="le-done" class="btn sm primary">SAVE &amp; LOCK</button>
      </div>
    `;
    document.body.appendChild(bar);
    this.bar = bar;
    this.selLbl = bar.querySelector('#le-sel-lbl')!;
    this.scaleInput = bar.querySelector('#le-scale')!;
    this.opInput = bar.querySelector('#le-opacity')!;
    this.hideBtn = bar.querySelector('#le-hide')!;
    this.snapBtn = bar.querySelector('#le-snap')!;

    this.snapBtn.onclick = () => {
      this.snap = !this.snap;
      this.snapBtn.classList.toggle('primary', this.snap);
      this.snapBtn.textContent = this.snap ? 'SNAP 8px' : 'FREE';
    };
    this.scaleInput.oninput = () => {
      if (!this.selectedId) return;
      this.getItem(this.selectedId).scale = parseFloat(this.scaleInput.value);
      this.applyAll();
    };
    this.opInput.oninput = () => {
      if (!this.selectedId) return;
      this.getItem(this.selectedId).opacity = parseFloat(this.opInput.value);
      this.applyAll();
    };
    this.hideBtn.onclick = () => {
      if (!this.selectedId) return;
      const it = this.getItem(this.selectedId);
      it.hidden = !it.hidden;
      this.hideBtn.textContent = it.hidden ? 'SHOW' : 'HIDE';
      document.getElementById(this.selectedId)?.classList.toggle('layout-hidden-preview', it.hidden);
    };
    bar.querySelector('#le-pre-def')!.addEventListener('click', () => {
      this.layout = {};
      this.applyAll();
    });
    bar.querySelector('#le-pre-lh')!.addEventListener('click', () => {
      this.layout = presetLeftHand();
      this.applyAll();
    });
    bar.querySelector('#le-pre-cmp')!.addEventListener('click', () => {
      this.layout = presetCompact();
      this.applyAll();
    });
    bar.querySelector('#le-reset')!.addEventListener('click', () => {
      this.layout = {};
      localStorage.removeItem(HUD_LAYOUT_CONFIG.storageKey);
      this.applyAll();
    });
    bar.querySelector('#le-done')!.addEventListener('click', () => this.close(true));
  }

  public open() {
    if (this.active) return;
    this.active = true;
    document.body.classList.add('layout-editing');
    this.bar.classList.remove('hidden');
    // Force HUD visible so user can drag controls even coming from PAUSED
    document.getElementById('hud')?.classList.remove('hidden');
    document.getElementById('pause-modal')?.classList.add('hidden');
    document.getElementById('foot-controls')?.classList.remove('hidden');
    document.getElementById('joy-left')?.classList.remove('hidden');

    for (const id of HUD_LAYOUT_CONFIG.editableIds) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.classList.add('layout-editable');
      el.classList.toggle('layout-hidden-preview', Boolean(this.layout[id]?.hidden));

      let startX = 0;
      let startY = 0;
      let origDx = 0;
      let origDy = 0;
      let dragging = false;

      const onDown = (ev: PointerEvent) => {
        if (!this.active) return;
        ev.preventDefault();
        ev.stopPropagation();
        dragging = true;
        this.select(id);
        const cur = this.getItem(id);
        startX = ev.clientX;
        startY = ev.clientY;
        origDx = cur.dx;
        origDy = cur.dy;
        el.setPointerCapture?.(ev.pointerId);
      };
      const onMove = (ev: PointerEvent) => {
        if (!dragging || !this.active) return;
        ev.preventDefault();
        ev.stopPropagation();
        const rawDx = origDx + (ev.clientX - startX);
        const rawDy = origDy + (ev.clientY - startY);
        const s = HUD_LAYOUT_CONFIG.snapPx;
        const cur = this.getItem(id);
        cur.dx = this.snap ? Math.round(rawDx / s) * s : Math.round(rawDx);
        cur.dy = this.snap ? Math.round(rawDy / s) * s : Math.round(rawDy);
        el.style.translate = `${cur.dx}px ${cur.dy}px`;
      };
      const onUp = (ev: PointerEvent) => {
        if (!dragging) return;
        dragging = false;
        ev.stopPropagation();
      };

      el.addEventListener('pointerdown', onDown, true);
      el.addEventListener('pointermove', onMove, true);
      el.addEventListener('pointerup', onUp, true);
      el.addEventListener('pointercancel', onUp, true);
      this.cleanups.push(() => {
        el.removeEventListener('pointerdown', onDown, true);
        el.removeEventListener('pointermove', onMove, true);
        el.removeEventListener('pointerup', onUp, true);
        el.removeEventListener('pointercancel', onUp, true);
        el.classList.remove('layout-editable', 'layout-selected', 'layout-hidden-preview');
      });
    }
    this.select('tbtn-melee');
    this.applyAll();
  }

  public close(save = true) {
    if (!this.active) return;
    this.active = false;
    if (save) saveLayout(this.layout);
    for (const fn of this.cleanups) fn();
    this.cleanups = [];
    document.body.classList.remove('layout-editing');
    this.bar.classList.add('hidden');
    this.applyAll();
    this.onExit?.();
  }
}
