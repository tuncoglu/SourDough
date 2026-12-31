import { DEFAULT_YOGURT_FORM, ownPace, rememberBatch, starterFor, yogurtReady, type YogurtForm } from '../src/lib/yogurtReady';

const F = DEFAULT_YOGURT_FORM;
const at = (warm: number | null, over: Partial<YogurtForm> = {}): YogurtForm => ({ ...F, tempC: { warm, room: null }, ...over });
const hours = (f: YogurtForm) => yogurtReady(f).result!.hours;

describe('warm cultures', () => {
  // Dairy 2025 6(4):41 and FoodBalt 2014 pp 266-270.
  it.each([[36, 7], [38, 7], [40, 6], [43, 5], [44, 4.5]])('at %d °C is within 12 %% of the timed %d h', (t, timed) => {
    const h = hours(at(t, { milkLitres: '1', starterGrams: '20' }));
    expect(Math.abs(h - timed) / timed).toBeLessThan(0.12);
  });

  it('the default batch, 30 g a litre at 42 °C, takes about 5 h', () => {
    expect(hours(F)).toBeCloseTo(5, 1);
    expect(yogurtReady(F).result!.giveUpHours).toBeCloseTo(9.5, 1);
  });

  it('is not faster above 44 °C, and gets no time where the culture may die or barely grows', () => {
    expect(hours(at(46))).toBe(hours(at(44)));
    expect(yogurtReady(at(46.5))).toMatchObject({ result: null, outside: 'hot' });
    expect(yogurtReady(at(29))).toMatchObject({ result: null, outside: 'cold' });
    expect(yogurtReady(at(33)).result!.rough).toBe(true);
    expect(yogurtReady(at(40)).result!.rough).toBe(false);
  });

  it('more starter is a little faster, whatever the size of the batch', () => {
    const one = hours(at(42, { milkLitres: '1', starterGrams: '20' }));
    expect(hours(at(42, { milkLitres: '1', starterGrams: '40' }))).toBeCloseTo(one * 0.9, 5);
    expect(hours(at(42, { milkLitres: '4', starterGrams: '80' }))).toBe(one);
  });

  it('a sachet is slower, and needs no amounts', () => {
    expect(hours(at(42, { from: 'sachet', milkLitres: '', starterGrams: '' }))).toBe(8);
  });
});

it('a room-temperature culture has its own temperature and no throw-away time', () => {
  const r = yogurtReady({ ...F, culture: 'room', tempC: { warm: 42, room: null } });
  expect(r.tempC).toBe(22);
  expect(r.result!.hours).toBeGreaterThan(15);
  expect(r.result).toMatchObject({ giveUpHours: null, rough: true });
});

it('extra time for sourness is added on top', () => {
  const r = yogurtReady({ ...F, extraHours: '7' }).result!;
  expect(r.takeOutHours).toBeCloseTo(r.hours + 7, 5);
});

it('asks for the milk, then the starter', () => {
  expect(yogurtReady({ ...F, milkLitres: '' }).missing).toBe('milk');
  expect(yogurtReady({ ...F, starterGrams: '0' }).missing).toBe('starter');
});

describe('your own timed batch', () => {
  const timed = rememberBatch(F, 8);

  it('gives the same time back for the same batch, with a narrower range', () => {
    expect(timed.last.warm).toEqual({ hours: '8', tempC: null, gramsPerLitre: '30' });
    const r = yogurtReady(timed).result!;
    expect(r.hours).toBeCloseTo(8, 5);
    expect(r.own).toBe(true);
    expect(r.likely.to).toBeCloseTo(9.6, 5);
  });

  it('carries over to another temperature', () => {
    const cooler = { ...timed, tempC: { warm: 38, room: null } };
    expect(hours(cooler) / 8).toBeCloseTo(hours(at(38)) / hours(F), 5);
  });

  it('does not apply to a sachet or to the other culture', () => {
    expect(yogurtReady({ ...timed, from: 'sachet' }).result!.own).toBe(false);
    expect(yogurtReady({ ...timed, culture: 'room' }).result!.own).toBe(false);
  });

  it('a button pressed by mistake does not replace a good time', () => {
    expect(rememberBatch(timed, 0.02)).toBe(timed);
    expect(rememberBatch(timed, 30)).toBe(timed);
  });

  it('is left out when it cannot be right', () => {
    expect(ownPace('warm', { hours: '40', tempC: null, gramsPerLitre: '30' })).toBe('unusable');
    expect(ownPace('warm', { hours: '5', tempC: 42, gramsPerLitre: '' })).toBe('unusable');
    expect(ownPace('warm', { hours: '', tempC: null, gramsPerLitre: '30' })).toBe('none');
  });
});

it('the starter follows the milk until it is typed', () => {
  expect(starterFor({ ...F, milkLitres: '3' })).toBe('90');
  expect(starterFor({ ...F, milkLitres: '' })).toBe('');
  expect(starterFor({ ...F, milkLitres: '3', starterGrams: '100' })).toBe('100');
  expect(yogurtReady({ ...F, starterGrams: '' }).missing).toBe('starter');
});
