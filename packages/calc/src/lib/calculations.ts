/**
 * Core sourdough calculations.
 * Originally ported from the retired Python optimizer.
 */
import {
  RecipeInputs,
  IngredientResults,
  CalculationResults,
  WaterHardness,
  FlourBlendEntry,
  RecipePreset,
  UnitSystem,
} from '../models/types';
import { getTempZone } from '../models/types';
import { findFlour } from './flourSearch';
import { mergeBlendWithStarter, resolveFermentFactor } from './blendUtils';
import { formatTemp } from './unitConversion';

/** Format a temperature difference (delta) in the display unit system. */
function formatTempDiff(celsius: number, unitSystem: UnitSystem): string {
  if (unitSystem === 'imperial') {
    return `${(celsius * 9 / 5).toFixed(1)}°F`;
  }
  return `${celsius.toFixed(1)}°C`;
}

// ── Physical Constants ──────────────────────────────────────────────────

/** Baseline fermentation temperature (°C) — the "standard kitchen" reference. */
const BASE_FERMENTATION_TEMP = 26.0;

/** Baseline fermentation duration (hours) at reference temp with reference
 *  inoculation (20%), hydration (70%), and white flour. */
const BASE_FERMENTATION_HOURS = 4.0;

/** Minimum feasible fermentation time (hours) regardless of conditions. */
const MIN_FERMENTATION_HOURS = 2.0;

/** Temperature at which the rate curve equals 1 (°C). */
export const T_BASE = 26.0;

/** Proof time ≈ 60% of bulk fermentation duration.
 *  Heuristic — the shaped loaf typically proofs faster than bulk because
 *  the dough is warmer and more active after folds. Practice ranges widely:
 *  0.25× (Forkish-style short proof) to 1.0× (Tartine-style long proof). */
export const PROOF_FRACTION = 0.6;

// ── Shared Rate Modifiers ───────────────────────────────────────────────

/**
 * Vitality factor for starter age. Triangular heuristic model:
 * 0h=0.85 → peak 1.0 at 6h → 0.7 at 24h → floor 0.65 after 24h.
 */
export function computeVitalityFactor(starterHoursSinceFed?: number): number {
  if (starterHoursSinceFed === undefined) return 1.0;
  if (starterHoursSinceFed <= 6) return 0.85 + (0.15 / 6) * starterHoursSinceFed;
  if (starterHoursSinceFed <= 24) return 1.0 - (0.3 / 18) * (starterHoursSinceFed - 6);
  return 0.65;
}

/** Salt level (% of all the flour) the 4 h baseline is stated for. */
export const BASE_SALT_PCT = 2.0;

/** Share of gas production lost per (salt %)². See computeSaltRate. */
const SALT_LOSS = 0.021;

/**
 * Rate multiplier for salt, relative to a normal 2 % dough.
 *
 * Fitted to gas volumes measured in wheat dough (Carcea et al. 2020, Foods 9(7):952): 2 to 4 % less
 * gas at 1.5 % salt and 16 to 22 % less at 3 %, against no salt. That was baker's yeast over 3 h; no
 * such figures were found for sourdough. Another study (Belz et al. 2017) found a larger drop (-29 %
 * at 1.72 % of the flour, -56 % at 2.87 %). This is all the gas made; salt also helps dough keep its
 * gas, so the effect on the rise is probably smaller. See research/fermentation/bread_rise_model.md.
 */
export function computeSaltRate(saltPct: number = BASE_SALT_PCT): number {
  const gas = (s: number) => Math.max(0.1, 1 - SALT_LOSS * s * s);
  return gas(Math.max(0, saltPct)) / gas(BASE_SALT_PCT);
}

/**
 * Inoculation rate multiplier relative to the 20% baseline.
 *
 * Uses a blended power model: √(inoc/20) at 20%+ (the classic heuristic),
 * trending toward LINEAR scaling (inoc/20) below 10% — a pure sqrt model
 * severely under-predicts lean doughs (it would give ~9.5h for an 8%
 * Franco Manca-style dough that empirically takes 16–18h; linear scaling
 * gives ~16h). Blended smoothly in the 10–20% band.
 */
