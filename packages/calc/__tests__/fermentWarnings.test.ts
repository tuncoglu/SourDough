/**
 * Advice-only warnings that came out of the evidence review. These are not
 * rate effects — each is a measured quality/safety failure mode that the
 * timing model deliberately does not encode, so they are asserted on the copy
 * the user actually reads.
 */
import { lactoAdvice, PH_CHECK_TEXT, waterHardnessFermentAdvice } from '../src/lib/lactoCalculations';

const advice = (opts: { temp?: number; bloaterProne?: boolean; veg?: string } = {}) =>
  lactoAdvice(
    'brine', 3.5, opts.temp ?? 22, 'metric', opts.veg ?? 'Pickling cucumber',
    { min: 3.0, max: 5.0 }, 'whole', 'whole', undefined, false, opts.bloaterProne ?? true,
  ).join(' ');

describe('bloater (CO2) warning for cucumbers', () => {
  it('fires above 27 °C with the measured contrast', () => {
    const text = advice({ temp: 30 });
    expect(text).toContain('bloat');
    expect(text).toContain('24.5%');
    expect(text).toContain('48.0%');
    // It must read as damage, not as a speed penalty.
    expect(text).toContain('identical final acidity');
  });

  it('stays quiet at normal pickle temperatures', () => {
    expect(advice({ temp: 22 })).not.toContain('bloat');
  });

  it('only applies to cucumber-family vegetables', () => {
    expect(advice({ temp: 30, bloaterProne: false, veg: 'Green Cabbage' })).not.toContain('bloat');
  });
});

describe('safety is a pH, never a date', () => {
  // The old tips promised "safe by day 1–2" for beetroot that takes about 3,
  // and "ready around pH 4.7" in a cool room, above the botulism limit.
  const everyTemp = [4, 9, 12, 15, 18, 22, 26, 30, 38, 45];

  it('gives the pH check at every temperature', () => {
    everyTemp.forEach((temp) => expect(advice({ temp })).toContain(PH_CHECK_TEXT));
    expect(PH_CHECK_TEXT).toContain('4.6 or lower');
    expect(PH_CHECK_TEXT).toContain('mashed piece');
    expect(PH_CHECK_TEXT).toContain('pH meter');
  });

  it('never names a safe day, or a pH above the limit as ready', () => {
    everyTemp.forEach((temp) => {
      const text = advice({ temp });
      expect(text).not.toMatch(/by day \d/);
      expect(text).not.toMatch(/ready around pH/);
    });
  });

  it('does not promise that low salt is faster, or a fixed slowdown in a cool room', () => {
    const low = lactoAdvice('dry', 1.2, 12, 'metric', 'Cabbage', { min: 1.5, max: 3 }).join(' ');
    expect(low).not.toContain('ferment faster');
    expect(low).not.toContain('2–3×');
  });

  it('does not call a vegetable that stops near the limit safe', () => {
    const text = lactoAdvice('brine', 3, 22, 'metric', 'Broccoli', undefined, 'whole', 'whole',
      { acidLimited: true, measuredEndPH: 4.3, ratio: 0.91, aceticTrap: false, unknown: false }).join(' ');
    expect(text).toContain('check it with a pH meter');
    expect(text).not.toContain('Safe (below');
  });
});

describe('advice hygiene', () => {
  it('never repeats a line — duplicated blocks have shipped before', () => {
    // Every method/temperature combination must produce each tip once.
    const combos = [
      lactoAdvice('brine', 3.5, 22, 'metric', 'Cucumber', { min: 3, max: 5 }, 'whole', 'whole', undefined, true, true),
      lactoAdvice('dry', 2.0, 14, 'metric', 'Cabbage', { min: 1.5, max: 3 }, 'whole', 'shredded', undefined, false, false),
      lactoAdvice('mash', 3.0, 30, 'metric', 'Chilli', { min: 2.5, max: 5 }, 'grated', 'grated', { acidLimited: true, measuredEndPH: 4.3, ratio: 0.91, aceticTrap: true, unknown: false }, true, false),
    ];
    combos.forEach((tips) => {
      const dupes = tips.filter((line, i) => tips.indexOf(line) !== i);
      expect(dupes).toEqual([]);
    });
  });
});

describe('metabisulfite (Campden) warning', () => {
  const water = waterHardnessFermentAdvice({ mgL: 120, classification: 'slightly hard', note: 'test' }).join(' ');

  it('gives the correct dechlorination dose, not the folklore one', () => {
    expect(water).toContain('1 tablet per 20 US gallons');
    expect(water).toContain('67–78 mg/L');
    expect(water).toContain('13–16×');
  });

  it('explains that chlorine itself is not the problem', () => {
    expect(water.toLowerCase()).toContain('chlorine');
    expect(water).toContain('stall a ferment the chlorine would not have');
  });
});
