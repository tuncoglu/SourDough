/**
 * The bread page's one question: with these ingredients in this kitchen, how
 * long after mixing until the dough is ready to shape?
 *
 * Everything is typed in grams and °C. The starter is described once, as what
 * goes in the jar, because a stiff or runny starter changes the water and flour
 * in the dough. No React, storage or network.
 */
import type { UnitSystem, WaterHardness } from '../models/types';
import { DEFAULT_FLOUR_LABEL, type FlourRow } from './breadPlan';
import { findFlour } from './flourSearch';
import { roundToHalfHour } from './lazyMethod';
import { BUTTER_WATER, LAZY_STARTER_TEMP_C, runLazyLoaf, type LazyLoafInput } from './lazyPlan';

export type StarterCondition = 'fridge' | 'active';

export interface ReadyForm {
  flours: FlourRow[];
  waterGrams: string;
  /** °C; null means the same as the room. */
  waterTempC: number | null;
  /** What the starter is made of. Set once, whatever flour the loaf uses. */
  jar: { flourLabel: string; flourGrams: string; waterGrams: string };
  /** Starter that goes in this dough. */
  starterGrams: string;
  condition: StarterCondition;
  saltGrams: string;
  oilGrams: string;
  butterGrams: string;
}

export const DEFAULT_READY_FORM: ReadyForm = {
  flours: [{ key: 'flour_0', label: DEFAULT_FLOUR_LABEL, grams: '500' }],
  waterGrams: '350',
  waterTempC: null,
  jar: { flourLabel: DEFAULT_FLOUR_LABEL, flourGrams: '100', waterGrams: '100' },
  starterGrams: '100',
  condition: 'fridge',
  saltGrams: '10',
  oilGrams: '0',
  butterGrams: '0',
};

/** Used until the person says how warm their kitchen is. */
export const ASSUMED_ROOM_C = 22;

/** What each "what is driving this" line is compared with. */
export const REFERENCE = { roomC: 22, starterPct: 20, saltPct: 2, hydrationPct: 70, flourLabel: DEFAULT_FLOUR_LABEL } as const;

/** How far either side of the estimate to say the dough may be ready. A judgement, not a measurement. */
export const LIKELY_SPREAD = 0.25;

/** Past this the estimate is a sign that something is very cold or very small, not a time to plan by. */
export const LONG_RISE_HOURS = 24;

export type DriverKey = 'room' | 'water' | 'starterAmount' | 'starterCold' | 'flour' | 'salt' | 'hydration';

export interface Driver {
  key: DriverKey;
  /** Hours this adds (+) or takes off (−) against the reference, to the half hour. Never 0. */
  hours: number;
}

export interface ReadyTotals {
  flourGrams: number;
  /** All the flour by type, the starter's included, most first. */
  flours: { label: string; grams: number }[];
  waterGrams: number;
  waterFromStarter: number;
  waterFromButter: number;
  flourFromStarter: number;
  hydrationPct: number;
  saltPct: number;
  doughGrams: number;
}

export interface ReadyResult {
  /** Mixing to ready to shape, to the half hour. */
  hours: number;
  likely: { from: number; to: number };
  /** From shaping to ready to bake, on the counter. */
  proofHours: number;
  /** The dough's temperature straight after mixing. */
  doughTempC: number;
  drivers: Driver[];
}

export type Missing = 'flour' | 'water' | 'starter' | 'jar';

export interface ReadyOutcome {
  result: ReadyResult | null;
  /** Null while the flour, water or starter is missing. */
  totals: ReadyTotals | null;
  missing: Missing | null;
  /** Set when the dough is too hot for the yeast, so there is no time to give. */
  stalledAtC: number | null;
}

