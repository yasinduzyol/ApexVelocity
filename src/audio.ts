class DragAudio {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSub: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  public muted = false;

  private ensure(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensure();
  }

  public startEngine(): void {
    const ctx = this.ensure();
    if (!ctx || this.engineOsc) return;
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    sub.type = 'triangle';
    osc.frequency.value = 42;
    sub.frequency.value = 21;

    filter.type = 'lowpass';
    filter.frequency.value = 240;
    gain.gain.value = 0.04;

    osc.connect(filter);
    sub.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    sub.start();
    this.engineOsc = osc;
    this.engineSub = sub;
    this.engineGain = gain;
  }

  public updateEngine(rpmRatio: number, throttle: boolean, boostBar: number): void {
    if (this.muted) {
      this.stopEngine();
      return;
    }
    if (!this.engineOsc || !this.engineSub || !this.ctx || !this.engineGain) return;
    const baseHz = 36 + rpmRatio * 105 + boostBar * 8;
    this.engineOsc.frequency.setTargetAtTime(baseHz, this.ctx.currentTime, 0.03);
    this.engineSub.frequency.setTargetAtTime(baseHz * 0.5, this.ctx.currentTime, 0.03);
    this.engineGain.gain.setTargetAtTime(throttle ? 0.055 : 0.025, this.ctx.currentTime, 0.04);
  }

  public stopEngine(): void {
    for (const o of [this.engineOsc, this.engineSub]) {
      if (o) {
        try {
          o.stop();
          o.disconnect();
        } catch {
          // ignore
        }
      }
    }
    this.engineOsc = null;
    this.engineSub = null;
    this.engineGain = null;
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slide?: number): void {
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  public playTreeBeep(green: boolean): void {
    this.tone(green ? 987.77 : 440, green ? 0.24 : 0.11, 'sine', 0.14, 0);
  }

  public playShift(perfect: boolean): void {
    // Turbo blow-off valve chirp + exhaust pop
    this.tone(1400, 0.11, 'sine', 0.07, 0, 520);
    if (perfect) {
      this.tone(160, 0.14, 'sawtooth', 0.12, 0.02, 70);
      this.tone(780, 0.16, 'triangle', 0.09, 0.04);
    }
  }

  public playFinish(won: boolean): void {
    const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [392, 349.23, 293.66];
    notes.forEach((n, i) => this.tone(n, 0.2, 'triangle', 0.12, i * 0.08));
  }
}

export const audio = new DragAudio();
