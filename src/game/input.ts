import { audio } from './audio';
import { InputState } from './types';

export function createInputState(): InputState {
  return {
    moveX: 0,
    moveY: 0,
    aimX: 0,
    aimY: 0,
    aimActive: false,
    fireHeld: false,
    mouseWorldX: 0,
    mouseWorldY: 0,
    mouseActive: false,
    meleePressed: false,
    dashPressed: false,
    bombPressed: false,
    usePressed: false,
    weaponCycle: 0,
    selectWeaponIdx: -1,
  };
}

export class InputController {
  public state: InputState = createInputState();
  private keys = new Set<string>();
  private leftTouchId: number | null = null;
  private rightTouchId: number | null = null;
  private leftOrigin = { x: 0, y: 0 };
  private rightOrigin = { x: 0, y: 0 };
  private mouseFire = false;

  private joyLeftEl: HTMLElement;
  private joyLeftKnob: HTMLElement;
  private joyRightEl: HTMLElement;
  private joyRightKnob: HTMLElement;
  private canvas: HTMLCanvasElement;
  private screenToWorld: (sx: number, sy: number) => { x: number; y: number };

  constructor(
    canvas: HTMLCanvasElement,
    screenToWorld: (sx: number, sy: number) => { x: number; y: number }
  ) {
    this.canvas = canvas;
    this.screenToWorld = screenToWorld;
    this.joyLeftEl = document.getElementById('joy-left')!;
    this.joyLeftKnob = document.getElementById('joy-left-knob')!;
    this.joyRightEl = document.getElementById('joy-right')!;
    this.joyRightKnob = document.getElementById('joy-right-knob')!;

    this.bindKeyboard();
    this.bindMouse();
    this.bindJoysticks();
    this.bindButtons();
  }

  private bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      audio.unlock();
      const k = e.key.toLowerCase();
      this.keys.add(k);
      if (k === 'e') this.state.usePressed = true;
      if (k === ' ') {
        e.preventDefault();
        this.state.dashPressed = true;
      }
      if (k === 'g') this.state.bombPressed = true;
      if (k === 'f' || k === 'q') this.state.meleePressed = true;
      if (k >= '1' && k <= '5') this.state.selectWeaponIdx = Number(k) - 1;
      if (k === 'tab') {
        e.preventDefault();
        this.state.weaponCycle = 1;
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }

  private bindMouse() {
    this.canvas.addEventListener('mousemove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const w = this.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
      this.state.mouseWorldX = w.x;
      this.state.mouseWorldY = w.y;
      this.state.mouseActive = true;
    });
    this.canvas.addEventListener('mousedown', (e) => {
      audio.unlock();
      if (e.button === 0) this.mouseFire = true;
      if (e.button === 2) this.state.dashPressed = true;
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseFire = false;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        this.state.weaponCycle = e.deltaY > 0 ? 1 : -1;
      },
      { passive: true }
    );
  }

  private bindJoysticks() {
    const maxRadius = 42;

    const handleLeftMove = (clientX: number, clientY: number) => {
      const dx = clientX - this.leftOrigin.x;
      const dy = clientY - this.leftOrigin.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxRadius, dist);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      this.joyLeftKnob.style.transform = `translate(${kx}px, ${ky}px)`;
      this.state.moveX = kx / maxRadius;
      this.state.moveY = ky / maxRadius;
    };

    const handleRightMove = (clientX: number, clientY: number) => {
      const dx = clientX - this.rightOrigin.x;
      const dy = clientY - this.rightOrigin.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxRadius, dist);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      this.joyRightKnob.style.transform = `translate(${kx}px, ${ky}px)`;
      this.state.aimX = kx / maxRadius;
      this.state.aimY = ky / maxRadius;
      this.state.aimActive = dist > 8;
      this.state.mouseActive = false;
    };

    this.joyLeftEl.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        audio.unlock();
        if (this.leftTouchId !== null) return;
        const t = e.changedTouches[0];
        this.leftTouchId = t.identifier;
        const rect = this.joyLeftEl.getBoundingClientRect();
        this.leftOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        handleLeftMove(t.clientX, t.clientY);
      },
      { passive: false }
    );

    this.joyRightEl.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        audio.unlock();
        if (this.rightTouchId !== null) return;
        const t = e.changedTouches[0];
        this.rightTouchId = t.identifier;
        const rect = this.joyRightEl.getBoundingClientRect();
        this.rightOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
        this.state.aimActive = true;
        handleRightMove(t.clientX, t.clientY);
      },
      { passive: false }
    );

    window.addEventListener(
      'touchmove',
      (e) => {
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === this.leftTouchId) {
            handleLeftMove(t.clientX, t.clientY);
          } else if (t.identifier === this.rightTouchId) {
            handleRightMove(t.clientX, t.clientY);
          }
        }
      },
      { passive: false }
    );

    const endTouch = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        const t = e.changedTouches[i];
        if (t.identifier === this.leftTouchId) {
          this.leftTouchId = null;
          this.joyLeftKnob.style.transform = 'translate(0px, 0px)';
          this.state.moveX = 0;
          this.state.moveY = 0;
        }
        if (t.identifier === this.rightTouchId) {
          this.rightTouchId = null;
          this.joyRightKnob.style.transform = 'translate(0px, 0px)';
          this.state.aimActive = false;
          this.state.aimX = 0;
          this.state.aimY = 0;
        }
      }
    };
    window.addEventListener('touchend', endTouch);
    window.addEventListener('touchcancel', endTouch);
  }

  private bindButtons() {
    const tap = (id: string, cb: () => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      const trigger = (e: Event) => {
        e.preventDefault();
        audio.unlock();
        el.classList.add('pressed');
        setTimeout(() => el.classList.remove('pressed'), 120);
        cb();
      };
      el.addEventListener('touchstart', trigger, { passive: false });
      el.addEventListener('mousedown', trigger);
    };

    tap('tbtn-use', () => (this.state.usePressed = true));
    tap('tbtn-dash', () => (this.state.dashPressed = true));
    tap('tbtn-bomb', () => (this.state.bombPressed = true));
    tap('tbtn-melee', () => (this.state.meleePressed = true));
    tap('tbtn-weapon', () => (this.state.weaponCycle = 1));
  }

  public syncKeyboard(): InputState {
    if (this.leftTouchId === null) {
      let kx = 0;
      let ky = 0;
      if (this.keys.has('w') || this.keys.has('arrowup')) ky -= 1;
      if (this.keys.has('s') || this.keys.has('arrowdown')) ky += 1;
      if (this.keys.has('a') || this.keys.has('arrowleft')) kx -= 1;
      if (this.keys.has('d') || this.keys.has('arrowright')) kx += 1;
      this.state.moveX = kx;
      this.state.moveY = ky;
    }
    this.state.fireHeld = this.mouseFire || this.rightTouchId !== null;
    return this.state;
  }
}
