class RacingAudio {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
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
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    gain.gain.value = 0.035;
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    this.engineOsc = osc;
    this.engineGain = gain;
  }

  public updateEngine(speedRatio: number, nitro: boolean): void {
    if (this.muted) {
      this.stopEngine();
      return;
    }
    if (!this.engineOsc || !this.ctx || !this.engineGain) return;
    const rpm = 48 + speedRatio * 115 + (nitro ? 42 : 0);
    this.engineOsc.frequency.setTargetAtTime(rpm, this.ctx.currentTime, 0.05);
    this.engineGain.gain.setTargetAtTime(0.025 + speedRatio * 0.03, this.ctx.currentTime, 0.05);
  }

  public stopEngine(): void {
    if (this.engineOsc) {
      try {
        this.engineOsc.stop();
        this.engineOsc.disconnect();
      } catch {
        // ignore
      }
      this.engineOsc = null;
      this.engineGain = null;
    }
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
    g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  public playNearMiss(): void {
    this.tone(420, 0.14, 'triangle', 0.11, 0, 880);
  }

  public playNitro(): void {
    this.tone(180, 0.35, 'sawtooth', 0.1, 0, 520);
  }

  public playCheckpoint(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, i) => {
      this.tone(n, 0.16, 'triangle', 0.12, i * 0.06);
    });
  }

  public playCrash(): void {
    this.tone(140, 0.32, 'sawtooth', 0.18, 0, 42);
  }
}

export const audio = new RacingAudio();
