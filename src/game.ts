import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { audio } from './audio';
import { Lang, RaceMode, TRANSLATIONS } from './i18n';
import { SaveData, SupercarDef, SUPERCARS } from './storage';

export interface RaceRunStats {
  score: number;
  mode: RaceMode;
  topSpeedKmh: number;
  nearMisses: number;
  creditsEarned: number;
  reason: 'time' | 'crash';
}

interface RoadSegment {
  index: number;
  curve: number;
  y: number;
  isCheckpoint: boolean;
}

interface TrafficCar {
  z: number;
  lane: number; // -0.75, -0.25, 0.25, 0.75
  speed: number;
  color: string;
  passed: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface RaceHudState {
  score: number;
  speedKmh: number;
  nitroPct: number;
  nitroActive: boolean;
  timeLeft: number;
  shield: number;
  nearMissCombo: number;
  mode: RaceMode;
}

export interface RaceCallbacks {
  onHud: (s: RaceHudState) => void;
  onToast: (msg: string) => void;
  onGameOver: (stats: RaceRunStats) => void;
}

const SEG_LEN = 200;
const ROAD_W = 2000;
const TOTAL_SEGS = 900;
const DRAW_DIST = 95;

export class ApexRaceGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: RaceCallbacks;

  private width = 0;
  private height = 0;
  private dpr = 1;

  public running = false;
  public paused = false;
  private rafId = 0;
  private lastTime = 0;

  public lang: Lang = 'tr';
  private mode: RaceMode = 'circuit';
  private car!: SupercarDef;
  private save!: SaveData;

  private segments: RoadSegment[] = [];
  private traffic: TrafficCar[] = [];
  private particles: Particle[] = [];
  private popups: FloatText[] = [];

  // Car state
  private position = 0; // along Z
  private playerX = 0; // -1..1
  private speed = 0; // internal units/s
  private maxSpeed = 12000;
  private steerInput = 0; // -1..1
  private steerAngle = 0;
  private braking = false;
  private nitroWanted = false;
  private nitro = 65; // 0..100
  private nitroActive = false;

  private score = 0;
  private topSpeedKmh = 0;
  private nearMisses = 0;
  private nearMissCombo = 0;
  private comboTimer = 0;
  private shield = 3;
  private invulnTimer = 0;
  private shakeTimer = 0;
  private timeLeft = 45;
  private lastCheckpointSeg = 0;

  constructor(canvas: HTMLCanvasElement, cb: RaceCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D unavailable');
    this.ctx = context;
    this.cb = cb;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.buildTrack();
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private buildTrack(): void {
    this.segments = [];
    for (let i = 0; i < TOTAL_SEGS; i++) {
      let curve = 0;
      if (i > 40 && i < 160) curve = 2.4;
      else if (i >= 200 && i < 340) curve = -3.0;
      else if (i >= 400 && i < 520) curve = 3.4;
      else if (i >= 580 && i < 740) curve = -2.6;
      else if (i >= 780 && i < 860) curve = 2.0;

      const hill = Math.sin(i * 0.045) * 900 + Math.cos(i * 0.022) * 600;
      this.segments.push({
        index: i,
        curve,
        y: hill,
        isCheckpoint: i > 0 && i % 225 === 0
      });
    }
  }

  public start(mode: RaceMode, save: SaveData, lang: Lang): void {
    this.mode = mode;
    this.save = save;
    this.lang = lang;
    this.car = SUPERCARS.find((c) => c.id === save.equippedCar) || SUPERCARS[0];

    this.running = true;
    this.paused = false;

    const topKmh = this.car.maxSpeedKmh + save.tuning.engine * 12;
    this.maxSpeed = (topKmh / 300) * 12800;

    this.position = 0;
    this.playerX = 0;
    this.speed = this.maxSpeed * 0.35;
    this.steerInput = 0;
    this.steerAngle = 0;
    this.braking = false;
    this.nitroWanted = false;
    this.nitro = 70;
    this.nitroActive = false;

    this.score = 0;
    this.topSpeedKmh = 0;
    this.nearMisses = 0;
    this.nearMissCombo = 0;
    this.comboTimer = 0;
    this.shield = 3;
    this.invulnTimer = 0;
    this.shakeTimer = 0;
    this.timeLeft = 42;
    this.lastCheckpointSeg = 0;

    this.particles = [];
    this.popups = [];
    this.spawnInitialTraffic();

    audio.startEngine();
    this.emitHud();
    this.lastTime = performance.now();
    cancelAnimationFrame(this.rafId);
    this.loop(this.lastTime);
  }

  public stop(): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    audio.stopEngine();
  }

