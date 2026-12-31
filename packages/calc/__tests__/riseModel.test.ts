/**
 * The rise model of 2026-12-31: a measured temperature curve, a dough that drifts to room
 * temperature, and salt and fat that count. Sources: research/fermentation/bread_rise_model.md
 */
import { computeSaltRate, hoursToRise, tempRateMultiplier, warmingHours } from '../src/lib/calculations';
import { runLazyLoaf, type LazyLoafInput } from '../src/lib/lazyPlan';
import { FALLBACK_HARDNESS } from '../src/lib/hardnessUtils';

const LOAF: LazyLoafInput = {
  flourGrams: 500, waterPct: 70, starterPct: 20, saltPct: 2, starterHydration: 100, roomTempC: 22, waterTempC: 22, starterTempC: 4,
};
const est = (o: Partial<LazyLoafInput> = {}, mgL = 120) => runLazyLoaf({ ...LOAF, ...o }, { ...FALLBACK_HARDNESS, mgL }).estimate!;
const hours = (o: Partial<LazyLoafInput> = {}) => est(o).exactHours;

describe('temperature, from Gänzle et al. 1998', () => {
  it('stays within 8 % of the old x2.5 per 10 °C rule from 20 to 26 °C', () => {
    for (let t = 20; t <= 26; t++) {
      expect(Math.abs(tempRateMultiplier(t) / Math.pow(2.5, (t - 26) / 10) - 1)).toBeLessThan(0.085);
    }
  });

  it('puts the fridge near 5 % of a 22 °C kitchen, as the starter model does (6 %)', () => {
    const ratio = tempRateMultiplier(4) / tempRateMultiplier(22);
    expect(ratio).toBeGreaterThan(0.04);
    expect(ratio).toBeLessThan(0.07);
  });
});

describe('the dough drifts to room temperature', () => {
  it('at a constant temperature, is work divided by pace', () => {
    expect(hoursToRise(4, 26, 26)).toBeCloseTo(4, 6);
    expect(hoursToRise(4, 20, 20)).toBeCloseTo(4 / tempRateMultiplier(20), 6);
  });

  it('lands between staying cold and starting at room temperature', () => {
    const drift = hoursToRise(4, 12, 22);
    expect(drift).toBeGreaterThan(hoursToRise(4, 22, 22));
    expect(drift).toBeLessThan(hoursToRise(4, 12, 12));
  });

  it('8 °C tap water adds an hour or two to a loaf, not seven', () => {
    const extra = hours({ waterTempC: 8 }) - hours();
    expect(extra).toBeGreaterThan(0.5);
    expect(extra).toBeLessThan(2.5);
  });

  it('a heavier dough takes longer to change temperature', () => {
    expect(warmingHours(2000)).toBeGreaterThan(warmingHours(1000));
    expect(hoursToRise(4, 12, 22, 2000)).toBeGreaterThan(hoursToRise(4, 12, 22, 500));
  });

  it('a hot room stalls a cool dough, and reports the room, not the mix', () => {
    const r = runLazyLoaf({ ...LOAF, roomTempC: 50, waterTempC: 10 }, FALLBACK_HARDNESS);
    expect(r.estimate).toBeNull();
    expect(r.stalledAtC).toBe(50);
  });
});

describe('salt', () => {
  it('is 1 at 2 %, and close to the gas volumes measured by Carcea et al. 2020', () => {
    expect(computeSaltRate(2)).toBe(1);
    const vsNone = (s: number) => computeSaltRate(s) / computeSaltRate(0);
    expect(vsNone(1.5)).toBeGreaterThan(0.94); // measured 0.96 and 0.98
    expect(vsNone(1.5)).toBeLessThan(0.98);
    expect(vsNone(3)).toBeGreaterThan(0.78); // measured 0.78 and 0.84
    expect(vsNone(3)).toBeLessThan(0.84);
  });

  it('more salt always means a longer rise', () => {
    const h = [0, 1, 2, 3, 4].map((saltPct) => hours({ saltPct }));
    for (let i = 1; i < h.length; i++) expect(h[i]).toBeGreaterThan(h[i - 1]);
  });
});

describe('oil and butter', () => {
  it('oil adds weight and no time', () => {
    const plain = est();
    const oiled = est({ oilGrams: 50 });
    expect(oiled.doughGrams - plain.doughGrams).toBeCloseTo(50, 0);
    expect(oiled.exactHours).toBeCloseTo(plain.exactHours, 1);
  });

  it("butter's water raises the hydration but is not added to the water to weigh out", () => {
    const plain = est();
    const rich = est({ butterGrams: 100 });
    expect(rich.waterGrams).toBeCloseTo(plain.waterGrams, 0);
    expect(rich.results.ingredients.hydrationPct - plain.results.ingredients.hydrationPct).toBeCloseTo((16 / 550) * 100, 1);
    expect(rich.doughGrams - plain.doughGrams).toBeCloseTo(100, 0);
  });

  it('a negative or missing number is refused', () => {
    expect(runLazyLoaf({ ...LOAF, oilGrams: -1 }, FALLBACK_HARDNESS).estimate).toBeNull();
    expect(runLazyLoaf({ ...LOAF, butterGrams: NaN }, FALLBACK_HARDNESS).estimate).toBeNull();
  });
});

describe('the starter', () => {
  it('keeps its own flour and water: 120 g water to 180 g type 00 in a spelt dough', () => {
    const r = est({ waterPct: 65, starterPct: 60, starterHydration: (120 / 180) * 100, starterFlourBlend: [{ label: 'Italian Type 00 (118)', share: 100 }] });
    const ing = r.results.ingredients;
    expect(ing.flourFromStarter).toBe(180);
    expect(ing.waterFromStarter).toBe(120);
    expect(ing.hydrationPct).toBeCloseTo((445 / 680) * 100, 6);
  });
});

it('water hardness does not change the time (no measured effect was found)', () => {
  expect(est({}, 10).exactHours).toBe(est({}, 450).exactHours);
});
