class RetroAudio {
  private ctx: AudioContext | null = null;
  private rainGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  public muted = false;

  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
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
      gain.connect(this.ctx.destination);
      src.start();
      this.rainSource = src;
      this.rainGain = gain;
    }
    this.rainGain?.gain.setTargetAtTime(Math.min(0.09, level * 0.075), this.ctx.currentTime, 0.35);
  }

  private tone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number
  ) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  private noise(duration: number, volume: number, cutoff = 1200) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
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
    gain.connect(this.ctx.destination);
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

  victory() {
    this.tone(523, 523, 0.14, 'square', 0.09);
    setTimeout(() => this.tone(659, 659, 0.14, 'square', 0.09), 120);
    setTimeout(() => this.tone(784, 1046, 0.3, 'square', 0.11), 240);
  }
}

export const audio = new RetroAudio();