export function computeInocRate(inoculationPct: number): number {
  // Clamp to 1% minimum so a 0 or near-0 starter yields a very slow but
  // finite estimate (~80h at baseline) instead of dividing toward infinity.
  const pct = Math.max(inoculationPct, 1);
  const exponent = pct >= 20 ? 0.5 : pct <= 10 ? 1.0 : 1.0 - (0.5 * (pct - 10)) / 10;
  return Math.pow(pct / 20.0, exponent);
}

/**
 * Growth of the two sourdough organisms against temperature, as measured and fitted by Gänzle,
 * Ehmann & Hammes 1998 (Appl. Environ. Microbiol. 64:2616, Table 2, model 1a):
 * a · x^b · e^(-c·x), with x = tMax - T, and no growth at or above tMax. Growth in broth, not rise.
 * The yeast's 35.9 is the paper's model 1b estimate; model 1a itself used 36, which hardly differs.
 */
interface GrowthCurve { tMax: number; b: number; c: number }
/** Candida milleri LTH H198, the sourdough yeast. */
const YEAST: GrowthCurve = { tMax: 35.9, b: 3.0, c: 0.34 };
/** Lactobacillus sanfranciscensis LTH2581, the sourdough bacterium (it makes gas too). */
const LACTIC: GrowthCurve = { tMax: 41.0, b: 2.0, c: 0.22 };

function growth({ tMax, b, c }: GrowthCurve, temp: number): number {
  const x = tMax - temp;
  return x <= 0 ? 0 : Math.pow(x, b) * Math.exp(-c * x);
}

/** Dough temperature (°C) at which the rise is fastest: the top of tempRateMultiplier. */
export const MAX_EFFECTIVE_TEMP_BREAD = 28.6;

/**
 * Hottest dough (°C) a time is given for. The yeast curve ends at 35.9 °C; past it only the
 * bacterium's is left, and the hours it gives are not credible. Not proof that no dough rises there.
 */
export const STALL_TEMP_BREAD = 35;

/**
 * Hottest mix (°C) that still gets a time in a cooler room, because it soon cools. A judgement:
 * past this some of the yeast may be dying, and no figure for how much was found.
 */
export const MAX_MIX_TEMP_BREAD = 45;

/**
 * Rate multiplier relative to 26 °C: the mean of the measured yeast and lactic curves.
 *
 * Measured growth is used as a stand-in for the speed of the rise, and the plain mean of the two is
 * a judgement: a starter whose yeast is Saccharomyces copes better with heat than C. milleri. Above
 * 28.6 °C it falls instead of climbing. From about 36 °C only the bacterium's curve is left: that
 * part is only used while a hot mix cools down (see STALL_TEMP_BREAD).
 */
export function tempRateMultiplier(temp: number): number {
  return (growth(YEAST, temp) / growth(YEAST, T_BASE) + growth(LACTIC, temp) / growth(LACTIC, T_BASE)) / 2;
}

/**
 * Hours for a 1 kg dough to close 63 % of the gap to the room's temperature.
 *
 * Worked out, not measured: about 2.8 J/g·°C, 0.06 m² of surface, 8 W/m²·°C to still air and
 * 0.5 W/m·°C inside the dough give 1.9 to 2 h. A heavier dough is slower by the cube root of its
 * weight (volume over surface).
 */
export const WARMING_HOURS_1KG = 2.0;
export const warmingHours = (doughGrams: number): number =>
  WARMING_HOURS_1KG * Math.cbrt(Math.max(doughGrams, 100) / 1000);

/**
 * How long until the dough has done `workHours` (hours of rise at 26 °C), starting at `startC` and
 * drifting to `roomC`. Infinity if the mix is hotter than MAX_MIX_TEMP_BREAD, or if the room keeps or
 * takes the dough above STALL_TEMP_BREAD before it is done. A hot mix in a cooler room cools and rises.
 */
export function hoursToRise(workHours: number, startC: number, roomC: number = startC, doughGrams: number = 1000): number {
  if (startC > MAX_MIX_TEMP_BREAD) return Infinity;
  const hotRoom = roomC > STALL_TEMP_BREAD;
  const tau = warmingHours(doughGrams);
  const step = 0.05;
  let left = workHours;
  let hours = 0;
  // After six time constants the dough is at room temperature, and the rest is a division.
  while (hours < 6 * tau) {
    const temp = roomC + (startC - roomC) * Math.exp(-(hours + step / 2) / tau);
    if (hotRoom && temp > STALL_TEMP_BREAD) return Infinity;
    const rate = tempRateMultiplier(temp);
    if (rate * step >= left) return hours + left / rate;
    left -= rate * step;
    hours += step;
  }
  return hotRoom ? Infinity : hours + left / tempRateMultiplier(roomC);
}

