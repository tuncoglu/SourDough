import { FLOURS_BY_CATEGORY } from '@sourdough/calc/data/flours';
import type { FlourCategory } from '@sourdough/calc/models/types';
import { MAX_FLOURS, addFlour, removeFlour, setFlourGrams, setFlourLabel, tooHotNote, whenLabel } from '@sourdough/calc/lib/breadPlan';
import { findFlour } from '@sourdough/calc/lib/flourSearch';
import type { HardnessChoice } from '@sourdough/calc/lib/hardnessFor';
import { formatHours } from '@sourdough/calc/lib/lazyMethod';
import { formatTemp, formatWeight } from '@sourdough/calc/lib/unitConversion';
import {
  LONG_RISE_HOURS,
  REFERENCE,
  jarHydration,
  type Driver,
  type Missing,
  type ReadyForm,
  type ReadyOutcome,
  type StarterCondition,
} from '@sourdough/calc/lib/readyTime';
import type { Settings, Units } from '@sourdough/core/settings';
import { ChipGroup, KV, Note, NumField } from '@sourdough/ui/components';
import { TempField } from '@sourdough/ui/TempField';

/** The room temperature in use, and where it came from. */
export interface Room {
  tempC: number;
  source: 'typed' | 'weather' | 'assumed';
}

export interface CalcProps {
  form: ReadyForm;
  setForm: (f: ReadyForm) => void;
  settings: Settings;
  setSettings: (s: Settings) => void;
  outcome: ReadyOutcome;
  room: Room;
  weather: { on: boolean; busy: boolean; error: string | null; turnOn: () => void; turnOff: () => void };
  hardness: HardnessChoice;
  now: Date;
  mixedAt: Date | null;
  onMixed: () => void;
  onNotMixed: () => void;
  goSettings: () => void;
}

const HOUR = 3_600_000;
const QUARTER = 900_000;
/** To the quarter hour: anything finer would claim more than the estimate knows. */
const around = (from: Date, hours: number): Date => new Date(Math.round((from.getTime() + hours * HOUR) / QUARTER) * QUARTER);
/** A typed temperature as typed: 19.5 stays 19.5. */
const typedTemp = (c: number, units: Units) => formatTemp(c, units, 1).replace('.0', '');
const g = (n: number, units: Units) => formatWeight(n, units, units === 'imperial' ? 1 : 0);
/** "Generic: Bread Flour" reads as "Bread Flour" in a sentence. */
const shortFlour = (label: string) => label.replace(/^Generic: /, '');

const MISSING: Record<Missing, string> = {
  flour: 'Enter the weight of your flour.',
  water: 'Enter how much water goes in.',
  starter: 'Enter how much starter goes in.',
  jar: 'Enter the flour and water your starter is made of.',
};

/** The answer, kept in view while the numbers below it change. */
export function Headline({ outcome, settings, room, now, mixedAt }: Pick<CalcProps, 'outcome' | 'settings' | 'room' | 'now' | 'mixedAt'>) {
  const { result, missing, stalledAtC } = outcome;
  if (!result) {
    return (
      <section className="card ready" aria-label="Ready to shape" role="status">
        <p className="ready-label">{stalledAtC !== null ? 'Too hot to give a time' : 'Ready to shape in'}</p>
        <p>{stalledAtC !== null ? tooHotNote(stalledAtC, settings.units) : missing ? MISSING[missing] : 'Check the amounts below: no time can be worked out from them.'}</p>
      </section>
    );
  }
  const start = mixedAt ?? now;
  const readyAt = around(start, result.hours);
  const left = (readyAt.getTime() - now.getTime()) / HOUR;
  return (
    <section className="card ready" aria-label="Ready to shape">
      <p className="ready-label">{mixedAt ? `Mixed ${whenLabel(mixedAt, now)}. Ready to shape` : 'Ready to shape in about'}</p>
      <p className="ready-num">{mixedAt ? whenLabel(readyAt, now) : formatHours(result.hours)}</p>
      <p className="ready-when">
        {mixedAt ? (left > 0.25 ? `about ${formatHours(left)} to go` : 'look at it now') : `around ${whenLabel(readyAt, now)} if you mix now`}
        {`, likely between ${whenLabel(around(start, result.likely.from), now)} and ${whenLabel(around(start, result.likely.to), now)}`}
      </p>
      {room.source === 'weather' && <p className="ready-when">Kitchen taken as {typedTemp(room.tempC, settings.units)}, from your local weather. If it is warmer than that, type it below: the time will be shorter.</p>}
    </section>
  );
}

