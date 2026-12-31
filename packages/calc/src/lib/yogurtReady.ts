/**
 * "How long until the yogurt is set?", as one pure function.
 *
 * Set means about pH 4.6, where the milk protein gels. The evidence for every
 * figure here, and its limits, is in research/fermentation/yogurt_set_time.md.
 */

/** Kept warm (Bulgarian, Greek, skyr…) or left at room temperature (filmjölk, viili…). */
export type Culture = 'warm' | 'room';
/** A spoonful of the last batch, or a dried sachet. */
export type StarterFrom = 'batch' | 'sachet';

/** A batch the person timed themselves: the best guide to their own starter and oven. */
export interface TimedBatch {
  hours: string;
  /** Null means the culture's usual temperature. */
  tempC: number | null;
  gramsPerLitre: string;
}

export interface YogurtForm {
  culture: Culture;
  /** Null means the culture's usual temperature. */
  tempC: Record<Culture, number | null>;
  milkLitres: string;
  from: StarterFrom;
  /** Null until typed: the usual amount for the milk. */
  starterGrams: string | null;
  /** How much longer to leave it after it has set, for a sourer yogurt. */
  extraHours: string;
  last: Record<Culture, TimedBatch>;
}

/** The dose every baseline is stated at, and what the page fills in. */
export const USUAL_GRAMS_PER_LITRE = 30;
export const NO_BATCH: TimedBatch = { hours: '', tempC: null, gramsPerLitre: String(USUAL_GRAMS_PER_LITRE) };

export const DEFAULT_YOGURT_FORM: YogurtForm = {
  culture: 'warm',
  tempC: { warm: null, room: null },
  milkLitres: '2',
  from: 'batch',
  starterGrams: null,
  extraHours: '',
  last: { warm: NO_BATCH, room: NO_BATCH },
};

interface CultureModel {
  usualC: number;
  /** Outside these there is no figure to trust. */
  minC: number;
  maxC: number;
  /** Being hotter than this is not counted as faster. */
  fastestC: number;
  /** Hours to set at `usualC`, with the usual dose. */
  hours: Record<StarterFrom, number>;
  /** The likely range, as shares of the estimate. */
  likely: Record<StarterFrom, readonly [number, number]>;
}

export const CULTURES: Record<Culture, CultureModel> = {
  // A sachet: 10 h, likely 8 to 12, is what the supplier says at 40 to 44 °C.
  warm: { usualC: 42, minC: 30, maxC: 46, fastestC: 44, hours: { batch: 5, sachet: 10 }, likely: { batch: [0.75, 1.5], sachet: [0.8, 1.2] } },
  // About a day, likely between half a day and two: the supplier's 8 to 48 h, by culture.
  room: { usualC: 22, minC: 15, maxC: 30, fastestC: 30, hours: { batch: 24, sachet: 24 }, likely: { batch: [0.5, 2], sachet: [0.5, 2] } },
};

/** How many times longer it takes to set 10 °C cooler, fitted to timed warm batches from 36 to 44 °C. Not a growth rate. */
const SLOWER_PER_10C = 1.85;
/** Each doubling of the starter saves this share of the time. */
const SAVED_PER_DOUBLING = 0.1;
/** Outside this dose, in grams per litre, the nearer end is used and `doseLimit` says so. */
const DOSE_RANGE = [5, 100] as const;
/** Coolest temperature with timed warm batches behind it. */
export const TIMED_DOWN_TO_C = 36;
/** A timed batch this far from the estimate is a typing slip, or not the moment it set. */
const SCALE_RANGE = [0.4, 3] as const;
/** Producers throw away a batch this long past its expected time. */
const LATE_HOURS = 2;
/** The most extra time counted. */
export const MAX_EXTRA_HOURS = 48;

const num = (s: string): number => {
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
};

/** The starter in grams, as the page shows it: typed, or the usual amount for the milk. */
export const starterFor = (form: YogurtForm): string =>
  form.starterGrams ?? (num(form.milkLitres) > 0 ? String(Math.round(num(form.milkLitres) * USUAL_GRAMS_PER_LITRE)) : '');

/** Hours to set before anything is known about this person's starter. */
function standardHours(culture: Culture, from: StarterFrom, tempC: number, gramsPerLitre: number): number {
  const m = CULTURES[culture];
  const temp = SLOWER_PER_10C ** ((m.usualC - Math.min(tempC, m.fastestC)) / 10);
  // A sachet's strength is set by its maker, so its weight says nothing.
  const dose = Math.min(DOSE_RANGE[1], Math.max(DOSE_RANGE[0], gramsPerLitre));
  const starter = from === 'sachet' ? 1 : 1 - SAVED_PER_DOUBLING * Math.log2(dose / USUAL_GRAMS_PER_LITRE);
  return m.hours[from] * temp * starter;
}

