// Server-render smoke tests of the page, in the states that matter.
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DEFAULT_YOGURT_FORM, yogurtReady, type YogurtForm } from '@sourdough/calc/lib/yogurtReady';
import type { Units } from '@sourdough/core/settings';
import { MorePage } from '@sourdough/ui/components';
import { Calculator } from './Calculator';

const NOW = new Date(2026, 11, 31, 9, 0);
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3_600_000);

function render(over: Partial<YogurtForm> = {}, { units = 'metric' as Units, mixedAt = null as Date | null, setAt = null as Date | null } = {}): string {
  const form = { ...DEFAULT_YOGURT_FORM, ...over };
  const out = renderToString(
    <Calculator form={form} setForm={() => {}} units={units} outcome={yogurtReady(form)} now={NOW} mixedAt={mixedAt} setAt={setAt} onMixed={() => {}} onSet={() => {}} onDone={() => {}} />,
  ).replace(/<!-- -->/g, '');
  for (const bad of ['NaN', 'undefined', 'Infinity', 'null']) expect(out).not.toContain(bad);
  return out;
}

describe('calculator', () => {
  it('answers first, then asks', () => {
    const out = render();
    expect(out).toMatch(/Set in about<\/p><p class="ready-num">5 h/);
    expect(out.indexOf('Set in about')).toBeLessThan(out.indexOf('Milk and oven'));
    for (const s of ['if you mix now', 'likely between', '30 g a litre', 'pours like milk after about 9.5 h', 'How long my last batch took', 'Not timed yet', 'The starter is in']) expect(out).toContain(s);
    expect(out).not.toContain('sourer taste');
  });

  it('adds the extra time for a sourer yogurt', () => {
    expect(render({ extraHours: '7' })).toContain('take it out after about 12 h');
  });

  it('says how strong a typed amount of starter is', () => {
    expect(render({ starterGrams: '100' })).toContain('That is 50 g a litre.');
    expect(render()).not.toContain('That is 30 g');
  });

  it('asks for what is missing', () => {
    expect(render({ milkLitres: '' })).toContain('Enter how much milk you use.');
    expect(render({ starterGrams: '' })).toContain('Enter how much of the last batch goes in.');
  });

  it('gives no time when it is too hot or too cool, and does not offer to start', () => {
    const hot = render({ tempC: { warm: 50, room: null } });
    expect(hot).toContain('Too hot to give a time');
    expect(hot).not.toContain('The starter is in');
    expect(render({ tempC: { warm: 25, room: null } })).toContain('Too cool to give a time');
    expect(render({ tempC: { warm: 33, room: null } })).toContain('less safe');
  });

  it('a sachet hides the amounts and the last batch', () => {
    const out = render({ from: 'sachet' });
    expect(out).toContain('as much as the packet says');
    expect(out).not.toContain('How long my last batch took');
  });

  it('a room-temperature culture is marked as a guide only', () => {
    const out = render({ culture: 'room' });
    for (const t of ['only a guide', 'cool it to 22°C', 'pours like milk after about 48 h', 'Throw it away if it has mould']) expect(out).toContain(t);
  });

  it('a batch on the clock cannot change its kind, and says whose numbers these are', () => {
    const running = render({}, { mixedAt: hoursAgo(2) });
    expect(running).toContain('The clock is running');
    expect(running).not.toContain('Dried sachet');
    expect(render({}, { mixedAt: hoursAgo(6), setAt: hoursAgo(1) })).toContain('Dried sachet');
    expect(render()).not.toContain('The clock is running');
  });

  it('says what it does with amounts and temperatures at the edge', () => {
    expect(render({ starterGrams: '2' })).toContain('so 5 g a litre is used');
    expect(render({ extraHours: '60' })).toContain('Only 48 h is counted');
    expect(render({ tempC: { warm: 45, room: null } })).toContain('no timed batches were found');
    expect(render({ tempC: { warm: 3, room: null } })).toContain('Too cool to give a time');
  });

  it('uses your own batch, and says when it cannot', () => {
    const last = (hours: string) => ({ last: { ...DEFAULT_YOGURT_FORM.last, warm: { hours, tempC: null, gramsPerLitre: '30' } } });
    expect(render(last('8'))).toMatch(/ready-num">8 h/);
    expect(render(last('8'))).toContain('Set in 8 h at 42°C');
    expect(render(last('40'))).toContain('too far from any normal batch');
  });

  it('counts from the moment the starter went in', () => {
    const out = render({}, { mixedAt: hoursAgo(2) });
    for (const s of ['about 3 h to go', 'It has just set', 'Clear the clock']) expect(out).toContain(s);
    expect(render({}, { mixedAt: hoursAgo(6) })).toContain('look at it now');
  });

  it('after it has set, says when to take it out', () => {
    const times = { mixedAt: hoursAgo(6), setAt: hoursAgo(1) };
    expect(render({}, times)).toContain('Into the fridge');
    const sour = render({ extraHours: '7' }, times);
    for (const s of ['Take it out', 'about 6 h to go', 'It is in the fridge']) expect(sour).toContain(s);
    expect(render({ extraHours: '7' }, { mixedAt: hoursAgo(14), setAt: hoursAgo(8) })).toContain('It has had its extra time');
  });

  it('shows °F in imperial units', () => {
    const out = render({}, { units: 'imperial' });
    expect(out).toContain('107.6°F');
    expect(out).not.toContain('42°C');
  });
});

describe('more', () => {
  it('lists Settings and every calculator, marks this one and links the rest, pasta included', () => {
    const out = renderToString(<MorePage current="yogurt" onSettings={() => {}} />);
    expect(out).toContain('Settings');
    expect(out).toContain('This one');
    for (const host of ['bread.sourdoughcalculator.uk', 'lactoferment.sourdoughcalculator.uk', 'pasta.sourdoughcalculator.uk'])
      expect(out).toContain(`href="https://${host}"`);
    expect(out).not.toContain('href="https://yogurt.sourdoughcalculator.uk"');
    for (const s of ['About', 'Privacy', 'Source on GitHub']) expect(out).toContain(s);
  });
});

describe('get the app', () => {
  it('links to the Android app on Google Play and explains the iPhone route, with this calculator\'s address', () => {
    const out = renderToString(<MorePage current="yogurt" onSettings={() => {}} />);
    expect(out).toContain('href="https://play.google.com/store/apps/details?id=com.sourdough.optimizer&amp;referrer=');
    expect(out).toContain('Google Play');
    expect(out).toContain('App Store');
    expect(out).toContain('The iPhone app is coming soon');
    expect(out).toContain('Open yogurt.sourdoughcalculator.uk in Safari');
  });
});
