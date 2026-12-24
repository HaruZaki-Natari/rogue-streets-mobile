import {
  BEARD_STYLES,
  DEFAULT_APPEARANCE,
  EXPRESSION_STYLES,
  GLASSES_STYLES,
  HAIR_STYLES,
  HAT_STYLES,
  MASK_STYLES,
  SKIN_TONES,
  TOP_STYLES,
  WARDROBE_COLORS,
  WEAPONS,
} from './game/constants';
import { GameEngine } from './game/engine';
import { InputManager } from './game/input';
import { drawLayeredCharacter } from './game/sprites';
import { CharacterAppearance, HudSnapshot, ShopItem, TalkOption } from './game/types';

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const canvas = el<HTMLCanvasElement>('game');
const minimap = el<HTMLCanvasElement>('minimap');
const fullmap = el<HTMLCanvasElement>('fullmap-canvas');
const charPreview = el<HTMLCanvasElement>('char-preview-canvas');

const input = new InputManager(canvas);
input.bindTouchControls();

let showFps = false;
let draftAppearance: CharacterAppearance = { ...DEFAULT_APPEARANCE };
let latestHud: HudSnapshot | null = null;

// Modals
const hud = el('hud');
const titleScreen = el('title-screen');
const customizerModal = el('customizer-modal');
const savesModal = el('saves-modal');
const statsModal = el('stats-modal');
const shopModal = el('shop-modal');
const craftModal = el('craft-modal');
const talkModal = el('talk-modal');
const questsModal = el('quests-modal');
const mapModal = el('map-modal');
const pauseModal = el('pause-modal');
const gameoverModal = el('gameover-modal');

function syncOverlays(mode: HudSnapshot['mode']) {
  hud.classList.toggle('hidden', mode !== 'playing');
  titleScreen.classList.toggle('hidden', mode !== 'title');
  customizerModal.classList.toggle('hidden', mode !== 'customizer');
  savesModal.classList.toggle('hidden', mode !== 'saves');
  statsModal.classList.toggle('hidden', mode !== 'stats');
  shopModal.classList.toggle('hidden', mode !== 'shop');
  craftModal.classList.toggle('hidden', mode !== 'craft');
  talkModal.classList.toggle('hidden', mode !== 'talk');
  questsModal.classList.toggle('hidden', mode !== 'quests');
  mapModal.classList.toggle('hidden', mode !== 'map');
  pauseModal.classList.toggle('hidden', mode !== 'paused');
  gameoverModal.classList.toggle('hidden', mode !== 'gameover');
}

function updateHud(s: HudSnapshot) {
  latestHud = s;
  syncOverlays(s.mode);

  el('hp-fill').style.width = `${Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100))}%`;
  el('hp-txt').textContent = String(s.hp);
  el('ar-fill').style.width = `${Math.max(0, Math.min(100, s.armor))}%`;
  el('ar-txt').textContent = String(s.armor);
  el('en-fill').style.width = `${Math.max(0, Math.min(100, s.energy))}%`;
  el('en-txt').textContent = String(s.energy);

  el('cash-txt').textContent = `$${s.cash}`;
  el('scrap-txt').textContent = `SCRAP ${s.scrap}`;
  el('lv-txt').textContent = `LV ${s.level}`;
  el('district-txt').textContent = s.district;
  el('clock-txt').textContent = `DAY ${s.dayNumber} · ${s.dayClock}`;

  const fpsEl = el('fps-txt');
  fpsEl.classList.toggle('hidden', !showFps);
  fpsEl.textContent = `${s.fps} FPS`;

  const wBox = el('wanted-box');
  if (s.wanted > 0 || s.wantedPhase === 'witnessed') {
    wBox.classList.remove('hidden');
    el('wanted-stars').textContent = s.wanted > 0 ? '★'.repeat(s.wanted) : 'EYE';
    el('wanted-state').textContent =
      s.wantedPhase === 'witnessed'
        ? 'WITNESS!'
        : s.wantedPhase === 'searching'
          ? `SEARCH ${s.searchTimer}s`
          : 'ACTIVE';
  } else {
    wBox.classList.add('hidden');
  }

  const bBadge = el('building-badge');
  if (s.inBuildingName) {
    bBadge.classList.remove('hidden');
    bBadge.textContent = `IN: ${s.inBuildingName}`;
  } else {
    bBadge.classList.add('hidden');
  }

  const bannerEl = el('event-banner');
  if (s.eventBanner) {
    bannerEl.classList.remove('hidden');
    bannerEl.textContent = s.eventBanner;
  } else {
    bannerEl.classList.add('hidden');
  }

  // Context-sensitive action button (hidden when idle!)
  const ctxBtn = el('tbtn-use');
  if (s.contextAction.kind !== 'none' && s.vehicleName === null) {
    ctxBtn.classList.remove('hidden');
    el('tbtn-use-lbl').textContent = s.contextAction.label;
    el('tbtn-use-sub').textContent = s.contextAction.subLabel;
  } else {
    ctxBtn.classList.add('hidden');
  }

  // Swap foot vs vehicle HUD controls
  const driving = s.vehicleName !== null;
  el('foot-controls').classList.toggle('hidden', driving);
  el('vehicle-controls').classList.toggle('hidden', !driving);
  if (driving) {
    el('veh-speed-txt').textContent = `${s.vehicleName} · ${s.vehicleSpeed} MPH`;
  }

  // Hotbar
  const hb = el('hotbar');
  hb.innerHTML = '';
  s.ownedWeapons.forEach((wid) => {
    const w = WEAPONS[wid];
    const btn = document.createElement('button');
    btn.className = `slot${wid === s.activeWeapon ? ' active' : ''}`;
    const ammoTxt = w.ammoCost > 0 ? String(s.ammo[wid] ?? 0) : 'INF';
    btn.innerHTML = `<span>${w.icon} ${w.name}</span><small>${ammoTxt}</small>`;
    btn.onclick = () => engine.selectWeapon(wid);
    hb.appendChild(btn);
  });

  if (s.mode === 'gameover') {
    el('gameover-summary').textContent = `Day ${s.dayNumber} · Kills ${s.kills} · Cash $${s.cash}`;
  }
  if (s.mode === 'quests') renderQuests(s);
  if (s.mode === 'stats') renderStats(s);
}

