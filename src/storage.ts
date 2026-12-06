import { Lang } from './i18n';

export interface SupercarDef {
  id: string;
  name: string;
  price: number;
  bodyColor: string;
  accentColor: string;
  maxSpeedKmh: number;
  accelMult: number;
  handlingMult: number;
  nitroMult: number;
  emoji: string;
}

export const SUPERCARS: SupercarDef[] = [
  {
    id: 'viper',
    name: 'Viper GT-R',
    price: 0,
    bodyColor: '#ef233c',
    accentColor: '#ffd166',
    maxSpeedKmh: 285,
    accelMult: 1.0,
    handlingMult: 1.0,
    nitroMult: 1.0,
    emoji: '🏎️'
  },
  {
    id: 'phantom',
    name: 'Phantom EV-X',
    price: 450,
    bodyColor: '#00bbf9',
    accentColor: '#00f5d4',
    maxSpeedKmh: 315,
    accelMult: 1.15,
    handlingMult: 1.12,
    nitroMult: 1.1,
    emoji: '⚡'
  },
  {
    id: 'hyperion',
    name: 'Apex Hyperion',
    price: 1100,
    bodyColor: '#9b5de5',
    accentColor: '#f15bb5',
    maxSpeedKmh: 345,
    accelMult: 1.24,
    handlingMult: 1.2,
    nitroMult: 1.25,
    emoji: '🚀'
  },
  {
    id: 'solaris',
    name: 'Solaris V12',
    price: 2200,
    bodyColor: '#fbbf24',
    accentColor: '#ffffff',
    maxSpeedKmh: 380,
    accelMult: 1.35,
    handlingMult: 1.28,
    nitroMult: 1.4,
    emoji: '👑'
  }
];

export interface TuningDef {
  id: 'engine' | 'turbo' | 'nitro' | 'handling';
  nameTr: string;
  nameEn: string;
  descTr: string;
  descEn: string;
  maxLevel: number;
  baseCost: number;
  emoji: string;
}

export const TUNING_DEFS: TuningDef[] = [
  { id: 'engine', nameTr: 'V12 Motor', nameEn: 'Engine Block', descTr: 'Maksimum hız +12 km/s', descEn: 'Top Speed +12 km/h', maxLevel: 6, baseCost: 120, emoji: '⚙️' },
  { id: 'turbo', nameTr: 'Çift Turbo', nameEn: 'Twin Turbo', descTr: 'Hızlanma gücü +%10', descEn: 'Acceleration +10%', maxLevel: 6, baseCost: 110, emoji: '💨' },
  { id: 'nitro', nameTr: 'Nitro Enjeksiyonu', nameEn: 'Nitro Tank', descTr: 'Nitro süresi & gücü +%14', descEn: 'Nitro capacity +14%', maxLevel: 6, baseCost: 100, emoji: '🔥' },
  { id: 'handling', nameTr: 'Aero Süspansiyon', nameEn: 'Aero Grip', descTr: 'Viraj & şerit hakimiyeti +%12', descEn: 'Cornering grip +12%', maxLevel: 6, baseCost: 90, emoji: '🛞' }
];

export interface SeasonTier {
  id: string;
  xpReq: number;
  rewardCredits: number;
  titleTr: string;
  titleEn: string;
}

export const SEASON_TIERS: SeasonTier[] = [
  { id: 'r1', xpReq: 1500, rewardCredits: 250, titleTr: 'Kademe 1: Gece Sürüşü', titleEn: 'Tier 1: Night Run' },
  { id: 'r2', xpReq: 5000, rewardCredits: 500, titleTr: 'Kademe 2: Neon Drift', titleEn: 'Tier 2: Neon Drift' },
  { id: 'r3', xpReq: 12000, rewardCredits: 900, titleTr: 'Kademe 3: Süpersonik', titleEn: 'Tier 3: Supersonic' },
  { id: 'r4', xpReq: 25000, rewardCredits: 1600, titleTr: 'Kademe 4: Apex Şampiyonu', titleEn: 'Tier 4: Apex Champion' }
];

export interface SaveData {
  lang: Lang;
  muted: boolean;
  driverName: string;
  bestScore: number;
  bestSpeed: number;
  credits: number;
  seasonXp: number;
  claimedTiers: string[];
  unlockedCars: string[];
  equippedCar: string;
  tuning: Record<TuningDef['id'], number>;
  totalRaces: number;
  vipAdFree: boolean;
  localLeaderboard: { name: string; score: number; speed: number; date: string }[];
}

const KEY = 'apex_velocity_save_v1';

const DEFAULT_LB = [
  { name: 'DriftKing_TR', score: 32400, speed: 368, date: '2026-12-06' },
  { name: 'NeonGhost', score: 21800, speed: 341, date: '2026-12-06' },
  { name: 'ApexPilot', score: 13500, speed: 312, date: '2026-12-05' },
  { name: 'TurboX', score: 6800, speed: 285, date: '2026-12-05' }
];

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SaveData>;
      return {
        lang: p.lang === 'en' ? 'en' : 'tr',
        muted: Boolean(p.muted),
        driverName: p.driverName || 'Apex Pilot',
        bestScore: p.bestScore || 0,
        bestSpeed: p.bestSpeed || 0,
        credits: p.credits ?? 200,
        seasonXp: p.seasonXp || 0,
        claimedTiers: p.claimedTiers || [],
        unlockedCars: p.unlockedCars?.length ? p.unlockedCars : ['viper'],
        equippedCar: p.equippedCar || 'viper',
        tuning: {
          engine: p.tuning?.engine || 0,
          turbo: p.tuning?.turbo || 0,
          nitro: p.tuning?.nitro || 0,
          handling: p.tuning?.handling || 0
        },
        totalRaces: p.totalRaces || 0,
        vipAdFree: Boolean(p.vipAdFree),
        localLeaderboard: p.localLeaderboard?.length ? p.localLeaderboard : [...DEFAULT_LB]
      };
    }
  } catch {
    // ignore
  }
  const browserLang: Lang = navigator.language?.toLowerCase().startsWith('tr') ? 'tr' : 'en';
  return {
    lang: browserLang,
    muted: false,
    driverName: 'Apex Pilot',
    bestScore: 0,
    bestSpeed: 0,
    credits: 200,
    seasonXp: 0,
    claimedTiers: [],
    unlockedCars: ['viper'],
    equippedCar: 'viper',
    tuning: { engine: 0, turbo: 0, nitro: 0, handling: 0 },
    totalRaces: 0,
    vipAdFree: false,
    localLeaderboard: [...DEFAULT_LB]
  };
}

export function persistSave(d: SaveData): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // ignore
  }
}
