import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { audio } from './audio';
import { Lang, RaceMode, TRANSLATIONS } from './i18n';
import { DragCarDef, SaveData, SUPERCARS } from './storage';

export interface DragRunStats {
  won: boolean;
  etSec: number;
  rivalEtSec: number;
  rtSec: number;
  zeroHundredSec: number;
  trapKmh: number;
  maxBar: number;
  perfectShifts: number;
  creditsEarned: number;
  mode: RaceMode;
}

export interface DragHudState {
  phase: 'staging' | 'racing' | 'finished';
  treeStep: number; // 0..3 amber, 4 green
  etSec: number;
  rtSec: number | null;
  zeroHundredSec: number | null;
  progressPct: number;
  rivalProgressPct: number;
  speedKmh: number;
  gear: number;
  rpm: number;
  redlineRpm: number;
  boostBar: number;
  maxBoostBar: number;
  launchSweetSpot: boolean;
}

export interface DragCallbacks {
  onHud: (s: DragHudState) => void;
  onToast: (msg: string) => void;
  onFinish: (stats: DragRunStats) => void;
}

interface SmokeParticle {
  wx: number; // world meters
  yOffset: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

const GEAR_RATIOS = [3.35, 2.28, 1.66, 1.28, 1.02, 0.84];

export class ApexDragGame {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cb: DragCallbacks;

  private width = 0;
  private height = 0;
  private dpr = 1;

  public running = false;
  public paused = false;
  private rafId = 0;
  private lastTime = 0;

  public lang: Lang = 'tr';
  private mode: RaceMode = 'quarter';
  private raceDistM = 402.33;
  private car: DragCarDef = SUPERCARS[0];
  private rivalCar: DragCarDef = SUPERCARS[1];
  private rivalAcc = 6.45;
  private save!: SaveData;

  private phase: 'staging' | 'racing' | 'finished' = 'staging';
  private stageTimer = 0;
  private treeStep = 0;
  private greenTime = 0;

  // Player state
  private throttle = false;
  private braking = false;
  private playerDist = 0;
  private playerSpeedMs = 0;
  private gear = 1;
  private rpm = 900;
  private boostBar = 0;
  private maxBoostBar = 2.1;
  private maxBoostSeen = 0;
  private wheelAngle = 0;
  private squatPitch = 0;
  private shiftBoostTimer = 0;
  private backfireTimer = 0;
  private perfectShifts = 0;

  // Telemetry
  private etSec = 0;
  private rtSec: number | null = null;
  private zeroHundredSec: number | null = null;
  private trapKmh = 0;

  // Rival state
  private rivalDist = 0;
  private rivalSpeedMs = 0;
  private rivalWheelAngle = 0;
  private rivalEtSec = 0;
  private rivalFinished = false;
  private playerFinished = false;

  private particles: SmokeParticle[] = [];
  private spectators: { xM: number; col: string; h: number }[] = [];