function renderShop(title: string, sub: string, items: ShopItem[]) {
  el('shop-title').textContent = title;
  el('shop-sub').textContent = sub;
  const list = el('shop-items');
  list.innerHTML = '';
  for (const it of items) {
    const row = document.createElement('div');
    row.className = 'item-row';
    const disabled = Boolean(it.owned || (latestHud && latestHud.cash < it.price));
    row.innerHTML = `<div><strong>${it.icon} ${it.name}</strong><small>${it.desc}</small></div>`;
    const btn = document.createElement('button');
    btn.className = 'btn sm primary';
    btn.textContent = it.owned ? 'OWNED' : `$${it.price}`;
    btn.disabled = disabled;
    btn.onclick = () => engine.buyShopItem(it.id);
    row.appendChild(btn);
    list.appendChild(row);
  }
}

function renderCraft(items: ShopItem[]) {
  const list = el('craft-items');
  list.innerHTML = '';
  for (const it of items) {
    const cost = it.scrapCost || 0;
    const row = document.createElement('div');
    row.className = 'item-row';
    row.innerHTML = `<div><strong>${it.icon} ${it.name}</strong><small>${it.desc}</small></div>`;
    const btn = document.createElement('button');
    btn.className = 'btn sm primary';
    btn.textContent = `${cost} SCRAP`;
    btn.disabled = Boolean(latestHud && latestHud.scrap < cost);
    btn.onclick = () => engine.craftItem(it.id);
    row.appendChild(btn);
    list.appendChild(row);
  }
}

function renderTalk(name: string, options: TalkOption[]) {
  el('talk-name').textContent = name;
  const list = el('talk-options');
  list.innerHTML = '';
  for (const o of options) {
    const row = document.createElement('div');
    row.className = 'item-row';
    row.innerHTML = `<div><strong>${o.icon} ${o.label}</strong><small>${o.desc}</small></div>`;
    const btn = document.createElement('button');
    btn.className = 'btn sm primary';
    btn.textContent = o.cost ? `$${o.cost}` : 'DO IT';
    btn.disabled = Boolean(o.cost && latestHud && latestHud.cash < o.cost);
    btn.onclick = () => engine.handleTalkOption(o.id);
    row.appendChild(btn);
    list.appendChild(row);
  }
}

function renderQuests(s: HudSnapshot) {
  const list = el('quests-list');
  list.innerHTML = '';
  const all = [s.mainQuest, ...s.sideQuests].filter(Boolean);
  for (const q of all) {
    if (!q) continue;
    const row = document.createElement('div');
    row.className = 'item-row';
    row.innerHTML = `<div><strong>${q.title} ${q.completed ? '✓' : ''}</strong><small>${q.desc} (${q.progress}/${q.target})</small></div><span class="chip cash">$${q.rewardCash}</span>`;
    list.appendChild(row);
  }
}

function renderStats(s: HudSnapshot) {
  const body = el('stats-body');
  const entries = [
    ['LEVEL', `${s.level} (${s.xp}/${s.xpNext})`],
    ['REPUTATION', `${s.repLabel} (${s.reputation})`],
    ['STR', Math.floor(s.stats.str)],
    ['AGI', Math.floor(s.stats.agi)],
    ['END', Math.floor(s.stats.end)],
    ['INT', Math.floor(s.stats.int)],
    ['CHA', Math.floor(s.stats.cha)],
    ['LCK', Math.floor(s.stats.lck)],
    ['WEAPON LV', s.weaponLevel],
    ['NPC ALIVE', s.npcCount],
  ];
  body.innerHTML = entries
    .map(([k, v]) => `<div class="stat-box"><b>${v}</b><span>${k}</span></div>`)
    .join('');
}

