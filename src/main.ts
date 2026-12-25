import { initFeatureUi } from './featureUi';
import {
  BEARD_STYLES,
  DEFAULT_APPEARANCE,
  DISTRICT_NAMES,
  EXPRESSION_STYLES,
  GLASSES_STYLES,
  HAIR_STYLES,
  HAT_STYLES,
  MASK_STYLES,
  METRO_STOPS,
  SKIN_TONES,
  TOP_STYLES,
  WARDROBE_COLORS,
  WEAPONS,
  WORLD_H,
  WORLD_W,
} from './game/constants';
import { audio, RadioStation } from './game/audio';
import { GameEngine } from './game/engine';
import { InputManager } from './game/input';
import { HudLayoutEditor } from './layoutEditor';
import { drawLayeredCharacter } from './game/sprites';
import { CharacterAppearance, HudSnapshot, ShopItem, TalkOption, WeaponId } from './game/types';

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
let lastHotbarKey = '';
const PREVIEW_ANGLES = [
  Math.PI / 2,
  Math.PI * 0.25,
  0,
  -Math.PI * 0.25,
  -Math.PI / 2,
  -Math.PI * 0.75,
  Math.PI,
  Math.PI * 0.75,
];
let previewAngleIdx = 0;

// Inline SVG pixel weapon silhouettes for crisp square weapon slots
function weaponSvg(id: WeaponId): string {
  switch (id) {
    case 'fists':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="6" y="7" width="12" height="10" rx="2" fill="#e5b887" stroke="#0c0a08" stroke-width="1.5"/><path d="M9 7v4M12 7v4M15 7v4" stroke="#7c5230" stroke-width="1.5"/></svg>`;
    case 'pipe':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 19L17 6l2 2L6 21z" fill="#94a3b8" stroke="#0c0a08" stroke-width="1.5"/><rect x="15" y="4" width="5" height="5" fill="#cbd5e1"/></svg>`;
    case 'bat':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 19l11-13 3 3-11 11z" fill="#d97706" stroke="#0c0a08" stroke-width="1.5"/><path d="M4 18l3 3-2 1-2-2z" fill="#451a03"/></svg>`;
    case 'katana':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 16L19 3l1 2L9.5 17.5z" fill="#e2e8f0" stroke="#0c0a08" stroke-width="1.2"/><path d="M6 14l4 4-1.5 1.5-4-4z" fill="#facc15"/><path d="M3.5 20.5l3-3 1.5 1.5-3 3z" fill="#dc2626"/></svg>`;
    case 'taser':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="4" y="8" width="13" height="6" rx="1" fill="#38bdf8" stroke="#0c0a08" stroke-width="1.5"/><rect x="6" y="13" width="4" height="6" fill="#0f172a"/><path d="M18 9l3-2-1 4 2 1-4 3" stroke="#fde047" stroke-width="1.6" fill="none"/></svg>`;
    case 'pistol':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="4" y="7" width="15" height="5" fill="#cbd5e1" stroke="#0c0a08" stroke-width="1.5"/><rect x="6" y="11" width="5" height="8" transform="rotate(-10 6 11)" fill="#475569" stroke="#0c0a08" stroke-width="1.4"/></svg>`;
    case 'shotgun':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="9" width="20" height="4" fill="#64748b" stroke="#0c0a08" stroke-width="1.4"/><rect x="8" y="12" width="6" height="3" fill="#92400e"/><path d="M2 10h5v6H3l-1-2z" fill="#78350f"/></svg>`;
    case 'smg':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="4" y="7" width="15" height="5" fill="#475569" stroke="#0c0a08" stroke-width="1.4"/><rect x="11" y="12" width="3" height="7" fill="#1e293b"/><rect x="6" y="12" width="3" height="5" fill="#1e293b"/><rect x="18" y="8.5" width="3" height="2" fill="#94a3b8"/></svg>`;
    case 'rifle':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="9" width="20" height="4" fill="#334155" stroke="#0c0a08" stroke-width="1.4"/><rect x="11" y="13" width="3" height="6" transform="rotate(14 11 13)" fill="#92400e"/><rect x="2" y="10" width="5" height="4" fill="#78350f"/><rect x="8" y="6" width="5" height="2.5" fill="#0f172a"/></svg>`;
    case 'flame':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="10" width="13" height="5" fill="#dc2626" stroke="#0c0a08" stroke-width="1.4"/><rect x="14" y="11" width="5" height="3" fill="#64748b"/><path d="M19 10c2-2 4 0 3 3-1 2-3 2-3 0z" fill="#facc15"/></svg>`;
    case 'molotov':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="8" y="9" width="8" height="11" rx="2" fill="#f97316" stroke="#0c0a08" stroke-width="1.4"/><rect x="10" y="5" width="4" height="4" fill="#cbd5e1"/><path d="M12 1c2 2 2 4 0 5-2-1-2-3 0-5z" fill="#fde047"/></svg>`;
    case 'rocket':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="2" y="8" width="18" height="6" fill="#4d7c0f" stroke="#0c0a08" stroke-width="1.5"/><path d="M20 8l3 3-3 3V8z" fill="#ef4444"/><rect x="7" y="14" width="4" height="4" fill="#1e293b"/></svg>`;
    case 'plunger':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="11" y="3" width="2.5" height="12" fill="#d97706" stroke="#0c0a08" stroke-width="1"/><path d="M6 19c0-4 2.5-5 6-5s6 1 6 5H6z" fill="#ef4444" stroke="#0c0a08" stroke-width="1.4"/></svg>`;
    case 'fish':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><ellipse cx="11" cy="12" rx="7" ry="4.5" fill="#38bdf8" stroke="#0c0a08" stroke-width="1.4"/><path d="M17 12l4-3.5v7L17 12z" fill="#0284c7" stroke="#0c0a08" stroke-width="1.2"/><circle cx="7" cy="11" r="1.1" fill="#0c0a08"/></svg>`;
    case 'banana':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M5 17c5 1 11-3 14-10 1 6-3 13-11 13-2 0-3-1-3-3z" fill="#facc15" stroke="#0c0a08" stroke-width="1.4"/></svg>`;
    case 'confetti':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 19l6-11 5 5-11 6z" fill="#f472b6" stroke="#0c0a08" stroke-width="1.4"/><circle cx="15" cy="6" r="1.6" fill="#facc15"/><circle cx="19" cy="10" r="1.5" fill="#22d3ee"/><circle cx="18" cy="5" r="1.2" fill="#a3e635"/></svg>`;
    case 'freeze':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="3" y="9" width="14" height="6" rx="1" fill="#0ea5e9" stroke="#0c0a08" stroke-width="1.4"/><path d="M18 12h4M20 9l-1 6M19 10l3 4" stroke="#cffafe" stroke-width="1.6"/></svg>`;
    case 'shrink':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="3" y="9" width="13" height="6" rx="2" fill="#a855f7" stroke="#0c0a08" stroke-width="1.4"/><circle cx="18" cy="12" r="3" fill="#e9d5ff" stroke="#0c0a08" stroke-width="1.2"/></svg>`;
    case 'tesla':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="4" y="10" width="10" height="5" fill="#334155" stroke="#0c0a08" stroke-width="1.3"/><path d="M15 6l-2 6h4l-3 7" stroke="#38bdf8" stroke-width="2" fill="none"/></svg>`;
    case 'dubstep':
      return `<svg viewBox="0 0 24 24" width="22" height="22"><rect x="3" y="7" width="11" height="10" rx="2" fill="#0f172a" stroke="#22d3ee" stroke-width="1.5"/><circle cx="8.5" cy="12" r="2.8" fill="#22d3ee"/><path d="M16 9a4 4 0 010 6M19 7a7 7 0 010 10" stroke="#facc15" stroke-width="1.6" fill="none"/></svg>`;
  }
}

function wantedStarsSvg(count: number): string {
  let out = '';
  for (let i = 0; i < 5; i++) {
    const fill = i < count ? '#facc15' : '#450a0a';
    out += `<svg viewBox="0 0 16 16" width="13" height="13"><path fill="${fill}" stroke="#0c0a08" stroke-width="1" d="M8 1l2.1 4.3 4.7.7-3.4 3.3.8 4.7L8 11.7 3.8 14l.8-4.7L1.2 6l4.7-.7L8 1z"/></svg>`;
  }
  return out;
}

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
const phoneModal = el('phone-modal');
const metroModal = el('metro-modal');
const safeModal = el('safe-modal');
const hackModal = el('hack-modal');
const factoryModal = el('factory-modal');
const sinkModal = el('sink-modal');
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
  phoneModal.classList.toggle('hidden', mode !== 'phone');
  metroModal.classList.toggle('hidden', mode !== 'metro');
  safeModal.classList.toggle('hidden', mode !== 'minigame_safe');
  hackModal.classList.toggle('hidden', mode !== 'minigame_hack');
  factoryModal.classList.toggle('hidden', mode !== 'minigame_factory');
  sinkModal.classList.toggle('hidden', mode !== 'minigame_sink');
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
  el('timber-txt').textContent = `LOGS ${s.timber}`;
  el('lv-txt').textContent = `LV ${s.level}`;
  el('district-txt').textContent = s.district;
  el('clock-txt').textContent = `DAY ${s.dayNumber} · ${s.dayClock}`;
  el('title-slot-badge').textContent = `SLOT ${s.activeSlot}`;

  const fpsEl = el('fps-txt');
  fpsEl.classList.toggle('hidden', !showFps);
  fpsEl.textContent = `${s.fps} FPS`;

  const wBox = el('wanted-box');
  if (s.wanted > 0 || s.wantedPhase === 'witnessed') {
    wBox.classList.remove('hidden');
    el('wanted-stars').innerHTML = s.wanted > 0 ? wantedStarsSvg(s.wanted) : 'EYE';
    el('wanted-state').textContent =
      s.wantedPhase === 'witnessed'
        ? 'WITNESS!'
        : s.wantedPhase === 'searching'
          ? `${s.searchTimer}s`
          : 'WANTED';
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

  const brBox = document.getElementById('breath-box');
  if (brBox) {
    const showBreath = Boolean(s.swimming || (s.breath !== undefined && s.breathMax !== undefined && s.breath < s.breathMax - 0.1));
    brBox.classList.toggle('hidden', !showBreath);
    if (showBreath) {
      el('breath-fill').style.width = `${Math.max(0, Math.min(100, ((s.breath ?? 0) / (s.breathMax || 10)) * 100))}%`;
    }
  }

  const bannerEl = el('event-banner');
  if (s.eventBanner) {
    bannerEl.classList.remove('hidden');
    bannerEl.textContent = s.eventBanner;
  } else {
    bannerEl.classList.add('hidden');
  }

  // Context-sensitive action button adjacent to left joystick
  const ctxBtn = el('tbtn-use');
  if (s.contextAction.kind !== 'none' && s.vehicleName === null) {
    ctxBtn.classList.remove('hidden');
    el('tbtn-use-lbl').textContent = s.contextAction.label;
    el('tbtn-use-sub').textContent = s.contextAction.subLabel;
  } else {
    ctxBtn.classList.add('hidden');
  }

  // Swap foot vs dedicated mobile vehicle controls (left steering + right gas/brake/horn/nitro/exit)
  const driving = s.vehicleName !== null;
  el('joy-left').classList.toggle('hidden', driving);
  el('drive-left-controls').classList.toggle('hidden', !driving);
  el('foot-controls').classList.toggle('hidden', driving);
  el('vehicle-controls').classList.toggle('hidden', !driving);
  if (driving) {
    el('veh-speed-txt').textContent = `${s.vehicleName} · ${s.vehicleSpeed} MPH`;
  }

  // GPS Waypoint badge below radar & phone live stats
  const gpsBadge = el('gps-badge');
  if (s.waypoint) {
    gpsBadge.classList.remove('hidden');
    gpsBadge.textContent = `GPS: ${s.waypoint.distM}m`;
    el('map-gps-info').textContent = `Pinned (${s.waypoint.x}, ${s.waypoint.y}) · ${s.waypoint.distM}m away`;
  } else {
    gpsBadge.classList.add('hidden');
    el('map-gps-info').textContent = 'Tap anywhere to drop a GPS waypoint pin';
  }
  el('phone-clock').textContent = s.dayClock;
  el('phone-cash').textContent = `$${s.cash}`;
  el('phone-bank').textContent = `$${s.bankCash}`;
  el('bank-pocket').textContent = `$${s.cash}`;
  el('bank-vault').textContent = `$${s.bankCash}`;
  el('phone-home-status').textContent = s.safehouseOwned
    ? 'Safehouse OWNED — sleep free anytime!'
    : 'No home owned yet. Rent a Motel ($40) or buy Bayview Safehouse ($450).';
  (el('btn-phone-buy-home') as HTMLButtonElement).disabled = s.safehouseOwned || s.cash < 450;
  (el('btn-phone-sleep') as HTMLButtonElement).disabled = !s.safehouseOwned;
  (el('btn-phone-rent') as HTMLButtonElement).disabled = s.cash < 40;

  // Rebuild hotbar only when weapon/ammo/selection changes (saves DOM churn)
  const hbKey = `${s.activeWeapon}|${s.ownedWeapons.join(',')}|${s.ownedWeapons.map((w) => s.ammo[w] ?? 0).join(',')}`;
  if (hbKey !== lastHotbarKey) {
    lastHotbarKey = hbKey;
    const hb = el('hotbar');
    hb.innerHTML = '';
    s.ownedWeapons.forEach((wid) => {
      const w = WEAPONS[wid];
      const btn = document.createElement('button');
      btn.className = `slot${wid === s.activeWeapon ? ' active' : ''}`;
      btn.title = w.name;
      const ammoTxt = w.ammoCost > 0 ? String(s.ammo[wid] ?? 0) : 'INF';
      const fmode =
        wid === s.activeWeapon && w.speed > 0
          ? `<span class="fmode">${w.fireMode === 'auto' ? 'AUTO' : w.fireMode === 'charge' ? 'CHG' : '1x'}</span>`
          : '';
      btn.innerHTML = `${weaponSvg(wid)}${fmode}<span class="ammo">${ammoTxt}</span>`;
      btn.onclick = () => engine.selectWeapon(wid);
      hb.appendChild(btn);
    });
  }

  if (s.mode === 'gameover') {
    el('gameover-summary').textContent = `Day ${s.dayNumber} · Kills ${s.kills} · Cash $${s.cash}`;
  }
  if (s.mode === 'quests') renderQuests(s);
  if (s.mode === 'stats') renderStats(s);
  if (s.mode === 'metro') renderMetro(s);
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

  const mainHdr = document.createElement('div');
  mainHdr.className = 'section-hdr';
  mainHdr.textContent = 'ACTIVE OBJECTIVES';
  list.appendChild(mainHdr);

  const active = [s.mainQuest, ...s.sideQuests].filter(Boolean);
  for (const q of active) {
    if (!q) continue;
    const row = document.createElement('div');
    row.className = `item-row${q.completed ? ' done' : ''}`;
    row.innerHTML = `<div><strong>${q.title} ${q.completed ? '✓' : ''}</strong><small>${q.desc} (${q.progress}/${q.target})</small></div><span class="chip cash">$${q.rewardCash}</span>`;
    list.appendChild(row);
  }

  const renderContractGroup = (heading: string, styleCls: 'white' | 'black', contracts: typeof s.availableContracts) => {
    const hdr = document.createElement('div');
    hdr.className = `section-hdr ${styleCls}`;
    hdr.textContent = heading;
    list.appendChild(hdr);

    if (!contracts.length) {
      const empty = document.createElement('div');
      empty.className = 'muted';
      empty.textContent = 'No open shifts right now. Tap REFRESH for more.';
      list.appendChild(empty);
      return;
    }

    for (const c of contracts) {
      const row = document.createElement('div');
      row.className = `item-row contract ${styleCls}`;
      row.innerHTML = `<div><strong>${c.title}</strong><small>${c.desc}</small></div>`;
      const right = document.createElement('div');
      right.className = 'row-right';
      const reward = document.createElement('span');
      reward.className = 'chip cash';
      reward.textContent = `$${c.rewardCash}`;
      const btn = document.createElement('button');
      btn.className = 'btn sm primary';
      btn.textContent = 'ACCEPT';
      btn.onclick = () => engine.acceptContract(c.id);
      right.append(reward, btn);
      row.appendChild(right);
      list.appendChild(row);
    }
  };

  const whiteJobs = s.availableContracts.filter((c) => c.alignment !== 'black');
  const blackJobs = s.availableContracts.filter((c) => c.alignment === 'black');
  renderContractGroup('LEGAL WHITE JOBS', 'white', whiteJobs);
  renderContractGroup('UNDERWORLD BLACK JOBS', 'black', blackJobs);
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

function renderMetro(s: HudSnapshot) {
  el('metro-fee-note').textContent = 'Fast travel across all 9 districts with your cash, weapons & stats.';
  const list = el('metro-list');
  list.innerHTML = '';
  for (const stop of METRO_STOPS) {
    const isHere = s.district === DISTRICT_NAMES[stop.district];
    const row = document.createElement('div');
    row.className = `item-row${isHere ? ' current' : ''}`;
    row.innerHTML = `<div><strong>🚇 ${stop.name}</strong><small>${DISTRICT_NAMES[stop.district]} · ${stop.desc}</small></div>`;
    const btn = document.createElement('button');
    btn.className = 'btn sm primary';
    if (isHere) {
      btn.textContent = 'HERE';
      btn.disabled = true;
    } else {
      btn.textContent = stop.fare === 0 ? 'RIDE FREE' : `RIDE $${stop.fare}`;
      btn.disabled = s.cash < stop.fare;
      btn.onclick = () => engine.fastTravelToStop(stop.id);
    }
    row.appendChild(btn);
    list.appendChild(row);
  }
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
      grp.className = 'row-right';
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
  ctx.fillStyle = '#2b2520';
  ctx.fillRect(0, 0, charPreview.width, charPreview.height);
  drawLayeredCharacter(ctx, draftAppearance, 90, 128, {
    scale: 4.5,
    angle: PREVIEW_ANGLES[previewAngleIdx],
    weapon: 'pistol',
  });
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

// Safe Dial Lock, ATM Frequency Hack, Foundry Press & Sinking Vehicle Escape Minigame state
let mgActive: 'none' | 'safe' | 'hack' | 'factory' | 'sink' = 'none';
let mgStage = 0;
let safeAngle = 0;
let safeDir = 1;
let safeZoneStart = 45;
let safeZoneWidth = 48;
let hackPos = 10;
let hackDir = 1;
let hackZoneLeft = 35;
let hackZoneWidth = 24;
let hackTimer = 10;
let factoryPos = 10;
let factoryDir = 1;
let factoryZoneLeft = 36;
let factoryZoneWidth = 24;
let factoryTimer = 15;
let sinkPos = 10;
let sinkDir = 1;
let sinkZoneLeft = 35;
let sinkZoneWidth = 26;
let sinkTimer = 11;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function updateSafeArc() {
  const p1 = polarToCartesian(90, 90, 64, safeZoneStart);
  const p2 = polarToCartesian(90, 90, 64, safeZoneStart + safeZoneWidth);
  const d = `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} A 64 64 0 0 1 ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  el('safe-zone-arc').setAttribute('d', d);
}

