/**
 * What the app remembers: the dough as last typed, when it was mixed, and the
 * local weather if the person turned it on.
 * Everything is validated on the way back in.
 */
import { MAX_FLOURS, type FlourRow } from '@sourdough/calc/lib/breadPlan';
import { findFlour } from '@sourdough/calc/lib/flourSearch';
import { DEFAULT_READY_FORM, type ReadyForm } from '@sourdough/calc/lib/readyTime';
import { normalizeWeather, type Weather } from '@sourdough/core/weather';

export interface AppState {
  form: ReadyForm;
  /** When the dough was mixed (ISO), so the clock survives closing the app. */
  mixedAt: string | null;
  /** The person turned on the local weather as the room temperature when none is typed. */
  useWeather: boolean;
  weather: Weather | null;
}

export const DEFAULT_STATE: AppState = { form: DEFAULT_READY_FORM, mixedAt: null, useWeather: false, weather: null };

const isNum = (v: unknown): v is string => typeof v === 'string' && v.length <= 9 && /^\d*\.?\d*$/.test(v);
const flourOk = (label: unknown): label is string => typeof label === 'string' && findFlour(label).label === label;
const obj = (raw: unknown): Record<string, unknown> => (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;

function normalizeFlours(raw: unknown): FlourRow[] {
  if (!Array.isArray(raw)) return DEFAULT_READY_FORM.flours;
  const rows = raw
    .filter((r): r is FlourRow => !!r && flourOk((r as FlourRow).label) && isNum((r as FlourRow).grams) && typeof (r as FlourRow).key === 'string')
    .slice(0, MAX_FLOURS);
  return rows.length > 0 ? rows : DEFAULT_READY_FORM.flours;
}

/** A water temperature water can have; anything else means "same as the room". */
export const waterTempOk = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 60;

export function normalizeForm(raw: unknown): ReadyForm {
  const r = obj(raw);
  const jar = obj(r.jar);
  const d = DEFAULT_READY_FORM;
  const num = (v: unknown, fallback: string) => (isNum(v) ? v : fallback);
  return {
    flours: normalizeFlours(r.flours),
    waterGrams: num(r.waterGrams, d.waterGrams),
    waterTempC: waterTempOk(r.waterTempC) ? r.waterTempC : null,
    jar: {
      flourLabel: flourOk(jar.flourLabel) ? jar.flourLabel : d.jar.flourLabel,
      flourGrams: num(jar.flourGrams, d.jar.flourGrams),
      waterGrams: num(jar.waterGrams, d.jar.waterGrams),
    },
    starterGrams: num(r.starterGrams, d.starterGrams),
    condition: r.condition === 'active' ? 'active' : 'fridge',
    saltGrams: num(r.saltGrams, d.saltGrams),
    oilGrams: num(r.oilGrams, d.oilGrams),
    butterGrams: num(r.butterGrams, d.butterGrams),
  };
}

/** A mix time still worth counting from: not in the future, not from last week. */
const MAX_MIX_AGE_MS = 3 * 86_400_000;
function normalizeMixedAt(raw: unknown, now: number): string | null {
  if (typeof raw !== 'string') return null;
  const t = new Date(raw).getTime();
  return Number.isFinite(t) && t <= now + 60_000 && now - t <= MAX_MIX_AGE_MS ? raw : null;
}

export function normalizeState(raw: unknown, now = Date.now()): AppState {
  const r = obj(raw);
  const useWeather = r.useWeather === true;
  return { form: normalizeForm(r.form), mixedAt: normalizeMixedAt(r.mixedAt, now), useWeather, weather: useWeather ? normalizeWeather(r.weather) : null };
}

/** The first version of the app kept water, starter and salt as percentages. Turn that loaf into grams. */
export function fromV1(raw: unknown, now = Date.now()): AppState {
  const r = obj(raw);
  const old = obj(r.form);
  const flours = normalizeFlours(old.flours);
  const flour = flours.reduce((s, f) => s + (parseFloat(f.grams) || 0), 0);
  const pct = (v: unknown): number | null => (isNum(v) && Number.isFinite(parseFloat(v)) ? parseFloat(v) : null);
  const water = pct(old.waterPct);
  const starter = pct(old.starterPct);
  const salt = pct(old.saltPct);
  const jarWater = pct(old.starterHydration);
  // Its "detect automatically" was the same choice under another name.
  const kept = { mixedAt: r.mixedAt, useWeather: r.autoDetect === true, weather: r.weather };
  if (!(flour > 0) || !water || !starter || !jarWater || salt === null) return normalizeState({ ...kept }, now);
  const starterGrams = (flour * starter) / 100;
  const g = (n: number, step = 1) => String(Math.round(n / step) * step);
  const temp = typeof old.waterTempOverride === 'string' && old.waterTempOverride.trim() !== '' ? Number(old.waterTempOverride) : null;
  return normalizeState(
    {
      ...kept,
      form: {
        flours,
        waterGrams: g((flour * water) / 100),
        waterTempC: temp,
        jar: { flourLabel: DEFAULT_READY_FORM.jar.flourLabel, flourGrams: '100', waterGrams: g(jarWater) },
        starterGrams: g(starterGrams),
        condition: old.starterMode === 'fed' ? 'active' : 'fridge',
        // Salt was a share of all the flour, the starter's included.
        saltGrams: g(((flour + starterGrams / (1 + jarWater / 100)) * salt) / 100),
        oilGrams: '0',
        butterGrams: '0',
      },
    },
    now,
  );
}
