import { whenLabel } from '@sourdough/calc/lib/breadPlan';
import { formatHours } from '@sourdough/calc/lib/lazyMethod';
import { formatTemp } from '@sourdough/calc/lib/unitConversion';
import {
  CULTURES,
  MAX_EXTRA_HOURS,
  TIMED_DOWN_TO_C,
  USUAL_GRAMS_PER_LITRE,
  ownPace,
  starterFor,
  type Culture,
  type StarterFrom,
  type TimedBatch,
  type YogurtForm,
  type YogurtOutcome,
} from '@sourdough/calc/lib/yogurtReady';
import type { Units } from '@sourdough/core/settings';
import { ChipGroup, Note, NumField } from '@sourdough/ui/components';
import { TempField } from '@sourdough/ui/TempField';
import { TEMP_MAX_C, TEMP_MIN_C } from './state';

export interface CalcProps {
  form: YogurtForm;
  setForm: (f: YogurtForm) => void;
  units: Units;
  outcome: YogurtOutcome;
  now: Date;
  mixedAt: Date | null;
  /** When the person saw it set. */
  setAt: Date | null;
  onMixed: () => void;
  onSet: () => void;
  onDone: () => void;
}

const HOUR = 3_600_000;
const QUARTER = 900_000;
/** To the quarter hour: anything finer would claim more than the estimate knows. */
const around = (from: Date, hours: number): Date => new Date(Math.round((from.getTime() + hours * HOUR) / QUARTER) * QUARTER);
/** A temperature as typed: 41.5 stays 41.5. */
const temp = (c: number, units: Units) => formatTemp(c, units, 1).replace('.0', '');
const toGo = (until: Date, now: Date) => {
  const left = (until.getTime() - now.getTime()) / HOUR;
  return left > 0.25 ? `about ${formatHours(left)} to go` : 'look at it now';
};

function whyNoTime({ outside, missing, tempC }: YogurtOutcome, culture: Culture, units: Units): [string, string] {
  const m = CULTURES[culture];
  if (outside === 'hot')
    return ['Too hot to give a time', `At ${temp(tempC, units)} the culture may slow down or die. Let the milk cool to ${temp(m.maxC, units)} or less before the starter goes in; about ${temp(m.usualC, units)} is usual.`];
  if (outside === 'cold')
    return ['Too cool to give a time', `At ${temp(tempC, units)} this culture works so slowly that other bacteria get a chance. Keep it at ${temp(m.minC, units)} or more; about ${temp(m.usualC, units)} is usual.`];
  return ['Set in', missing === 'milk' ? 'Enter how much milk you use.' : 'Enter how much of the last batch goes in.'];
}

/** The answer, kept in view while the numbers below it change. */
export function Headline({ form, outcome, units, now, mixedAt, setAt }: Pick<CalcProps, 'form' | 'outcome' | 'units' | 'now' | 'mixedAt' | 'setAt'>) {
  const { result } = outcome;
  if (!result) {
    const [title, why] = whyNoTime(outcome, form.culture, units);
    return (
      <section className="card ready" aria-label="When it is set" role="status">
        <p className="ready-label">{title}</p>
        <p>{why}</p>
      </section>
    );
  }
  const extra = result.extraHours > 0;
  if (setAt) {
    const out = around(setAt, result.extraHours);
    return (
      <section className="card ready" aria-label="When to take it out">
        <p className="ready-label">Set {whenLabel(setAt, now)}. {extra ? 'Take it out' : 'Now'}</p>
        <p className="ready-num">{extra ? whenLabel(out, now) : 'Into the fridge'}</p>
        <p className="ready-when">{extra ? (out > now ? toGo(out, now) : 'It has had its extra time: put it in the fridge.') : 'The cold stops it getting sourer.'}</p>
      </section>
    );
  }
  const start = mixedAt ?? now;
  const at = around(start, result.hours);
  const range = `likely between ${whenLabel(around(start, result.likely.from), now)} and ${whenLabel(around(start, result.likely.to), now)}`;
  return (
    <section className="card ready" aria-label="When it is set">
      <p className="ready-label">{mixedAt ? `Starter in ${whenLabel(mixedAt, now)}. Set` : 'Set in about'}</p>
      <p className="ready-num">{mixedAt ? whenLabel(at, now) : formatHours(result.hours)}</p>
      <p className="ready-when">{mixedAt ? `${toGo(at, now)}, ${range}` : `around ${whenLabel(at, now)} if you mix now, ${range}`}</p>
      {extra && (
        <p className="ready-when">
          For your sourer taste, take it out after about {formatHours(result.takeOutHours)}: {whenLabel(around(start, result.takeOutHours), now)}
        </p>
      )}
    </section>
  );
}

const CULTURE_OPTIONS: Array<{ id: Culture; label: string }> = [
  { id: 'warm', label: 'Kept warm' },
  { id: 'room', label: 'Room temperature' },
];
const KINDS: Record<Culture, string> = {
  warm: 'Bulgarian, Greek, skyr and most yogurt.',
  room: 'Filmjölk, viili, piimä, amasi, Caspian Sea. These times are only a guide: suppliers say anything from 8 hours to two days.',
};

