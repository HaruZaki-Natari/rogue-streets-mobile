import { InputState } from './types';

interface StickTracker {
  id: number | null;
  cx: number;
  cy: number;
  dx: number;
  dy: number;
  mag: number;
  lastDx: number;
  lastDy: number;
  maxRadius: number;
  zone: HTMLElement;
  knob: HTMLElement;
}

export class InputManager {
  private keys = new Set<string>();
  private mouseDown = false;
  private mouseScreenX = 0;
  private mouseScreenY = 0;
  private mouseActive = false;
  private lastTouchAt = 0;

  private meleeQueued = false;
  private dashQueued = false;
  private bombQueued = false;
  private useQueued = false;
  private healQueued = false;
  private skillQueued = false;
  private craftQueued = false;
  private firePressedQueued = false;
  private releaseFireQueued = false;
  private releaseAimX = 0;
  private releaseAimY = 0;
  private cycleQueued = 0;
  private selectWeaponIdx = -1;

  private driveBoostHeld = false;
  private driveBrakeHeld = false;
  private driveGasHeld = false;
  private driveSteerLeft = false;
  private driveSteerRight = false;
  private driveHornQueued = false;
  private meleeChargeHeld = false;

  private leftStick: StickTracker | null = null;
  private rightStick: StickTracker | null = null;
  public aimReleaseOnly = false;

