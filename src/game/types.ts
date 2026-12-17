export type GamePhase = 'title' | 'playing' | 'paused' | 'shop' | 'waveComplete';

export type PaintStyleId = 'orange' | 'mint' | 'berry' | 'gold';

export interface PaintStyle {
  id: PaintStyleId;
  name: string;
  bodyColor: string;
  accentColor: string;
  bladeColor: string;
  cost: number;
}

export interface UpgradeLevels {
  bladeWidth: number; // 1..5
  engine: number; // 1..5
  tires: number; // 1..5
  spreader: number; // 1..5
}

export interface UpgradeDef {
  key: keyof UpgradeLevels;
  name: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costMultiplier: number;
}

export interface SaveData {
  coins: number;
  totalSnowCleared: number;
  bestCombo: number;
  wave: number;
  upgrades: UpgradeLevels;
  selectedPaint: PaintStyleId;
  unlockedPaints: PaintStyleId[];
  muted: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  coins: number;
  wave: number;
  clearedPercent: number;
  snowRemaining: number;
  snowTotal: number;
  speedKmh: number;
  isDrifting: boolean;
  driftMultiplier: number;
  driftBankCoins: number;
  driftCharge: number; // 0..1
  boostActive: boolean;
  cabinsCleared: number;
  cabinsTotal: number;
  recentBanner: { text: string; subtext?: string; id: number } | null;
  bestCombo: number;
  canAffordAnyUpgrade: boolean;
}

export const PAINT_STYLES: PaintStyle[] = [
  {
    id: 'orange',
    name: 'Rescue Tangerine',
    bodyColor: '#ea580c',
    accentColor: '#fbbf24',
    bladeColor: '#f59e0b',
    cost: 0,
  },
  {
    id: 'mint',
    name: 'Alpine Mint',
    bodyColor: '#0d9488',
    accentColor: '#fef08a',
    bladeColor: '#e2e8f0',
    cost: 180,
  },
  {
    id: 'berry',
    name: 'Winter Berry',
    bodyColor: '#be123c',
    accentColor: '#fde047',
    bladeColor: '#cbd5e1',
    cost: 320,
  },
  {
    id: 'gold',
    name: 'Summit Gold',
    bodyColor: '#d97706',
    accentColor: '#fffbeb',
    bladeColor: '#334155',
    cost: 500,
  },
];

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'bladeWidth',
    name: 'Wide V-Plow Blade',
    description: 'Visibly widens your steel plow to clear wider swaths of snow per pass.',
    maxLevel: 5,
    baseCost: 85,
    costMultiplier: 1.75,
  },
  {
    key: 'engine',
    name: 'Twin-Turbo V8',
    description: 'Boosts top speed, deep-snow torque, and drift exit turbo surge.',
    maxLevel: 5,
    baseCost: 95,
    costMultiplier: 1.8,
  },
  {
    key: 'tires',
    name: 'Chained Drift Tires',
    description: 'Crisper cornering, faster drift multiplier buildup, and ice control.',
    maxLevel: 5,
    baseCost: 80,
    costMultiplier: 1.75,
  },
  {
    key: 'spreader',
    name: 'Heated Salt Spreader',
    description: 'Melts a trailing path behind your rig and increases Snow Buck payouts.',
    maxLevel: 5,
    baseCost: 110,
    costMultiplier: 1.85,
  },
];

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  if (currentLevel >= def.maxLevel) return Infinity;
  return Math.round(def.baseCost * Math.pow(def.costMultiplier, currentLevel - 1) / 5) * 5;
}

export const DEFAULT_SAVE: SaveData = {
  coins: 0,
  totalSnowCleared: 0,
  bestCombo: 1,
  wave: 1,
  upgrades: {
    bladeWidth: 1,
    engine: 1,
    tires: 1,
    spreader: 1,
  },
  selectedPaint: 'orange',
  unlockedPaints: ['orange'],
  muted: false,
};

const SAVE_KEY = 'flurry_drift_save_v1';

export function loadSaveData(): SaveData {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      upgrades: {
        ...DEFAULT_SAVE.upgrades,
        ...(parsed.upgrades ?? {}),
      },
      unlockedPaints: Array.isArray(parsed.unlockedPaints) && parsed.unlockedPaints.length > 0
        ? parsed.unlockedPaints
        : ['orange'],
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}