  public setPaused(p: boolean): void {
    this.paused = p;
    if (p) {
      audio.stopEngine();
    } else if (this.running) {
      audio.startEngine();
      this.lastTime = performance.now();
      this.loop(this.lastTime);
    }
  }

  public renderIdle(): void {
    this.drawSkyAndHorizon(0, performance.now() * 0.001);
  }

  public setSteer(val: number): void {
    this.steerInput = Math.max(-1, Math.min(1, val));
  }

  public setBraking(b: boolean): void {
    this.braking = b;
  }

  public setNitro(active: boolean): void {
    if (active && !this.nitroWanted && this.nitro > 8) {
      audio.playNitro();
      this.haptic(ImpactStyle.Medium);
    }
    this.nitroWanted = active;
  }

  private spawnInitialTraffic(): void {
    this.traffic = [];
    const lanes = [-0.68, -0.22, 0.22, 0.68];
    const colors = ['#38bdf8', '#fbbf24', '#34d399', '#f43f5e', '#c084fc', '#e2e8f0'];
    const trackLen = TOTAL_SEGS * SEG_LEN;
    for (let i = 0; i < 32; i++) {
      this.traffic.push({
        z: (3000 + i * (trackLen / 34)) % trackLen,
        lane: lanes[Math.floor(Math.random() * lanes.length)],
        speed: 3200 + Math.random() * 3400,
        color: colors[i % colors.length],
        passed: false
      });
    }
  }

  private haptic(style: ImpactStyle): void {
    Haptics.impact({ style }).catch(() => {});
  }

  private emitHud(): void {
    const kmh = Math.round((this.speed / 12800) * 300);
    this.topSpeedKmh = Math.max(this.topSpeedKmh, kmh);
    this.cb.onHud({
      score: Math.floor(this.score),
      speedKmh: kmh,
      nitroPct: Math.floor(this.nitro),
      nitroActive: this.nitroActive,
      timeLeft: Math.max(0, Math.ceil(this.timeLeft)),
      shield: this.shield,
      nearMissCombo: this.nearMissCombo,
      mode: this.mode
    });
  }

  private loop = (now: number): void => {
    if (!this.running || this.paused) return;
    const dt = Math.max(0.001, Math.min((now - this.lastTime) / 1000, 0.05));
    this.lastTime = now;

    this.update(dt);
    this.draw(now * 0.001);

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    const trackLen = TOTAL_SEGS * SEG_LEN;
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.nearMissCombo = 0;
    }

    if (this.mode === 'circuit') {
      this.timeLeft -= dt;
      if (this.timeLeft <= 0) {
        this.triggerGameOver('time');
        return;
      }
    }

    // Nitro logic
    const nitroDrain = 28 / (1 + this.save.tuning.nitro * 0.14);
    if (this.nitroWanted && this.nitro > 2) {
      this.nitroActive = true;
      this.nitro = Math.max(0, this.nitro - nitroDrain * dt);
      if (this.nitro <= 0) this.nitroActive = false;
    } else {
      this.nitroActive = false;
      this.nitro = Math.min(100, this.nitro + 4 * dt);
    }

    // Acceleration & top speed
    const accel = (this.car.accelMult * (1 + this.save.tuning.turbo * 0.1)) * 5600;
    const curMax = this.maxSpeed * (this.nitroActive ? 1.36 : 1.0);

    if (this.braking) {
      this.speed = Math.max(this.maxSpeed * 0.2, this.speed - 11500 * dt);
    } else if (this.speed < curMax) {
      this.speed = Math.min(curMax, this.speed + accel * (this.nitroActive ? 1.7 : 1) * dt);
    } else {
      this.speed = Math.max(curMax, this.speed - 4500 * dt);
    }

