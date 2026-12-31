import { hardnessFor } from '../src/lib/hardnessFor';
import { DEFAULT_READY_FORM, jarHydration, readyTime, type DriverKey, type ReadyForm } from '../src/lib/readyTime';

const hardness = hardnessFor({}).hardness;
const at = (over: Partial<ReadyForm> = {}, roomTempC = 22) => readyTime({ ...DEFAULT_READY_FORM, ...over }, { roomTempC, hardness });
const hours = (over: Partial<ReadyForm> = {}, roomTempC = 22) => at(over, roomTempC).result!.hours;
const driver = (key: DriverKey, over: Partial<ReadyForm> = {}, room = 22) => at(over, room).result!.drivers.find((d) => d.key === key)?.hours;

const SPELT = 'Generic: Spelt Flour';
const TYPE_00 = 'Italian Type 00 (118)';
const stiff00 = { flourLabel: TYPE_00, flourGrams: '180', waterGrams: '120' };

describe('readyTime', () => {
  it('counts a stiff type 00 starter in a spelt loaf: flour, water and hydration', () => {
    const t = at({ flours: [{ key: 'a', label: SPELT, grams: '500' }], waterGrams: '325', starterGrams: '300', jar: stiff00 }).totals!;
    expect(t.flourGrams).toBeCloseTo(680);
    expect(t.waterGrams).toBeCloseTo(445);
    expect(t.hydrationPct).toBeCloseTo(65.44, 1);
    expect(t.flours.map((f) => [f.label, Math.round(f.grams)])).toEqual([[SPELT, 500], [TYPE_00, 180]]);
  });

  it('adds up starter flour of the same type as the bowl flour', () => {
    const t = at().totals!;
    expect(t.flours).toHaveLength(1);
    expect(t.flours[0]!.grams).toBeCloseTo(550);
  });

  it('counts the water in butter, and weighs oil and butter in the dough', () => {
    const plain = at().totals!;
    const rich = at({ oilGrams: '20', butterGrams: '50' }).totals!;
    expect(rich.doughGrams - plain.doughGrams).toBeCloseTo(70);
    expect(rich.waterGrams - plain.waterGrams).toBeCloseTo(8);
  });

  it('moves the way a baker expects', () => {
    expect(hours({}, 18)).toBeGreaterThan(hours());
    expect(hours({}, 26)).toBeLessThan(hours());
    expect(hours({ waterTempC: 8 })).toBeGreaterThan(hours());
    expect(hours({ starterGrams: '50' })).toBeGreaterThan(hours());
    expect(hours({ saltGrams: '20' })).toBeGreaterThan(hours());
    expect(hours({ condition: 'active' })).toBeLessThanOrEqual(hours());
  });

  it('gives the same time whatever the water hardness', () => {
    const at2 = (mgL: number) => readyTime(DEFAULT_READY_FORM, { roomTempC: 22, hardness: hardnessFor({ manualMgL: mgL }).hardness }).result!.hours;
    expect(at2(20)).toBe(at2(400));
  });

  it('says what drives the time, with the right sign, biggest first', () => {
    expect(driver('room', {}, 18)).toBeGreaterThan(0);
    expect(driver('room', {}, 26)).toBeLessThan(0);
    expect(driver('room')).toBeUndefined();
    expect(driver('water', { waterTempC: 8 })).toBeGreaterThan(0);
    expect(driver('flour', { flours: [{ key: 'a', label: 'Generic: Rye Flour', grams: '500' }] })).toBeLessThan(0);
    expect(driver('salt', { saltGrams: '22' })).toBeGreaterThan(0);
    const sizes = at({ waterTempC: 8, starterGrams: '40', saltGrams: '20' }, 18).result!.drivers.map((d) => Math.abs(d.hours));
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(sizes).not.toContain(0);
  });

  it('gives a likely range around the estimate', () => {
    const r = at().result!;
    expect(r.likely.from).toBeLessThan(r.hours);
    expect(r.likely.to).toBeGreaterThan(r.hours);
  });

  it('names what is missing instead of guessing', () => {
    expect(at({ flours: [{ key: 'a', label: SPELT, grams: '' }] }).missing).toBe('flour');
    expect(at({ waterGrams: '.' }).missing).toBe('water');
    expect(at({ starterGrams: '0' }).missing).toBe('starter');
    expect(at({ jar: { ...stiff00, flourGrams: '' } }).missing).toBe('jar');
    expect(at({ saltGrams: '', oilGrams: '', butterGrams: '' }).result).not.toBeNull();
  });

  it('gives no time for a dough too hot for an estimate, but still the totals', () => {
    const o = at({}, 45);
    expect(o.result).toBeNull();
    expect(o.stalledAtC).toBeGreaterThan(35);
    expect(o.totals).not.toBeNull();
  });

  it('works out the jar hydration', () => {
    expect(jarHydration(stiff00)).toBeCloseTo(66.67, 1);
    expect(jarHydration({ ...stiff00, waterGrams: '' })).toBeNull();
  });
});
