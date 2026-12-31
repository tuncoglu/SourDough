/**
 * Lazy sourdough: the numbers behind the bread page, as pure functions.
 *
 * Shared by the page (bread.tsx) and the Ask the baker Cloudflare Function
 * (functions/api/assist.ts), so the page and the assistant can never disagree
 * about a rise time or a weight. No React or React Native imports: the
 * Function bundles this file directly.
 */
import { runAllCalculations } from './calculations';
import { buildBlendFromRows, buildFlourTypeLabel, getBlendProtein } from './blendUtils';
import { findFlour } from './flourSearch';
import { LAZY_BAKE, lazyProofHours, type LazyStep, type LazyVessel } from './lazyMethod';
import {
  DEFAULT_SETTINGS,
  type CalculationResults,
  type FlourEntry,
  type UnitSystem,
  type WaterHardness,
} from '../models/types';

/** The lazy method takes the starter straight from the fridge. */
export const LAZY_STARTER_TEMP_C = 4;

// ── estimateLazyLoaf ────────────────────────────────────────────────────

export interface LazyLoafInput {
  flourGrams: number;       // > 0
  waterPct: number;         // > 0, % of flour
  starterPct: number;       // > 0, % of flour
  saltPct: number;          // >= 0, % of all flour incl. starter's (engine convention)
  starterHydration: number; // > 0, default 100
  roomTempC: number;
  flourTempC?: number;      // default = roomTempC
  waterTempC?: number;      // default = roomTempC
  starterTempC?: number;    // default 4 (straight from the fridge)
  /** The bowl flour. Default: the app's default flour. */
  flour?: FlourEntry;
  /** A blend of bowl flours (weights in grams, summing to flourGrams). Wins over `flour`. */
  flours?: { flour: FlourEntry; grams: number }[];
  /**
   * How lively the starter is, as effective hours since its last feed (see
   * `computeStarterStatus`). Undefined = assume full strength.
   */
  starterHoursSinceFed?: number;
  /** The flours the starter is fed with, as shares of its flour. Default: generic bread flour. */
  starterFlourBlend?: { label: string; share: number }[];
  /** Oil in the dough (g). Counts in the dough's weight; no effect on the time was found to put a number on. */
  oilGrams?: number;
  /** Butter in the dough (g). Its water counts towards the hydration, the rest as fat. */
  butterGrams?: number;
}

/** Typical unsalted butter: about 82 % fat (the EU minimum is 80 %) and 16 % water. */
export const BUTTER_WATER = 0.16;

export interface LazyLoafEstimate {
  bulkHours: number;   // rise, from the engine, to the half hour
  exactHours: number;  // the same before rounding, for comparing two doughs
  proofHours: number;  // lazyProofHours(bulkHours)
  waterGrams: number;
  starterGrams: number;
  saltGrams: number;
  doughGrams: number;
  results: CalculationResults; // full engine output, for saving
}

const finite = (n: number | undefined): n is number => typeof n === 'number' && Number.isFinite(n);

/** The rise estimate, or why there is none: a dough too hot to ferment is not the same as bad input. */
export interface LazyLoafOutcome {
  estimate: LazyLoafEstimate | null;
  /** The dough temperature (°C) when it is too hot for the yeast (see STALL_TEMP_BREAD), else null. */
  stalledAtC: number | null;
}

/**
 * Weights and the rise estimate for one lazy loaf.
 * Returns null when the input is invalid, the engine throws, or the dough is too hot to ferment
 * (use `runLazyLoaf` to tell the last case apart).
 */
export function estimateLazyLoaf(
  input: LazyLoafInput,
  hardness: WaterHardness,
  unitSystem: UnitSystem = 'metric',
): LazyLoafEstimate | null {
  return runLazyLoaf(input, hardness, unitSystem).estimate;
}

/** Like `estimateLazyLoaf`, but says when the reason there is no estimate is that the dough is too hot. */
export function runLazyLoaf(
  input: LazyLoafInput,
  hardness: WaterHardness,
  unitSystem: UnitSystem = 'metric',
): LazyLoafOutcome {
  const none: LazyLoafOutcome = { estimate: null, stalledAtC: null };
  const { flourGrams, waterPct, starterPct, saltPct, starterHydration, roomTempC } = input;
  const flourTempC = input.flourTempC ?? roomTempC;
  const waterTempC = input.waterTempC ?? roomTempC;
  const starterTempC = input.starterTempC ?? LAZY_STARTER_TEMP_C;
  if (!(flourGrams > 0) || !(waterPct > 0) || !(starterPct > 0) || !(starterHydration > 0)) return none;
  const oilGrams = input.oilGrams ?? 0;
  const butterGrams = input.butterGrams ?? 0;
  if (![saltPct, oilGrams, butterGrams].every((n) => finite(n) && n >= 0)) return none;
  if (input.starterHoursSinceFed !== undefined && !(finite(input.starterHoursSinceFed) && input.starterHoursSinceFed >= 0)) return none;
  if (![flourGrams, waterPct, starterPct, starterHydration, roomTempC, flourTempC, waterTempC, starterTempC].every(finite)) return none;

  const flour = input.flour ?? findFlour(DEFAULT_SETTINGS.defaultFlourType);
  const blend = buildBlendFromRows(input.flours?.length ? input.flours : [{ flour, grams: flourGrams }]);
  const waterGrams = (flourGrams * waterPct) / 100;
  const butterWater = butterGrams * BUTTER_WATER;
  const fatGrams = oilGrams + butterGrams - butterWater;
  const starterGrams = (flourGrams * starterPct) / 100;
  const starterFlour = starterGrams * (100 / (100 + starterHydration));
  const totalFlour = flourGrams + starterFlour;

  let results: CalculationResults;
  try {
    results = runAllCalculations(
      {
        flourWeight: flourGrams,
        flourType: blend.length === 1 ? blend[0].label : buildFlourTypeLabel(blend),
        flourProtein: blend.length === 1 ? blend[0].protein : getBlendProtein(blend),
        flourProductNo: blend[0].productNumber,
        flourBlend: blend,
        hydration: ((waterGrams + butterWater + starterGrams - starterFlour) / totalFlour) * 100,
        addedWaterGrams: waterGrams + butterWater,
        starterWeight: starterGrams,
        starterHydration,
        saltPct,
        oilPct: (fatGrams / totalFlour) * 100,
        ambientTemp: roomTempC,
        flourTemp: flourTempC,
        waterTemp: waterTempC,
        starterTemp: starterTempC,
        starterHoursSinceFed: input.starterHoursSinceFed,
        starterFlourBlend: input.starterFlourBlend,
      },
      hardness,
      [],
      unitSystem,
    );
  } catch {
    return none;
  }

  if (results.staticFermentStalled) return { estimate: null, stalledAtC: Math.max(results.fdt, roomTempC) };
  const bulkHours = results.staticFermentHours;
  if (!finite(bulkHours)) return none;
  const ing = results.ingredients;
  return {
    estimate: {
      bulkHours,
      exactHours: results.staticFermentExactHours ?? bulkHours,
      proofHours: lazyProofHours(bulkHours),
      waterGrams: ing.addedWater - butterWater,
      starterGrams: ing.starterTotal,
      saltGrams: ing.salt,
      doughGrams: ing.bowlFlour + ing.addedWater + ing.starterTotal + ing.salt + ing.oil,
      results,
    },
    stalledAtC: null,
  };
}