const inRange = (culture: Culture, c: number) => c >= CULTURES[culture].minC && c <= CULTURES[culture].maxC;

/** The person's own pace against the standard one, or why their timed batch cannot be used. */
export function ownPace(culture: Culture, b: TimedBatch): { scale: number } | 'none' | 'unusable' {
  const hours = num(b.hours);
  if (hours <= 0) return 'none';
  const tempC = b.tempC ?? CULTURES[culture].usualC;
  const dose = num(b.gramsPerLitre);
  if (dose <= 0 || !inRange(culture, tempC)) return 'unusable';
  const scale = hours / standardHours(culture, 'batch', tempC, dose);
  return scale >= SCALE_RANGE[0] && scale <= SCALE_RANGE[1] ? { scale } : 'unusable';
}

export interface YogurtResult {
  /** Hours from mixing until it sets. */
  hours: number;
  likely: { from: number; to: number };
  /** Hours in all, with the extra time for sourness. */
  takeOutHours: number;
  extraHours: number;
  /** Not set by now: throw it away. */
  giveUpHours: number;
  /** Based on the person's own timed batch. */
  own: boolean;
  /** Outside the temperatures of the timed batches, or a room-temperature culture. */
  rough: boolean;
}

export interface YogurtOutcome {
  tempC: number;
  gramsPerLitre: number | null;
  /** The dose used instead, when the real one is outside what can be estimated. */
  doseLimit: number | null;
  result: YogurtResult | null;
  missing: 'milk' | 'starter' | null;
  outside: 'cold' | 'hot' | null;
}

export function yogurtReady(form: YogurtForm): YogurtOutcome {
  const { culture, from } = form;
  const m = CULTURES[culture];
  const tempC = form.tempC[culture] ?? m.usualC;
  const litres = num(form.milkLitres);
  const grams = num(starterFor(form));
  const missing = from === 'sachet' ? null : litres <= 0 ? 'milk' : grams <= 0 ? 'starter' : null;
  const gramsPerLitre = from === 'batch' && !missing ? grams / litres : null;
  const doseLimit = gramsPerLitre === null ? null : gramsPerLitre < DOSE_RANGE[0] ? DOSE_RANGE[0] : gramsPerLitre > DOSE_RANGE[1] ? DOSE_RANGE[1] : null;
  const outside = tempC < m.minC ? 'cold' : tempC > m.maxC ? 'hot' : null;
  if (missing || outside) return { tempC, gramsPerLitre, doseLimit, result: null, missing, outside };

  const pace = from === 'batch' ? ownPace(culture, form.last[culture]) : 'none';
  const own = typeof pace === 'object';
  const hours = standardHours(culture, from, tempC, gramsPerLitre ?? USUAL_GRAMS_PER_LITRE) * (own ? pace.scale : 1);
  const [low, high] = own ? [0.8, 1.2] : m.likely[from];
  const likely = { from: hours * low, to: hours * high };
  const extraHours = Math.min(MAX_EXTRA_HOURS, Math.max(0, num(form.extraHours)));
  // A person's own time is an expected time like a culture maker's. Without one, allow for a slow starter first.
  const warmLimit = own ? Math.max(hours + LATE_HOURS, likely.to) : likely.to + LATE_HOURS;
  return {
    tempC,
    gramsPerLitre,
    doseLimit,
    missing,
    outside,
    result: {
      hours,
      likely,
      takeOutHours: hours + extraHours,
      extraHours,
      giveUpHours: culture === 'warm' ? warmLimit : hours * 2,
      own,
      rough: culture === 'room' || tempC < TIMED_DOWN_TO_C || tempC > m.fastestC,
    },
  };
}

/** Remember how long this batch took, with the conditions it was made in. A time that cannot be right (a button pressed by mistake) changes nothing. */
export function rememberBatch(form: YogurtForm, hours: number): YogurtForm {
  const { gramsPerLitre } = yogurtReady(form);
  if (gramsPerLitre === null) return form;
  const batch: TimedBatch = { hours: String(Math.round(hours * 4) / 4), tempC: form.tempC[form.culture], gramsPerLitre: String(Math.round(gramsPerLitre * 10) / 10) };
  return typeof ownPace(form.culture, batch) === 'object' ? { ...form, last: { ...form.last, [form.culture]: batch } } : form;
}