// Flour ferment factors, blend utilities, and protein calculation
// are now in ../lib/blendUtils.ts — re-exported here for backward compat.
export {
  getFlourFermentFactor,
  getBlendFermentFactor,
  getBlendProtein,
  mergeBlendWithStarter,
} from './blendUtils';

// ── FDT Calculation ────────────────────────────────────────────────────
/**
 * Calculate Final Dough Temperature (FDT).
 *
 * When ingredient weights are provided, computes a mass- and heat-capacity-
 * weighted average. Specific heats (J/g·°C) are engineering estimates:
 * moist flour ≈ 1.8, water ≈ 4.18, starter ≈ 3.0.
 *
 * Pre-ferment flour and water contribute to dough temperature too — they
 * sit at ambient temp before mixing, so their terms use ambientTemp.
 *
 * Without weights, falls back to a simple arithmetic average for backward
 * compatibility.
 */
export function calculateFDT(
  flourTemp: number,
  waterTemp: number,
  ambientTemp: number,
  starterTemp: number,
  flourWeight?: number,
  waterWeight?: number,
  starterWeight?: number,
  prefermentFlour?: number,
  prefermentWater?: number,
): number {
  const pfFlour = prefermentFlour ?? 0;
  const pfWater = prefermentWater ?? 0;
  if (
    flourWeight !== undefined &&
    waterWeight !== undefined &&
    starterWeight !== undefined &&
    flourWeight + waterWeight + starterWeight + pfFlour + pfWater > 0
  ) {
    // Specific heats (J/g·°C)
    const CP_FLOUR = 1.8;
    const CP_WATER = 4.18;
    const CP_STARTER = 3.0;

    const numerator =
      flourWeight * CP_FLOUR * flourTemp +
      waterWeight * CP_WATER * waterTemp +
      starterWeight * CP_STARTER * starterTemp +
      pfFlour * CP_FLOUR * ambientTemp +
      pfWater * CP_WATER * ambientTemp;
    const denominator =
      flourWeight * CP_FLOUR +
      waterWeight * CP_WATER +
      starterWeight * CP_STARTER +
      pfFlour * CP_FLOUR +
      pfWater * CP_WATER;

    return numerator / denominator;
  }

  // Fallback: simple arithmetic average
  return (flourTemp + waterTemp + ambientTemp + starterTemp) / 4.0;
}

// ── Ingredient Calculator ──────────────────────────────────────────────
/**
 * Compute exact gram weights. Hydration and salt percentages apply to the
 * TRUE total flour (fresh flour + flour contributed by the starter).
 *
 * Pre-ferment (poolish or biga) is decomposed identically to starter:
 * its flour is subtracted from the bowl flour, its water from the added water.
 * Oil is added after and included in total dough weight.
 *
 * When `addedWaterGrams` is provided, it is used as the bowl water and
 * hydration % is derived from it. Otherwise, hydrationPct is used directly.
 */