function updateDots(containerId: string, done: number) {
  const spans = el(containerId).querySelectorAll('span');
  spans.forEach((sp, i) => sp.classList.toggle('ok', i < done));
}

function startSafeMinigame() {
  mgActive = 'safe';
  mgStage = 0;
  safeAngle = 0;
  safeDir = 1;
  safeZoneStart = 40 + Math.random() * 220;
  safeZoneWidth = 52;
  updateSafeArc();
  updateDots('safe-dots', 0);
}

function startHackMinigame() {
  mgActive = 'hack';
  mgStage = 0;
  hackPos = 10;
  hackDir = 1;
  hackTimer = 12;
  hackZoneLeft = 22 + Math.random() * 52;
  hackZoneWidth = 24;
  el('hack-zone').style.left = `${hackZoneLeft}%`;
  el('hack-zone').style.width = `${hackZoneWidth}%`;
  updateDots('hack-dots', 0);
}

function startFactoryMinigame() {
  mgActive = 'factory';
  mgStage = 0;
  factoryPos = 10;
  factoryDir = 1;
  factoryTimer = 15;
  factoryZoneLeft = 20 + Math.random() * 54;
  factoryZoneWidth = 24;
  el('factory-zone').style.left = `${factoryZoneLeft}%`;
  el('factory-zone').style.width = `${factoryZoneWidth}%`;
  updateDots('factory-dots', 0);
}