function TempCard({ form, setForm, units, outcome, mixedAt, setAt }: CalcProps) {
  const { culture } = form;
  const m = CULTURES[culture];
  const usual = temp(m.usualC, units);
  const hint =
    culture === 'warm'
      ? outcome.result?.rough && outcome.tempC > m.fastestC
        ? `Above ${temp(m.fastestC, units)} no timed batches were found, and a little hotter can kill the culture. Aim for about ${usual}.`
        : outcome.result?.rough
        ? `Below ${temp(TIMED_DOWN_TO_C, units)} the time is a guess, and milk that stays lukewarm for long is less safe. Aim for about ${usual}.`
        : `Empty means ${usual}. Few ovens hold a low temperature well: a thermometer in a jar of water beside the yogurt tells you.`
      : `Empty means ${usual}. Type the temperature where the jar stands.`;
  return (
    <fieldset className="card">
      <legend>Temperature</legend>
      {mixedAt && !setAt ? (
        <Note>
          <p>The clock is running, so the temperature and starter here are this batch’s. Correct them if they were different. To plan another batch, clear the clock first.</p>
        </Note>
      ) : (
        <ChipGroup label="Kind of culture" options={CULTURE_OPTIONS} value={culture} onChange={(c) => setForm({ ...form, culture: c })} />
      )}
      <p className="hint">{KINDS[culture]}</p>
      <TempField
        key={culture}
        label={culture === 'warm' ? 'Milk and oven' : 'Room'}
        valueC={form.tempC[culture]}
        units={units}
        min={TEMP_MIN_C}
        max={TEMP_MAX_C}
        placeholder={usual}
        hint={hint}
        onChange={(c) => setForm({ ...form, tempC: { ...form.tempC, [culture]: c } })}
      />
    </fieldset>
  );
}

const FROM: Array<{ id: StarterFrom; label: string }> = [
  { id: 'batch', label: 'From my last batch' },
  { id: 'sachet', label: 'Dried sachet' },
];

function StarterCard({ form, setForm, outcome, mixedAt, setAt }: CalcProps) {
  const dose = outcome.gramsPerLitre;
  return (
    <fieldset className="card">
      <legend>Starter</legend>
      {(!mixedAt || setAt) && <ChipGroup label="Starter" options={FROM} value={form.from} onChange={(from) => setForm({ ...form, from })} />}
      {form.from === 'sachet' ? (
        <p className="hint">Use as much as the packet says for your milk. A first batch from a dried sachet is usually slower than the ones made from it.</p>
      ) : (
        <>
          <div className="grid2">
            <NumField label="Milk" value={form.milkLitres} suffix="L" onChange={(milkLitres) => setForm({ ...form, milkLitres })} />
            <NumField label="Last batch" value={starterFor(form)} suffix="g" onChange={(starterGrams) => setForm({ ...form, starterGrams })} />
          </div>
          <p className="hint">
            {dose !== null && form.starterGrams !== null && `That is ${Math.round(dose)} g a litre. `}
            {USUAL_GRAMS_PER_LITRE} g a litre, about two tablespoons, is usual. Twice as much saves only about a tenth of the time.
            {outcome.doseLimit !== null && ` This is outside what can be estimated, so ${outcome.doseLimit} g a litre is used.`}
          </p>
          <p className="hint">Use plain yogurt less than a week old, spooned out before anyone eats from the jar. If batches get slower or taste wrong, start again with a fresh culture.</p>
          {form.starterGrams !== null && (
            <button type="button" className="link" onClick={() => setForm({ ...form, starterGrams: null })}>
              Back to the usual amount
            </button>
          )}
        </>
      )}
    </fieldset>
  );
}

function LastBatchCard({ form, setForm, units }: CalcProps) {
  if (form.from === 'sachet') return null;
  const { culture } = form;
  const last = form.last[culture];
  const pace = ownPace(culture, last);
  const set = (over: Partial<TimedBatch>) => setForm({ ...form, last: { ...form.last, [culture]: { ...last, ...over } } });
  const line = pace === 'none' ? 'Not timed yet' : pace === 'unusable' ? 'Not used: check the numbers' : `Set in ${last.hours} h at ${temp(last.tempC ?? CULTURES[culture].usualC, units)}`;
  return (
    <details className="card sum">
      <summary>
        <span>
          <span className="s-title">How long my last batch took</span>
          <span className="s-line">{line}</span>
        </span>
      </summary>
      <p className="hint">This corrects the estimate for your own starter and oven, and counts more than anything else here. Give the time it first moved as one mass when you tilted the jar, not when you took it out.</p>
      <NumField label="Set after" value={last.hours} suffix="h" onChange={(hours) => set({ hours })} />
      <div className="grid2">
        <TempField key={culture} label="Kept at" valueC={last.tempC} units={units} min={TEMP_MIN_C} max={TEMP_MAX_C} placeholder={temp(CULTURES[culture].usualC, units)} onChange={(tempC) => set({ tempC })} />
        <NumField label="Starter a litre" value={last.gramsPerLitre} suffix="g" onChange={(gramsPerLitre) => set({ gramsPerLitre })} />
      </div>
      {pace === 'unusable' && (
        <p className="error" role="status">
          These numbers are too far from any normal batch to use, so the standard estimate is shown.
        </p>
      )}
    </details>
  );
}