export function calculateIngredients(
  freshFlour: number,
  hydrationPct: number,
  starterWeight: number,
  saltPct: number,
  starterHydration: number,
  oilPct?: number,
  preferment?: { type: 'poolish' | 'biga'; flourPct: number; hydration: number },
  addedWaterGrams?: number,
): IngredientResults {
  // Split starter into flour and water components
  const starterFlourPct = 100.0 / (100.0 + starterHydration);
  const starterWaterPct = starterHydration / (100.0 + starterHydration);
  const starterFlour = starterWeight * starterFlourPct;
  const starterWater = starterWeight * starterWaterPct;

  // True total flour = what's in the bowl + what's in the starter
  const totalFlour = freshFlour + starterFlour;

  // ═══ Pre-ferment decomposition (same logic as starter) ═══
  let prefermentFlour = 0;
  let prefermentWater = 0;
  let prefermentTotal = 0;
  if (preferment && preferment.flourPct > 0) {
    // Guard against pct > 100 which would make bowlFlour negative
    const effectivePct = Math.min(preferment.flourPct, 100);
    prefermentFlour = totalFlour * (effectivePct / 100);
    prefermentWater = prefermentFlour * (preferment.hydration / 100);
    prefermentTotal = prefermentFlour + prefermentWater;
  }

  // Bowl flour: fresh flour minus what's in the pre-ferment
  const bowlFlour = Math.max(0, freshFlour - prefermentFlour);

  // When water grams are provided directly, derive hydration from them.
  // Otherwise use the hydrationPct parameter (backward compat / tests).
  let waterTotal: number;
  let addedWater: number;
  let effectiveHydrationPct: number;
  if (addedWaterGrams !== undefined) {
    addedWater = addedWaterGrams;
    waterTotal = addedWater + starterWater + prefermentWater;
    effectiveHydrationPct = totalFlour > 0 ? (waterTotal / totalFlour) * 100 : hydrationPct;
  } else {
    waterTotal = (hydrationPct / 100.0) * totalFlour;
    addedWater = Math.max(0, waterTotal - starterWater - prefermentWater);
    effectiveHydrationPct = hydrationPct;
  }
  const salt = (saltPct / 100.0) * totalFlour;

  // ═══ Oil ═══
  const oil = (oilPct ?? 0) > 0 ? ((oilPct ?? 0) / 100.0) * totalFlour : 0;

  const totalDough = bowlFlour + addedWater + starterWeight + salt + oil + prefermentTotal;
  const starterPctDisplay = (starterWeight / totalFlour) * 100.0;

  return {
    freshFlour: round1(freshFlour),
    bowlFlour: round1(bowlFlour),
    flourFromStarter: round1(starterFlour),
    totalFlour: round1(totalFlour),
    addedWater: round1(addedWater),
    waterFromStarter: round1(starterWater),
    totalWater: round1(waterTotal),
    starterTotal: round1(starterWeight),
    salt: round1(salt),
    oil: round1(oil),
    totalDoughWeight: round1(totalDough),
    hydrationPct: effectiveHydrationPct,
    starterPct: round1(starterPctDisplay),
    prefermentFlour: round1(prefermentFlour),
    prefermentWater: round1(prefermentWater),
    prefermentTotal: round1(prefermentTotal),
  };
}

// ── Static Fermentation Estimate ───────────────────────────────────────
export function estimateFermentation(
  fdt: number,
  inoculationPct: number = 20.0,
  hydrationPct: number = 70.0,
  flour: string | FlourBlendEntry[] = 'Generic: Bread Flour',
  starterHoursSinceFed?: number,
  dough: { saltPct?: number; roomTempC?: number; grams?: number } = {},
  unitSystem: UnitSystem = 'metric',
): { hours: number; exactHours: number; note: string; stalled?: boolean } {
  // Inoculation factor: more starter = faster. Blended power model —
  // linear below 10% inoculation so lean doughs (e.g. 8% Franco Manca)
  // get realistic 16–18h estimates instead of the sqrt model's ~9.5h.
  const inocRate = computeInocRate(inoculationPct);
  // Hydration factor: wetter dough = faster (rate ∝ (hyd% / 70)^0.6)
  // Reference: Hammelman "Bread", Gisslen 9th ed.
  const hydRate = Math.pow(hydrationPct / 70.0, 0.6);
  // Flour factor: wholemeal/rye/spelt ferment faster than white
  const flourFactor = resolveFermentFactor(flour);

  const vitalityFactor = computeVitalityFactor(starterHoursSinceFed);
  const saltRate = computeSaltRate(dough.saltPct);
  const baseHours = BASE_FERMENTATION_HOURS / (inocRate * hydRate * flourFactor * vitalityFactor * saltRate);

  // Follow the dough's temperature as it drifts from its mixing temperature to the room's.
  // Without a room temperature it is held at the mixing temperature.
  const roomTempC = dough.roomTempC ?? fdt;
  const risen = hoursToRise(baseHours, fdt, roomTempC, dough.grams);

  // Too hot to give a time that can be trusted.
  if (risen === Infinity) {
    return {
      hours: Infinity,
      exactHours: Infinity,
      note: `Dough at ${formatTemp(Math.max(fdt, roomTempC), unitSystem, 1)} is too hot to give a time: sourdough yeast hardly works above about ${formatTemp(STALL_TEMP_BREAD, unitSystem, 0)}. Use cooler water or a cooler room.`,
      stalled: true,
    };
  }

  const exactHours = Math.max(risen, MIN_FERMENTATION_HOURS / Math.max(inocRate, 0.5));
  const hoursRounded = Math.round(exactHours * 2) / 2;

  // Build note
  const delta = fdt - BASE_FERMENTATION_TEMP;
  let inocNote = '';
  if (inoculationPct > 30) {
    inocNote = ` ${inoculationPct.toFixed(0)}% inoculation speeds things up.`;
  } else if (inoculationPct < 12) {
    inocNote = ` ${inoculationPct.toFixed(0)}% inoculation slows things down.`;
  }

  let note: string;
  if (delta < -3) {
    note = `Dough is ${formatTempDiff(Math.abs(delta), unitSystem)} below baseline — significantly extending fermentation.${inocNote}`;
  } else if (delta < 0) {
    note = `Dough is ${formatTempDiff(Math.abs(delta), unitSystem)} below baseline — slightly extending fermentation.${inocNote}`;
  } else if (fdt > MAX_EFFECTIVE_TEMP_BREAD) {
    note = `Dough is ${formatTempDiff(delta, unitSystem)} above baseline — past the temperature where it rises fastest, so extra heat slows it.${inocNote}`;
  } else if (delta > 0) {
    note = `Dough is ${formatTempDiff(delta, unitSystem)} above baseline — slightly shortening fermentation.${inocNote}`;
  } else {
    note = 'At baseline temperature.' + inocNote;
  }

  return { hours: hoursRounded, exactHours, note };
}