function showPhoneView(view: 'home' | 'bank' | 'property' | 'radio') {
  el('phone-home').classList.toggle('hidden', view !== 'home');
  el('phone-bank-view').classList.toggle('hidden', view !== 'bank');
  el('phone-home-view').classList.toggle('hidden', view !== 'property');
  el('phone-radio-view').classList.toggle('hidden', view !== 'radio');
}

const engine = new GameEngine(canvas, input, {
  onHud: updateHud,
  onTalkOpen: (npc, opts) => renderTalk(npc.name || 'CITIZEN', opts),
  onShopOpen: (t, s, items) => renderShop(t, s, items),
  onCraftOpen: (items) => renderCraft(items),
  onMinigameOpen: (kind) => {
    if (kind === 'safe') startSafeMinigame();
    else if (kind === 'hack') startHackMinigame();
    else if (kind === 'sink') startSinkMinigame();
    else startFactoryMinigame();
  },
});

function startSinkMinigame() {
  mgActive = 'sink';
  mgStage = 0;
  sinkPos = 10;
  sinkDir = 1;
  sinkTimer = 11;
  sinkZoneLeft = 18 + Math.random() * 52;
  sinkZoneWidth = 26;
  el('sink-zone').style.left = `${sinkZoneLeft}%`;
  el('sink-zone').style.width = `${sinkZoneWidth}%`;
  updateDots('sink-dots', 0);
}