    // Off-road shoulder slowdown
    if (Math.abs(this.playerX) > 1.02) {
      this.speed = Math.max(this.maxSpeed * 0.42, this.speed - 6800 * dt);
    }

    // Advance road position
    const prevSeg = ((Math.floor(this.position / SEG_LEN) % TOTAL_SEGS) + TOTAL_SEGS) % TOTAL_SEGS;
    this.position = (((this.position + this.speed * dt) % trackLen) + trackLen) % trackLen;
    const curSegIdx = ((Math.floor(this.position / SEG_LEN) % TOTAL_SEGS) + TOTAL_SEGS) % TOTAL_SEGS;
    const curSeg = this.segments[curSegIdx];

    // Checkpoint check in Circuit mode
    if (this.mode === 'circuit' && curSegIdx !== prevSeg && curSeg.isCheckpoint && curSegIdx !== this.lastCheckpointSeg) {
      this.lastCheckpointSeg = curSegIdx;
      this.timeLeft = Math.min(60, this.timeLeft + 18);
      this.score += 500;
      audio.playCheckpoint();
      this.cb.onToast(TRANSLATIONS[this.lang].checkpointHit);
    }

    // Steering + centrifugal drift on curves
    const speedRatio = this.speed / this.maxSpeed;
    const grip = this.car.handlingMult * (1 + this.save.tuning.handling * 0.12);
    this.playerX += this.steerInput * dt * 1.95 * grip * Math.max(0.45, speedRatio);
    this.playerX -= (curSeg.curve * 0.19) * speedRatio * dt;
    this.playerX = Math.max(-1.45, Math.min(1.45, this.playerX));

    this.steerAngle += (this.steerInput * 0.25 - this.steerAngle) * Math.min(1, dt * 12);

    // Drift sparks / smoke on sharp turns
    if (Math.abs(this.steerInput) > 0.35 && speedRatio > 0.65 && Math.random() < 0.65) {
      const carScreenX = this.width / 2 + this.steerInput * 12;
      const carScreenY = this.height * 0.83;
      this.particles.push({
        x: carScreenX + (Math.random() - 0.5) * 44,
        y: carScreenY + 18,
        vx: (Math.random() - 0.5) * 80,
        vy: 60 + Math.random() * 80,
        size: 3 + Math.random() * 3,
        color: this.nitroActive ? '#38bdf8' : '#ffd166',
        life: 0.28,
        maxLife: 0.28
      });
      this.score += 12 * dt * 10;
    }

    // Distance score
    this.score += (this.speed / 1000) * dt * 28 * (this.nitroActive ? 1.5 : 1);

    // Update audio RPM
    audio.updateEngine(Math.min(1.3, speedRatio), this.nitroActive);

    // Traffic update & collisions / near-miss
    for (const tc of this.traffic) {
      tc.z = (tc.z + tc.speed * dt) % trackLen;
      let dz = tc.z - this.position;
      if (dz < -trackLen / 2) dz += trackLen;
      if (dz > trackLen / 2) dz -= trackLen;

      if (dz < -150 && dz > -450 && !tc.passed) {
        tc.passed = true;
      } else if (dz > 500) {
        tc.passed = false;
      }

      // Collision / Near-Miss zone
      if (dz > -60 && dz < 165) {
        const latDist = Math.abs(this.playerX - tc.lane);
        if (latDist < 0.26 && this.invulnTimer <= 0) {
          // Crash!
          this.shield--;
          this.invulnTimer = 1.6;
          this.shakeTimer = 0.35;
          this.speed = Math.max(this.maxSpeed * 0.28, this.speed * 0.4);
          this.nearMissCombo = 0;
          audio.playCrash();
          this.haptic(ImpactStyle.Heavy);
          this.spawnCrashSparks(this.width / 2, this.height * 0.8);
          if (this.shield <= 0) {
            this.triggerGameOver('crash');
            return;
          }
        } else if (!tc.passed && latDist >= 0.26 && latDist < 0.52 && speedRatio > 0.55) {
          tc.passed = true;
          this.nearMisses++;
          this.nearMissCombo = Math.min(this.nearMissCombo + 1, 10);
          this.comboTimer = 2.6;
          const bonus = 150 * this.nearMissCombo;
          this.score += bonus;
          this.nitro = Math.min(100, this.nitro + 18);
          audio.playNearMiss();
          this.haptic(ImpactStyle.Light);
          this.popups.push({
            x: this.width / 2,
            y: this.height * 0.68,
            text: `${TRANSLATIONS[this.lang].nearMiss} +${bonus}`,
            color: '#ffd166',
            life: 0.9,
            maxLife: 0.9
          });
        }
      }
    }