// ── Fermentation Advice ────────────────────────────────────────────────
export function fermentAdvice(
  fdt: number,
  inoculationPct: number = 20.0,
  hydrationPct: number = 70.0,
  estimatedHours?: number,
  flour: string | FlourBlendEntry[] = 'Generic: Bread Flour',
  saltPct: number = BASE_SALT_PCT,
  unitSystem: UnitSystem = 'metric',
): string[] {
  const advice: string[] = [];
  const effectiveHours = estimatedHours;

  // Speed assessment
  if (effectiveHours !== undefined) {
    if (effectiveHours <= 3) {
      advice.push(`⚡ FAST ferment ahead — ~${effectiveHours.toFixed(1)}h to completion.`);
      advice.push('   → Don\'t walk away! Check at 2h and every 30 min after.');
    } else if (effectiveHours <= 5) {
      advice.push(`🏃 Steady-quick ferment — ~${effectiveHours.toFixed(1)}h to completion.`);
      advice.push('   → Check at the 3h mark, then every 45 min.');
    } else if (effectiveHours <= 7) {
      advice.push(`🚶 Steady ferment — ~${effectiveHours.toFixed(1)}h to completion.`);
      advice.push('   → Check around 4-5h and go by look and feel.');
    } else {
      advice.push(`🐢 Long, slow ferment — ~${effectiveHours.toFixed(1)}h to completion.`);
      advice.push('   → Great for flavour. Check at 6h, then hourly.');
    }
  }

  // What's driving the speed?
  const drivers: string[] = [];

  if (inoculationPct >= 40) {
    drivers.push(`high inoculation (${inoculationPct.toFixed(0)}% — you used a LOT of starter)`);
  } else if (inoculationPct >= 25) {
    drivers.push(`elevated inoculation (${inoculationPct.toFixed(0)}%)`);
  } else if (inoculationPct <= 10) {
    drivers.push(`low inoculation (${inoculationPct.toFixed(0)}% — lean starter, longer ferment)`);
  }

  if (hydrationPct >= 80) {
    drivers.push(`high hydration (${hydrationPct.toFixed(0)}% — wet dough moves faster)`);
  } else if (hydrationPct <= 60) {
    drivers.push(`low hydration (${hydrationPct.toFixed(0)}% — stiff dough moves slower)`);
  }

  // Flour type driver
  const isBlend = Array.isArray(flour);
  const flourFactor = resolveFermentFactor(flour);
  if (isBlend && (flour as FlourBlendEntry[]).length > 1) {
    // For blends, describe the overall weighted effect
    if (flourFactor >= 1.4) {
      drivers.push(`flour blend (weighted rate ${flourFactor.toFixed(2)}× — very active)`);
    } else if (flourFactor >= 1.15) {
      drivers.push(`flour blend (weighted rate ${flourFactor.toFixed(2)}× — elevated activity)`);
    } else if (flourFactor <= 0.8) {
      drivers.push(`flour blend (weighted rate ${flourFactor.toFixed(2)}× — slow ferment)`);
    }
  } else {
    // Single flour (guard against an empty blend array — resolveFermentFactor
    // would return 1.0 for it, but flour[0] must not be accessed blindly)
    const flourLabel = typeof flour === 'string' ? flour : (flour[0]?.label ?? 'Generic: Bread Flour');
    const flourData = findFlour(flourLabel);
    if (flourFactor >= 1.4) {
      drivers.push(`${flourData.category.toLowerCase()} flour (high enzyme/mineral content — rapid ferment)`);
    } else if (flourFactor >= 1.15) {
      drivers.push(`${flourData.category.toLowerCase()} flour (elevated enzyme activity — faster than white)`);
    } else if (flourFactor <= 0.8) {
      drivers.push(`gluten-free flour (no gluten matrix — different fermentation dynamic)`);
    }
  }

  if (fdt > 32) {
    drivers.push(`very hot dough (${formatTemp(fdt, unitSystem)} — it rises fastest near ${formatTemp(MAX_EFFECTIVE_TEMP_BREAD, unitSystem, 0)} and slows above)`);
  } else if (fdt > 27) {
    drivers.push(`warm dough (${formatTemp(fdt, unitSystem)})`);
  } else if (fdt < 20) {
    drivers.push(`cold dough (${formatTemp(fdt, unitSystem)})`);
  }

  if (saltPct >= 2.5) {
    drivers.push(`high salt (${saltPct.toFixed(1)}% — salt slows the yeast)`);
  }

  if (drivers.length > 0) {
    advice.push('   ⚙  What\'s driving this: ' + drivers.join('; ') + '.');
  }

  // Practical tips
  if (inoculationPct >= 40 && effectiveHours && effectiveHours <= 4) {
    advice.push('   💡 With this much starter, consider reducing to 20-30% next time for more flavour development and a more manageable schedule.');
  } else if (inoculationPct <= 10 && effectiveHours && effectiveHours >= 8) {
    advice.push('   💡 With so little starter, consider upping to 20% if you want a faster turnaround.');
  }
  if (fdt < 21 && inoculationPct < 30) {
    advice.push('   💡 Your dough starts cool. The estimate lets it drift to room temperature over the first few hours; warmer water shortens the rise.');
  }
  if (fdt > STALL_TEMP_BREAD) {
    advice.push(`   🔥 Too hot: sourdough yeast hardly works above about ${formatTemp(STALL_TEMP_BREAD, unitSystem, 0)}. Cool the water or the room.`);
  } else if (fdt > 32) {
    advice.push(`   🔥 Above about ${formatTemp(MAX_EFFECTIVE_TEMP_BREAD, unitSystem, 0)} the rise slows down again, and no time is given for a dough that stays above ${formatTemp(STALL_TEMP_BREAD, unitSystem, 0)}. The estimate slows accordingly, but a dough this hot will struggle. Cool the water next time.`);
  }
  return advice;
}