const syncFeatureUi = initFeatureUi(engine);
const layoutEditor = new HudLayoutEditor(() => {
  syncOverlays(engine.mode);
});

// Shared Settings modal state (accessible from Title, Pause, and Phone)
const settingsModal = el('settings-modal');
const optQuality = el('opt-quality') as HTMLSelectElement;
const optFps = el('opt-fps') as HTMLInputElement;
const optAutofire = el('opt-autofire') as HTMLInputElement;
const optAimRelease = el('opt-aim-release') as HTMLInputElement;
const optShake = el('opt-shake') as HTMLInputElement;
const optHitstop = el('opt-hitstop') as HTMLInputElement;
const optMute = el('opt-mute') as HTMLInputElement;
const optVolMaster = el('opt-vol-master') as HTMLInputElement;
const optVolSfx = el('opt-vol-sfx') as HTMLInputElement;
const optVolBgm = el('opt-vol-bgm') as HTMLInputElement;
const optVolAmb = el('opt-vol-amb') as HTMLInputElement;
const optPickup = el('opt-pickup') as HTMLSelectElement;
const optGore = el('opt-gore') as HTMLSelectElement;

const optShadows = document.getElementById('opt-shadows') as HTMLSelectElement | null;
const optLighting = document.getElementById('opt-lighting') as HTMLSelectElement | null;
const optPostFx = document.getElementById('opt-postfx') as HTMLInputElement | null;
const optResScale = document.getElementById('opt-resscale') as HTMLInputElement | null;
const optResScaleVal = document.getElementById('opt-resscale-val');