function BatchCard({ form, setForm, outcome, mixedAt, setAt, onMixed, onSet, onDone }: CalcProps) {
  const { result } = outcome;
  return (
    <section className="card" aria-labelledby="batch-h">
      <h2 id="batch-h">Sour, and when to stop</h2>
      <NumField
        label="Leave it longer after it sets"
        value={form.extraHours}
        suffix="h"
        placeholder="0"
        hint={`The longer it stays warm, the sourer it gets, until the whey separates. How sour is your taste: no measurements were found to give you a number.${parseFloat(form.extraHours) > MAX_EXTRA_HOURS ? ` Only ${MAX_EXTRA_HOURS} h is counted.` : ''}`}
        onChange={(extraHours) => setForm({ ...form, extraHours })}
      />
      <Note kind="care">
        <p>Tilt the jar gently. It is set when it moves as one mass and comes away from the side, instead of flowing like milk.</p>
      </Note>
      <Note kind="warn">
        <p>
          {result && `If it still pours like milk after about ${formatHours(result.giveUpHours)}, throw it away. `}
          Throw it away if it has mould, a pink or orange colour, or smells bad.
        </p>
      </Note>
      {result && !mixedAt && (
        <button type="button" className="btn btn-primary" onClick={onMixed}>
          The starter is in
        </button>
      )}
      {result && mixedAt && !setAt && (
        <>
          <button type="button" className="btn btn-primary" onClick={onSet}>
            It has just set
          </button>
          {form.from === 'batch' && <p className="hint">Your next estimate will use this time. If it set while you were asleep, clear it instead.</p>}
        </>
      )}
      {mixedAt && (
        <button type="button" className="btn btn-small" onClick={onDone}>
          {setAt ? 'It is in the fridge' : 'Clear the clock'}
        </button>
      )}
    </section>
  );
}

function Thicker({ units, culture }: { units: Units; culture: Culture }) {
  return (
    <details className="card plain">
      <summary>For a thicker yogurt</summary>
      <ul className="plain">
        <li>Heat the milk to {temp(85, units)} and hold it there for 20 to 30 minutes, then cool it to {temp(CULTURES[culture].usualC, units)} before the starter goes in.</li>
        <li>To hold it without burning, stand the pan in a larger pan of simmering water, and stir. If the bottom does catch, do not scrape it.</li>
        {culture === 'warm' && <li>Keep it a little cooler, about {temp(40, units)}. It takes longer, but sets firmer and loses less whey.</li>}
        <li>Whisk in some dried milk before heating, or strain the finished yogurt through a cloth in the fridge.</li>
        <li>Do not move it while it sets, and chill it before you stir it.</li>
      </ul>
    </details>
  );
}

const MODEL_NOTE = 'https://github.com/tuncoglu/SourDough/blob/main/research/fermentation/yogurt_set_time.md';

function Assumptions({ units }: { units: Units }) {
  return (
    <details className="card plain">
      <summary>How the estimate is made</summary>
      <ul className="plain">
        <li>“Set” means pH 4.6, where milk protein gels. Temperature follows timed batches kept between {temp(36, units)} and {temp(44, units)}: 10 °C cooler takes a little under twice as long.</li>
        <li>Nearly all of those batches used commercial cultures, not yogurt from a last batch. Yours may be slower or faster, which is why your own timed batch counts most.</li>
        <li>The effect of the starter amount is worked out from how fast the bacteria double, not measured.</li>
        <li>The sachet time is what one supplier says, 8 to 12 hours. The room-temperature time is a rough middle of the same supplier’s figures, and its change with temperature is borrowed from the warm cultures.</li>
        <li>The milk is taken to be at the set temperature when the starter goes in. A few cold spoonfuls from the fridge cool it by about a degree, which is not counted.</li>
        <li>Whole or skimmed milk does not change the time here: one study found whole milk 11 minutes slower, another half an hour faster. Added milk powder or protein may slow it a little, which is not counted. No timings were found for soya.</li>
        <li>The “likely” times are a judgement, and so is when to give up. Producers allow only two hours past the expected time; this allows longer until you have timed a batch, because your starter’s speed is not known.</li>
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
      <Headline {...p} />
      <TempCard {...p} />
      <StarterCard {...p} />
      <LastBatchCard {...p} />
      <BatchCard {...p} />
      <Thicker units={p.units} culture={p.form.culture} />
      <Assumptions units={p.units} />
    </div>
  );
}