// ── Water Hardness Advice ──────────────────────────────────────────────
/** Advice only. Hardness does not change the rise time: no measured effect was found, and baking guides disagree on its direction. */
export function waterHardnessAdvice(hardness: WaterHardness): string[] {
  const tips: string[] = [];
  const { mgL, classification, note } = hardness;

  if (mgL <= 100) {
    tips.push(`🧪 Your water is ${classification} (${mgL} mg/L CaCO₃).`);
    tips.push('   → Soft water produces extensible, slack dough — good for high-hydration breads.');
    tips.push('   → May lack minerals for yeast health. If your starter is sluggish, try adding a pinch (≈0.02% of flour weight) of MgSO₄ (Epsom salt).');
  } else if (mgL <= 200) {
    tips.push(`🧪 Your water is ${classification} (${mgL} mg/L CaCO₃).`);
    tips.push('   → Ideal range for most sourdough — good gluten development and yeast activity.');
  } else if (mgL <= 300) {
    tips.push(`🧪 Your water is ${classification} (${mgL} mg/L CaCO₃).`);
    tips.push('   → Hard water tightens gluten. Good for lower hydration doughs.');
  } else {
    tips.push(`🧪 Your water is ${classification} (${mgL} mg/L CaCO₃).`);
    tips.push('   → Very hard water tightens gluten and its carbonate content buffers acid — the pH drop is slower, so taste rather than timing the tang.');
    tips.push('   → If dough feels too tight, increase hydration by 2–3%.');
  }
  tips.push(`   → Source geology: ${note}.`);

  return tips;
}

