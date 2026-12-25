export type RadioStation = 'off' | 'lofi' | 'synth' | 'bass';

class RetroAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private radioStation: RadioStation = 'off';
  private radioTimer: number | null = null;
  private radioStep = 0;
  public muted = false;
  public volMaster = 1.0;
  public volSfx = 0.85;
  public volBgm = 0.6;
  public volAmbience = 0.7;

  private ensureBuses() {
    if (!this.ctx || this.masterGain) return;
    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.bgmGain = this.ctx.createGain();
    this.ambienceGain = this.ctx.createGain();
    this.sfxGain.connect(this.masterGain);
    this.bgmGain.connect(this.masterGain);
    this.ambienceGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);
    this.syncBusGains();
  }

  private syncBusGains() {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volMaster, t, 0.04);
    this.sfxGain?.gain.setTargetAtTime(this.volSfx, t, 0.04);
    this.bgmGain?.gain.setTargetAtTime(this.volBgm, t, 0.04);
    this.ambienceGain?.gain.setTargetAtTime(this.volAmbience, t, 0.04);
  }

  setVolumes(vols: { master?: number; sfx?: number; bgm?: number; ambience?: number }) {
    if (vols.master !== undefined) this.volMaster = Math.max(0, Math.min(1, vols.master));
    if (vols.sfx !== undefined) this.volSfx = Math.max(0, Math.min(1, vols.sfx));
    if (vols.bgm !== undefined) this.volBgm = Math.max(0, Math.min(1, vols.bgm));
    if (vols.ambience !== undefined) this.volAmbience = Math.max(0, Math.min(1, vols.ambience));
    this.syncBusGains();
  }

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    this.ensureBuses();
    this.syncBusGains();
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setRainLevel(level: number) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') {
      if (this.rainGain) this.rainGain.gain.value = 0;
      return;
    }
    if (level <= 0.01) {
      if (this.rainGain) {
        this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.4);
      }
      return;
    }
    if (!this.rainSource) {
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        data[i] = (last + 0.04 * w) / 1.04;
        last = data[i];
        data[i] *= 2.4;
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1150;
      filter.Q.value = 0.6;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter);
      filter.connect(gain);
      this.ensureBuses();
      gain.connect(this.ambienceGain ?? this.ctx.destination);
      src.start();
      this.rainSource = src;
      this.rainGain = gain;
    }
    this.rainGain?.gain.setTargetAtTime(Math.min(0.11, level * 0.085), this.ctx.currentTime, 0.35);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    bus: 'sfx' | 'bgm' | 'ambience' = 'sfx'
  ) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.ensureBuses();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    const dest = bus === 'bgm' ? this.bgmGain : bus === 'ambience' ? this.ambienceGain : this.sfxGain;
    gain.connect(dest ?? this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  private noise(duration: number, volume: number, cutoff = 1200, bus: 'sfx' | 'bgm' | 'ambience' = 'sfx') {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    this.ensureBuses();
    const sampleRate = this.ctx.sampleRate;
    const len = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
    src.connect(filter);
    filter.connect(gain);
    const dest = bus === 'bgm' ? this.bgmGain : bus === 'ambience' ? this.ambienceGain : this.sfxGain;
    gain.connect(dest ?? this.ctx.destination);
    src.start();
  }

  shoot(kind: 'pistol' | 'shotgun' | 'smg' | 'rocket' | 'taser' | 'flame') {
    if (kind === 'shotgun') {
      this.noise(0.18, 0.2, 900);
      this.tone(180, 50, 0.14, 'sawtooth', 0.12);
    } else if (kind === 'rocket') {
      this.noise(0.28, 0.18, 700);
      this.tone(240, 80, 0.26, 'sawtooth', 0.12);
    } else if (kind === 'smg') {
      this.noise(0.06, 0.1, 1800);
      this.tone(360, 120, 0.05, 'square', 0.06);
    } else if (kind === 'taser') {
      this.tone(920, 220, 0.1, 'sawtooth', 0.08);
      this.noise(0.07, 0.06, 3200);
    } else if (kind === 'flame') {
      this.noise(0.09, 0.06, 650);
    } else {
      this.noise(0.09, 0.12, 1600);
      this.tone(290, 95, 0.07, 'square', 0.07);
    }
  }

  melee() {
    this.noise(0.08, 0.1, 900);
    this.tone(210, 80, 0.09, 'triangle', 0.08);
  }

  explosion() {
    this.noise(0.45, 0.3, 500);
    this.tone(120, 28, 0.42, 'sawtooth', 0.18);
  }

  thunder() {
    this.noise(1.1, 0.24, 340);
    this.tone(85, 24, 0.9, 'sawtooth', 0.12);
  }

  smash(hard: boolean) {
    this.noise(hard ? 0.14 : 0.1, hard ? 0.14 : 0.11, hard ? 1500 : 850);
    this.tone(hard ? 220 : 150, 60, 0.08, 'square', 0.05);
  }

  hurt() {
    this.tone(190, 70, 0.12, 'sawtooth', 0.1);
  }

  pickup(isCash = false) {
    if (isCash) {
      this.tone(660, 990, 0.08, 'square', 0.06);
      setTimeout(() => this.tone(990, 1320, 0.07, 'square', 0.04), 55);
    } else {
      this.tone(440, 660, 0.09, 'triangle', 0.07);
    }
  }

  heal() {
    this.tone(440, 660, 0.12, 'sine', 0.08);
    setTimeout(() => this.tone(660, 880, 0.14, 'sine', 0.08), 80);
  }

  skill() {
    this.tone(280, 720, 0.14, 'triangle', 0.1);
    setTimeout(() => this.tone(520, 980, 0.12, 'square', 0.06), 70);
  }

  craft() {
    this.noise(0.1, 0.12, 1900);
    this.tone(360, 180, 0.09, 'square', 0.07);
    setTimeout(() => this.tone(540, 320, 0.09, 'square', 0.06), 90);
  }

  uiClick() {
    this.tone(520, 680, 0.04, 'triangle', 0.04);
  }

  dash() {
    this.noise(0.11, 0.08, 2200);
    this.tone(320, 620, 0.09, 'triangle', 0.05);
  }

  carToggle() {
    this.tone(140, 220, 0.12, 'sawtooth', 0.08);
  }

  honk() {
    this.tone(392, 392, 0.14, 'sawtooth', 0.055);
    this.tone(494, 494, 0.14, 'square', 0.045);
  }

  witnessAlert() {
    this.tone(740, 980, 0.09, 'square', 0.06);
    setTimeout(() => this.tone(980, 1240, 0.1, 'square', 0.06), 75);
  }

  door() {
    this.tone(180, 120, 0.08, 'triangle', 0.05);
  }

  sirenBlip() {
    this.tone(620, 880, 0.16, 'triangle', 0.035);
  }

  // Diegetic, distance-scaled encounter audio cues (surprise the player without spoiler banners!)
  sirenWail(vol = 0.7) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.01, Math.min(1, vol)) * 0.055;
    this.tone(540, 960, 0.36, 'triangle', v);
    window.setTimeout(() => this.tone(960, 560, 0.38, 'triangle', v * 0.9), 360);
    window.setTimeout(() => this.tone(540, 980, 0.34, 'triangle', v * 0.75), 740);
  }

  tireScreech(vol = 0.7) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.01, Math.min(1, vol));
    this.noise(0.32, 0.095 * v, 3100);
    this.tone(1180, 860, 0.28, 'sawtooth', 0.022 * v);
  }

  distantGunfire(vol = 0.65, bursts = 3) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.01, Math.min(1, vol));
    const count = Math.max(1, Math.min(5, bursts));
    for (let i = 0; i < count; i++) {
      const delay = i * (95 + Math.floor(Math.random() * 110));
      window.setTimeout(() => {
        this.noise(0.085, 0.11 * v, 1100);
        this.tone(240 + Math.random() * 60, 72, 0.06, 'square', 0.045 * v);
      }, delay);
    }
  }

  carAlarm(vol = 0.6) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.01, Math.min(1, vol)) * 0.04;
    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => {
        this.tone(i % 2 === 0 ? 780 : 1040, i % 2 === 0 ? 920 : 1180, 0.11, 'square', v);
      }, i * 165);
    }
  }

  engineRev(vol = 0.7) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.01, Math.min(1, vol));
    this.tone(95, 235, 0.26, 'sawtooth', 0.06 * v);
    this.noise(0.26, 0.05 * v, 560);
    window.setTimeout(() => {
      this.tone(185, 310, 0.34, 'sawtooth', 0.065 * v);
      this.noise(0.32, 0.055 * v, 720);
    }, 260);
  }

  panicShout(vol = 0.6) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.01, Math.min(1, vol)) * 0.045;
    this.tone(420, 690, 0.09, 'sawtooth', v);
    window.setTimeout(() => this.tone(640, 310, 0.14, 'triangle', v * 0.9), 110);
  }

  crowdChaos(vol = 0.6) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.01, Math.min(1, vol));
    this.noise(0.45, 0.075 * v, 760);
    this.tone(240, 310, 0.18, 'sawtooth', 0.03 * v);
    window.setTimeout(() => this.tone(320, 220, 0.2, 'triangle', 0.03 * v), 180);
  }

  fireCrackle(vol = 0.55) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.01, Math.min(1, vol));
    for (let i = 0; i < 3; i++) {
      window.setTimeout(() => this.noise(0.09, 0.07 * v, 2400), i * 130);
    }
  }

  glassShatter(vol = 0.85) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.05, Math.min(1, vol));
    this.noise(0.18, 0.16 * v, 4200);
    for (let i = 0; i < 4; i++) {
      window.setTimeout(() => {
        this.tone(2400 + Math.random() * 1900, 1200 + Math.random() * 700, 0.055, 'triangle', 0.045 * v);
      }, i * 32);
    }
  }

  carCrash(vol = 0.9) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.05, Math.min(1, vol));
    this.noise(0.32, 0.24 * v, 680);
    this.tone(145, 36, 0.26, 'sawtooth', 0.16 * v);
  }

  splash(vol = 0.75) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const v = Math.max(0.05, Math.min(1, vol));
    this.noise(0.38, 0.18 * v, 1400, 'sfx');
    this.tone(240, 85, 0.22, 'sine', 0.07 * v, 'sfx');
  }

  victory() {
    this.tone(523, 523, 0.14, 'square', 0.09);
    setTimeout(() => this.tone(659, 659, 0.14, 'square', 0.09), 120);
    setTimeout(() => this.tone(784, 1046, 0.3, 'square', 0.11), 240);
  }

  getRadioStation(): RadioStation {
    return this.radioStation;
  }

  isRadioPlaying(): boolean {
    return !this.muted && this.radioStation !== 'off' && this.volMaster > 0.02 && this.volBgm > 0.02;
  }

  nextRadioStation(): RadioStation {
    const order: RadioStation[] = ['off', 'lofi', 'synth', 'bass'];
    const next = order[(order.indexOf(this.radioStation) + 1) % order.length];
    this.setRadioStation(next);
    return next;
  }

  shuffleRadioStation(): RadioStation {
    const pool: RadioStation[] = ['lofi', 'synth', 'bass'].filter((s) => s !== this.radioStation) as RadioStation[];
    const pick = pool[Math.floor(Math.random() * pool.length)];
    this.setRadioStation(pick);
    return pick;
  }

  setRadioStation(station: RadioStation) {
    this.radioStation = station;
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (station === 'off') return;
    this.unlock();
    this.radioStep = 0;
    const tempoMs = station === 'lofi' ? 420 : station === 'synth' ? 260 : 220;
    const playStep = () => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running' || this.radioStation === 'off') return;
      const step = this.radioStep++ % 16;
      if (station === 'lofi') {
        const bass = [110, 0, 110, 0, 98, 0, 87.3, 0, 130.8, 0, 98, 0, 87.3, 0, 82.4, 0][step];
        const lead = [330, 0, 392, 440, 0, 392, 329.6, 0, 293.7, 0, 330, 0, 392, 329.6, 261.6, 0][step];
        if (bass > 0) this.tone(bass, bass * 0.99, 0.36, 'triangle', 0.04, 'bgm');
        if (lead > 0) this.tone(lead, lead, 0.28, 'sine', 0.025, 'bgm');
        if (step % 4 === 2) this.noise(0.04, 0.022, 2200, 'bgm');
      } else if (station === 'synth') {
        const arp = [220, 261.6, 329.6, 392, 220, 261.6, 329.6, 440, 196, 246.9, 293.7, 392, 174.6, 220, 261.6, 349.2][step];
        this.tone(arp, arp, 0.19, 'sawtooth', 0.022, 'bgm');
        if (step % 4 === 0) this.tone(65, 38, 0.14, 'triangle', 0.055, 'bgm');
        if (step % 2 === 1) this.noise(0.03, 0.015, 3200, 'bgm');
      } else {
        const sub = [55, 0, 55, 65.4, 0, 55, 73.4, 0, 49, 0, 49, 55, 65.4, 0, 49, 41.2][step];
        if (sub > 0) this.tone(sub, sub * 0.92, 0.18, 'sawtooth', 0.045, 'bgm');
        if (step % 4 === 0) this.tone(110, 42, 0.11, 'sine', 0.06, 'bgm');
        if (step % 4 === 2) this.noise(0.07, 0.034, 1600, 'bgm');
      }
    };
    playStep();
    this.radioTimer = window.setInterval(playStep, tempoMs);
  }
}

export const audio = new RetroAudio();