function renderSaves() {
  const list = el('saves-list');
  list.innerHTML = '';
  for (const slot of engine.getSaveSlotsMeta()) {
    const row = document.createElement('div');
    row.className = 'item-row';
    if (slot.empty) {
      row.innerHTML = `<div><strong>SLOT ${slot.slot} — EMPTY</strong><small>Ready for a new run</small></div>`;
      const btn = document.createElement('button');
      btn.className = 'btn sm primary';
      btn.textContent = 'START NEW';
      btn.onclick = () => engine.startNewGame(slot.slot);
      row.appendChild(btn);
    } else {
      row.innerHTML = `<div><strong>SLOT ${slot.slot} · ${slot.name}</strong><small>Day ${slot.day} · $${slot.cash} · ${slot.district} · Wpn Lv.${slot.weaponLevel}</small></div>`;
      const grp = document.createElement('div');
      grp.style.display = 'flex';
      grp.style.gap = '6px';
      const loadBtn = document.createElement('button');
      loadBtn.className = 'btn sm primary';
      loadBtn.textContent = 'LOAD';
      loadBtn.onclick = () => engine.loadFromSlot(slot.slot);
      const delBtn = document.createElement('button');
      delBtn.className = 'btn sm ghost';
      delBtn.textContent = 'DEL';
      delBtn.onclick = () => {
        engine.deleteSlot(slot.slot);
        renderSaves();
      };
      grp.append(loadBtn, delBtn);
      row.appendChild(grp);
    }
    list.appendChild(row);
  }
}

function drawPreview() {
  const ctx = charPreview.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, charPreview.width, charPreview.height);
  drawLayeredCharacter(ctx, draftAppearance, 90, 128, { scale: 4.5, weapon: 'pistol' });
  const vibe =
    draftAppearance.mask !== 'none'
      ? 'Masked Outlaw (Cops watch closer)'
      : draftAppearance.top === 'suit'
        ? 'Sharp Dressed (+Charm vibe)'
        : draftAppearance.hat === 'cop_hat'
          ? 'Authority Look'
          : 'Streetwise Survivor';
  el('char-vibe-txt').textContent = `Vibe: ${vibe}`;
}

function buildCustomizer() {
  const container = el('customizer-controls');
  container.innerHTML = '';
  const nameInp = el<HTMLInputElement>('char-name-input');
  nameInp.value = draftAppearance.name;
  nameInp.oninput = () => {
    draftAppearance.name = nameInp.value.toUpperCase().slice(0, 16) || 'DRIFTER';
  };

  const addCycle = <K extends keyof CharacterAppearance>(
    label: string,
    key: K,
    options: readonly CharacterAppearance[K][]
  ) => {
    const row = document.createElement('div');
    row.className = 'cust-row';
    const valSpan = document.createElement('span');
    valSpan.textContent = String(draftAppearance[key]).toUpperCase();
    const btn = document.createElement('button');
    btn.className = 'btn sm';
    btn.textContent = 'NEXT';
    btn.onclick = () => {
      const idx = options.indexOf(draftAppearance[key]);
      draftAppearance[key] = options[(idx + 1) % options.length];
      valSpan.textContent = String(draftAppearance[key]).toUpperCase();
      drawPreview();
    };
    const left = document.createElement('div');
    left.innerHTML = `<strong>${label}: </strong>`;
    left.appendChild(valSpan);
    row.append(left, btn);
    container.appendChild(row);
  };

  const addSwatches = <K extends keyof CharacterAppearance>(
    label: string,
    key: K,
    colors: readonly string[]
  ) => {
    const row = document.createElement('div');
    row.className = 'cust-row';
    const lbl = document.createElement('strong');
    lbl.textContent = label;
    const sw = document.createElement('div');
    sw.className = 'swatch-row';
    colors.forEach((c) => {
      const dot = document.createElement('div');
      dot.className = `swatch${draftAppearance[key] === c ? ' selected' : ''}`;
      dot.style.background = c;
      dot.onclick = () => {
        draftAppearance[key] = c as CharacterAppearance[K];
        buildCustomizer();
        drawPreview();
      };
      sw.appendChild(dot);
    });
    row.append(lbl, sw);
    container.appendChild(row);
  };

  addSwatches('Skin', 'skinColor', SKIN_TONES);
  addCycle('Hair', 'hairStyle', HAIR_STYLES);
  addSwatches('Hair Color', 'hairColor', WARDROBE_COLORS);
  addCycle('Beard', 'beard', BEARD_STYLES);
  addCycle('Face', 'expression', EXPRESSION_STYLES);
  addCycle('Hat', 'hat', HAT_STYLES);
  addSwatches('Hat Color', 'hatColor', WARDROBE_COLORS);
  addCycle('Mask', 'mask', MASK_STYLES);
  addCycle('Glasses', 'glasses', GLASSES_STYLES);
  addCycle('Top', 'top', TOP_STYLES);
  addSwatches('Top Color', 'topColor', WARDROBE_COLORS);
  addCycle('Armor', 'armor', ['none', 'vest', 'heavy'] as const);
  addSwatches('Pants', 'pantsColor', WARDROBE_COLORS);
  addCycle('Backpack', 'hasBackpack', [true, false] as const);
  addCycle('Scar', 'scar', [false, true] as const);
  drawPreview();
}