function syncSettingsControls() {
  const s = engine.settings;
  optQuality.value = s.quality;
  if (optShadows) optShadows.value = s.shadows ?? 'blob';
  if (optLighting) optLighting.value = s.lighting ?? 'basic';
  if (optPostFx) optPostFx.checked = s.postFx !== false;
  if (optResScale) {
    optResScale.value = String(s.resScale ?? 1.0);
    if (optResScaleVal) optResScaleVal.textContent = `${Math.round((s.resScale ?? 1.0) * 100)}%`;
  }
  optFps.checked = s.showFps;
  optAutofire.checked = s.autoFireSmg;
  optAimRelease.checked = s.aimRelease;
  optShake.checked = s.shake;
  optHitstop.checked = s.hitstop !== false;
  optMute.checked = s.muted;
  optVolMaster.value = String(s.volMaster ?? 1.0);
  optVolSfx.value = String(s.volSfx ?? 0.85);
  optVolBgm.value = String(s.volBgm ?? 0.6);
  optVolAmb.value = String(s.volAmbience ?? 0.7);
  optPickup.value = s.autoPickup;
  optGore.value = s.gore;
  showFps = s.showFps;
  el('btn-mute').textContent = s.muted ? 'AUDIO: OFF' : 'AUDIO: ON';
}
syncSettingsControls();

function openSettingsModal() {
  syncSettingsControls();
  settingsModal.classList.remove('hidden');
}
function closeSettingsModal() {
  settingsModal.classList.add('hidden');
}

optQuality.onchange = () => {
  engine.applySettings({ quality: optQuality.value as 'potato' | 'low' | 'med' | 'high' | 'ultra' });
  syncSettingsControls();
};
if (optShadows) optShadows.onchange = () => engine.applySettings({ shadows: optShadows.value as 'off' | 'blob' | 'dynamic' });
if (optLighting) optLighting.onchange = () => engine.applySettings({ lighting: optLighting.value as 'off' | 'basic' | 'bloom' });
if (optPostFx) optPostFx.onchange = () => engine.applySettings({ postFx: optPostFx.checked });
if (optResScale) {
  optResScale.oninput = () => {
    const val = parseFloat(optResScale.value);
    if (optResScaleVal) optResScaleVal.textContent = `${Math.round(val * 100)}%`;
    engine.applySettings({ resScale: val });
  };
}
optFps.onchange = () => {
  showFps = optFps.checked;
  engine.applySettings({ showFps: optFps.checked });
};
optAutofire.onchange = () => engine.applySettings({ autoFireSmg: optAutofire.checked });
optAimRelease.onchange = () => engine.applySettings({ aimRelease: optAimRelease.checked });
optShake.onchange = () => engine.applySettings({ shake: optShake.checked });
optHitstop.onchange = () => engine.applySettings({ hitstop: optHitstop.checked });
optMute.onchange = () => {
  engine.applySettings({ muted: optMute.checked });
  el('btn-mute').textContent = optMute.checked ? 'AUDIO: OFF' : 'AUDIO: ON';
};
optVolMaster.oninput = () => engine.applySettings({ volMaster: parseFloat(optVolMaster.value) });
optVolSfx.oninput = () => engine.applySettings({ volSfx: parseFloat(optVolSfx.value) });
optVolBgm.oninput = () => engine.applySettings({ volBgm: parseFloat(optVolBgm.value) });
optVolAmb.oninput = () => engine.applySettings({ volAmbience: parseFloat(optVolAmb.value) });
optPickup.onchange = () => engine.applySettings({ autoPickup: optPickup.value as 'off' | 'ammo' | 'all' });
optGore.onchange = () => engine.applySettings({ gore: optGore.value as 'off' | 'low' | 'normal' | 'full' });