  constructor(canvas: HTMLCanvasElement, cb: DragCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D unavailable');
    this.ctx = context;
    this.cb = cb;

    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.spectators = Array.from({ length: 42 }, (_, i) => ({
      xM: -4 + i * 2.2 + Math.random() * 1.1,
      col: ['#38bdf8', '#f59e0b', '#e2e8f0', '#ef4444', '#10b981'][i % 5],
      h: 22 + Math.random() * 8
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

  public start(mode: RaceMode, save: SaveData, lang: Lang): void {
    this.mode = mode;
    this.raceDistM = mode === 'quarter' ? 402.33 : 804.67;
    this.save = save;
    this.lang = lang;

    this.car = SUPERCARS.find((c) => c.id === save.equippedCar) || SUPERCARS[0];
    const rivalIdx = (SUPERCARS.findIndex((c) => c.id === this.car.id) + 1) % SUPERCARS.length;
    this.rivalCar = SUPERCARS[rivalIdx];
    const playerEqHp =
      (this.car.baseHp + save.tuning.turbo * 35) * (1 + save.tuning.ecu * 0.12);
    this.rivalAcc = 6.25 + ((playerEqHp - 210) / 500) * 3.0 + (Math.random() * 0.25 - 0.12);

    this.running = true;
    this.paused = false;
    this.phase = 'staging';
    this.stageTimer = 0;
    this.treeStep = 0;
    this.greenTime = 0;

    this.throttle = false;
    this.braking = false;
    this.playerDist = 0;
    this.playerSpeedMs = 0;
    this.gear = 1;
    this.rpm = 900;
    this.boostBar = 0;
    this.maxBoostBar = this.car.maxBoostBar + save.tuning.turbo * 0.25;
    this.maxBoostSeen = 0;
    this.wheelAngle = 0;
    this.squatPitch = 0;
    this.shiftBoostTimer = 0;
    this.backfireTimer = 0;
    this.perfectShifts = 0;

    this.etSec = 0;
    this.rtSec = null;
    this.zeroHundredSec = null;
    this.trapKmh = 0;

    this.rivalDist = 0;
    this.rivalSpeedMs = 0;
    this.rivalWheelAngle = 0;
    this.rivalEtSec = 0;
    this.rivalFinished = false;
    this.playerFinished = false;

    this.particles = [];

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
    if (p) audio.stopEngine();
    else if (this.running) {
      audio.startEngine();
      this.lastTime = performance.now();
      this.loop(this.lastTime);
    }
  }

  public renderIdle(equippedCarId?: string): void {
    if (equippedCarId) {
      this.car = SUPERCARS.find((c) => c.id === equippedCarId) || SUPERCARS[0];
      const rivalIdx = (SUPERCARS.findIndex((c) => c.id === this.car.id) + 1) % SUPERCARS.length;
      this.rivalCar = SUPERCARS[rivalIdx];
    }
    this.playerDist = 0;
    this.rivalDist = 0;
    this.drawScene(0);
  }

  public setThrottle(active: boolean): void {
    this.throttle = active;
    if (active && this.phase === 'racing' && this.rtSec === null) {
      this.rtSec = Math.max(0.012, this.etSec);
      this.launchBurst();
    }
  }

  public setBraking(active: boolean): void {
    this.braking = active;
  }

  public upshift(): void {
    if (!this.running || this.paused || this.phase !== 'racing' || this.gear >= 6) return;
    const rpmRatio = this.rpm / this.car.redlineRpm;
    const isPerfect = rpmRatio >= 0.78 && rpmRatio <= 0.96;
    const isEarly = rpmRatio < 0.62;

    this.gear++;
    const prevRatio = GEAR_RATIOS[this.gear - 2];
    const nextRatio = GEAR_RATIOS[this.gear - 1];
    this.rpm = Math.max(1800, this.rpm * (nextRatio / prevRatio));

    audio.playShift(isPerfect);
    this.haptic(isPerfect ? ImpactStyle.Medium : ImpactStyle.Light);

    if (isPerfect) {
      this.perfectShifts++;
      this.shiftBoostTimer = 0.75;
      this.backfireTimer = 0.25;
      this.boostBar = Math.min(this.maxBoostBar * 1.12, this.boostBar + 0.45);
      this.cb.onToast(TRANSLATIONS[this.lang].perfectShift);
      this.spawnExhaustSmoke(5);
    } else if (isEarly) {
      this.cb.onToast(TRANSLATIONS[this.lang].earlyShift);
    }
    this.emitHud();
  }

  public downshift(): void {
    if (!this.running || this.paused || this.phase !== 'racing' || this.gear <= 1) return;
    const prevRatio = GEAR_RATIOS[this.gear - 1];
    this.gear--;
    const nextRatio = GEAR_RATIOS[this.gear - 1];
    this.rpm = Math.min(this.car.redlineRpm, this.rpm * (nextRatio / prevRatio));
    audio.playShift(false);
    this.emitHud();
  }

  private launchBurst(): void {
    const sweet = this.rpm >= this.car.redlineRpm * 0.55 && this.rpm <= this.car.redlineRpm * 0.86;
    this.squatPitch = -0.045;
    this.boostBar = sweet ? this.maxBoostBar * 0.65 : this.maxBoostBar * 0.35;
    this.shiftBoostTimer = sweet ? 0.65 : 0;
    this.spawnLaunchTireSmoke(14);
    this.haptic(ImpactStyle.Heavy);
    this.cb.onToast(sweet ? TRANSLATIONS[this.lang].perfectLaunch : TRANSLATIONS[this.lang].goodLaunch);
  }

  private spawnLaunchTireSmoke(count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        wx: this.playerDist - 1.5 + Math.random() * 0.6,
        yOffset: -6 - Math.random() * 10,
        vx: -2 - Math.random() * 5,
        vy: -12 - Math.random() * 25,
        r: 10 + Math.random() * 12,
        color: 'rgba(226, 232, 240, 0.52)',
        life: 0.75,
        maxLife: 0.75
      });
    }
  }

  private spawnExhaustSmoke(count: number): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        wx: this.playerDist - 2.3,
        yOffset: -12 + (Math.random() - 0.5) * 6,
        vx: -6 - Math.random() * 6,
        vy: -6 - Math.random() * 14,
        r: 7 + Math.random() * 8,
        color: this.car.smokeColor,
        life: 0.55,
        maxLife: 0.55
      });
    }
  }

  private haptic(style: ImpactStyle): void {
    Haptics.impact({ style }).catch(() => {});
  }

  private emitHud(): void {
    const kmh = Math.round(this.playerSpeedMs * 3.6);
    this.trapKmh = Math.max(this.trapKmh, kmh);
    this.maxBoostSeen = Math.max(this.maxBoostSeen, this.boostBar);
    const ratio = this.rpm / this.car.redlineRpm;
    this.cb.onHud({
      phase: this.phase,
      treeStep: this.treeStep,
      etSec: this.etSec,
      rtSec: this.rtSec,
      zeroHundredSec: this.zeroHundredSec,
      progressPct: Math.min(100, (this.playerDist / this.raceDistM) * 100),
      rivalProgressPct: Math.min(100, (this.rivalDist / this.raceDistM) * 100),
      speedKmh: kmh,
      gear: this.gear,
      rpm: Math.round(this.rpm),
      redlineRpm: this.car.redlineRpm,
      boostBar: this.boostBar,
      maxBoostBar: this.maxBoostBar,
      launchSweetSpot: ratio >= 0.55 && ratio <= 0.86
    });
  }

  private loop = (now: number): void => {
    if (!this.running || this.paused) return;
    const dt = Math.max(0.001, Math.min((now - this.lastTime) / 1000, 0.05));
    this.lastTime = now;

    this.update(dt);
    this.drawScene(now * 0.001);

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.shiftBoostTimer = Math.max(0, this.shiftBoostTimer - dt);
    this.backfireTimer = Math.max(0, this.backfireTimer - dt);
    this.squatPitch += (0 - this.squatPitch) * Math.min(1, dt * 8);

    // 1. Staging Christmas Tree Countdown
    if (this.phase === 'staging') {
      this.stageTimer += dt;
      const prevStep = this.treeStep;
      if (this.stageTimer >= 2.7) this.treeStep = 4;
      else if (this.stageTimer >= 2.0) this.treeStep = 3;
      else if (this.stageTimer >= 1.3) this.treeStep = 2;
      else if (this.stageTimer >= 0.6) this.treeStep = 1;

      if (this.treeStep !== prevStep && this.treeStep > 0) {
        audio.playTreeBeep(this.treeStep === 4);
      }

      // Free rev on transbrake
      const targetRpm = this.throttle ? this.car.redlineRpm * 0.78 + Math.sin(this.stageTimer * 38) * 180 : 900;
      this.rpm += (targetRpm - this.rpm) * Math.min(1, dt * 10);
      this.boostBar = this.throttle ? this.maxBoostBar * 0.45 : 0;

      if (this.treeStep === 4) {
        this.phase = 'racing';
        this.greenTime = 0;
        if (this.throttle) {
          this.rtSec = 0.038;
          this.launchBurst();
        }
      }
      audio.updateEngine(this.rpm / this.car.redlineRpm, this.throttle, this.boostBar);
      this.emitHud();
      return;
    }

    // 2. Active Drag Race Physics
    this.etSec += dt;
    this.greenTime += dt;

    const totalHp =
      (this.car.baseHp + this.save.tuning.turbo * 35) * (1 + this.save.tuning.ecu * 0.12);
    const gearFactor = GEAR_RATIOS[this.gear - 1];
    const slickGrip = 1 + this.save.tuning.slicks * 0.12;
    const gearboxFactor = 1 + this.save.tuning.gearbox * 0.1;

    if (this.throttle && this.rtSec !== null && !this.braking) {
      this.boostBar = Math.min(this.maxBoostBar, this.boostBar + dt * 1.65);
      // Torque bell curve around 65% RPM
      const rpmNorm = this.rpm / this.car.redlineRpm;
      const torqueCurve = rpmNorm > 0.96 ? 0.35 : 0.72 + Math.sin(Math.min(1, rpmNorm) * Math.PI) * 0.55;
      const shiftSurge = this.shiftBoostTimer > 0 ? 1.24 : 1.0;

      const accel =
        (totalHp / 210) *
        gearFactor *
        torqueCurve *
        (1 + this.boostBar * 0.22) *
        slickGrip *
        gearboxFactor *
        shiftSurge *
        3.65;

      this.playerSpeedMs += accel * dt;
      // Air drag at high speeds
      this.playerSpeedMs -= (this.playerSpeedMs * this.playerSpeedMs) * 0.00055 * dt;

      if (Math.random() < 0.35) this.spawnExhaustSmoke(1);
    } else if (this.braking) {
      this.playerSpeedMs = Math.max(0, this.playerSpeedMs - 22 * dt);
      this.boostBar = Math.max(0, this.boostBar - dt * 2.5);
    } else {
      this.playerSpeedMs = Math.max(0, this.playerSpeedMs - 3.2 * dt);
      this.boostBar = Math.max(0, this.boostBar - dt * 1.5);
    }

    // Couple RPM to wheel speed & gear ratio
    const wheelRpm = this.playerSpeedMs * gearFactor * 102;
    if (this.throttle && this.rtSec !== null) {
      this.rpm = Math.min(this.car.redlineRpm, Math.max(1600, wheelRpm + 750));
      if (this.rpm >= this.car.redlineRpm * 0.985) {
        // Rev limiter bounce
        this.rpm = this.car.redlineRpm * (0.95 + Math.random() * 0.04);
      }
    } else {
      this.rpm = Math.max(900, Math.min(this.car.redlineRpm, wheelRpm + 900));
    }

    this.playerDist += this.playerSpeedMs * dt;
    this.wheelAngle += (this.playerSpeedMs * dt) / 0.32;

    const kmh = this.playerSpeedMs * 3.6;
    if (this.zeroHundredSec === null && kmh >= 100) {
      this.zeroHundredSec = this.etSec;
    }

    // Rival AI progression (balanced side-by-side competition)
    if (!this.rivalFinished) {
      const rivalDrag = 0.00048;
      const targetWait = 0.16;
      if (this.etSec > targetWait) {
        this.rivalSpeedMs += (this.rivalAcc - this.rivalSpeedMs * this.rivalSpeedMs * rivalDrag) * dt;
        this.rivalDist += this.rivalSpeedMs * dt;
        this.rivalWheelAngle += (this.rivalSpeedMs * dt) / 0.32;
      }
      if (this.rivalDist >= this.raceDistM) {
        this.rivalFinished = true;
        this.rivalEtSec = this.etSec;
      }
    }

    // Update smoke particles
    for (const p of this.particles) {
      p.wx += p.vx * dt;
      p.yOffset += p.vy * dt;
      p.r += 14 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    audio.updateEngine(this.rpm / this.car.redlineRpm, this.throttle, this.boostBar);

    if (!this.playerFinished && this.playerDist >= this.raceDistM) {
      this.playerFinished = true;
      this.phase = 'finished';
      this.running = false;
      cancelAnimationFrame(this.rafId);
      audio.stopEngine();

      const won = !this.rivalFinished || this.etSec <= this.rivalEtSec;
      audio.playFinish(won);
      const estRivalEt = this.rivalFinished ? this.rivalEtSec : this.etSec + (this.raceDistM - this.rivalDist) / Math.max(15, this.rivalSpeedMs);
      const credits = (won ? 180 : 85) + this.perfectShifts * 25 + (this.mode === 'half' ? 60 : 0);

      this.cb.onFinish({
        won,
        etSec: this.etSec,
        rivalEtSec: estRivalEt,
        rtSec: this.rtSec ?? 0.25,
        zeroHundredSec: this.zeroHundredSec ?? this.etSec,
        trapKmh: Math.round(this.trapKmh),
        maxBar: Number(this.maxBoostSeen.toFixed(2)),
        perfectShifts: this.perfectShifts,
        creditsEarned: credits,
        mode: this.mode
      });
      return;
    }

    this.emitHud();
  }

  private drawScene(t: number): void {
    const ctx = this.ctx;
    const pxPerMeter = Math.max(18, this.width / 16);
    const camX = this.playerDist - 4.2; // keeps player car around 26% from left

    // 1. Night Industrial Sky
    const sky = ctx.createLinearGradient(0, 0, 0, this.height * 0.62);
    sky.addColorStop(0, '#040711');
    sky.addColorStop(0.6, '#0b1428');
    sky.addColorStop(1, '#18223a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, this.width, this.height);

    // Distant illuminated city tower & skyline
    const skyH = this.height * 0.44;
    ctx.fillStyle = '#070c18';
    for (let i = 0; i < 16; i++) {
      const bx = ((i * 110 - camX * 2) % (this.width + 200) + (this.width + 200)) % (this.width + 200) - 100;
      const bh = 45 + (i % 4) * 28;
      ctx.fillRect(bx, skyH - bh, 72, bh);
    }

    // Stadium Floodlight Towers
    for (let i = 0; i < 6; i++) {
      const fx = ((i * 360 - camX * 7) % (this.width + 400) + (this.width + 400)) % (this.width + 400) - 100;
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(fx, skyH - 135, 6, 135);
      ctx.fillStyle = '#fef3c7';
      ctx.shadowColor = '#fde68a';
      ctx.shadowBlur = 22;
      ctx.fillRect(fx - 14, skyH - 138, 34, 8);
      ctx.shadowBlur = 0;

      // Soft light cone
      const lg = ctx.createLinearGradient(fx, skyH - 130, fx, skyH + 140);
      lg.addColorStop(0, 'rgba(254, 243, 199, 0.14)');
      lg.addColorStop(1, 'rgba(254, 243, 199, 0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(fx - 12, skyH - 130);
      ctx.lineTo(fx + 18, skyH - 130);
      ctx.lineTo(fx + 95, skyH + 130);
      ctx.lineTo(fx - 95, skyH + 130);
      ctx.closePath();
      ctx.fill();
    }

    // Industrial Garage ("DYNO & TURBO") & Shipping Containers near start
    const garageScreenX = (6 - camX) * pxPerMeter;
    if (garageScreenX > -380 && garageScreenX < this.width + 200) {
      // Warehouse building
      ctx.fillStyle = '#141a29';
      ctx.fillRect(garageScreenX, skyH - 110, 260, 110);
      // Warm orange open bay
      const bayG = ctx.createLinearGradient(garageScreenX, skyH - 72, garageScreenX, skyH);
      bayG.addColorStop(0, '#f97316');
      bayG.addColorStop(1, '#7c2d12');
      ctx.fillStyle = bayG;
      ctx.fillRect(garageScreenX + 24, skyH - 72, 115, 72);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '900 12px sans-serif';
      ctx.fillText('DYNO & TURBO GARAGE', garageScreenX + 26, skyH - 86);
    }

    // Shipping container at 65m
    const contX = (65 - camX) * pxPerMeter;
    if (contX > -240 && contX < this.width + 100) {
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(contX, skyH - 58, 170, 58);
      ctx.strokeStyle = '#172554';
      ctx.lineWidth = 3;
      for (let rx = 12; rx < 165; rx += 16) {
        ctx.beginPath();
        ctx.moveTo(contX + rx, skyH - 56);
        ctx.lineTo(contX + rx, skyH - 2);
        ctx.stroke();
      }
    }

    // Chain-link barrier & spectators near start
    const barrierY = skyH;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, barrierY - 18, this.width, 18);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    for (const sp of this.spectators) {
      const sx = (sp.xM - camX) * pxPerMeter;
      if (sx < -20 || sx > this.width + 20) continue;
      ctx.fillStyle = sp.col;
      ctx.fillRect(sx - 5, barrierY - sp.h - 10, 10, sp.h);
      ctx.fillStyle = '#fde2c4';
      ctx.beginPath();
      ctx.arc(sx, barrierY - sp.h - 14, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Two-Lane Drag Strip Asphalt
    const roadTop = skyH;
    const roadH = this.height * 0.33;
    const roadG = ctx.createLinearGradient(0, roadTop, 0, roadTop + roadH);
    roadG.addColorStop(0, '#1e2433');
    roadG.addColorStop(0.5, '#252c3d');
    roadG.addColorStop(1, '#141923');
    ctx.fillStyle = roadG;
    ctx.fillRect(0, roadTop, this.width, roadH);

    // Rubber burnout tracks near start line
    const rubberX = (0 - camX) * pxPerMeter;
    if (rubberX > -600 && rubberX < this.width + 100) {
      ctx.fillStyle = 'rgba(10, 12, 18, 0.45)';
      ctx.fillRect(rubberX - 30, roadTop + roadH * 0.35, 360, 14);
      ctx.fillRect(rubberX - 30, roadTop + roadH * 0.74, 420, 18);
    }

    // Lane divider dashes scrolling at track speed
    const laneMidY = roadTop + roadH * 0.48;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.45)';
    const dashPeriod = 12; // meters
    const firstDash = Math.floor(camX / dashPeriod) * dashPeriod;
    for (let xm = firstDash; xm < camX + 24; xm += dashPeriod) {
      const sx = (xm - camX) * pxPerMeter;
      ctx.fillRect(sx, laneMidY - 2, 4.5 * pxPerMeter, 4);
    }

    // Distance Marker Signs (Start, 60', 330', 1/8, 1000', FINISH)
    const markers = [
      { m: 0, lbl: 'START' },
      { m: 18.3, lbl: "60'" },
      { m: 100.6, lbl: "330'" },
      { m: 201.2, lbl: '1/8' },
      { m: 304.8, lbl: "1000'" },
      { m: this.raceDistM, lbl: 'FINISH' }
    ];
    for (const mk of markers) {
      const mx = (mk.m - camX) * pxPerMeter;
      if (mx < -60 || mx > this.width + 60) continue;
      ctx.fillStyle = mk.lbl === 'FINISH' ? '#ffd166' : 'rgba(255,255,255,0.22)';
      ctx.fillRect(mx - 2, roadTop, 4, roadH);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(mx - 24, roadTop - 22, 48, 18);
      ctx.fillStyle = mk.lbl === 'FINISH' ? '#ffd166' : '#e2e8f0';
      ctx.font = '800 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(mk.lbl, mx, roadTop - 9);
    }
    ctx.textAlign = 'left';

    // Christmas Tree at Start Line (0m)
    const treeX = (1.8 - camX) * pxPerMeter;
    if (treeX > -80 && treeX < this.width + 80) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(treeX - 8, laneMidY - 78, 16, 76);
      const colors = ['#f59e0b', '#f59e0b', '#f59e0b', '#22c55e'];
      for (let i = 0; i < 4; i++) {
        const lit = (i < 3 && this.treeStep >= i + 1 && this.treeStep < 4) || (i === 3 && this.treeStep === 4);
        ctx.fillStyle = lit ? colors[i] : '#1e293b';
        if (lit) {
          ctx.shadowColor = colors[i];
          ctx.shadowBlur = 14;
        }
        ctx.beginPath();
        ctx.arc(treeX, laneMidY - 66 + i * 16, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    }

    // 3. Draw Rival Car (Upper Lane) & Player Car (Foreground Lane)
    const rivalX = (this.rivalDist - camX) * pxPerMeter;
    const rivalY = roadTop + roadH * 0.38;
    if (rivalX > -280 && rivalX < this.width + 260) {
      this.drawSideCar(rivalX, rivalY, 0.84, this.rivalCar, this.rivalWheelAngle, 0, false, false);
    }

    const playerX = (this.playerDist - camX) * pxPerMeter;
    const playerY = roadTop + roadH * 0.78;
    this.drawSideCar(
      playerX,
      playerY,
      1.0,
      this.car,
      this.wheelAngle,
      this.squatPitch,
      this.backfireTimer > 0,
      this.braking
    );

    // 4. Tire & Exhaust Smoke Particles
    for (const p of this.particles) {
      const sx = (p.wx - camX) * pxPerMeter;
      const sy = playerY + p.yOffset;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 5. Lower Dashboard Background Floor
    const dashTop = roadTop + roadH;
    ctx.fillStyle = '#070a13';
    ctx.fillRect(0, dashTop, this.width, this.height - dashTop);
    void t;
  }

  private drawSideCar(
    cx: number,
    groundY: number,
    scale: number,
    car: DragCarDef,
    wheelAng: number,
    pitch: number,
    backfire: boolean,
    braking: boolean
  ): void {
    if (!car) return;
    const ctx = this.ctx;
    const len = Math.max(150, Math.min(250, this.width * 0.38)) * scale;
    const h = len * 0.32;

    ctx.save();
    ctx.translate(cx, groundY);

    // Ground ambient shadow + subtle neon underglow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 2, len * 0.52, 9 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Forward Volumetric Headlight Beam
    const beamG = ctx.createLinearGradient(len * 0.45, -h * 0.38, len * 1.5, -h * 0.08);
    beamG.addColorStop(0, 'rgba(224, 242, 254, 0.36)');
    beamG.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = beamG;
    ctx.beginPath();
    ctx.moveTo(len * 0.45, -h * 0.46);
    ctx.lineTo(len * 1.5, -h * 0.75);
    ctx.lineTo(len * 1.5, 8);
    ctx.lineTo(len * 0.45, -h * 0.18);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.rotate(pitch);

    // Sculpted Metallic Car Profile with specular top highlight
    const paint = ctx.createLinearGradient(0, -h * 1.08, 0, -h * 0.16);
    paint.addColorStop(0, '#ffffff44');
    paint.addColorStop(0.18, car.bodyColor);
    paint.addColorStop(0.68, car.bodyColor);
    paint.addColorStop(1, '#090d16');
    ctx.fillStyle = paint;

    ctx.beginPath();
    ctx.moveTo(-len * 0.48, -h * 0.2); // rear bumper bottom
    ctx.lineTo(-len * 0.49, -h * 0.62); // rear trunk edge
    if (car.bodyStyle === 'wagon') {
      ctx.lineTo(-len * 0.43, -h * 1.05); // wagon D-pillar
      ctx.lineTo(len * 0.08, -h * 1.06);  // long wagon roof
    } else if (car.bodyStyle === 'hatch') {
      ctx.lineTo(-len * 0.41, -h * 1.03);
      ctx.lineTo(len * 0.06, -h * 1.05);
    } else {
      ctx.lineTo(-len * 0.34, -h * 0.69); // trunk deck
      ctx.lineTo(-len * 0.18, -h * 1.05); // fastback C-pillar
      ctx.lineTo(len * 0.1, -h * 1.05);   // roof
    }
    ctx.lineTo(len * 0.27, -h * 0.68);    // windshield base
    ctx.lineTo(len * 0.47, -h * 0.56);    // hood nose
    ctx.lineTo(len * 0.50, -h * 0.35);    // front grille
    ctx.lineTo(len * 0.49, -h * 0.2);     // front splitter
    ctx.closePath();
    ctx.fill();

    // Subtle crisp roof/beltline rim highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 1.6 * scale;
    ctx.beginPath();
    ctx.moveTo(-len * 0.45, -h * 0.6);
    ctx.lineTo(len * 0.46, -h * 0.53);
    ctx.stroke();

    // Front splitter & side skirt trim
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-len * 0.48, -h * 0.23, len * 0.98, 4 * scale);

    // Side Windows (Dark tinted glass + sky glare)
    ctx.fillStyle = '#090e1a';
    ctx.beginPath();
    if (car.bodyStyle === 'wagon') {
      ctx.moveTo(-len * 0.39, -h * 0.66);
      ctx.lineTo(-len * 0.37, -h * 0.97);
      ctx.lineTo(len * 0.06, -h * 0.98);
      ctx.lineTo(len * 0.22, -h * 0.66);
    } else {
      ctx.moveTo(-len * 0.26, -h * 0.66);
      ctx.lineTo(-len * 0.15, -h * 0.97);
      ctx.lineTo(len * 0.08, -h * 0.97);
      ctx.lineTo(len * 0.22, -h * 0.66);
    }
    ctx.closePath();
    ctx.fill();

    // B-Pillar & Door seam + Side Mirror
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-len * 0.03, -h * 0.98, 3.5 * scale, h * 0.33);
    ctx.fillStyle = car.bodyColor;
    ctx.fillRect(len * 0.12, -h * 0.69, 9 * scale, 6 * scale);
    ctx.strokeStyle = 'rgba(0,0,0,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-len * 0.03, -h * 0.65);
    ctx.lineTo(-len * 0.03, -h * 0.24);
    ctx.stroke();

    // GT Rear Wing on Coupe
    if (car.bodyStyle === 'coupe') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-len * 0.47, -h * 0.87, len * 0.12, 5 * scale);
      ctx.fillRect(-len * 0.43, -h * 0.85, 3, h * 0.2);
    }

    // Taillight & Headlight LEDs
    ctx.fillStyle = braking ? '#ffffff' : '#ff1e4d';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 12;
    ctx.fillRect(-len * 0.49, -h * 0.56, len * 0.065, h * 0.15);
    ctx.shadowBlur = 0;

    ctx.fillStyle = '#e0f2fe';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 12;
    ctx.fillRect(len * 0.43, -h * 0.49, len * 0.065, h * 0.12);
    ctx.shadowBlur = 0;

    // Backfire flame on shift
    if (backfire) {
      ctx.fillStyle = '#fb923c';
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.moveTo(-len * 0.49, -h * 0.26);
      ctx.lineTo(-len * 0.66, -h * 0.31);
      ctx.lineTo(-len * 0.49, -h * 0.18);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
    }

    ctx.restore();

    // Spinning Alloy Wheels (Rear & Front)
    const wheelR = h * 0.35;
    for (const wx of [-len * 0.3, len * 0.31]) {
      const wy = -wheelR + 2;
      ctx.fillStyle = '#05070c';
      ctx.beginPath();
      ctx.arc(wx, wy, wheelR + 3, 0, Math.PI * 2);
      ctx.fill();

      // Tire & Rim
      ctx.fillStyle = '#0b0f19';
      ctx.beginPath();
      ctx.arc(wx, wy, wheelR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = car.rimColor;
      ctx.lineWidth = 2.4 * scale;
      ctx.beginPath();
      ctx.arc(wx, wy, wheelR * 0.66, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating spokes
      for (let s = 0; s < 5; s++) {
        const a = wheelAng + (s * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx + Math.cos(a) * wheelR * 0.65, wy + Math.sin(a) * wheelR * 0.65);
        ctx.stroke();
      }

      // Center cap + Red Brake Caliper
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(wx - wheelR * 0.34, wy - 2, 5 * scale, 6 * scale);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(wx, wy, 3 * scale, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}
