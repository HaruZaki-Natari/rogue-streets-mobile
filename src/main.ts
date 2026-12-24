import './style.css';
import { audio } from './game/audio';
import { CLASSES, WEAPON_ORDER, WEAPONS } from './game/constants';
import { GameEngine } from './game/engine';
import { InputController } from './game/input';
import { HudSnapshot } from './game/types';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
const miniCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
const hudEl = document.getElementById('hud')!;
const titleEl = document.getElementById('title-screen')!;
const menuEl = document.getElementById('menu-overlay')!;
const menuTitleEl = document.getElementById('menu-title')!;
const menuStatsEl = document.getElementById('menu-stats')!;
const touchControlsEl = document.getElementById('touch-controls')!;

const hpFill = document.getElementById('hp-fill')!;
const hpText = document.getElementById('hp-text')!;
const cashText = document.getElementById('cash-text')!;
const scrapText = document.getElementById('scrap-text')!;
const wantedText = document.getElementById('wanted-text')!;
const missionText = document.getElementById('mission-text')!;
const vehHud = document.getElementById('vehicle-hud')!;
const vehName = document.getElementById('veh-name')!;
const vehHpFill = document.getElementById('veh-hp-fill')!;
const bossHud = document.getElementById('boss-hud')!;
const bossFill = document.getElementById('boss-fill')!;
const clockText = document.getElementById('clock-text')!;
const contextPrompt = document.getElementById('context-prompt')!;
const toastEl = document.getElementById('toast')!;
const weaponBar = document.getElementById('weapon-bar')!;
const tbtnBombCount = document.getElementById('tbtn-bomb-count')!;
const tbtnWeaponName = document.getElementById('tbtn-weapon-name')!;
const tbtnUseSub = document.getElementById('tbtn-use-sub')!;
const btnMute = document.getElementById('btn-mute')!;
const btnResume = document.getElementById('btn-resume')!;

let viewW = window.innerWidth;
let viewH = window.innerHeight;

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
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
  btn.innerHTML = `<span class="w-ico">${w.icon}</span><span class="w-ammo" data-wid="${id}">∞</span>`;
  btn.addEventListener('click', () => {
    audio.unlock();
    input.state.selectWeaponIdx = idx;
  });
  weaponBar.appendChild(btn);
  return { id, btn, ammoEl: btn.querySelector('.w-ammo')! };
});

function updateHud(s: HudSnapshot) {
  hpFill.style.width = `${Math.max(0, Math.min(100, (s.hp / s.maxHp) * 100))}%`;
  hpText.textContent = `${s.hp}/${s.maxHp}`;
  cashText.textContent = `$${s.cash}`;
  scrapText.textContent = `🧱 ${s.scrap}`;

  if (s.wanted > 0) {
    wantedText.classList.remove('hidden');
    wantedText.textContent = '★'.repeat(s.wanted);
  } else {
    wantedText.classList.add('hidden');
  }

  missionText.textContent = s.missionText;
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
    slot.btn.classList.toggle('active', slot.id === s.activeWeapon);
    slot.ammoEl.textContent = WEAPONS[slot.id].ammoCost === 0 ? '∞' : String(s.ammo[slot.id]);
  }

  if (s.mode === 'gameover' || s.mode === 'victory') {
    menuEl.classList.remove('hidden');
    menuTitleEl.textContent = s.mode === 'victory' ? '🏆 VICTORY!' : '💀 WASTED';
    menuStatsEl.innerHTML = `เงินที่ปล้นได้: <b>$${s.cash}</b> • ศัตรูที่จัดการ: <b>${s.kills}</b><br/>สิ่งก่อสร้างที่ทำลาย: <b>${s.destroyedProps} ชิ้น</b>`;
    btnResume.textContent = s.mode === 'victory' ? '▶ อาละวาดต่อ (Sandbox)' : '▶ เกิดใหม่';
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

const engine = new GameEngine(canvas, miniCanvas, updateHud, showToast);
const input = new InputController(canvas, (sx, sy) => engine.screenToWorld(sx, sy, viewW, viewH));

// Build Class Picker
const classPicker = document.getElementById('class-picker')!;
function renderClassPicker() {
  classPicker.innerHTML = '';
  for (const c of CLASSES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `class-card ${engine.selectedClass === c.id ? 'selected' : ''}`;
    btn.innerHTML = `<span class="c-ico">${c.icon}</span><span class="c-name">${c.name}</span><span class="c-desc">${c.desc}</span>`;
    btn.addEventListener('click', () => {
      audio.unlock();
      engine.selectedClass = c.id;
      renderClassPicker();
    });
    classPicker.appendChild(btn);
  }
}
renderClassPicker();

// Title Buttons
document.getElementById('btn-play')!.addEventListener('click', () => {
  audio.unlock();
  titleEl.classList.add('hidden');
  hudEl.classList.remove('hidden');
  engine.startNewGame();
});

document.getElementById('btn-new-seed')!.addEventListener('click', () => {
  audio.unlock();
  const nextSeed = Math.floor(Math.random() * 9999999);
  engine.loadWorld(nextSeed);
});

// Top HUD Buttons
btnMute.addEventListener('click', () => {
  audio.muted = !audio.muted;
  if (!audio.muted) audio.unlock();
  engine.pushHud();
});

document.getElementById('btn-pause')!.addEventListener('click', () => {
  if (engine.mode === 'playing') {
    engine.mode = 'paused';
    menuEl.classList.remove('hidden');
    menuTitleEl.textContent = '⏸ PAUSED';
    menuStatsEl.textContent = `Seed เมืองปัจจุบัน: #${engine.seed}`;
    btnResume.textContent = '▶ เล่นต่อ';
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
  hudEl.classList.remove('hidden');
  titleEl.classList.add('hidden');
  engine.startNewGame(Math.floor(Math.random() * 9999999));
});

// Settings Toggles
const optTouch = document.getElementById('opt-touch') as HTMLInputElement;
optTouch.addEventListener('change', () => {
  touchControlsEl.classList.toggle('hidden', !optTouch.checked);
});

const optAutoAim = document.getElementById('opt-autoaim') as HTMLInputElement;
optAutoAim.addEventListener('change', () => {
  engine.autoAim = optAutoAim.checked;
});

// Auto-hide touch hint if pure desktop? Keep visible by default per user request for mobile buttons, toggleable in Pause menu!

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