el('btn-settings-close').onclick = closeSettingsModal;
el('btn-settings-done').onclick = closeSettingsModal;

const minimapZoomBtn = document.getElementById('minimap-zoom');
const ZOOM_LABELS = ['1x', '2x', '3x'];
if (minimapZoomBtn) {
  minimapZoomBtn.onclick = (e) => {
    e.stopPropagation();
    engine.cycleMinimapZoom();
    minimapZoomBtn.textContent = ZOOM_LABELS[engine.minimapZoomIdx] ?? '1x';
    if (engine.mode === 'playing') engine.renderMinimap(minimap, true);
  };
}

// Wire buttons
el('btn-play').onclick = () => {
  if (!engine.loadFromSlot(engine.activeSlot)) engine.startNewGame(1);
};
el('btn-new-city').onclick = () => engine.startNewGame(engine.activeSlot);
el('btn-settings-toggle').onclick = () => openSettingsModal();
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
el('btn-cust-turn').onclick = () => {
  previewAngleIdx = (previewAngleIdx + 1) % PREVIEW_ANGLES.length;
  drawPreview();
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
el('btn-mute').onclick = () => {
  const m = engine.toggleMute();
  el('btn-mute').textContent = m ? 'AUDIO: OFF' : 'AUDIO: ON';
  optMute.checked = m;
};

el('btn-stats').onclick = () => engine.setMode('stats');
el('btn-stats-close').onclick = () => engine.resumeGame();
el('btn-quests').onclick = () => engine.setMode('quests');
el('btn-refresh-contracts').onclick = () => engine.refreshContracts(false);
el('btn-quests-close').onclick = () => engine.resumeGame();
el('btn-craft').onclick = () => engine.openCraft();
el('btn-craft-close').onclick = () => engine.resumeGame();
el('btn-shop-close').onclick = () => engine.resumeGame();
el('btn-talk-close').onclick = () => engine.resumeGame();
el('btn-phone').onclick = () => {
  showPhoneView('home');
  engine.setMode('phone');
};
el('phone-btn-close').onclick = () => engine.resumeGame();
el('phone-btn-save').onclick = () => {
  engine.saveToSlot(engine.activeSlot);
  engine.resumeGame();
};
el('phone-app-map').onclick = () => {
  engine.setMode('map');
  engine.renderMinimap(fullmap, false);
};
const phoneBuildBtn = document.getElementById('phone-app-build');
if (phoneBuildBtn) {
  phoneBuildBtn.onclick = () => {
    engine.features.buildOpen = true;
    engine.resumeGame();
  };
}
const phoneSettingsBtn = document.getElementById('phone-app-settings');
if (phoneSettingsBtn) {
  phoneSettingsBtn.onclick = () => openSettingsModal();
}
const phoneRadioBtn = document.getElementById('phone-app-radio');
const radioStatus = document.getElementById('radio-status');
const radioButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('.radio-btn'));
function syncRadioUi() {
  const cur = audio.getRadioStation();
  if (radioStatus) radioStatus.textContent = `Station: ${cur.toUpperCase()}`;
  radioButtons.forEach((b) => b.classList.toggle('primary', b.dataset.station === cur));
}
if (phoneRadioBtn) {
  phoneRadioBtn.onclick = () => {
    syncRadioUi();
    showPhoneView('radio');
  };
}
const phoneRadioBack = document.getElementById('phone-radio-back');
if (phoneRadioBack) phoneRadioBack.onclick = () => showPhoneView('home');
radioButtons.forEach((b) => {
  b.onclick = () => {
    audio.setRadioStation((b.dataset.station || 'off') as RadioStation);
    syncRadioUi();
  };
});
const radioNextBtn = document.getElementById('btn-radio-next');
if (radioNextBtn) radioNextBtn.onclick = () => { audio.nextRadioStation(); syncRadioUi(); };
const radioShuffleBtn = document.getElementById('btn-radio-shuffle');
if (radioShuffleBtn) radioShuffleBtn.onclick = () => { audio.shuffleRadioStation(); syncRadioUi(); };
syncRadioUi();
el('phone-app-metro').onclick = () => {
  engine.setMode('metro');
};
el('btn-metro-close').onclick = () => {
  engine.resumeGame();
};
el('phone-app-bank').onclick = () => showPhoneView('bank');
el('phone-bank-back').onclick = () => showPhoneView('home');
el('btn-bank-dep-100').onclick = () => engine.bankDeposit(100);
el('btn-bank-dep-all').onclick = () => {
  if (latestHud) engine.bankDeposit(latestHud.cash);
};
el('btn-bank-wd-100').onclick = () => engine.bankWithdraw(100);
el('btn-bank-wd-all').onclick = () => {
  if (latestHud) engine.bankWithdraw(latestHud.bankCash);
};