function FlourSelect({ id, label, value, onChange }: { id: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} value={findFlour(value).label} onChange={(e) => onChange(e.target.value)}>
        {(Object.keys(FLOURS_BY_CATEGORY) as FlourCategory[]).map((cat) => (
          <optgroup key={cat} label={cat}>
            {FLOURS_BY_CATEGORY[cat].map((f) => (
              <option key={f.label} value={f.label}>
                {f.label}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

function RoomCard({ settings, setSettings, room, weather }: CalcProps) {
  const typed = room.source === 'typed';
  const shown = typedTemp(room.tempC, settings.units);
  const hint = {
    typed: `Where the bowl stands.${weather.on ? ' Clear it to go back to your local weather.' : ''}`,
    weather: `From your local weather: the average outdoors for the next 24 hours. A kitchen is often warmer than that even with the heating off, so type its temperature if you know it.`,
    assumed: `Not set, so ${shown} is assumed.`,
  }[room.source];
  return (
    <fieldset className="card">
      <legend>Kitchen</legend>
      <TempField
        label="Room temperature"
        valueC={typed ? settings.kitchenTempC : null}
        units={settings.units}
        min={1}
        max={60}
        placeholder={room.source === 'weather' ? `${shown} from the weather` : shown}
        hint={`${hint} This matters more than anything else here.`}
        onChange={(c) => setSettings({ ...settings, kitchenTempC: c ?? 0 })}
      />
      {!typed && !weather.on && (
        <>
          <button type="button" className="btn btn-small" onClick={weather.turnOn} disabled={weather.busy}>
            {weather.busy ? 'Reading the weather…' : 'Use my local weather'}
          </button>
          <p className="hint">Sends your location, rounded to about 1 km, to open-meteo.com now and when you open this page later. Typing a temperature always wins.</p>
        </>
      )}
      {!typed && weather.on && (
        <button type="button" className="link" onClick={weather.turnOff}>
          Stop using the weather
        </button>
      )}
      {!typed && weather.error && (
        <p className="error" role="status">
          {weather.error}
        </p>
      )}
    </fieldset>
  );
}

function FlourCard({ form, setForm }: CalcProps) {
  const many = form.flours.length > 1;
  return (
    <fieldset className="card">
      <legend>Flour</legend>
      {form.flours.map((r, i) => (
        <div key={r.key}>
          <FlourSelect id={`fl-${r.key}`} label={many ? `Flour ${i + 1}` : 'Type'} value={r.label} onChange={(v) => setForm(setFlourLabel(form, r.key, v))} />
          <NumField label={many ? `Flour ${i + 1} weight` : 'Weight'} value={r.grams} suffix="g" onChange={(v) => setForm(setFlourGrams(form, r.key, v))} />
          {many && (
            <button type="button" className="link" onClick={() => setForm(removeFlour(form, r.key))}>
              Remove flour {i + 1}
            </button>
          )}
        </div>
      ))}
      {form.flours.length < MAX_FLOURS && (
        <button type="button" className="link" onClick={() => setForm(addFlour(form))}>
          Blend with another flour
        </button>
      )}
    </fieldset>
  );
}

/** The class of water ("Slightly hard."), and what it does to the dough where it does much. */
function feel({ mgL, classification }: HardnessChoice['hardness']): string {
  const name = `${classification.charAt(0).toUpperCase()}${classification.slice(1)}.`;
  return mgL <= 100 ? `${name} Soft water makes a slacker dough.` : mgL > 200 ? `${name} Hard water makes a tighter dough.` : name;
}

function WaterCard({ form, setForm, settings, setSettings, hardness, goSettings }: CalcProps) {
  const h = hardness.hardness;
  const from = { manual: '', postcode: ', from your postcode', location: '', assumed: ', assumed' }[hardness.source];
  return (
    <fieldset className="card">
      <legend>Water</legend>
      <NumField label="Weight" value={form.waterGrams} suffix="g" onChange={(waterGrams) => setForm({ ...form, waterGrams })} />
      <TempField
        label="Temperature"
        valueC={form.waterTempC}
        units={settings.units}
        min={0}
        max={60}
        placeholder="Same as the room"
        hint={`Leave empty if it has stood in the kitchen. Winter tap water can be under ${formatTemp(10, settings.units, 0)}.`}
        onChange={(waterTempC) => setForm({ ...form, waterTempC })}
      />
      <NumField
        label="Hardness"
        value={settings.waterHardnessMgL > 0 ? String(settings.waterHardnessMgL) : ''}
        suffix="mg/L"
        placeholder={`${h.mgL}${from}`}
        hint={`${feel(h)} It does not change the time here: no measurements were found to base a figure on.`}
        onChange={(v) => {
          const n = parseFloat(v);
          setSettings({ ...settings, waterHardnessMgL: Number.isFinite(n) && n > 0 && n <= 2000 ? n : 0 });
        }}
      />
      {hardness.source === 'assumed' && (
        <button type="button" className="link" onClick={goSettings}>
          Look it up from a UK postcode
        </button>
      )}
    </fieldset>
  );
}

const CONDITIONS: Array<{ id: StarterCondition; label: string }> = [
  { id: 'fridge', label: 'Cold from the fridge' },
  { id: 'active', label: 'Active, room temperature' },
];

function StarterCard({ form, setForm }: CalcProps) {
  const { jar } = form;
  const hyd = jarHydration(jar);
  const setJar = (over: Partial<ReadyForm['jar']>) => setForm({ ...form, jar: { ...jar, ...over } });
  return (
    <fieldset className="card">
      <legend>Starter</legend>
      <NumField label="In this dough" value={form.starterGrams} suffix="g" onChange={(starterGrams) => setForm({ ...form, starterGrams })} />
      <ChipGroup label="Starter condition" options={CONDITIONS} value={form.condition} onChange={(condition) => setForm({ ...form, condition })} />
      <details className="sum">
        <summary>
          <span>
            <span className="s-title">What my starter is made of</span>
            <span className="s-line">
              {hyd === null ? 'Not set' : `${jar.flourGrams} g ${shortFlour(findFlour(jar.flourLabel).label)}, ${jar.waterGrams} g water, ${Math.round(hyd)} % hydration`}
            </span>
          </span>
        </summary>
        <p className="hint">Set it once, whatever flour the loaf uses. Its flour and water count in the dough.</p>
        <FlourSelect id="jar-flour" label="Starter flour" value={jar.flourLabel} onChange={(flourLabel) => setJar({ flourLabel })} />
        <div className="grid2">
          <NumField label="Flour" value={jar.flourGrams} suffix="g" onChange={(flourGrams) => setJar({ flourGrams })} />
          <NumField label="Water" value={jar.waterGrams} suffix="g" onChange={(waterGrams) => setJar({ waterGrams })} />
        </div>
      </details>
    </fieldset>
  );
}

function SaltFatCard({ form, setForm }: CalcProps) {
  return (
    <fieldset className="card">
      <legend>Salt, oil and butter</legend>
      <div className="grid3">
        <NumField label="Salt" value={form.saltGrams} suffix="g" onChange={(saltGrams) => setForm({ ...form, saltGrams })} />
        <NumField label="Oil" value={form.oilGrams} suffix="g" onChange={(oilGrams) => setForm({ ...form, oilGrams })} />
        <NumField label="Butter" value={form.butterGrams} suffix="g" onChange={(butterGrams) => setForm({ ...form, butterGrams })} />
      </div>
      <p className="hint">Salt slows the rise. Oil and butter count in the dough, but do not change the time: no usable measurements were found.</p>
    </fieldset>
  );
}

function driverLabel(d: Driver, p: CalcProps): string {
  const { form, settings, outcome } = p;
  const t = outcome.totals!;
  switch (d.key) {
    case 'room':
      return `Kitchen at ${typedTemp(p.room.tempC, settings.units)}`;
    case 'water':
      return `Water at ${typedTemp(form.waterTempC!, settings.units)}`;
    case 'starterCold':
      return 'Starter cold from the fridge';
    case 'starterAmount':
      return `${form.starterGrams} g of starter`;
    case 'flour': {
      const top = t.flours.find((f) => f.label !== REFERENCE.flourLabel);
      return top ? shortFlour(top.label) : 'Flour';
    }
    case 'salt':
      return `Salt at ${t.saltPct.toFixed(1)} %`;
    case 'hydration':
      return `Water at ${Math.round(t.hydrationPct)} % of the flour`;
  }
}
const signed = (hours: number) => `${hours > 0 ? '+' : '−'}${formatHours(Math.abs(hours))}`;

export function DoughCard(p: CalcProps) {
  const { outcome, settings, mixedAt } = p;
  const { totals, result } = outcome;
  if (!totals) return null;
  const u = settings.units;
  const flours = totals.flours.map((f) => `${g(f.grams, u)} ${shortFlour(f.label)}`).join(', ');
  const waterParts = [`${g(totals.waterFromStarter, u)} from the starter`, ...(totals.waterFromButter >= 0.5 ? [`${g(totals.waterFromButter, u)} from the butter`] : [])];
  return (
    <section className="card" aria-labelledby="dough-h">
      <h2 id="dough-h">Your dough</h2>
      <KV
        rows={[
          ['Flour in all', g(totals.flourGrams, u)],
          ['Water in all', g(totals.waterGrams, u)],
          ['Hydration', `${Math.round(totals.hydrationPct)} %`],
          ['Salt', `${totals.saltPct.toFixed(1)} %`],
          ['Dough', g(totals.doughGrams, u)],
          ...(result ? ([['Temperature after mixing', formatTemp(result.doughTempC, u, 0)]] as Array<[string, string]>) : []),
        ]}
      />
      <p className="hint">
        Flour: {flours}. Water includes {waterParts.join(' and ')}.
      </p>
      {result && (
        <>
          <h3>What is driving the time</h3>
          {result.drivers.length === 0 ? (
            <p className="hint">Nothing unusual: this is close to a plain loaf.</p>
          ) : (
            <KV rows={result.drivers.map((d) => [driverLabel(d, p), signed(d.hours)] as [string, string])} />
          )}
          <p className="hint">
            Each line changes one thing back to a plain loaf ({formatTemp(REFERENCE.roomC, u, 0)} kitchen, everything at room temperature, white bread flour, {REFERENCE.starterPct} % starter, {REFERENCE.saltPct} % salt,{' '}
            {REFERENCE.hydrationPct} % water), so they do not add up.
          </p>
          {result.hours > LONG_RISE_HOURS && (
            <Note kind="warn">
              <p>More than a day is well outside a normal rise. Take it as “very slow”, not as a time to plan by.</p>
            </Note>
          )}
          <h3>After that</h3>
          <p>Shape it, then about {formatHours(result.proofHours)} on the counter until it is ready to bake.</p>
        </>
      )}
      {result &&
        (mixedAt ? (
          <button type="button" className="btn btn-small" onClick={p.onNotMixed}>
            Clear the mix time
          </button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={p.onMixed}>
            I’ve just mixed it
          </button>
        ))}
      <Note kind="care">
        <p>The dough decides, not the clock. It is ready when it has roughly doubled, the top is domed with bubbles, and it jiggles when you shake the bowl.</p>
      </Note>
    </section>
  );
}

const MODEL_NOTE = 'https://github.com/tuncoglu/SourDough/blob/main/research/fermentation/bread_rise_model.md';

export function Assumptions() {
  return (
    <details className="card plain">
      <summary>How the estimate is made</summary>
      <ul className="plain">
        <li>Four hours at 26 °C is the starting point, scaled by temperature, starter, flour, salt and water. The four hours, and the starter, flour and water scaling, are judgement, not measurements.</li>
        <li>Temperature follows the growth of a sourdough yeast and a sourdough bacterium, measured in broth. Salt follows gas measured in dough made with baker’s yeast.</li>
        <li>Below about 10 °C the times are rough. Above about 30 °C they are less certain, and a dough that stays above 35 °C gets none.</li>
        <li>It cannot tell when your dough is ready to shape. Go by how the dough looks and feels.</li>
        <li>The dough drifts from its mixing temperature to the room’s. How fast is worked out from its weight, not measured.</li>
        <li>The starter is taken to be healthy. One left unfed for a week or more is weaker, and slower than this.</li>
        <li>Whether a stiff starter works faster or slower than a runny one is not counted: no usable measurements were found.</li>
        <li>The “likely” times are a quarter either side of the estimate. That is a judgement, and so is the time from shaping to baking.</li>
      </ul>
      <p>
        <a href={MODEL_NOTE} rel="noreferrer">
          The sources and their limits
        </a>
      </p>
    </details>
  );
}

export function Calculator(p: CalcProps) {
  return (
    <div className="stack">
      <Headline outcome={p.outcome} settings={p.settings} room={p.room} now={p.now} mixedAt={p.mixedAt} />
      <RoomCard {...p} />
      <FlourCard {...p} />
      <WaterCard {...p} />
      <StarterCard {...p} />
      <SaltFatCard {...p} />
      <DoughCard {...p} />
      <Assumptions />
    </div>
  );
}
