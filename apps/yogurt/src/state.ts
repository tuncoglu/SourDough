/** What the app remembers: the batch as last typed, and where it is. Everything is validated on the way back in. */
import { YOGURT_CULTURES } from '@sourdough/calc/data/yogurtCultures';
import { DEFAULT_YOGURT_FORM, NO_BATCH, type Culture, type TimedBatch, type YogurtForm } from '@sourdough/calc/lib/yogurtReady';

export interface AppState {
  form: YogurtForm;
  /** When the starter went in, and when the person saw it set (ISO), so the clock survives closing the app. */
  mixedAt: string | null;
  setAt: string | null;
}

export const DEFAULT_STATE: AppState = { form: DEFAULT_YOGURT_FORM, mixedAt: null, setAt: null };

/** Wide on purpose: a figure the field refuses would leave the usual temperature in use, so let the engine say "too hot" or "too cool" instead. */
export const TEMP_MIN_C = -20;
export const TEMP_MAX_C = 200;

const obj = (raw: unknown): Record<string, unknown> => (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
const isNum = (v: unknown): v is string => typeof v === 'string' && v.length <= 9 && /^\d*\.?\d*$/.test(v);
const numOr = (v: unknown, fallback: string) => (isNum(v) ? v : fallback);
const temp = (v: unknown): number | null => (typeof v === 'number' && v >= TEMP_MIN_C && v <= TEMP_MAX_C ? v : null);

function normalizeBatch(raw: unknown): TimedBatch {
  const r = obj(raw);
  return { hours: numOr(r.hours, NO_BATCH.hours), tempC: temp(r.tempC), gramsPerLitre: numOr(r.gramsPerLitre, NO_BATCH.gramsPerLitre) };
}

export function normalizeForm(raw: unknown): YogurtForm {
  const r = obj(raw);
  const temps = obj(r.tempC);
  const last = obj(r.last);
  const d = DEFAULT_YOGURT_FORM;
  return {
    culture: r.culture === 'room' ? 'room' : 'warm',
    tempC: { warm: temp(temps.warm), room: temp(temps.room) },
    milkLitres: numOr(r.milkLitres, d.milkLitres),
    from: r.from === 'sachet' ? 'sachet' : 'batch',
    starterGrams: isNum(r.starterGrams) ? r.starterGrams : null,
    extraHours: numOr(r.extraHours, d.extraHours),
    last: { warm: normalizeBatch(last.warm), room: normalizeBatch(last.room) },
  };
}

/** A time still worth counting from: not in the future, not from last week. */
const MAX_AGE_MS = 4 * 86_400_000;
function normalizeTime(raw: unknown, now: number): string | null {
  if (typeof raw !== 'string') return null;
  const t = new Date(raw).getTime();
  return Number.isFinite(t) && t <= now + 60_000 && now - t <= MAX_AGE_MS ? raw : null;
}

export function normalizeState(raw: unknown, now = Date.now()): AppState {
  const r = obj(raw);
  const mixedAt = normalizeTime(r.mixedAt, now);
  return { form: normalizeForm(r.form), mixedAt, setAt: mixedAt ? normalizeTime(r.setAt, now) : null };
}

/** The first version had ten cultures and eight milks, and kept the room temperature in Settings. */
export function fromV1(raw: unknown, kitchenTempC: number): AppState {
  const f = obj(obj(raw).form);
  const culture: Culture = typeof f.yogurtType === 'string' && YOGURT_CULTURES[f.yogurtType]?.type === 'mesophilic' ? 'room' : 'warm';
  return normalizeState({
    form: {
      culture,
      tempC: { warm: null, room: kitchenTempC > 0 ? kitchenTempC : null },
      milkLitres: f.milkLitres,
      from: f.starterSource,
      starterGrams: f.batchTouched === true ? f.previousBatchGrams : null,
    },
  });
}