const engine = new GameEngine(canvas, input, {
  onHud: updateHud,
  onTalkOpen: (npc, opts) => renderTalk(npc.name || 'CITIZEN', opts),
  onShopOpen: (t, s, items) => renderShop(t, s, items),
  onCraftOpen: (items) => renderCraft(items),
});

// Wire buttons
el('btn-play').onclick = () => {
  if (!engine.loadFromSlot(engine.activeSlot)) engine.startNewGame(1);
};
el('btn-new-city').onclick = () => engine.startNewGame(engine.activeSlot);
el('btn-customizer').onclick = () => {
  draftAppearance = { ...engine.appearance };
  buildCustomizer();
  engine.setMode('customizer');
};
el('btn-rand-char').onclick = () => {
  const pick = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];
  draftAppearance = {
    name: draftAppearance.name,
    skinColor: pick(SKIN_TONES),
    hairStyle: pick(HAIR_STYLES),
    hairColor: pick(WARDROBE_COLORS),
    beard: pick(BEARD_STYLES),
    expression: pick(EXPRESSION_STYLES),
    hat: pick(HAT_STYLES),
    hatColor: pick(WARDROBE_COLORS),
    mask: pick(MASK_STYLES),
    glasses: pick(GLASSES_STYLES),
    top: pick(TOP_STYLES),
    topColor: pick(WARDROBE_COLORS),
    armor: pick(['none', 'vest', 'heavy'] as const),
    pantsColor: pick(WARDROBE_COLORS),
    shoesColor: '#0f172a',
    hasBackpack: Math.random() < 0.6,
    scar: Math.random() < 0.25,
  };
  buildCustomizer();
};
el('btn-cust-done').onclick = () => {
  engine.setAppearance(draftAppearance);
  engine.setMode('title');
};
el('btn-saves').onclick = () => {
  renderSaves();
  engine.setMode('saves');
};
el('btn-saves-close').onclick = () => engine.setMode('title');
el('opt-fps').onchange = (e) => {
  showFps = (e.target as HTMLInputElement).checked;
  engine.showFps = showFps;
};
el('btn-mute').onclick = () => {
  const m = engine.toggleMute();
  el('btn-mute').textContent = m ? 'AUDIO: OFF' : 'AUDIO: ON';
};

el('btn-stats').onclick = () => engine.setMode('stats');
el('btn-stats-close').onclick = () => engine.resumeGame();
el('btn-quests').onclick = () => engine.setMode('quests');
el('btn-quests-close').onclick = () => engine.resumeGame();
el('btn-craft').onclick = () => engine.openCraft();
el('btn-craft-close').onclick = () => engine.resumeGame();
el('btn-shop-close').onclick = () => engine.resumeGame();
el('btn-talk-close').onclick = () => engine.resumeGame();
el('btn-map').onclick = () => {
  engine.setMode('map');
  engine.renderMinimap(fullmap);
};
el('btn-map-close').onclick = () => engine.resumeGame();
el('btn-pause').onclick = () => engine.setMode('paused');
el('btn-resume').onclick = () => engine.resumeGame();
el('btn-pause-save').onclick = () => {
  engine.saveToSlot(engine.activeSlot);
  engine.resumeGame();
};
el('btn-pause-char').onclick = () => {
  draftAppearance = { ...engine.appearance };
  buildCustomizer();
  engine.setMode('customizer');
};
el('btn-pause-title').onclick = () => engine.setMode('title');
el('btn-retry').onclick = () => engine.startNewGame(engine.activeSlot);
el('btn-go-saves').onclick = () => {
  renderSaves();
  engine.setMode('saves');
};

// Main loop
let last = performance.now();
function loop(now: number) {
  const dt = (now - last) / 1000;
  last = now;
  engine.step(dt);
  engine.render();
  if (engine.mode === 'playing') engine.renderMinimap(minimap);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
