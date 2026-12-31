import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_READY_FORM } from '@sourdough/calc/lib/readyTime';
import { DEFAULT_STATE, fromV1, normalizeState } from './state';
import { STATE_KEY, V1_KEYS, loadState, resetAll, saveState } from './store';

const NOW = Date.UTC(2026, 11, 31, 12);

describe('state', () => {
  it('survives a round trip', () => {
    const s = {
      form: { ...DEFAULT_READY_FORM, waterTempC: 8.5, jar: { flourLabel: 'Italian Type 00 (118)', flourGrams: '180', waterGrams: '120' }, condition: 'active' as const },
      mixedAt: new Date(NOW - 3_600_000).toISOString(),
      useWeather: true,
      weather: { tempC: 7, hourly: [{ datetime: '2026-12-31T12:00', tempC: 7 }], at: NOW },
    };
    expect(normalizeState(JSON.parse(JSON.stringify(s)), NOW)).toEqual(s);
  });

  it('falls back to the defaults on rubbish', () => {
    for (const raw of [null, 7, 'x', [], {}, { form: { flours: [{}], waterGrams: 'abc', waterTempC: 900, jar: 3, condition: 'x' }, mixedAt: 'never' }]) {
      expect(normalizeState(raw, NOW)).toEqual(DEFAULT_STATE);
    }
  });

  it('forgets a mix time from last week or from the future', () => {
    expect(normalizeState({ mixedAt: new Date(NOW - 7 * 86_400_000).toISOString() }, NOW).mixedAt).toBeNull();
    expect(normalizeState({ mixedAt: new Date(NOW + 86_400_000).toISOString() }, NOW).mixedAt).toBeNull();
  });
});

const V1 = {
  form: {
    flours: [{ key: 'flour_0', label: 'Generic: Spelt Flour', grams: '400' }],
    waterPct: '70', starterPct: '25', saltPct: '2', starterHydration: '80', waterTempOverride: '12', starterMode: 'fed',
  },
  mixedAt: null,
};

describe('the first version’s loaf', () => {
  it('is carried over in grams', () => {
    const f = fromV1(V1, NOW).form;
    expect(f.flours[0]).toMatchObject({ label: 'Generic: Spelt Flour', grams: '400' });
    expect(f).toMatchObject({ waterGrams: '280', starterGrams: '100', waterTempC: 12, condition: 'active', saltGrams: '9', oilGrams: '0' });
    expect(f.jar).toMatchObject({ flourGrams: '100', waterGrams: '80' });
  });

  it('keeps the weather on only for someone who had it on', () => {
    const weather = { tempC: 7, hourly: [], at: NOW };
    expect(fromV1({ ...V1, autoDetect: true, weather }, NOW)).toMatchObject({ useWeather: true, weather: { tempC: 7 } });
    expect(fromV1({ ...V1, autoDetect: false, weather }, NOW)).toMatchObject({ useWeather: false, weather: null });
  });

  it('gives the defaults when it cannot be read', () => {
    expect(fromV1({ form: { waterPct: '' } }, NOW)).toEqual(DEFAULT_STATE);
    expect(fromV1(null, NOW)).toEqual(DEFAULT_STATE);
  });
});

describe('store', () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = (seed: Record<string, string>) => {
    const m = new Map(Object.entries(seed));
    vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
    return m;
  };

  it('starts from the old loaf once, then uses its own, and leaves the old log alone', () => {
    const m = stub({ [V1_KEYS.state]: JSON.stringify(V1), [V1_KEYS.feedings]: '[1]', [V1_KEYS.loaves]: '[2]' });
    const s = loadState();
    expect(s.form.waterGrams).toBe('280');
    saveState({ ...s, form: { ...s.form, waterGrams: '300' } });
    expect(loadState().form.waterGrams).toBe('300');
    expect(m.get(V1_KEYS.feedings)).toBe('[1]');
    expect(m.get(V1_KEYS.loaves)).toBe('[2]');
  });

  it('a reset removes both versions', () => {
    const m = stub({ [V1_KEYS.state]: '{}', [V1_KEYS.feedings]: '[]', [V1_KEYS.loaves]: '[]', [STATE_KEY]: '{}' });
    resetAll();
    expect(m.size).toBe(0);
  });
});
