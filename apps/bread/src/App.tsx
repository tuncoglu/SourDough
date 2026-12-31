import { useEffect, useMemo, useState } from 'react';
import { hardnessFor } from '@sourdough/calc/lib/hardnessFor';
import { ASSUMED_ROOM_C, readyTime } from '@sourdough/calc/lib/readyTime';
import { DEFAULT_SETTINGS, applyTheme, loadSettings, saveSettings, type Settings } from '@sourdough/core/settings';
import { Header, MorePage, TabBar, type TabDef } from '@sourdough/ui/components';
import './bread.css';
import { Calculator } from './Calculator';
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
  const roomTempC = settings.kitchenTempC > 0 ? settings.kitchenTempC : ASSUMED_ROOM_C;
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
            }}
          />
        )}
      </main>
      <TabBar tabs={TABS} active={tab === 'settings' ? 'more' : tab} onChange={go} />
    </div>
  );
}
