import { useEffect, useMemo, useState } from 'react';
import { rememberBatch, yogurtReady } from '@sourdough/calc/lib/yogurtReady';
import { DEFAULT_SETTINGS, applyTheme, loadSettings, saveSettings, type Settings } from '@sourdough/core/settings';
import { Header, MorePage, TabBar, type TabDef } from '@sourdough/ui/components';
import { SettingsScreen } from '@sourdough/ui/SettingsScreen';
import { Calculator } from './Calculator';
import { YogurtLogo } from './Logo';
import { DEFAULT_STATE, type AppState } from './state';
import { SETTINGS_KEY, loadState, resetAll, saveState } from './store';

type Tab = 'calc' | 'more' | 'settings';
const TABS: TabDef<Tab>[] = [
  { id: 'calc', label: 'Calculator' },
  { id: 'more', label: 'More' },
];
const TITLES: Record<Tab, string> = { calc: 'Yogurt', more: 'More', settings: 'Settings' };
const SUBTITLES: Record<Tab, string> = {
  calc: 'How long until the yogurt is set?',
  more: 'Settings and the other calculators.',
  settings: 'Units and theme.',
};

const HOUR = 3_600_000;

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

  const outcome = useMemo(() => yogurtReady(state.form), [state.form]);
  const go = (t: Tab) => {
    setTab(t);
    window.scrollTo(0, 0);
  };
  /** A step in the batch: the answer at the top changes, so show it. */
  const step = (change: (s: AppState, at: Date) => AppState) => {
    const at = new Date();
    setNow(at);
    setState((s) => change(s, at));
    window.scrollTo(0, 0);
  };

  return (
    <div className="app">
      <Header title={TITLES[tab]} subtitle={SUBTITLES[tab]} logo={<span className="logo"><YogurtLogo /></span>} />
      <main>
        {tab === 'calc' && (
          <Calculator
            form={state.form}
            setForm={(form) => setState((s) => ({ ...s, form }))}
            units={settings.units}
            outcome={outcome}
            now={now}
            mixedAt={state.mixedAt ? new Date(state.mixedAt) : null}
            setAt={state.setAt ? new Date(state.setAt) : null}
            onMixed={() => step((s, at) => ({ ...s, mixedAt: at.toISOString(), setAt: null }))}
            onSet={() =>
              step((s, at) => ({
                ...s,
                setAt: at.toISOString(),
                form: s.mixedAt ? rememberBatch(s.form, (at.getTime() - new Date(s.mixedAt).getTime()) / HOUR) : s.form,
              }))
            }
            onDone={() => step((s) => ({ ...s, mixedAt: null, setAt: null }))}
          />
        )}
        {tab === 'more' && <MorePage current="yogurt" settingsHint="Units and theme." onSettings={() => go('settings')} />}
        {tab === 'settings' && (
          <SettingsScreen
            settings={settings}
            onChange={setSettings}
            saved={saved}
            onReset={() => {
              if (!window.confirm('Reset the calculator and settings on this device?')) return;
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
