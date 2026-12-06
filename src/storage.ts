import { Lang } from './i18n';

export interface DragCarDef {
  id: string;
  name: string;
  subtitleTr: string;
  subtitleEn: string;
  price: number;
  bodyStyle: 'wagon' | 'sedan' | 'hatch' | 'coupe';
  bodyColor: string;
  rimColor: string;
  baseHp: number;
  baseTorqueNm: number;
  maxBoostBar: number;
  redlineRpm: number;
  smokeColor: string;
}

export const SUPERCARS: DragCarDef[] = [
  {
    id: 'b5_tdi',
    name: 'Passat B5 1.9 TDI',
    subtitleTr: 'Dizel tork canavarı • Klasik siyah duman',
    subtitleEn: 'Diesel torque sleeper • Heavy soot launch',
    price: 0,
    bodyStyle: 'wagon',
    bodyColor: '#2d6a4f',
    rimColor: '#e2e8f0',
    baseHp: 210,
    baseTorqueNm: 460,
    maxBoostBar: 2.1,
    redlineRpm: 5200,
    smokeColor: 'rgba(55, 65, 81, 0.58)'
  },
  {
    id: 'e60_30d',
    name: 'E60 530d Stage 2',
    subtitleTr: '6 silindir sıralı dizel • Yüksek tork',
    subtitleEn: 'Inline-6 turbo diesel • High midrange pull',
    price: 500,
    bodyStyle: 'sedan',
    bodyColor: '#94a3b8',
    rimColor: '#f1f5f9',
    baseHp: 315,
    baseTorqueNm: 680,
    maxBoostBar: 2.5,
    redlineRpm: 5400,
    smokeColor: 'rgba(71, 85, 105, 0.55)'
  },
  {
    id: 'mk7_gti',
    name: 'Golf Mk7 R-Tune',
    subtitleTr: 'DSG hızlı vites • Hafif şasi & yüksek devir',
    subtitleEn: 'Quick-shift hatch • Lightweight & high rev',
    price: 1150,
    bodyStyle: 'hatch',
    bodyColor: '#2563eb',
    rimColor: '#fbbf24',
    baseHp: 420,
    baseTorqueNm: 540,
    maxBoostBar: 2.4,
    redlineRpm: 6800,
    smokeColor: 'rgba(203, 213, 225, 0.45)'
  },
  {
    id: 'r35_gtr',
    name: 'Apex GT-R Twin Turbo',
    subtitleTr: 'AWD launch control • 9 saniyelik 1/4 mil canavarı',
    subtitleEn: 'AWD launch monster • 9-second 1/4-mile beast',
    price: 2400,
    bodyStyle: 'coupe',
    bodyColor: '#dc2626',
    rimColor: '#334155',
    baseHp: 680,
    baseTorqueNm: 820,
    maxBoostBar: 2.9,
    redlineRpm: 7200,
    smokeColor: 'rgba(226, 232, 240, 0.48)'
  }
];

export interface TuningDef {
  id: 'turbo' | 'ecu' | 'gearbox' | 'slicks';
  nameTr: string;
  nameEn: string;
  descTr: string;
  descEn: string;
  maxLevel: number;
  baseCost: number;
  emoji: string;
}

export const TUNING_DEFS: TuningDef[] = [
  { id: 'turbo', nameTr: 'Hibrit Büyük Turbo', nameEn: 'Hybrid Big Turbo', descTr: '+0.25 BAR Boost & +35 HP', descEn: '+0.25 BAR Boost & +35 HP', maxLevel: 6, baseCost: 120, emoji: '🐌' },
  { id: 'ecu', nameTr: 'Stage ECU & Enjektör', nameEn: 'Stage ECU Remap', descTr: 'Motor gücü & tork +%12', descEn: 'Engine HP & Torque +12%', maxLevel: 6, baseCost: 110, emoji: '💻' },
  { id: 'gearbox', nameTr: 'Kısa Oranlı Şanzıman', nameEn: 'Close-Ratio Gearbox', descTr: 'Vites tepkisi & ivme +%10', descEn: 'Faster shift & pull +10%', maxLevel: 6, baseCost: 100, emoji: '⚙️' },
  { id: 'slicks', nameTr: 'Drag Slick Lastikler', nameEn: 'Drag Slick Tires', descTr: 'Kalkış tutuşu & 0-100 +%12', descEn: 'Launch traction & 0-100 +12%', maxLevel: 6, baseCost: 90, emoji: '🛞' }
];