// ── Full Calculation Pipeline ──────────────────────────────────────────
export function runAllCalculations(
  inputs: RecipeInputs,
  hardness: WaterHardness,
  warnings: string[] = [],
  unitSystem: UnitSystem = 'metric',
): CalculationResults {
  const ingredients = calculateIngredients(
    inputs.flourWeight,
    inputs.hydration,
    inputs.starterWeight,
    inputs.saltPct,
    inputs.starterHydration,
    inputs.oilPct,
    inputs.preferment,
    inputs.addedWaterGrams,
  );

  const fdt = calculateFDT(
    inputs.flourTemp,
    inputs.waterTemp,
    inputs.ambientTemp,
    inputs.starterTemp,
    ingredients.bowlFlour,
    ingredients.addedWater,
    inputs.starterWeight,
    ingredients.prefermentFlour,
    ingredients.prefermentWater,
  );

  // Build fresh flour blend (synthesize from legacy scalar if needed)
  const freshBlend: FlourBlendEntry[] =
    inputs.flourBlend && inputs.flourBlend.length > 0
      ? inputs.flourBlend
      : [
          {
            label: inputs.flourType,
            protein: inputs.flourProtein,
            productNumber: inputs.flourProductNo,
            category: findFlour(inputs.flourType).category,
            percentage: 100,
          },
        ];

  // Merge starter flour into the total blend for accurate fermentation factor
  const totalBlend = mergeBlendWithStarter(
    freshBlend,
    inputs.starterFlourType,
    inputs.flourWeight,
    ingredients.flourFromStarter,
    inputs.starterFlourBlend,
  );

  const staticFerment = estimateFermentation(
    fdt,
    ingredients.starterPct,
    inputs.hydration,
    totalBlend,
    inputs.starterHoursSinceFed,
    { saltPct: inputs.saltPct, roomTempC: inputs.ambientTemp, grams: ingredients.totalDoughWeight },
    unitSystem,
  );

  const fa = fermentAdvice(
    fdt,
    ingredients.starterPct,
    inputs.hydration,
    undefined, // no hours given: the speed lines need an estimate, and none was ever passed on this path
    totalBlend,
    inputs.saltPct,
    unitSystem,
  );

  const ha = waterHardnessAdvice(hardness);
  const tempZone = getTempZone(fdt);

  return {
    fdt: round1(fdt),
    tempZone,
    ingredients,
    staticFermentHours: staticFerment.hours,
    staticFermentExactHours: staticFerment.exactHours,
    staticFermentNote: staticFerment.note,
    staticFermentStalled: staticFerment.stalled === true,
    // Always null: there is no dynamic model any more. Recipes saved by older versions may still
    // carry one, which the saved-recipe screens read (see DynamicFermentation in models/types).
    dynamicFerment: null,
    fermentAdvice: fa,
    waterHardnessAdvice: ha,
    warnings,
    hardness,
  };
}

// ── Process Time ───────────────────────────────────────────────────────

/**
 * Compute total process time (hours) for a recipe preset: autolyse,
 * folds × fold interval, bench rest, shaping (5 min), bulk ferment,
 * proof (PROOF_FRACTION × fermentHours), scoring (1 min), and bake.
 *
 * Single source of truth for process duration. Without a preset, falls
 * back to bulk ferment + proof only.
 */
export function computeProcessHours(
  fermentHours: number,
  preset: RecipePreset | null | undefined,
  proofHoursOverride?: number,
): number {
  const proof = proofHoursOverride ?? fermentHours * PROOF_FRACTION;
  if (!preset) return fermentHours + proof;
  const { process, bake } = preset;
  const autolyse = process.autolyseMinutes / 60;
  const folds = process.folds * (process.foldIntervalMinutes / 60);
  const benchRest = process.benchRestMinutes / 60;
  const shaping = 5 / 60;
  const scoring = 1 / 60;
  const bakeTime = bake.bakeTimeMinutes / 60;
  return autolyse + folds + benchRest + shaping + fermentHours + proof + scoring + bakeTime;
}

// ── Helpers ────────────────────────────────────────────────────────────
function round1(n: number): number {
  return Math.round(n * 10) / 10;
}
