import './style.css';
import { audio } from './game/audio';
import { CLASSES, WEAPON_ORDER, WEAPONS } from './game/constants';
import { GameEngine } from './game/engine';
import { InputController } from './game/input';
import { HudSnapshot, ShopItem, Station } from './game/types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const miniCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const fullMapCanvas = document.getElementById('fullmap-canvas') as HTMLCanvasElement;
const hudEl = document.getElementById('hud')!;
const titleEl = document.getElementById('title-screen')!;
const menuEl = document.getElementById('menu-overlay')!;
const shopEl = document.getElementById('shop-overlay')!;
const questEl = document.getElementById('quest-overlay')!;
const mapEl = document.getElementById('map-overlay')!;
const menuTitleEl = document.getElementById('menu-title')!;
const menuStatsEl = document.getElementById('menu-stats')!;
const touchControlsEl = document.getElementById('touch-controls')!;

const hpFill = document.getElementById('hp-fill')!;
const hpText = document.getElementById('hp-text')!;
const armorRow = document.getElementById('armor-row')!;
const armorFill = document.getElementById('armor-fill')!;
const cashText = document.getElementById('cash-text')!;
const scrapText = document.getElementById('scrap-text')!;
const allyText = document.getElementById('ally-text')!;
const wantedText = document.getElementById('wanted-text')!;
const fpsText = document.getElementById('fps-text')!;
const mainQuestLine = document.getElementById('main-quest-line')!;
const sideQuestLine = document.getElementById('side-quest-line')!;
const eventBanner = document.getElementById('event-banner')!;
const vehHud = document.getElementById('vehicle-hud')!;
const vehName = document.getElementById('veh-name')!;
const vehHpFill = document.getElementById('veh-hp-fill')!;
const bossHud = document.getElementById('boss-hud')!;
const bossFill = document.getElementById('boss-fill')!;
const clockText = document.getElementById('clock-text')!;
const districtBadge = document.getElementById('district-badge')!;
const contextPrompt = document.getElementById('context-prompt')!;
const toastEl = document.getElementById('toast')!;
const weaponBar = document.getElementById('weapon-bar')!;
const tbtnBombCount = document.getElementById('tbtn-bomb-count')!;
const tbtnWeaponName = document.getElementById('tbtn-weapon-name')!;
const tbtnUseSub = document.getElementById('tbtn-use-sub')!;
const btnMute = document.getElementById('btn-mute')!;
const btnResume = document.getElementById('btn-resume')!;

const shopTitle = document.getElementById('shop-title')!;
const shopCash = document.getElementById('shop-cash')!;
const shopList = document.getElementById('shop-list')!;
const questModalBody = document.getElementById('quest-modal-body')!;
const mapSeedText = document.getElementById('map-seed-text')!;

let viewW = window.innerWidth;
let viewH = window.innerHeight;
let lastHud: HudSnapshot | null = null;
// Local copy of the FPS toggle: updateHud() runs during `new GameEngine()` (before
// `engine` exists), so it must never read `engine` — that TDZ crash used to kill the
// whole module and left the title screen's PLAY button without a click handler.
let showFpsOpt = false;

