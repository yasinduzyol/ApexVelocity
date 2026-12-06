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
  lane: number;
  speed: number;
  color: string;
  kind: 'coupe' | 'sedan' | 'suv' | 'truck';
  passed: boolean;
}

interface Building {
  xFrac: number;
  w: number;
  h: number;
  windows: { rx: number; ry: number; col: string }[];
  beacon: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'spark' | 'smoke';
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
  gear: number;
  rpmPct: number;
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
const DRAW_DIST = 105;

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
  private skyline: Building[] = [];
  private raindrops: { x: number; y: number; len: number; spd: number }[] = [];
  private particles: Particle[] = [];
  private popups: FloatText[] = [];

  private position = 0;
  private playerX = 0;
  private speed = 0;
  private maxSpeed = 12800;
  private steerInput = 0;
  private steerAngle = 0;
  private suspBounce = 0;
  private braking = false;
  private nitroWanted = false;
  private nitro = 70;
  private nitroActive = false;
  private prevGear = 1;
  private backfireTimer = 0;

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
    this.buildSkyline();
    this.raindrops = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 14 + Math.random() * 22,
      spd: 1.4 + Math.random() * 1.1
    }));
  }

  public resize(): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private buildSkyline(): void {
    this.skyline = [];
    for (let i = 0; i < 34; i++) {
      const w = 28 + Math.random() * 44;
      const h = 42 + Math.random() * 125;
      const windows: { rx: number; ry: number; col: string }[] = [];
      const cols = Math.floor((w - 8) / 8);
      const rows = Math.floor((h - 12) / 10);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (Math.random() > 0.45) {
            windows.push({
              rx: 5 + c * 8,
              ry: 8 + r * 10,
              col: Math.random() > 0.7 ? '#38bdf8' : '#fde68a'
            });
          }
        }
      }
      this.skyline.push({
        xFrac: i / 34,
        w,
        h,
        windows,
        beacon: h > 115
      });
    }
  }

  private buildTrack(): void {
    this.segments = [];
    for (let i = 0; i < TOTAL_SEGS; i++) {
      let curve = 0;
      if (i > 40 && i < 160) curve = 2.2;
      else if (i >= 200 && i < 340) curve = -2.8;
      else if (i >= 400 && i < 520) curve = 3.1;
      else if (i >= 580 && i < 740) curve = -2.4;
      else if (i >= 780 && i < 860) curve = 1.9;

      const hill = Math.sin(i * 0.045) * 850 + Math.cos(i * 0.022) * 550;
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
    this.speed = this.maxSpeed * 0.38;
    this.steerInput = 0;
    this.steerAngle = 0;
    this.suspBounce = 0;
    this.braking = false;
    this.nitroWanted = false;
    this.nitro = 75;
    this.nitroActive = false;
    this.prevGear = 1;
    this.backfireTimer = 0;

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
      this.backfireTimer = 0.28;
      this.haptic(ImpactStyle.Medium);
    }
    this.nitroWanted = active;
  }

  private spawnInitialTraffic(): void {
    this.traffic = [];
    const lanes = [-0.68, -0.23, 0.23, 0.68];
    const colors = ['#cbd5e1', '#1e293b', '#3b82f6', '#b91c1c', '#d97706', '#475569'];
    const kinds: TrafficCar['kind'][] = ['coupe', 'sedan', 'suv', 'truck'];
    const trackLen = TOTAL_SEGS * SEG_LEN;
    for (let i = 0; i < 30; i++) {
      const kind = kinds[i % kinds.length];
      this.traffic.push({
        z: (3200 + i * (trackLen / 32)) % trackLen,
        lane: lanes[Math.floor(Math.random() * lanes.length)],
        speed: kind === 'truck' ? 2800 + Math.random() * 1400 : 3800 + Math.random() * 2800,
        color: colors[i % colors.length],
        kind,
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
    const gear = Math.min(6, Math.max(1, Math.ceil((kmh / 330) * 6)));
    if (gear > this.prevGear) {
      this.backfireTimer = 0.16;
    }
    this.prevGear = gear;
    const gearMin = ((gear - 1) / 6) * 330;
    const gearMax = (gear / 6) * 330;
    const rpmPct = Math.min(98, Math.max(22, ((kmh - gearMin) / (gearMax - gearMin)) * 75 + 24));

    this.cb.onHud({
      score: Math.floor(this.score),
      speedKmh: kmh,
      gear,
      rpmPct,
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
    this.backfireTimer = Math.max(0, this.backfireTimer - dt);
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

    const nitroDrain = 28 / (1 + this.save.tuning.nitro * 0.14);
    if (this.nitroWanted && this.nitro > 2) {
      this.nitroActive = true;
      this.nitro = Math.max(0, this.nitro - nitroDrain * dt);
      if (this.nitro <= 0) this.nitroActive = false;
    } else {
      this.nitroActive = false;
      this.nitro = Math.min(100, this.nitro + 4 * dt);
    }

    const accel = this.car.accelMult * (1 + this.save.tuning.turbo * 0.1) * 5600;
    const curMax = this.maxSpeed * (this.nitroActive ? 1.36 : 1.0);

    if (this.braking) {
      this.speed = Math.max(this.maxSpeed * 0.2, this.speed - 11500 * dt);
    } else if (this.speed < curMax) {
      this.speed = Math.min(curMax, this.speed + accel * (this.nitroActive ? 1.7 : 1) * dt);
    } else {
      this.speed = Math.max(curMax, this.speed - 4500 * dt);
    }

    if (Math.abs(this.playerX) > 1.02) {
      this.speed = Math.max(this.maxSpeed * 0.42, this.speed - 6800 * dt);
      this.suspBounce = Math.sin(performance.now() * 0.05) * 4;
    } else {
      this.suspBounce = Math.sin(performance.now() * 0.02) * (this.speed / this.maxSpeed) * 1.6;
    }

    const prevSeg = ((Math.floor(this.position / SEG_LEN) % TOTAL_SEGS) + TOTAL_SEGS) % TOTAL_SEGS;
    this.position = (((this.position + this.speed * dt) % trackLen) + trackLen) % trackLen;
    const curSegIdx = ((Math.floor(this.position / SEG_LEN) % TOTAL_SEGS) + TOTAL_SEGS) % TOTAL_SEGS;
    const curSeg = this.segments[curSegIdx];

    if (this.mode === 'circuit' && curSegIdx !== prevSeg && curSeg.isCheckpoint && curSegIdx !== this.lastCheckpointSeg) {
      this.lastCheckpointSeg = curSegIdx;
      this.timeLeft = Math.min(60, this.timeLeft + 18);
      this.score += 500;
      audio.playCheckpoint();
      this.cb.onToast(TRANSLATIONS[this.lang].checkpointHit);
    }

    const speedRatio = this.speed / this.maxSpeed;
    const grip = this.car.handlingMult * (1 + this.save.tuning.handling * 0.12);
    this.playerX += this.steerInput * dt * 1.95 * grip * Math.max(0.45, speedRatio);
    this.playerX -= curSeg.curve * 0.19 * speedRatio * dt;
    this.playerX = Math.max(-1.45, Math.min(1.45, this.playerX));

    this.steerAngle += (this.steerInput * 0.25 - this.steerAngle) * Math.min(1, dt * 12);

    // Realistic tire smoke & asphalt sparks while carving/drifting
    if (Math.abs(this.steerInput) > 0.3 && speedRatio > 0.6) {
      const cx = this.width / 2 + this.steerInput * 16;
      const cy = this.height * 0.85;
      if (Math.random() < 0.75) {
        this.particles.push({
          x: cx + (Math.random() > 0.5 ? -36 : 36),
          y: cy,
          vx: (Math.random() - 0.5) * 45 - this.steerInput * 40,
          vy: 45 + Math.random() * 45,
          size: 7 + Math.random() * 9,
          color: 'rgba(203, 213, 225, 0.35)',
          alpha: 0.4,
          life: 0.38,
          maxLife: 0.38,
          kind: 'smoke'
        });
      }
      if (Math.random() < 0.45) {
        this.particles.push({
          x: cx + (Math.random() - 0.5) * 50,
          y: cy + 4,
          vx: (Math.random() - 0.5) * 140,
          vy: 70 + Math.random() * 90,
          size: 2.2 + Math.random() * 2,
          color: '#fb923c',
          alpha: 1,
          life: 0.24,
          maxLife: 0.24,
          kind: 'spark'
        });
      }
      this.score += 14 * dt * 10;
    }

    this.score += (this.speed / 1000) * dt * 28 * (this.nitroActive ? 1.5 : 1);
    audio.updateEngine(Math.min(1.3, speedRatio), this.nitroActive);

    // Update rain streaks
    for (const r of this.raindrops) {
      r.y += r.spd * dt * (1 + speedRatio * 0.6);
      r.x -= dt * 0.14;
      if (r.y > 1.05) {
        r.y = -0.05;
        r.x = Math.random() * 1.15;
      }
    }

    // Traffic update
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

      if (dz > -60 && dz < 165) {
        const latDist = Math.abs(this.playerX - tc.lane);
        if (latDist < 0.27 && this.invulnTimer <= 0) {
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
        } else if (!tc.passed && latDist >= 0.27 && latDist < 0.54 && speedRatio > 0.55) {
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
            y: this.height * 0.66,
            text: `${TRANSLATIONS[this.lang].nearMiss} +${bonus}`,
            color: '#fbbf24',
            life: 0.9,
            maxLife: 0.9
          });
        }
      }
    }

    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke') p.size += 18 * dt;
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
    for (let i = 0; i < 28; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 100 + Math.random() * 280;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: 2.5 + Math.random() * 3.5,
        color: i % 2 === 0 ? '#fb923c' : '#fde047',
        alpha: 1,
        life: 0.45,
        maxLife: 0.45,
        kind: 'spark'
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

    // Midnight Storm Sky (NFS Underground / Heat atmosphere)
    const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
    sky.addColorStop(0, '#03060f');
    sky.addColorStop(0.55, '#0b152c');
    sky.addColorStop(0.85, '#172546');
    sky.addColorStop(1, '#2a2238');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, horizonY);

    // Subtle city horizon sodium/cyan light haze
    const haze = ctx.createLinearGradient(0, horizonY - 55, 0, horizonY);
    haze.addColorStop(0, 'rgba(56, 189, 248, 0)');
    haze.addColorStop(0.6, 'rgba(245, 158, 11, 0.14)');
    haze.addColorStop(1, 'rgba(56, 189, 248, 0.22)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, horizonY - 55, this.width, 55);

    // Distant City Skyline with lit windows & aviation beacons
    const shift = ((-curveOffset * 38) % this.width + this.width) % this.width;
    for (const b of this.skyline) {
      let bx = (b.xFrac * this.width + shift) % (this.width + 80) - 40;
      const by = horizonY - b.h;
      ctx.fillStyle = '#070b18';
      ctx.fillRect(bx, by, b.w, b.h);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(bx, by, 2, b.h);

      for (const win of b.windows) {
        ctx.fillStyle = win.col;
        ctx.globalAlpha = 0.52;
        ctx.fillRect(bx + win.rx, by + win.ry, 3, 5);
      }
      ctx.globalAlpha = 1;

      if (b.beacon && Math.sin(t * 3 + b.xFrac * 10) > 0.3) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(bx + b.w / 2, by - 3, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Wet Ground Base
    ctx.fillStyle = '#060810';
    ctx.fillRect(0, horizonY, this.width, this.height - horizonY);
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

    const camDepth = this.nitroActive ? 0.76 : 0.85;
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
    }[] = [];

    for (let n = 0; n < DRAW_DIST; n++) {
      const idx = (baseIdx + n) % TOTAL_SEGS;
      const seg = this.segments[idx];
      const z = n * SEG_LEN - (this.position % SEG_LEN);
      if (z <= 25) continue;

      const scale = camDepth / (z * 0.001);
      const sy = Math.round(horizonY + ((camHeight - seg.y) * scale * halfH) / 900);
      const sx = Math.round(halfW + ((x - this.playerX * ROAD_W) * scale * halfW) / ROAD_W);
      const sw = Math.round((ROAD_W * scale * halfW) / ROAD_W);

      x += dx;
      dx += seg.curve * 4.5;

      if (sy >= maxY || sy < horizonY) continue;
      projected.push({ seg, sx, sy, sw, scale });
      maxY = sy;
    }

    // Draw Rain-Slicked Highway Back-to-Front
    for (let i = projected.length - 1; i > 0; i--) {
      const p1 = projected[i];
      const p2 = projected[i - 1];
      const alt = Math.floor(p1.seg.index / 3) % 2 === 0;

      // Dark wet shoulder terrain
      ctx.fillStyle = alt ? '#080c16' : '#060912';
      ctx.fillRect(0, p1.sy, this.width, p2.sy - p1.sy + 1);

      // Concrete Jersey Barrier + Cat-eye reflectors
      const b1 = p1.sw * 1.12;
      const b2 = p2.sw * 1.12;
      ctx.fillStyle = alt ? '#334155' : '#1e293b';
      this.quad(p1.sx, p1.sy, b1, p2.sx, p2.sy, b2);

      // Rain-slicked charcoal asphalt
      ctx.fillStyle = alt ? '#161a24' : '#131720';
      this.quad(p1.sx, p1.sy, p1.sw, p2.sx, p2.sy, p2.sw);

      // Subtle wet specular sheen streaks on asphalt
      if (p1.seg.index % 2 === 0) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.05)';
        this.quad(p1.sx - p1.sw * 0.25, p1.sy, p1.sw * 0.14, p2.sx - p2.sw * 0.25, p2.sy, p2.sw * 0.14);
        this.quad(p1.sx + p1.sw * 0.35, p1.sy, p1.sw * 0.1, p2.sx + p2.sw * 0.35, p2.sy, p2.sw * 0.1);
      }

      // Realistic highway yellow outer edge lines & white dashed lane lines
      ctx.fillStyle = 'rgba(250, 204, 21, 0.65)';
      this.quad(p1.sx - p1.sw * 0.96, p1.sy, Math.max(1.5, p1.sw * 0.014), p2.sx - p2.sw * 0.96, p2.sy, Math.max(1.5, p2.sw * 0.014));
      this.quad(p1.sx + p1.sw * 0.96, p1.sy, Math.max(1.5, p1.sw * 0.014), p2.sx + p2.sw * 0.96, p2.sy, Math.max(1.5, p2.sw * 0.014));

      if (alt) {
        ctx.fillStyle = 'rgba(226, 232, 240, 0.6)';
        for (const laneFrac of [-0.5, 0, 0.5]) {
          this.quad(
            p1.sx + p1.sw * laneFrac,
            p1.sy,
            Math.max(1.5, p1.sw * 0.016),
            p2.sx + p2.sw * laneFrac,
            p2.sy,
            Math.max(1.5, p2.sw * 0.016)
          );
        }
      }

      // Highway Overhead Streetlights + Volumetric Light Glow
      if (p1.seg.index % 12 === 0 && p1.sw > 28) {
        const poleH = p1.sw * 0.44;
        ctx.fillStyle = '#475569';
        ctx.fillRect(p1.sx - p1.sw * 1.15, p1.sy - poleH, 3, poleH);
        ctx.fillRect(p1.sx + p1.sw * 1.15 - 3, p1.sy - poleH, 3, poleH);

        ctx.fillStyle = '#fde68a';
        ctx.shadowColor = '#f59e0b';
        ctx.shadowBlur = 14;
        ctx.fillRect(p1.sx - p1.sw * 1.1, p1.sy - poleH, 8, 3);
        ctx.fillRect(p1.sx + p1.sw * 1.1 - 8, p1.sy - poleH, 8, 3);
        ctx.shadowBlur = 0;

        // Wet reflection puddle under lamp
        ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
        ctx.beginPath();
        ctx.ellipse(p1.sx - p1.sw * 0.85, p1.sy, p1.sw * 0.18, 3, 0, 0, Math.PI * 2);
        ctx.ellipse(p1.sx + p1.sw * 0.85, p1.sy, p1.sw * 0.18, 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Overhead Highway Gantry / Checkpoint
      if (p1.seg.isCheckpoint && p1.sw > 40) {
        const archH = Math.max(24, p1.sw * 0.48);
        ctx.fillStyle = '#334155';
        ctx.fillRect(p1.sx - p1.sw * 1.1, p1.sy - archH, 8, archH);
        ctx.fillRect(p1.sx + p1.sw * 1.1 - 8, p1.sy - archH, 8, archH);
        ctx.fillStyle = '#065f46';
        ctx.fillRect(p1.sx - p1.sw * 1.1, p1.sy - archH, p1.sw * 2.2, Math.max(12, archH * 0.25));
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2;
        ctx.strokeRect(p1.sx - p1.sw * 1.1, p1.sy - archH, p1.sw * 2.2, Math.max(12, archH * 0.25));
      }
    }

    // Volumetric Headlight Cone projected onto the wet highway ahead of player
    const carX = this.width / 2 + this.steerInput * 16;
    const carY = this.height * 0.84 + this.suspBounce;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const beamGrad = ctx.createLinearGradient(carX, carY - 20, carX, this.height * 0.5);
    beamGrad.addColorStop(0, 'rgba(224, 242, 254, 0.22)');
    beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(carX - 42, carY - 12);
    ctx.lineTo(carX + 42, carY - 12);
    ctx.lineTo(carX + 185, this.height * 0.48);
    ctx.lineTo(carX - 185, this.height * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Project & Draw Realistic Traffic Vehicles (back-to-front)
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
      const cw = Math.max(14, p.sw * (tc.kind === 'truck' ? 0.27 : 0.24));
      const ch = cw * (tc.kind === 'truck' ? 0.95 : tc.kind === 'suv' ? 0.76 : 0.6);
      visibleCars.push({ car: tc, sx: cx, sy: p.sy, w: cw, h: ch });
    }
    visibleCars.sort((a, b) => a.sy - b.sy);

    for (const vc of visibleCars) {
      this.drawTrafficVehicle(vc.sx, vc.sy, vc.w, vc.h, vc.car.color, vc.car.kind);
    }

    // Player Realistic Metallic Supercar
    this.drawPlayerSupercar(t, carX, carY);

    // Tire Smoke & Sparks
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, (p.life / p.maxLife) * p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // High-speed Rain Streaks
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.28)';
    ctx.lineWidth = 1.2;
    for (const r of this.raindrops) {
      const rx = r.x * this.width;
      const ry = r.y * this.height;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + r.len);
      ctx.stroke();
    }

    // Cinematic NFS Motion Blur / Radial Speed Streaks at high speed or Nitro
    const speedRatio = this.speed / this.maxSpeed;
    if (speedRatio > 0.85 || this.nitroActive) {
      ctx.strokeStyle = this.nitroActive ? 'rgba(56, 189, 248, 0.34)' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = this.nitroActive ? 2.2 : 1.3;
      const streakCount = this.nitroActive ? 18 : 10;
      for (let i = 0; i < streakCount; i++) {
        const a = (i / streakCount) * Math.PI * 2 + t * 5;
        ctx.beginPath();
        ctx.moveTo(halfW + Math.cos(a) * (this.width * 0.34), halfH + Math.sin(a) * (this.height * 0.34));
        ctx.lineTo(halfW + Math.cos(a) * (this.width * 0.68), halfH + Math.sin(a) * (this.height * 0.68));
        ctx.stroke();
      }
    }

    // Popups
    ctx.font = '900 18px sans-serif';
    ctx.textAlign = 'center';
    for (const pop of this.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;

    // Edge Cinematic Vignette
    const vig = ctx.createRadialGradient(halfW, halfH, this.width * 0.28, halfW, halfH, Math.max(this.width, this.height) * 0.72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.width, this.height);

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

  private drawTrafficVehicle(
    cx: number,
    by: number,
    w: number,
    h: number,
    color: string,
    kind: TrafficCar['kind']
  ): void {
    const ctx = this.ctx;
    ctx.save();

    // Ground shadow + wet red taillight reflection
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cx, by + 2, w * 0.56, Math.max(3, h * 0.12), 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(239, 68, 68, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx, by + 6, w * 0.45, Math.max(3, h * 0.15), 0, 0, Math.PI * 2);
    ctx.fill();

    // Tires
    ctx.fillStyle = '#090d16';
    ctx.fillRect(cx - w * 0.5, by - h * 0.22, w * 0.2, h * 0.24);
    ctx.fillRect(cx + w * 0.3, by - h * 0.22, w * 0.2, h * 0.24);

    if (kind === 'truck') {
      // Metallic Cargo Box
      const boxG = ctx.createLinearGradient(cx - w * 0.48, by - h, cx + w * 0.48, by);
      boxG.addColorStop(0, '#94a3b8');
      boxG.addColorStop(0.5, '#cbd5e1');
      boxG.addColorStop(1, '#475569');
      ctx.fillStyle = boxG;
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.48, by - h, w * 0.96, h * 0.82, 4);
      ctx.fill();

      // Rear bumper & dual taillights
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(cx - w * 0.48, by - h * 0.24, w * 0.96, h * 0.14);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - w * 0.44, by - h * 0.22, w * 0.16, h * 0.08);
      ctx.fillRect(cx + w * 0.28, by - h * 0.22, w * 0.16, h * 0.08);
      ctx.restore();
      return;
    }

    // Metallic Lower Body
    const bodyG = ctx.createLinearGradient(cx, by - h * 0.72, cx, by - h * 0.14);
    bodyG.addColorStop(0, color);
    bodyG.addColorStop(1, '#0f172a');
    ctx.fillStyle = bodyG;
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.5, by - h * 0.68, w, h * 0.54, 5);
    ctx.fill();

    // Tinted Cabin & Rear Windshield
    ctx.fillStyle = '#0b1220';
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.4, by - h * 0.66);
    ctx.lineTo(cx - w * 0.28, by - h);
    ctx.lineTo(cx + w * 0.28, by - h);
    ctx.lineTo(cx + w * 0.4, by - h * 0.66);
    ctx.closePath();
    ctx.fill();

    // Rear bumper & license plate
    ctx.fillStyle = '#090d16';
    ctx.fillRect(cx - w * 0.46, by - h * 0.28, w * 0.92, h * 0.14);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(cx - w * 0.1, by - h * 0.34, w * 0.2, h * 0.08);

    // Glowing LED Taillights
    ctx.fillStyle = '#ff003c';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 8;
    ctx.fillRect(cx - w * 0.45, by - h * 0.52, w * 0.24, h * 0.12);
    ctx.fillRect(cx + w * 0.21, by - h * 0.52, w * 0.24, h * 0.12);
    ctx.restore();
  }

  private drawPlayerSupercar(t: number, px: number, py: number): void {
    const ctx = this.ctx;
    if (this.invulnTimer > 0 && Math.floor(t * 16) % 2 === 0) return;

    const w = Math.min(138, this.width * 0.26);
    const h = w * 0.56;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(this.steerAngle * 0.28);

    // Deep Ambient Occlusion Shadow + Wet Road Taillight Reflection
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 8, w * 0.58, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this.nitroActive ? 'rgba(56, 189, 248, 0.38)' : 'rgba(239, 35, 60, 0.26)';
    ctx.beginPath();
    ctx.ellipse(0, 14, w * 0.52, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Wide Rear Tires with tread shadow
    ctx.fillStyle = '#07090f';
    ctx.beginPath();
    ctx.roundRect(-w * 0.53, -h * 0.24, w * 0.22, h * 0.28, 4);
    ctx.roundRect(w * 0.31, -h * 0.24, w * 0.22, h * 0.28, 4);
    ctx.fill();

    // Sculpted Widebody Rear Fenders & Chassis (Metallic Gradient)
    const paintGrad = ctx.createLinearGradient(0, -h * 0.78, 0, -h * 0.12);
    paintGrad.addColorStop(0, this.car.accentColor);
    paintGrad.addColorStop(0.18, this.car.bodyColor);
    paintGrad.addColorStop(0.78, this.car.bodyColor);
    paintGrad.addColorStop(1, '#090d16');
    ctx.fillStyle = paintGrad;
    ctx.beginPath();
    ctx.moveTo(-w * 0.52, -h * 0.22);
    ctx.lineTo(-w * 0.5, -h * 0.62);
    ctx.quadraticCurveTo(-w * 0.38, -h * 0.76, -w * 0.24, -h * 0.76);
    ctx.lineTo(w * 0.24, -h * 0.76);
    ctx.quadraticCurveTo(w * 0.38, -h * 0.76, w * 0.5, -h * 0.62);
    ctx.lineTo(w * 0.52, -h * 0.22);
    ctx.closePath();
    ctx.fill();

    // Sloped Fastback Roof & Tinted Rear Glass with Sky Specular Reflection
    ctx.fillStyle = '#070b14';
    ctx.beginPath();
    ctx.moveTo(-w * 0.36, -h * 0.72);
    ctx.lineTo(-w * 0.24, -h * 1.04);
    ctx.lineTo(w * 0.24, -h * 1.04);
    ctx.lineTo(w * 0.36, -h * 0.72);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(186, 230, 253, 0.22)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.24, -h * 0.76);
    ctx.lineTo(-w * 0.16, -h * 0.98);
    ctx.lineTo(-w * 0.02, -h * 0.98);
    ctx.lineTo(-w * 0.08, -h * 0.76);
    ctx.closePath();
    ctx.fill();

    // Carbon-Fiber GT Rear Wing
    ctx.fillStyle = '#111827';
    ctx.fillRect(-w * 0.32, -h * 0.88, 5, h * 0.14);
    ctx.fillRect(w * 0.32 - 5, -h * 0.88, 5, h * 0.14);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(-w * 0.49, -h * 0.92, w * 0.98, 7, 3);
    ctx.fill();
    ctx.fillStyle = this.car.accentColor;
    ctx.fillRect(-w * 0.47, -h * 0.92, w * 0.94, 2);

    // Carbon Rear Diffuser & License Plate
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.roundRect(-w * 0.44, -h * 0.34, w * 0.88, h * 0.22, 4);
    ctx.fill();

    // Quad Chrome Exhaust Pipes
    ctx.fillStyle = '#94a3b8';
    for (const ex of [-w * 0.34, -w * 0.25, w * 0.25, w * 0.34]) {
      ctx.beginPath();
      ctx.arc(ex, -h * 0.22, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Aggressive NFS Full-Width LED Tailblade
    ctx.fillStyle = this.braking ? '#ffffff' : '#ff003c';
    ctx.shadowColor = '#ff003c';
    ctx.shadowBlur = this.braking ? 22 : 12;
    ctx.fillRect(-w * 0.44, -h * 0.56, w * 0.28, 6);
    ctx.fillRect(w * 0.16, -h * 0.56, w * 0.28, 6);
    ctx.fillRect(-w * 0.16, -h * 0.54, w * 0.32, 3);

    // Backfire Pops & Nitro Plasma Afterburners
    if (this.nitroActive || this.backfireTimer > 0) {
      const isNitro = this.nitroActive;
      ctx.shadowColor = isNitro ? '#38bdf8' : '#fb923c';
      ctx.shadowBlur = 18;
      const flameH = (isNitro ? 20 : 12) + Math.sin(t * 50) * 6;
      for (const ex of [-w * 0.3, w * 0.3]) {
        ctx.fillStyle = isNitro ? '#38bdf8' : '#fb923c';
        ctx.beginPath();
        ctx.moveTo(ex - 6, -h * 0.18);
        ctx.lineTo(ex + 6, -h * 0.18);
        ctx.lineTo(ex, flameH);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(ex - 3, -h * 0.18);
        ctx.lineTo(ex + 3, -h * 0.18);
        ctx.lineTo(ex, flameH * 0.55);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.restore();
  }
}