// ── planLazyBake ────────────────────────────────────────────────────────

export type ProofMode = 'counter' | 'fridge';

export interface LazyPlanInput {
  readyAt: Date;          // when the loaf should be cool and ready to slice
  bulkHours: number;      // from estimateLazyLoaf
  proofMode: ProofMode;
  fridgeHours?: number;   // fridge only; default 12; clamped to [8, 16]
  vessel: LazyVessel;
  /**
   * Feed the starter first so it is at its peak at the mix. `leadHours` is the
   * time from the feed to the peak (see `starterTimeToPeakHours`), which
   * depends on the kitchen and the size of the feed; `windowHours` is the
   * stretch after the feed in which it is still at its peak. Left out, the
   * starter comes straight from the fridge and there is no feed step.
   */
  feed?: { leadHours: number; windowHours?: { from: number; to: number } };
}

export interface LazyPlanStep { key: LazyStep['key']; at: Date; }
export interface LazyPlan {
  mixAt: Date;
  /** When to feed the starter (only when the plan has a feed step). */
  feedAt?: Date;
  /** The stretch of time in which mixing keeps the starter at its peak. */
  mixWindow?: { from: Date; to: Date };
  steps: LazyPlanStep[];
  totalHours: number;
}

/** Fixed step durations, in minutes. Preheating overlaps the proof. */
export const LAZY_PLAN_MINUTES = { mix: 5, shape: 2, cool: 60 } as const;
export const FRIDGE_HOURS = { default: 12, min: 8, max: 16 } as const;

const MIN = 60_000;
const HOUR = 3_600_000;

export function clampFridgeHours(hours: number | undefined): number {
  const h = finite(hours) ? hours : FRIDGE_HOURS.default;
  return Math.min(FRIDGE_HOURS.max, Math.max(FRIDGE_HOURS.min, h));
}

/**
 * Work backwards from when the loaf should be ready to when to mix.
 * All arithmetic is on absolute time, so a DST change in between moves the
 * wall-clock times, not the durations.
 */
export function planLazyBake(input: LazyPlanInput): LazyPlan {
  const ready = input.readyAt.getTime();
  const proofHours = input.proofMode === 'fridge'
    ? clampFridgeHours(input.fridgeHours)
    : lazyProofHours(input.bulkHours);

  const coolAt = ready - LAZY_PLAN_MINUTES.cool * MIN;
  const bakeAt = coolAt - LAZY_BAKE[input.vessel].totalMinutes * MIN;
  const proofAt = bakeAt - proofHours * HOUR;
  const shapeAt = proofAt - LAZY_PLAN_MINUTES.shape * MIN;
  const riseAt = shapeAt - input.bulkHours * HOUR;
  const mixAt = riseAt - LAZY_PLAN_MINUTES.mix * MIN;

  const steps: LazyPlanStep[] = [
    { key: 'mix', at: new Date(mixAt) },
    { key: 'rise', at: new Date(riseAt) },
    { key: 'shape', at: new Date(shapeAt) },
    { key: 'proof', at: new Date(proofAt) },
    { key: 'bake', at: new Date(bakeAt) },
    { key: 'cool', at: new Date(coolAt) },
  ];
  const plan: LazyPlan = { mixAt: new Date(mixAt), steps, totalHours: (ready - mixAt) / HOUR };

  const lead = input.feed?.leadHours;
  if (input.feed && finite(lead) && lead > 0) {
    const feedAt = mixAt - lead * HOUR;
    plan.feedAt = new Date(feedAt);
    plan.steps = [{ key: 'feed', at: new Date(feedAt) }, ...steps];
    plan.totalHours = (ready - feedAt) / HOUR;
    const w = input.feed.windowHours;
    if (w && finite(w.from) && finite(w.to) && w.to >= w.from) {
      plan.mixWindow = { from: new Date(feedAt + w.from * HOUR), to: new Date(feedAt + w.to * HOUR) };
    }
  }
  return plan;
}
