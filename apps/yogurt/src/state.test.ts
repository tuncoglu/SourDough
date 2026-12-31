import { DEFAULT_YOGURT_FORM, starterFor } from '@sourdough/calc/lib/yogurtReady';
import { describe, expect, it } from 'vitest';
import { DEFAULT_STATE, fromV1, normalizeState } from './state';

const NOW = Date.parse('2026-12-31T12:00:00Z');

describe('stored state', () => {
  it('comes back as it was saved', () => {
    const state = {
      form: { ...DEFAULT_YOGURT_FORM, tempC: { warm: 41.5, room: null }, starterGrams: '100', extraHours: '7', last: { ...DEFAULT_YOGURT_FORM.last, warm: { hours: '6.5', tempC: 42, gramsPerLitre: '30' } } },
      mixedAt: '2026-12-31T08:00:00.000Z',
      setAt: '2026-12-31T11:00:00.000Z',
    };
    expect(normalizeState(JSON.parse(JSON.stringify(state)), NOW)).toEqual(state);
  });

  it('survives garbage', () => {
    expect(normalizeState(null)).toEqual(DEFAULT_STATE);
    expect(normalizeState({ form: { culture: 'x', tempC: { warm: 'hot', room: 900 }, milkLitres: 'abc', last: 3 }, mixedAt: 'x', setAt: 4 })).toEqual(DEFAULT_STATE);
    expect(normalizeState({ form: { tempC: { warm: 3 } } }).form.tempC.warm).toBe(3);
  });

  it('forgets a clock from last week, or one that never started', () => {
    expect(normalizeState({ mixedAt: '2026-12-20T08:00:00.000Z', setAt: '2026-12-20T14:00:00.000Z' }, NOW)).toMatchObject({ mixedAt: null, setAt: null });
    expect(normalizeState({ setAt: '2026-12-31T11:00:00.000Z' }, NOW).setAt).toBeNull();
  });
});

describe('the first version', () => {
  it('keeps the milk, the typed starter and the kind of culture', () => {
    const s = fromV1({ form: { yogurtType: 'bulgarian', milkLitres: '3', starterSource: 'previous-batch', previousBatchGrams: '45', batchTouched: true } }, 0);
    expect(s.form).toMatchObject({ culture: 'warm', milkLitres: '3', from: 'batch', starterGrams: '45' });
  });

  it('lets an untouched starter follow the milk, and keeps the kitchen temperature', () => {
    const s = fromV1({ form: { yogurtType: 'viili', milkLitres: '1', starterSource: 'sachet', previousBatchGrams: '30' } }, 19);
    expect(s.form).toMatchObject({ culture: 'room', from: 'sachet', starterGrams: null, tempC: { warm: null, room: 19 } });
    expect(starterFor(s.form)).toBe('30');
  });

  it('survives garbage', () => {
    expect(fromV1({ form: 'x' }, 0)).toEqual(DEFAULT_STATE);
  });
});