/** Grams as typed; empty or half-typed counts as none. */
export const grams = (s: string): number => {
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Water as a percentage of flour in the jar, or null when it has no flour. */
export function jarHydration(jar: ReadyForm['jar']): number | null {
  const f = grams(jar.flourGrams);
  const w = grams(jar.waterGrams);
  return f > 0 && w > 0 ? (w / f) * 100 : null;
}

export function readyTime(form: ReadyForm, env: { roomTempC: number; hardness: WaterHardness; unitSystem?: UnitSystem }): ReadyOutcome {
  const none = (missing: Missing): ReadyOutcome => ({ result: null, totals: null, missing, stalledAtC: null });
  const rows = form.flours.map((r) => ({ flour: findFlour(r.label), grams: grams(r.grams) })).filter((r) => r.grams > 0);
  const bowlFlour = rows.reduce((s, r) => s + r.grams, 0);
  const water = grams(form.waterGrams);
  const starter = grams(form.starterGrams);
  const starterHydration = jarHydration(form.jar);
  if (!(bowlFlour > 0)) return none('flour');
  if (!(water > 0)) return none('water');
  if (!(starter > 0)) return none('starter');
  if (starterHydration === null) return none('jar');

  const { roomTempC } = env;
  const salt = grams(form.saltGrams);
  const oil = grams(form.oilGrams);
  const butter = grams(form.butterGrams);
  const flourFromStarter = starter / (1 + starterHydration / 100);
  const waterFromStarter = starter - flourFromStarter;
  const waterFromButter = butter * BUTTER_WATER;
  const totalFlour = bowlFlour + flourFromStarter;
  const totalWater = water + waterFromStarter + waterFromButter;

  const byLabel = new Map<string, number>();
  const jarLabel = findFlour(form.jar.flourLabel).label;
  for (const r of rows) byLabel.set(r.flour.label, (byLabel.get(r.flour.label) ?? 0) + r.grams);
  byLabel.set(jarLabel, (byLabel.get(jarLabel) ?? 0) + flourFromStarter);

  const totals: ReadyTotals = {
    flourGrams: totalFlour,
    flours: [...byLabel].map(([label, g]) => ({ label, grams: g })).sort((a, b) => b.grams - a.grams),
    waterGrams: totalWater,
    waterFromStarter,
    waterFromButter,
    flourFromStarter,
    hydrationPct: (totalWater / totalFlour) * 100,
    saltPct: (salt / totalFlour) * 100,
    doughGrams: bowlFlour + water + starter + salt + oil + butter,
  };

  const input: LazyLoafInput = {
    flourGrams: bowlFlour,
    waterPct: (water / bowlFlour) * 100,
    starterPct: (starter / bowlFlour) * 100,
    saltPct: totals.saltPct,
    starterHydration,
    roomTempC,
    waterTempC: form.waterTempC ?? roomTempC,
    starterTempC: form.condition === 'active' ? roomTempC : LAZY_STARTER_TEMP_C,
    flours: rows,
    starterFlourBlend: [{ label: jarLabel, share: 100 }],
    oilGrams: oil,
    butterGrams: butter,
  };
  const run = (over: Partial<LazyLoafInput> = {}) => runLazyLoaf({ ...input, ...over }, env.hardness, env.unitSystem);
  const { estimate, stalledAtC } = run();
  if (!estimate) return { result: null, totals, missing: null, stalledAtC };

  // One thing at a time put back to the reference: the difference is what that one thing does.
  const plain = findFlour(REFERENCE.flourLabel);
  const plainWater = (totalFlour * REFERENCE.hydrationPct) / 100 - waterFromStarter - waterFromButter;
  const without: Array<[DriverKey, Partial<LazyLoafInput> | null]> = [
    [
      'room',
      {
        roomTempC: REFERENCE.roomC,
        // Whatever sits in the kitchen is as warm as the kitchen; cold water and fridge starter stay cold.
        waterTempC: form.waterTempC ?? REFERENCE.roomC,
        starterTempC: form.condition === 'active' ? REFERENCE.roomC : LAZY_STARTER_TEMP_C,
      },
    ],
    ['water', form.waterTempC === null ? null : { waterTempC: roomTempC }],
    ['starterCold', form.condition === 'active' ? null : { starterTempC: roomTempC }],
    ['starterAmount', { starterPct: REFERENCE.starterPct }],
    ['flour', { flours: [{ flour: plain, grams: bowlFlour }], starterFlourBlend: [{ label: plain.label, share: 100 }] }],
    ['salt', { saltPct: REFERENCE.saltPct }],
    ['hydration', plainWater > 0 ? { waterPct: (plainWater / bowlFlour) * 100 } : null],
  ];
  const drivers: Driver[] = [];
  for (const [key, over] of without) {
    if (!over) continue;
    const other = run(over).estimate;
    if (!other) continue;
    const hours = Math.round((estimate.exactHours - other.exactHours) * 2) / 2;
    if (hours !== 0) drivers.push({ key, hours });
  }
  drivers.sort((a, b) => Math.abs(b.hours) - Math.abs(a.hours));

  const hours = estimate.bulkHours;
  return {
    result: {
      hours,
      likely: { from: roundToHalfHour(hours * (1 - LIKELY_SPREAD)), to: roundToHalfHour(hours * (1 + LIKELY_SPREAD)) },
      proofHours: estimate.proofHours,
      doughTempC: estimate.results.fdt,
      drivers,
    },
    totals,
    missing: null,
    stalledAtC: null,
  };
}