el('phone-app-home').onclick = () => showPhoneView('property');
el('phone-home-back').onclick = () => showPhoneView('home');
el('btn-gps-motel').onclick = () => {
  const c = engine.getStationCoords('motel');
  if (c) engine.setWaypoint(c.tx, c.ty);
  engine.resumeGame();
};
el('btn-gps-safe').onclick = () => {
  const c = engine.getStationCoords('safehouse');
  if (c) engine.setWaypoint(c.tx, c.ty);
  engine.resumeGame();
};
el('btn-phone-rent').onclick = () => {
  engine.rentMotel();
  engine.resumeGame();
};
el('btn-phone-buy-home').onclick = () => engine.buySafehouse();
el('btn-phone-sleep').onclick = () => {
  engine.sleepAtHome(true);
  engine.resumeGame();
};

// Interactive Safe Dial Lock buttons
el('btn-safe-stop').onclick = () => {
  if (mgActive !== 'safe') return;
  const norm = ((safeAngle % 360) + 360) % 360;
  const end = (safeZoneStart + safeZoneWidth) % 360;
  const hit =
    safeZoneStart < end
      ? norm >= safeZoneStart && norm <= end
      : norm >= safeZoneStart || norm <= end;
  if (hit) {
    mgStage++;
    updateDots('safe-dots', mgStage);
    if (mgStage >= 3) {
      mgActive = 'none';
      engine.completeMinigame(true);
      return;
    }
    safeDir = -safeDir;
    safeZoneWidth = Math.max(32, safeZoneWidth - 8);
    safeZoneStart = Math.random() * 290;
    updateSafeArc();
  } else {
    mgActive = 'none';
    engine.completeMinigame(false);
  }
};
el('btn-safe-cancel').onclick = () => {
  mgActive = 'none';
  engine.completeMinigame(false);
};

// Interactive ATM/Terminal Frequency Hack buttons
el('btn-hack-lock').onclick = () => {
  if (mgActive !== 'hack') return;
  const hit = hackPos >= hackZoneLeft && hackPos <= hackZoneLeft + hackZoneWidth;
  if (hit) {
    mgStage++;
    updateDots('hack-dots', mgStage);
    if (mgStage >= 3) {
      mgActive = 'none';
      engine.completeMinigame(true);
      return;
    }
    hackZoneWidth = Math.max(14, hackZoneWidth - 4);
    hackZoneLeft = 14 + Math.random() * (80 - hackZoneWidth);
    el('hack-zone').style.left = `${hackZoneLeft}%`;
    el('hack-zone').style.width = `${hackZoneWidth}%`;
    hackDir = -hackDir;
  } else {
    mgActive = 'none';
    engine.completeMinigame(false);
  }
};
el('btn-hack-cancel').onclick = () => {
  mgActive = 'none';
  engine.completeMinigame(false);
};

// Interactive Foundry Press Shift buttons
el('btn-factory-press').onclick = () => {
  if (mgActive !== 'factory') return;
  const hit = factoryPos >= factoryZoneLeft && factoryPos <= factoryZoneLeft + factoryZoneWidth;
  if (hit) {
    mgStage++;
    updateDots('factory-dots', mgStage);
    if (mgStage >= 4) {
      mgActive = 'none';
      engine.completeMinigame(true);
      return;
    }
    factoryZoneWidth = Math.max(14, factoryZoneWidth - 3);
    factoryZoneLeft = 14 + Math.random() * (80 - factoryZoneWidth);
    el('factory-zone').style.left = `${factoryZoneLeft}%`;
    el('factory-zone').style.width = `${factoryZoneWidth}%`;
    factoryDir = -factoryDir;
  } else {
    mgActive = 'none';
    engine.completeMinigame(false);
  }
};
el('btn-factory-cancel').onclick = () => {
  mgActive = 'none';
  engine.completeMinigame(false);
};

// Sinking Vehicle Escape Minigame buttons (Topic 20)
el('btn-sink-kick').onclick = () => {
  if (mgActive !== 'sink') return;
  const hit = sinkPos >= sinkZoneLeft && sinkPos <= sinkZoneLeft + sinkZoneWidth;
  if (hit) {
    mgStage++;
    updateDots('sink-dots', mgStage);
    if (mgStage >= 3) {
      mgActive = 'none';
      engine.completeMinigame(true);
      return;
    }
    sinkZoneWidth = Math.max(15, sinkZoneWidth - 4);
    sinkZoneLeft = 14 + Math.random() * (80 - sinkZoneWidth);
    el('sink-zone').style.left = `${sinkZoneLeft}%`;
    el('sink-zone').style.width = `${sinkZoneWidth}%`;
    sinkDir = -sinkDir;
  } else {
    sinkTimer = Math.max(0.2, sinkTimer - 1.5);
  }
};
el('btn-sink-cancel').onclick = () => {
  mgActive = 'none';
  engine.completeMinigame(false);
};

// Topic 14: Map POI filter chips, live search & Fog of War toggle
const mapFogBtn = document.getElementById('btn-map-fog');
if (mapFogBtn) {
  mapFogBtn.onclick = () => {
    engine.mapFogEnabled = !engine.mapFogEnabled;
    mapFogBtn.textContent = engine.mapFogEnabled ? 'FOG: ON' : 'FOG: OFF';
    mapFogBtn.classList.toggle('primary', engine.mapFogEnabled);
    engine.renderMinimap(fullmap, false);
  };
}
const mapSearchInput = document.getElementById('map-search') as HTMLInputElement | null;
if (mapSearchInput) {
  mapSearchInput.oninput = () => {
    engine.mapSearch = mapSearchInput.value;
    engine.renderMinimap(fullmap, false);
  };
}
const mapFilterBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.map-filter-btn'));
mapFilterBtns.forEach((b) => {
  b.onclick = () => {
    engine.mapFilter = (b.dataset.filter || 'all') as typeof engine.mapFilter;
    mapFilterBtns.forEach((x) => x.classList.toggle('primary', x === b));
    engine.renderMinimap(fullmap, false);
  };
});

