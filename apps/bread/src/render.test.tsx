// Server-render smoke tests of the page, in the states that matter.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { hardnessFor } from '@sourdough/calc/lib/hardnessFor';
import { ASSUMED_ROOM_C, DEFAULT_READY_FORM, readyTime, type ReadyForm } from '@sourdough/calc/lib/readyTime';
import { DEFAULT_SETTINGS, type Settings } from '@sourdough/core/settings';
import { Calculator, type Room } from './Calculator';
import { SettingsPage } from './SettingsPage';

const NOW = new Date(2026, 9, 28, 9, 0);

function render(over: Partial<ReadyForm> = {}, settingsOver: Partial<Settings> = {}, mixedAt: Date | null = null, now = NOW, outdoorsC: number | null = null): string {
  const settings = { ...DEFAULT_SETTINGS, ...settingsOver };
  const form = { ...DEFAULT_READY_FORM, ...over };
  const hardness = hardnessFor({ manualMgL: settings.waterHardnessMgL, postcode: settings.postcode });
  const room: Room = settings.kitchenTempC
    ? { tempC: settings.kitchenTempC, source: 'typed' }
    : outdoorsC !== null
      ? { tempC: outdoorsC, source: 'weather' }
      : { tempC: ASSUMED_ROOM_C, source: 'assumed' };
  const weather = { on: outdoorsC !== null, busy: false, error: null, turnOn: () => {}, turnOff: () => {} };
  const outcome = readyTime(form, { roomTempC: room.tempC, hardness: hardness.hardness, unitSystem: settings.units });
  const out = renderToString(
    <Calculator form={form} setForm={() => {}} settings={settings} setSettings={() => {}} outcome={outcome} room={room} weather={weather} hardness={hardness} now={now} mixedAt={mixedAt} onMixed={() => {}} onNotMixed={() => {}} goSettings={() => {}} />,
  ).replace(/<!-- -->/g, '');
  for (const bad of ['NaN', 'undefined', 'Infinity', 'null']) expect(out).not.toContain(bad);
  return out;
}

describe('calculator', () => {
  it('answers first, then asks', () => {
    const out = render();
    expect(out.indexOf('Ready to shape in about')).toBeLessThan(out.indexOf('Room temperature'));
    for (const s of ['if you mix now', 'likely between', 'Hardness', 'In this dough', 'What my starter is made of', 'Butter', 'Your dough', 'What is driving the time', 'ready to bake']) expect(out).toContain(s);
  });

  it('says the room temperature is assumed until it is set', () => {
    expect(render()).toContain('is assumed');
    expect(render({}, { kitchenTempC: 20 })).not.toContain('Not set, so');
  });

  it('uses the local weather until a temperature is typed, and says so', () => {
    const out = render({}, {}, null, NOW, 12.5);
    for (const s of ['Kitchen taken as 12.5°C, from your local weather', '12.5°C from the weather', 'Stop using the weather', 'Kitchen at 12.5°C']) expect(out).toContain(s);
    const typed = render({}, { kitchenTempC: 20 }, null, NOW, 12.5);
    expect(typed).not.toContain('Kitchen taken as');
    expect(typed).toContain('Clear it to go back to your local weather');
    expect(render()).toContain('Use my local weather');
  });

  it('copes with freezing weather', () => {
    expect(render({}, {}, null, NOW, -5)).toContain('More than a day');
  });

  it('shows the true totals with a stiff starter of another flour', () => {
    const out = render({
      flours: [{ key: 'a', label: 'Generic: Spelt Flour', grams: '500' }],
      waterGrams: '325',
      starterGrams: '300',
      jar: { flourLabel: 'Italian Type 00 (118)', flourGrams: '180', waterGrams: '120' },
    });
    for (const s of ['680 g', '445 g', '65 %', '500 g Spelt Flour, 180 g Italian Type 00 (118)', '67 % hydration', '120 g from the starter']) expect(out).toContain(s);
  });

  it('names cold water as a cause', () => {
    expect(render({ waterTempC: 8 })).toMatch(/Water at 8°C<\/dt><dd>\+/);
  });

  it('says that hardness and fat do not change the time', () => {
    const out = render({ oilGrams: '20' }, { waterHardnessMgL: 300 });
    expect(out).toContain('Hard water makes a tighter dough. It does not change the time here');
    expect(out).toContain('Oil and butter count in the dough, but do not change the time');
  });

  it('asks for what is missing, and does not call that too hot', () => {
    const out = render({ flours: [{ key: 'a', label: 'Generic: Bread Flour', grams: '' }] });
    expect(out).toContain('Enter the weight of your flour');
    expect(out).not.toContain('too hot');
    expect(out).not.toContain('Your dough');
  });

  it('a dough too hot for an estimate says so, and gives no time', () => {
    const out = render({}, { kitchenTempC: 45 });
    expect(out).toContain('Too hot to give a time');
    expect(out).not.toContain('mix now');
  });

  it('warns when the time is more than a day', () => {
    expect(render({ starterGrams: '10' }, { kitchenTempC: 14 })).toContain('More than a day');
    expect(render()).not.toContain('More than a day');
  });

  it('counts down once mixed, and stops at zero', () => {
    const mixed = new Date(NOW.getTime() - 2 * 3_600_000);
    const out = render({}, {}, mixed);
    expect(out).toContain('to go');
    expect(out).toContain('Clear the mix time');
    expect(out).not.toContain('I’ve just mixed it');
    expect(render({}, {}, mixed, new Date(NOW.getTime() + 20 * 3_600_000))).toContain('look at it now');
  });

  it('speaks Fahrenheit and ounces in imperial', () => {
    const out = render({}, { units: 'imperial', kitchenTempC: 20 });
    expect(out).toContain('value="68"');
    expect(out).toContain('°F');
    expect(out).toContain(' oz');
  });
});

describe('settings', () => {
  it('offers hardness, theme and units, and never mentions a location', () => {
    const out = renderToString(<SettingsPage settings={DEFAULT_SETTINGS} onChange={() => {}} onReset={() => {}} saved />);
    for (const s of ['UK postcode', 'Theme', 'Units', 'Reset']) expect(out).toContain(s);
    expect(out).not.toContain('location');
  });
});