export interface SeasonTier {
  id: string;
  xpReq: number;
  rewardCredits: number;
  titleTr: string;
  titleEn: string;
}

export const SEASON_TIERS: SeasonTier[] = [
  { id: 'r1', xpReq: 400, rewardCredits: 250, titleTr: 'Kademe 1: Gece Pisti', titleEn: 'Tier 1: Night Strip' },
  { id: 'r2', xpReq: 1200, rewardCredits: 500, titleTr: 'Kademe 2: Dizel Savaşı', titleEn: 'Tier 2: Diesel Battle' },
  { id: 'r3', xpReq: 3000, rewardCredits: 900, titleTr: 'Kademe 3: 2.8 BAR Kulübü', titleEn: 'Tier 3: 2.8 BAR Club' },
  { id: 'r4', xpReq: 6000, rewardCredits: 1600, titleTr: 'Kademe 4: 9 Saniye Efsanesi', titleEn: 'Tier 4: 9-Second Legend' }
];

export interface SaveData {
  lang: Lang;
  muted: boolean;
  driverName: string;
  bestEtSec: number; // 0 means no run yet
  bestZeroHundred: number;
  credits: number;
  seasonXp: number;
  claimedTiers: string[];
  unlockedCars: string[];
  equippedCar: string;
  tuning: Record<TuningDef['id'], number>;
  totalRaces: number;
  vipAdFree: boolean;
  localLeaderboard: { name: string; etSec: number; trapKmh: number; car: string }[];
}

const KEY = 'apex_drag_dyno_save_v1';

const DEFAULT_LB = [
  { name: 'DynoKing_PL', etSec: 9.482, trapKmh: 248, car: 'Apex GT-R Twin Turbo' },
  { name: 'DieselMafia_TR', etSec: 10.640, trapKmh: 218, car: 'E60 530d Stage 2' },
  { name: 'TurboPassat', etSec: 11.425, trapKmh: 202, car: 'Passat B5 1.9 TDI' },
  { name: 'StreetTuner', etSec: 12.890, trapKmh: 184, car: 'Passat B5 1.9 TDI' }
];

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<SaveData>;
      return {
        lang: p.lang === 'en' ? 'en' : 'tr',
        muted: Boolean(p.muted),
        driverName: p.driverName || 'Dyno Pilot',
        bestEtSec: p.bestEtSec || 0,
        bestZeroHundred: p.bestZeroHundred || 0,
        credits: p.credits ?? 250,
        seasonXp: p.seasonXp || 0,
        claimedTiers: p.claimedTiers || [],
        unlockedCars: p.unlockedCars?.length ? p.unlockedCars : ['b5_tdi'],
        equippedCar: p.equippedCar || 'b5_tdi',
        tuning: {
          turbo: p.tuning?.turbo || 0,
          ecu: p.tuning?.ecu || 0,
          gearbox: p.tuning?.gearbox || 0,
          slicks: p.tuning?.slicks || 0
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
    driverName: 'Dyno Pilot',
    bestEtSec: 0,
    bestZeroHundred: 0,
    credits: 250,
    seasonXp: 0,
    claimedTiers: [],
    unlockedCars: ['b5_tdi'],
    equippedCar: 'b5_tdi',
    tuning: { turbo: 0, ecu: 0, gearbox: 0, slicks: 0 },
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
