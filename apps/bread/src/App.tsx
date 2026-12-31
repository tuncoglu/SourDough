import { useEffect, useMemo, useRef, useState } from 'react';
import { hardnessFor } from '@sourdough/calc/lib/hardnessFor';
import { ASSUMED_ROOM_C, readyTime } from '@sourdough/calc/lib/readyTime';
import { DEFAULT_SETTINGS, applyTheme, loadSettings, saveSettings, type Settings } from '@sourdough/core/settings';
import { AUTO_TEMP_MAX_AGE_MS, detectWeather, failureMessage, outdoorMean } from '@sourdough/core/weather';
import { Header, MorePage, TabBar, type TabDef } from '@sourdough/ui/components';
import './bread.css';
import { Calculator, type Room } from './Calculator';
import { BreadLogo } from './Logo';
import { SettingsPage } from './SettingsPage';
import { DEFAULT_STATE, type AppState } from './state';
import { SETTINGS_KEY, loadState, resetAll, saveState } from './store';

type Tab = 'calc' | 'more' | 'settings';

const SUBTITLES: Record<Tab, string> = {
  calc: 'How long until the dough is ready?',
  more: 'Settings and the other calculators.',
  settings: 'Water hardness, units and theme.',
};
const TITLES: Record<Tab, string> = { calc: 'Bread', more: 'More', settings: 'Settings' };
const TABS: TabDef<Tab>[] = [
  { id: 'calc', label: 'Calculator' },
  { id: 'more', label: 'More' },
];

/** After a failed look at the weather, wait this long before trying again unasked. */
const RETRY_MS = 15 * 60_000;

export default function App() {
  const [state, setState] = useState<AppState>(loadState);
  const [settings, setSettings] = useState<Settings>(() => loadSettings(SETTINGS_KEY));
  const [tab, setTab] = useState<Tab>('calc');
  const [saved, setSaved] = useState(true);
  // The clock times move on while the app is open.
  const [now, setNow] = useState(() => new Date());

  useEffect(() => applyTheme(settings.theme), [settings.theme]);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, 60_000);
    // Timers stop while a phone is asleep: catch up when the page is looked at again.
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);
  useEffect(() => {
    setSaved(saveState(state) && saveSettings(SETTINGS_KEY, settings));
  }, [state, settings]);

  const hardness = useMemo(() => hardnessFor({ manualMgL: settings.waterHardnessMgL, postcode: settings.postcode }), [settings.waterHardnessMgL, settings.postcode]);

  // ── The room: what the person typed, else their local weather, else an assumption ──
  const [busy, setBusy] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const lastTry = useRef(0);
  const readWeather = async () => {
    lastTry.current = Date.now();
    setBusy(true);
    setWeatherError(null);
    const r = await detectWeather();
    setBusy(false);
    setNow(new Date());
    if (r.ok) setState((s) => ({ ...s, useWeather: true, weather: { tempC: r.tempC, hourly: r.hourly, at: r.at } }));
    else setWeatherError(failureMessage(r.reason));
  };
  const typed = settings.kitchenTempC > 0;
  const { useWeather, weather } = state;
  useEffect(() => {
    // Only when it would be used, and only while someone is looking.
    if (!useWeather || typed || busy || document.visibilityState === 'hidden') return;
    const stale = !weather || now.getTime() - weather.at > AUTO_TEMP_MAX_AGE_MS;
    if (stale && Date.now() - lastTry.current > RETRY_MS) void readWeather();
  }, [useWeather, typed, busy, weather, now]);
  const outdoors = useMemo(() => (useWeather ? outdoorMean(weather, now.getTime()) : null), [useWeather, weather, now]);
  const room: Room = typed
    ? { tempC: settings.kitchenTempC, source: 'typed' }
    : outdoors !== null
      ? { tempC: outdoors, source: 'weather' }
      : { tempC: ASSUMED_ROOM_C, source: 'assumed' };
  const roomTempC = room.tempC;
  const outcome = useMemo(
    () => readyTime(state.form, { roomTempC, hardness: hardness.hardness, unitSystem: settings.units }),
    [state.form, roomTempC, hardness, settings.units],
  );
  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo(0, 0);
  };
  const setMixedAt = (mixedAt: string | null) => {
    setNow(new Date());
    setState((s) => ({ ...s, mixedAt }));
    window.scrollTo(0, 0);
  };

  return (
    <div className="app">
      <Header title={TITLES[tab]} subtitle={SUBTITLES[tab]} logo={<span className="logo"><BreadLogo /></span>} />
      <main>
        {tab === 'calc' && (
          <Calculator
            form={state.form}
            setForm={(form) => setState((s) => ({ ...s, form }))}
            settings={settings}
            setSettings={setSettings}
            outcome={outcome}
            room={room}
            weather={{
              on: useWeather,
              busy,
              error: weatherError,
              turnOn: () => void readWeather(),
              turnOff: () => {
                setWeatherError(null);
                setState((s) => ({ ...s, useWeather: false, weather: null }));
              },
            }}
            hardness={hardness}
            now={now}
            mixedAt={state.mixedAt ? new Date(state.mixedAt) : null}
            onMixed={() => setMixedAt(new Date().toISOString())}
            onNotMixed={() => setMixedAt(null)}
            goSettings={() => go('settings')}
          />
        )}
        {tab === 'more' && <MorePage current="bread" settingsHint="Water hardness, units and theme." onSettings={() => go('settings')} />}
        {tab === 'settings' && (
          <SettingsPage
            settings={settings}
            onChange={setSettings}
            saved={saved}
            onReset={() => {
              if (!window.confirm('Reset the calculator and settings on this device? This also deletes any starter log and saved loaves kept by the older version.')) return;
              resetAll();
              setState(DEFAULT_STATE);
              setSettings(DEFAULT_SETTINGS);
              setWeatherError(null);
            }}
          />
        )}
      </main>
      <TabBar tabs={TABS} active={tab === 'settings' ? 'more' : tab} onChange={go} />
    </div>
  );
}