// Interactive 320x220 GPS Map click-to-pin waypoint
fullmap.onclick = (e) => {
  const rect = fullmap.getBoundingClientRect();
  const tx = Math.floor(((e.clientX - rect.left) / rect.width) * WORLD_W);
  const ty = Math.floor(((e.clientY - rect.top) / rect.height) * WORLD_H);
  engine.setWaypoint(tx, ty);
  engine.renderMinimap(fullmap, false);
};
el('btn-map-clear').onclick = () => {
  engine.clearWaypoint();
  engine.renderMinimap(fullmap, false);
};

el('btn-map').onclick = () => {
  engine.setMode('map');
  engine.renderMinimap(fullmap, false);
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
const pauseSettingsBtn = document.getElementById('btn-pause-settings');
if (pauseSettingsBtn) {
  pauseSettingsBtn.onclick = () => openSettingsModal();
}
const pauseLayoutBtn = document.getElementById('btn-pause-layout');
if (pauseLayoutBtn) {
  pauseLayoutBtn.onclick = () => layoutEditor.open();
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'F5') { e.preventDefault(); engine.toggleDebugOverlay(1); }
  else if (e.code === 'F6') { e.preventDefault(); engine.toggleDebugOverlay(2); }
  else if (e.code === 'F7') { e.preventDefault(); engine.toggleDebugOverlay(3); }
  else if (e.code === 'F8') { e.preventDefault(); engine.toggleDebugOverlay(4); }
  else if (e.code === 'F9') { e.preventDefault(); engine.runWorldValidator(); }
  else if (e.code === 'KeyK' && (e.target as HTMLElement)?.tagName !== 'INPUT') { engine.toggleCorpseDrag(); }
});
el('btn-pause-title').onclick = () => engine.setMode('title');
el('btn-retry').onclick = () => engine.startNewGame(engine.activeSlot);
el('btn-go-saves').onclick = () => {
  renderSaves();
  engine.setMode('saves');
};

// Main loop
let last = performance.now();
let lastMinimapDraw = 0;
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  engine.step(dt);
  engine.render();
  syncFeatureUi();
  if (engine.mode === 'playing' && now - lastMinimapDraw >= 100) {
    lastMinimapDraw = now;
    engine.renderMinimap(minimap, true);
  }
  if (engine.mode === 'map' && now - lastMinimapDraw >= 120) {
    lastMinimapDraw = now;
    engine.renderMinimap(fullmap, false);
  }

  // Animate active minigame smoothly
  if (mgActive === 'safe' && engine.mode === 'minigame_safe') {
    const spd = 135 + mgStage * 55;
    safeAngle = (safeAngle + safeDir * spd * dt + 360) % 360;
    const tip = polarToCartesian(90, 90, 68, safeAngle);
    el('safe-needle').setAttribute('x2', tip.x.toFixed(1));
    el('safe-needle').setAttribute('y2', tip.y.toFixed(1));
  } else if (mgActive === 'hack' && engine.mode === 'minigame_hack') {
    const spd = 72 + mgStage * 28;
    hackPos += hackDir * spd * dt;
    if (hackPos >= 96) {
      hackPos = 96;
      hackDir = -1;
    } else if (hackPos <= 2) {
      hackPos = 2;
      hackDir = 1;
    }
    el('hack-bar').style.left = `${hackPos}%`;
    hackTimer -= dt;
    el('hack-timer-fill').style.width = `${Math.max(0, (hackTimer / 12) * 100)}%`;
    if (hackTimer <= 0) {
      mgActive = 'none';
      engine.completeMinigame(false);
    }
  } else if (mgActive === 'factory' && engine.mode === 'minigame_factory') {
    const spd = 68 + mgStage * 24;
    factoryPos += factoryDir * spd * dt;
    if (factoryPos >= 96) {
      factoryPos = 96;
      factoryDir = -1;
    } else if (factoryPos <= 2) {
      factoryPos = 2;
      factoryDir = 1;
    }
    el('factory-bar').style.left = `${factoryPos}%`;
    factoryTimer -= dt;
    el('factory-timer-fill').style.width = `${Math.max(0, (factoryTimer / 15) * 100)}%`;
    if (factoryTimer <= 0) {
      mgActive = 'none';
      engine.completeMinigame(false);
    }
  } else if (mgActive === 'sink' && engine.mode === 'minigame_sink') {
    const spd = 82 + mgStage * 28;
    sinkPos += sinkDir * spd * dt;
    if (sinkPos >= 96) {
      sinkPos = 96;
      sinkDir = -1;
    } else if (sinkPos <= 2) {
      sinkPos = 2;
      sinkDir = 1;
    }
    el('sink-bar').style.left = `${sinkPos}%`;
    sinkTimer -= dt;
    el('sink-timer-fill').style.width = `${Math.max(0, (sinkTimer / 11) * 100)}%`;
    if (sinkTimer <= 0) {
      mgActive = 'none';
      engine.completeMinigame(false);
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Instant exact-spot auto-save when closing, refreshing, or backgrounding the browser/tab
window.addEventListener('beforeunload', () => engine.saveNow());
window.addEventListener('pagehide', () => engine.saveNow());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') engine.saveNow();
});