function resize() {
  // Cap DPR to 1.5 for ultra-smooth 60fps on high-DPI Android WebView while keeping crisp pixels!
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  const ctx = canvas.getContext('2d')!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

// Build Weapon Hotbar
const weaponSlots = WEAPON_ORDER.map((id, idx) => {
  const w = WEAPONS[id];
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'w-slot';
  btn.innerHTML = `<span class="w-ico">${w.icon}</span><span class="w-ammo">∞</span>`;
  btn.addEventListener('click', () => {
    audio.unlock();
    input.state.selectWeaponIdx = idx;
  });
  weaponBar.appendChild(btn);
  return { id, btn, ammoEl: btn.querySelector('.w-ammo')! };
});

function renderShop(st: Station, items: ShopItem[]) {
  shopEl.classList.remove('hidden');
  shopTitle.textContent = st.label;
  shopCash.textContent = lastHud ? `$${lastHud.cash}` : '$0';
  shopList.innerHTML = '';
  for (const it of items) {
    const row = document.createElement('div');
    row.className = 'shop-row';
    const btnLabel = it.owned ? 'EQUIP' : it.price === 0 ? 'USE' : `$${it.price}`;
    row.innerHTML = `
      <div class="shop-info">
        <span class="shop-ico">${it.icon}</span>
        <div>
          <div class="shop-name">${it.name}</div>
          <div class="shop-desc">${it.desc}</div>
        </div>
      </div>
      <button type="button" class="shop-buy ${it.owned ? 'owned' : ''}">${btnLabel}</button>
    `;
    row.querySelector('button')!.addEventListener('click', () => {
      audio.unlock();
      engine.buyShopItem(it.id);
    });
    shopList.appendChild(row);
  }
}

function updateHud(s: HudSnapshot) {
  lastHud = s;
  hpFill.style.width = `${Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100))}%`;
  hpText.textContent = `${s.hp}/${s.maxHp}`;

  if (s.armor > 0) {
    armorRow.classList.remove('hidden');
    armorFill.style.width = `${Math.min(100, s.armor)}%`;
  } else {
    armorRow.classList.add('hidden');
  }

  cashText.textContent = `$${s.cash}`;
  scrapText.textContent = `SCRAP ${s.scrap}`;
  shopCash.textContent = `$${s.cash}`;

  if (s.followers > 0) {
    allyText.classList.remove('hidden');
    allyText.textContent = `ALLY ${s.followers}`;
  } else {
    allyText.classList.add('hidden');
  }

  if (s.wanted > 0) {
    wantedText.classList.remove('hidden');
    wantedText.textContent = '★'.repeat(s.wanted);
  } else {
    wantedText.classList.add('hidden');
  }

  if (showFpsOpt) {
    fpsText.classList.remove('hidden');
    fpsText.textContent = `${s.fps} FPS`;
  } else {
    fpsText.classList.add('hidden');
  }

  if (s.mainQuest) {
    mainQuestLine.textContent = `MAIN: ${s.mainQuest.title} (${s.mainQuest.progress}/${s.mainQuest.target})`;
  } else {
    mainQuestLine.textContent = 'MAIN: City Liberated! (Sandbox)';
  }

  if (s.sideQuest) {
    sideQuestLine.classList.remove('hidden');
    sideQuestLine.textContent = `SIDE: ${s.sideQuest.title} (${s.sideQuest.progress}/${s.sideQuest.target})`;
  } else {
    sideQuestLine.classList.add('hidden');
  }

  if (s.eventBanner) {
    eventBanner.classList.remove('hidden');
    eventBanner.textContent = s.eventBanner;
  } else {
    eventBanner.classList.add('hidden');
  }

  districtBadge.textContent = s.district;
  clockText.textContent = s.dayClock;
  btnMute.textContent = s.muted ? '🔇' : '🔊';
  tbtnBombCount.textContent = String(s.grenades);
  tbtnWeaponName.textContent = WEAPONS[s.activeWeapon].name;
  tbtnUseSub.textContent = s.useSubLabel;

  if (s.vehicleName) {
    vehHud.classList.remove('hidden');
    vehName.textContent = s.vehicleName;
    vehHpFill.style.width = `${Math.max(0, (s.vehicleHp / s.vehicleMaxHp) * 100)}%`;
  } else {
    vehHud.classList.add('hidden');
  }

  if (s.bossAlive && s.bossHp < s.bossMaxHp) {
    bossHud.classList.remove('hidden');
    bossFill.style.width = `${Math.max(0, (s.bossHp / s.bossMaxHp) * 100)}%`;
  } else {
    bossHud.classList.add('hidden');
  }

  if (s.contextPrompt) {
    contextPrompt.classList.remove('hidden');
    contextPrompt.textContent = s.contextPrompt;
  } else {
    contextPrompt.classList.add('hidden');
  }

  for (const slot of weaponSlots) {
    const owned = s.ownedWeapons.includes(slot.id);
    slot.btn.classList.toggle('locked', !owned);
    slot.btn.classList.toggle('active', slot.id === s.activeWeapon);
    slot.ammoEl.textContent = !owned
      ? `$${WEAPONS[slot.id].price}`
      : WEAPONS[slot.id].ammoCost === 0
        ? '∞'
        : String(s.ammo[slot.id]);
  }

  if (s.mode === 'gameover' || s.mode === 'victory') {
    menuEl.classList.remove('hidden');
    menuTitleEl.textContent = s.mode === 'victory' ? '🏆 VICTORY!' : '💀 KNOCKED OUT';
    menuStatsEl.innerHTML = `Cash: <b>$${s.cash}</b> • Eliminations: <b>${s.kills}</b><br/>Destroyed Props: <b>${s.destroyedProps}</b> • Day ${s.dayNumber}`;
    btnResume.textContent = s.mode === 'victory' ? '▶ KEEP PLAYING' : '▶ RESPAWN';
  }
}

function showToast(msg: string) {
  if (!msg) {
    toastEl.classList.add('hidden');
    return;
  }
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
}

const engine = new GameEngine(
  canvas,
  miniCanvas,
  updateHud,
  showToast,
  renderShop
);
const input = new InputController(canvas, (sx, sy) => engine.screenToWorld(sx, sy, viewW, viewH));

// Class Picker
const classPicker = document.getElementById('class-picker')!;
function renderClassPicker() {
  classPicker.innerHTML = '';
  for (const c of CLASSES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `class-card ${engine.selectedClass === c.id ? 'selected' : ''}`;
    btn.innerHTML = `<span class="c-ico">${c.icon}</span><span class="c-name">${c.name}</span><span class="c-desc">${c.perk}</span>`;
    btn.addEventListener('click', () => {
      audio.unlock();
      engine.selectedClass = c.id;
      renderClassPicker();
    });
    classPicker.appendChild(btn);
  }
}
// Title Buttons — bound BEFORE the class picker renders so a picker hiccup can never
// leave the title screen without a working PLAY button.
document.getElementById('btn-play')!.addEventListener('click', () => {
  audio.unlock();
  titleEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  engine.startNewGame();
});

document.getElementById('btn-new-seed')!.addEventListener('click', () => {
  audio.unlock();
  engine.loadWorld(Math.floor(Math.random() * 9999999));
});

renderClassPicker();

// Close Shop
document.getElementById('btn-shop-close')!.addEventListener('click', () => {
  shopEl.classList.add('hidden');
  engine.closeOverlay();
});

// Quests Modal
document.getElementById('btn-quests')!.addEventListener('click', () => {
  if (engine.mode !== 'playing') return;
  engine.mode = 'quests';
  questEl.classList.remove('hidden');
  renderQuestModal();
});

function renderQuestModal() {
  const s = lastHud;
  if (!s) return;
  questModalBody.innerHTML = `
    <div class="shop-row">
      <div class="shop-info">
        <span class="shop-ico">👑</span>
        <div>
          <div class="shop-name">${s.mainQuest ? s.mainQuest.title : 'City Liberated!'}</div>
          <div class="shop-desc">${s.mainQuest ? `${s.mainQuest.desc} (${s.mainQuest.progress}/${s.mainQuest.target}) • +$${s.mainQuest.rewardCash}` : 'All main objectives completed. Free roam!'}</div>
        </div>
      </div>
    </div>
    <div class="shop-row">
      <div class="shop-info">
        <span class="shop-ico">📋</span>
        <div>
          <div class="shop-name">${s.sideQuest ? s.sideQuest.title : 'No Active Side Contract'}</div>
          <div class="shop-desc">${s.sideQuest ? `${s.sideQuest.desc} (${s.sideQuest.progress}/${s.sideQuest.target}) • +$${s.sideQuest.rewardCash}` : 'Grab a random job or visit the Work Board.'}</div>
        </div>
      </div>
    </div>
  `;
}

document.getElementById('btn-new-contract')!.addEventListener('click', () => {
  audio.unlock();
  engine.acceptRandomSideQuest();
  questEl.classList.add('hidden');
  engine.mode = 'playing';
});

document.getElementById('btn-quest-close')!.addEventListener('click', () => {
  questEl.classList.add('hidden');
  engine.mode = 'playing';
});

// Full Map Modal
document.getElementById('minimap-wrap')!.addEventListener('click', () => {
  if (engine.mode !== 'playing') return;
  engine.mode = 'map';
  mapEl.classList.remove('hidden');
  mapSeedText.textContent = `#${engine.seed}`;
  engine.renderMapToCanvas(fullMapCanvas);
});

document.getElementById('btn-map-close')!.addEventListener('click', () => {
  mapEl.classList.add('hidden');
  engine.mode = 'playing';
});

// Sound & Pause
btnMute.addEventListener('click', () => {
  audio.muted = !audio.muted;
  if (!audio.muted) audio.unlock();
  engine.pushHud();
});

document.getElementById('btn-pause')!.addEventListener('click', () => {
  if (engine.mode === 'playing') {
    engine.mode = 'paused';
    menuEl.classList.remove('hidden');
    menuTitleEl.textContent = 'PAUSED';
    menuStatsEl.textContent = `City Seed: #${engine.seed} • Day ${lastHud?.dayNumber ?? 1}`;
    btnResume.textContent = '▶ RESUME';
  }
});

btnResume.addEventListener('click', () => {
  audio.unlock();
  menuEl.classList.add('hidden');
  if (engine.mode === 'gameover') {
    engine.startNewGame(engine.seed);
  } else {
    engine.mode = 'playing';
  }
});

document.getElementById('btn-restart')!.addEventListener('click', () => {
  audio.unlock();
  menuEl.classList.add('hidden');
  shopEl.classList.add('hidden');
  questEl.classList.add('hidden');
  mapEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  titleEl.classList.add('hidden');
  engine.startNewGame(Math.floor(Math.random() * 9999999));
});

// Settings
const optTouch = document.getElementById('opt-touch') as HTMLInputElement;
optTouch.addEventListener('change', () => {
  touchControlsEl.classList.toggle('hidden', !optTouch.checked);
});

const optAutoAim = document.getElementById('opt-autoaim') as HTMLInputElement;
optAutoAim.addEventListener('change', () => {
  engine.autoAim = optAutoAim.checked;
});

const optFps = document.getElementById('opt-fps') as HTMLInputElement;
optFps.addEventListener('change', () => {
  showFpsOpt = optFps.checked;
  engine.showFps = optFps.checked;
  engine.pushHud();
});

// Main 60fps loop
let last = performance.now();
function loop(now: number) {
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  const state = input.syncKeyboard();
  engine.update(dt, state, viewW, viewH);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