  constructor(private canvas: HTMLCanvasElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
      this.driveBoostHeld = false;
      this.driveBrakeHeld = false;
      this.driveGasHeld = false;
      this.driveSteerLeft = false;
      this.driveSteerRight = false;
      this.meleeChargeHeld = false;
    });

    this.canvas.addEventListener('mousedown', (e) => {
      if (performance.now() - this.lastTouchAt < 650) return;
      if (e.button === 0) {
        this.mouseDown = true;
        this.firePressedQueued = true;
        this.mouseActive = true;
        this.mouseScreenX = e.clientX;
        this.mouseScreenY = e.clientY;
      } else if (e.button === 2) {
        this.meleeChargeHeld = true;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.mouseDown = false;
      if (e.button === 2) this.meleeChargeHeld = false;
    });
    window.addEventListener('mousemove', (e) => {
      if (performance.now() - this.lastTouchAt < 650) return;
      this.mouseScreenX = e.clientX;
      this.mouseScreenY = e.clientY;
      this.mouseActive = true;
    });
    this.canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    this.canvas.addEventListener(
      'wheel',
      (e) => {
        if (Math.abs(e.deltaY) > 4) this.cycleQueued += e.deltaY > 0 ? 1 : -1;
      },
      { passive: true }
    );
  }

  public bindTouchControls() {
    const leftZone = document.getElementById('joy-left');
    const leftKnob = document.getElementById('joy-left-knob');
    const rightZone = document.getElementById('joy-right');
    const rightKnob = document.getElementById('joy-right-knob');

    if (leftZone && leftKnob) {
      this.leftStick = this.setupStick(leftZone, leftKnob, false);
    }
    if (rightZone && rightKnob) {
      this.rightStick = this.setupStick(rightZone, rightKnob, true);
    }

    const bindTap = (id: string, fn: () => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          this.lastTouchAt = performance.now();
          el.classList.add('pressed');
          fn();
        },
        { passive: false }
      );
      el.addEventListener('touchend', () => el.classList.remove('pressed'));
      el.addEventListener('touchcancel', () => el.classList.remove('pressed'));
      el.addEventListener('mousedown', (e) => {
        if (performance.now() - this.lastTouchAt < 650) return;
        e.preventDefault();
        fn();
      });
    };

    const bindHold = (id: string, onChange: (held: boolean) => void) => {
      const el = document.getElementById(id);
      if (!el) return;
      let activeTouchId: number | null = null;
      let mouseHeld = false;

      el.addEventListener(
        'touchstart',
        (e) => {
          e.preventDefault();
          this.lastTouchAt = performance.now();
          const t = e.changedTouches[0];
          activeTouchId = t ? t.identifier : -1;
          el.classList.add('pressed');
          onChange(true);
        },
        { passive: false }
      );

      const endTouch = (e: TouchEvent) => {
        if (activeTouchId === null) return;
        for (let i = 0; i < e.changedTouches.length; i++) {
          if (e.changedTouches[i].identifier === activeTouchId || activeTouchId === -1) {
            activeTouchId = null;
            el.classList.remove('pressed');
            onChange(false);
            break;
          }
        }
      };
      el.addEventListener('touchend', endTouch);
      el.addEventListener('touchcancel', endTouch);

      el.addEventListener('mousedown', (e) => {
        if (performance.now() - this.lastTouchAt < 650) return;
        e.preventDefault();
        mouseHeld = true;
        el.classList.add('pressed');
        onChange(true);
      });
      window.addEventListener('mouseup', () => {
        if (!mouseHeld) return;
        mouseHeld = false;
        el.classList.remove('pressed');
        onChange(false);
      });
    };

    bindHold('tbtn-melee', (h) => {
      this.meleeChargeHeld = h;
    });
    bindTap('tbtn-dash', () => (this.dashQueued = true));
    bindTap('tbtn-bomb', () => (this.bombQueued = true));
    bindTap('tbtn-use', () => (this.useQueued = true));
    bindTap('tbtn-heal', () => (this.healQueued = true));
    bindTap('tbtn-skill', () => (this.skillQueued = true));
    bindTap('tbtn-swap', () => (this.cycleQueued += 1));
    bindTap('tbtn-exit', () => (this.useQueued = true));
    bindHold('tbtn-boost', (h) => (this.driveBoostHeld = h));
    bindHold('tbtn-brake', (h) => (this.driveBrakeHeld = h));
    bindHold('tbtn-gas', (h) => (this.driveGasHeld = h));
    bindHold('tbtn-steer-l', (h) => (this.driveSteerLeft = h));
    bindHold('tbtn-steer-r', (h) => (this.driveSteerRight = h));
    bindTap('tbtn-horn', () => (this.driveHornQueued = true));
  }

  private setupStick(zone: HTMLElement, knob: HTMLElement, isAimStick: boolean): StickTracker {
    const tracker: StickTracker = {
      id: null,
      cx: 0,
      cy: 0,
      dx: 0,
      dy: 0,
      mag: 0,
      lastDx: 1,
      lastDy: 0,
      maxRadius: 46,
      zone,
      knob,
    };

    const updateFromTouch = (t: Touch) => {
      const vx = t.clientX - tracker.cx;
      const vy = t.clientY - tracker.cy;
      const dist = Math.hypot(vx, vy);
      const clamped = Math.min(tracker.maxRadius, dist);
      const nx = dist > 0.001 ? vx / dist : 0;
      const ny = dist > 0.001 ? vy / dist : 0;
      tracker.dx = nx * (clamped / tracker.maxRadius);
      tracker.dy = ny * (clamped / tracker.maxRadius);
      tracker.mag = clamped / tracker.maxRadius;
      if (tracker.mag > 0.14) {
        tracker.lastDx = nx;
        tracker.lastDy = ny;
      }
      knob.style.transform = `translate(${nx * clamped}px, ${ny * clamped}px)`;
    };

    zone.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        this.lastTouchAt = performance.now();
        if (tracker.id !== null) return;
        const t = e.changedTouches[0];
        const rect = zone.getBoundingClientRect();
        tracker.id = t.identifier;
        tracker.cx = rect.left + rect.width / 2;
        tracker.cy = rect.top + rect.height / 2;
        this.mouseActive = false;
        zone.classList.add('active');
        updateFromTouch(t);
      },
      { passive: false }
    );

    zone.addEventListener(
      'touchmove',
      (e) => {
        e.preventDefault();
        this.lastTouchAt = performance.now();
        for (let i = 0; i < e.changedTouches.length; i++) {
          const t = e.changedTouches[i];
          if (t.identifier === tracker.id) {
            updateFromTouch(t);
            break;
          }
        }
      },
      { passive: false }
    );

    const endTouch = (e: TouchEvent) => {
      for (let i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === tracker.id) {
          // Preserve exact aim vector on release so walking NEVER overwrites shot direction!
          if (isAimStick && tracker.mag > 0.18) {
            this.releaseFireQueued = true;
            this.firePressedQueued = true;
            this.releaseAimX = tracker.lastDx;
            this.releaseAimY = tracker.lastDy;
          }
          tracker.id = null;
          tracker.dx = 0;
          tracker.dy = 0;
          tracker.mag = 0;
          knob.style.transform = 'translate(0px, 0px)';
          zone.classList.remove('active');
          break;
        }
      }
    };

    zone.addEventListener('touchend', endTouch);
    zone.addEventListener('touchcancel', endTouch);
    return tracker;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const k = e.key.toLowerCase();
    this.keys.add(k);
    if (k === ' ' || k === 'spacebar') {
      this.dashQueued = true;
      e.preventDefault();
    } else if (k === 'e') {
      this.useQueued = true;
    } else if (k === 'h') {
      this.healQueued = true;
      this.driveHornQueued = true;
    } else if (k === 'r') {
      this.skillQueued = true;
    } else if (k === 'b') {
      this.craftQueued = true;
    } else if (k === 'g') {
      this.bombQueued = true;
    } else if (k === 'f' || k === 'q') {
      this.meleeChargeHeld = true;
    } else if (k === 'tab') {
      e.preventDefault();
      this.cycleQueued += 1;
    } else if (k >= '1' && k <= '9') {
      this.selectWeaponIdx = parseInt(k, 10) - 1;
    } else if (k === '0') {
      this.selectWeaponIdx = 9;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    this.keys.delete(k);
    if (k === 'f' || k === 'q') {
      this.meleeChargeHeld = false;
    }
  };

  public queueUse() {
    this.useQueued = true;
  }

  public queueSelectWeapon(idx: number) {
    this.selectWeaponIdx = idx;
  }

  public queueAction(action: 'melee' | 'dash' | 'bomb' | 'heal' | 'skill' | 'craft') {
    if (action === 'melee') this.meleeQueued = true;
    else if (action === 'dash') this.dashQueued = true;
    else if (action === 'bomb') this.bombQueued = true;
    else if (action === 'heal') this.healQueued = true;
    else if (action === 'skill') this.skillQueued = true;
    else if (action === 'craft') this.craftQueued = true;
  }

  public sample(camX: number, camY: number): InputState {
    let mx = 0;
    let my = 0;
    if (this.keys.has('w') || this.keys.has('arrowup')) my -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) my += 1;
    if (this.keys.has('a') || this.keys.has('arrowleft')) mx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) mx += 1;

    if (this.leftStick && this.leftStick.id !== null) {
      mx = this.leftStick.dx;
      my = this.leftStick.dy;
    } else {
      const mlen = Math.hypot(mx, my);
      if (mlen > 1) {
        mx /= mlen;
        my /= mlen;
      }
    }

    const rActive = this.rightStick !== null && this.rightStick.id !== null;
    const aimMag = rActive ? this.rightStick!.mag : 0;
    const aimActiveNow = rActive && aimMag > 0.18;
    const aimX = aimActiveNow ? this.rightStick!.dx : this.releaseFireQueued ? this.releaseAimX : 0;
    const aimY = aimActiveNow ? this.rightStick!.dy : this.releaseFireQueued ? this.releaseAimY : 0;

    // Right stick supports holding past 48% to auto-fire OR pure release-to-fire precision (via Settings)
    const stickAutoFire = !this.aimReleaseOnly && rActive && aimMag >= 0.48;

    const state: InputState = {
      moveX: mx,
      moveY: my,
      aimX,
      aimY,
      aimActive: aimActiveNow || this.releaseFireQueued,
      aimMagnitude: aimMag,
      releaseFirePressed: this.releaseFireQueued,
      firePressed: this.firePressedQueued,
      fireHeld: this.mouseDown || stickAutoFire,
      mouseWorldX: this.mouseScreenX + camX,
      mouseWorldY: this.mouseScreenY + camY,
      mouseActive: this.mouseActive && !rActive && !this.releaseFireQueued,
      meleePressed: this.meleeQueued,
      dashPressed: this.dashQueued,
      bombPressed: this.bombQueued,
      usePressed: this.useQueued,
      healPressed: this.healQueued,
      skillPressed: this.skillQueued,
      craftPressed: this.craftQueued,
      driveBoostHeld: this.driveBoostHeld || this.keys.has('shift'),
      driveBrakeHeld: this.driveBrakeHeld,
      driveGasHeld: this.driveGasHeld,
      driveSteerLeft: this.driveSteerLeft,
      driveSteerRight: this.driveSteerRight,
      driveHornPressed: this.driveHornQueued,
      chargeHeld: this.meleeChargeHeld || this.keys.has('f') || this.keys.has('q'),
      aimStickHeld: rActive && aimMag > 0.2,
      mouseDownHeld: this.mouseDown,
      weaponCycle: this.cycleQueued,
      selectWeaponIdx: this.selectWeaponIdx,
    };

    this.meleeQueued = false;
    this.dashQueued = false;
    this.bombQueued = false;
    this.useQueued = false;
    this.healQueued = false;
    this.skillQueued = false;
    this.craftQueued = false;
    this.firePressedQueued = false;
    this.releaseFireQueued = false;
    this.driveHornQueued = false;
    this.cycleQueued = 0;
    this.selectWeaponIdx = -1;
    return state;
  }
}