    // Update particles & popups
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const pop of this.popups) {
      pop.y -= 42 * dt;
      pop.life -= dt;
    }
    this.popups = this.popups.filter((pop) => pop.life > 0);

    this.emitHud();
  }

  private spawnCrashSparks(x: number, y: number): void {
    for (let i = 0; i < 24; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 260;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: 3 + Math.random() * 4,
        color: i % 2 === 0 ? '#ef233c' : '#ffd166',
        life: 0.5,
        maxLife: 0.5
      });
    }
  }

  private triggerGameOver(reason: 'time' | 'crash'): void {
    this.running = false;
    cancelAnimationFrame(this.rafId);
    audio.stopEngine();
    audio.playCrash();

    const finalScore = Math.floor(this.score);
    const creditsEarned = Math.max(15, Math.floor(finalScore / 45) + this.nearMisses * 10);
    this.cb.onGameOver({
      score: finalScore,
      mode: this.mode,
      topSpeedKmh: this.topSpeedKmh,
      nearMisses: this.nearMisses,
      creditsEarned,
      reason
    });
  }

  private drawSkyAndHorizon(curveOffset: number, t: number): void {
    const ctx = this.ctx;
    const horizonY = this.height * 0.44;

    // Synthwave / Neon night sky
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#070414');
    sky.addColorStop(0.6, '#1a0b38');
    sky.addColorStop(1, '#3b1254');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, horizonY);

    // Horizon glowing sun
    const sunX = this.width * 0.5 - curveOffset * 28;
    const sunY = horizonY - 26;
    const sunGrad = ctx.createLinearGradient(sunX, sunY - 75, sunX, sunY + 50);
    sunGrad.addColorStop(0, '#ffd166');
    sunGrad.addColorStop(0.55, '#f72585');
    sunGrad.addColorStop(1, '#7209b7');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 68, 0, Math.PI * 2);
    ctx.fill();

    // Mountains silhouette
    ctx.fillStyle = '#0e0726';
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    for (let x = 0; x <= this.width + 60; x += 60) {
      const mh = 26 + Math.abs(Math.sin((x + curveOffset * 60) * 0.012)) * 42;
      ctx.lineTo(x, horizonY - mh);
    }
    ctx.lineTo(this.width, horizonY);
    ctx.closePath();
    ctx.fill();

    // Ground fill below horizon
    ctx.fillStyle = '#0a071c';
    ctx.fillRect(0, horizonY, this.width, this.height - horizonY);
    void t;
  }

  private draw(t: number): void {
    const ctx = this.ctx;
    ctx.save();
    if (this.shakeTimer > 0) {
      ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 10);
    }

    const baseIdx = ((Math.floor(this.position / SEG_LEN) % TOTAL_SEGS) + TOTAL_SEGS) % TOTAL_SEGS;
    const baseSeg = this.segments[baseIdx];
    this.drawSkyAndHorizon(baseSeg.curve, t);

    const camDepth = this.nitroActive ? 0.78 : 0.86;
    const camHeight = 1050 + baseSeg.y;
    const halfW = this.width / 2;
    const halfH = this.height / 2;
    const horizonY = this.height * 0.44;

    let x = 0;
    let dx = -(baseSeg.curve * ((this.position % SEG_LEN) / SEG_LEN));
    let maxY = this.height;

    const projected: {
      seg: RoadSegment;
      sx: number;
      sy: number;
      sw: number;
      scale: number;
      clipY: number;
    }[] = [];

    for (let n = 0; n < DRAW_DIST; n++) {
      const idx = (baseIdx + n) % TOTAL_SEGS;
      const seg = this.segments[idx];
      const z = (n * SEG_LEN) - (this.position % SEG_LEN);
      if (z <= 25) continue;

      const scale = camDepth / (z * 0.001);
      const sy = Math.round(horizonY + ((camHeight - seg.y) * scale * halfH) / 900);
      const sx = Math.round(halfW + ((x - this.playerX * ROAD_W) * scale * halfW) / ROAD_W);
      const sw = Math.round((ROAD_W * scale * halfW) / ROAD_W);

      x += dx;
      dx += seg.curve * 4.5;

      if (sy >= maxY || sy < horizonY) continue;
      projected.push({ seg, sx, sy, sw, scale, clipY: maxY });
      maxY = sy;
    }

    // Draw Road Back-to-Front
    for (let i = projected.length - 1; i > 0; i--) {
      const p1 = projected[i];
      const p2 = projected[i - 1];
      const alt = Math.floor(p1.seg.index / 3) % 2 === 0;

      // Ground strip
      ctx.fillStyle = alt ? '#110b29' : '#0c0820';
      ctx.fillRect(0, p1.sy, this.width, p2.sy - p1.sy + 1);

      // Rumble shoulders
      const r1 = p1.sw * 1.15;
      const r2 = p2.sw * 1.15;
      ctx.fillStyle = alt ? '#f72585' : '#38bdf8';
      this.quad(p1.sx, p1.sy, r1, p2.sx, p2.sy, r2);

      // Asphalt
      ctx.fillStyle = alt ? '#1e2238' : '#181c2e';
      this.quad(p1.sx, p1.sy, p1.sw, p2.sx, p2.sy, p2.sw);

      // Lane dividers (4 lanes -> 3 divider lines at -0.5, 0, +0.5)
      if (alt) {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
        for (const laneFrac of [-0.5, 0, 0.5]) {
          this.quad(
            p1.sx + p1.sw * laneFrac,
            p1.sy,
            Math.max(1.5, p1.sw * 0.018),
            p2.sx + p2.sw * laneFrac,
            p2.sy,
            Math.max(1.5, p2.sw * 0.018)
          );
        }
      }

      // Checkpoint Gantry Arch
      if (p1.seg.isCheckpoint && p1.sw > 35) {
        ctx.fillStyle = '#06d6a0';
        const archH = Math.max(18, p1.sw * 0.42);
        ctx.fillRect(p1.sx - p1.sw, p1.sy - archH, 8, archH);
        ctx.fillRect(p1.sx + p1.sw - 8, p1.sy - archH, 8, archH);
        ctx.fillRect(p1.sx - p1.sw, p1.sy - archH, p1.sw * 2, Math.max(10, archH * 0.24));
      }

      // Roadside Neon Poles
      if (p1.seg.index % 8 === 0 && p1.sw > 24) {
        const poleH = p1.sw * 0.35;
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(p1.sx - p1.sw * 1.24, p1.sy - poleH, 3, poleH);
        ctx.fillRect(p1.sx + p1.sw * 1.24, p1.sy - poleH, 3, poleH);
      }
    }

    // Project & Draw Traffic Cars (back-to-front)
    const trackLen = TOTAL_SEGS * SEG_LEN;
    const visibleCars: { car: TrafficCar; sx: number; sy: number; w: number; h: number }[] = [];
    for (const tc of this.traffic) {
      let dz = tc.z - this.position;
      if (dz < 0) dz += trackLen;
      if (dz < 120 || dz > DRAW_DIST * SEG_LEN) continue;
      const segOffset = Math.floor(dz / SEG_LEN);
      const p = projected[Math.min(segOffset, projected.length - 1)];
      if (!p) continue;
      const cx = p.sx + tc.lane * p.sw;
      const cw = Math.max(12, p.sw * 0.24);
      const ch = cw * 0.62;
      visibleCars.push({ car: tc, sx: cx, sy: p.sy, w: cw, h: ch });
    }
    visibleCars.sort((a, b) => a.sy - b.sy);

    for (const vc of visibleCars) {
      this.drawTrafficCar(vc.sx, vc.sy, vc.w, vc.h, vc.car.color);
    }

    // Nitro Warp Speed Lines
    if (this.nitroActive) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + t * 4;
        ctx.beginPath();
        ctx.moveTo(halfW + Math.cos(a) * (this.width * 0.28), halfH + Math.sin(a) * (this.height * 0.28));
        ctx.lineTo(halfW + Math.cos(a) * (this.width * 0.65), halfH + Math.sin(a) * (this.height * 0.65));
        ctx.stroke();
      }
    }

    // Player Supercar
    this.drawPlayerCar(t);

    // Particles & Popups
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    for (const pop of this.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  private quad(x1: number, y1: number, w1: number, x2: number, y2: number, w2: number): void {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(x1 - w1, y1);
    ctx.lineTo(x1 + w1, y1);
    ctx.lineTo(x2 + w2, y2);
    ctx.lineTo(x2 - w2, y2);
    ctx.closePath();
    ctx.fill();
  }

  private drawTrafficCar(cx: number, by: number, w: number, h: number, color: string): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.fillStyle = '#090d1f';
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.52, by - h * 0.22, w * 0.18, h * 0.24, 3);
    ctx.roundRect(cx + w * 0.34, by - h * 0.22, w * 0.18, h * 0.24, 3);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.5, by - h * 0.72, w, h * 0.58, 6);
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.34, by - h, w * 0.68, h * 0.34, 5);
    ctx.fill();

    // Glowing taillights
    ctx.fillStyle = '#ff003c';
    ctx.fillRect(cx - w * 0.44, by - h * 0.52, w * 0.18, h * 0.14);
    ctx.fillRect(cx + w * 0.26, by - h * 0.52, w * 0.18, h * 0.14);
    ctx.restore();
  }

  private drawPlayerCar(t: number): void {
    const ctx = this.ctx;
    if (this.invulnTimer > 0 && Math.floor(t * 16) % 2 === 0) return;

    const px = this.width / 2 + this.steerInput * 14;
    const py = this.height * 0.84;
    const w = Math.min(120, this.width * 0.24);
    const h = w * 0.54;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this.steerAngle * 0.35);

    // Ground neon underglow
    ctx.fillStyle = this.nitroActive ? 'rgba(56, 189, 248, 0.45)' : 'rgba(247, 37, 133, 0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 6, w * 0.62, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rear tires
    ctx.fillStyle = '#090d1f';
    ctx.fillRect(-w * 0.52, -h * 0.2, w * 0.2, h * 0.26);
    ctx.fillRect(w * 0.32, -h * 0.2, w * 0.2, h * 0.26);

    // Widebody chassis
    ctx.fillStyle = this.car.bodyColor;
    ctx.beginPath();
    ctx.roundRect(-w * 0.5, -h * 0.72, w, h * 0.58, 10);
    ctx.fill();

    // Cabin canopy
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-w * 0.32, -h * 1.02, w * 0.64, h * 0.36, 8);
    ctx.fill();

    // Spoiler wing
    ctx.fillStyle = this.car.accentColor;
    ctx.fillRect(-w * 0.46, -h * 0.84, w * 0.92, 5);

    // LED taillight strip
    ctx.fillStyle = this.braking ? '#ffffff' : '#ff0040';
    ctx.shadowColor = '#ff0040';
    ctx.shadowBlur = this.braking ? 18 : 10;
    ctx.fillRect(-w * 0.42, -h * 0.52, w * 0.84, 5);

    // Twin Nitro exhaust flames
    if (this.nitroActive) {
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 16;
      const flameH = 16 + Math.sin(t * 45) * 6;
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-w * 0.28, -h * 0.16);
      ctx.lineTo(-w * 0.18, -h * 0.16);
      ctx.lineTo(-w * 0.23, flameH);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(w * 0.18, -h * 0.16);
      ctx.lineTo(w * 0.28, -h * 0.16);
      ctx.lineTo(w * 0.23, flameH);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }
}
