import type { Settings } from '@sourdough/core/settings';
import { HardnessCard } from '@sourdough/ui/HardnessCard';
import { SettingsScreen } from '@sourdough/ui/SettingsScreen';

interface Props {
  settings: Settings;
  onChange: (s: Settings) => void;
  onReset: () => void;
  saved: boolean;
}

export function SettingsPage({ settings, onChange, onReset, saved }: Props) {
  return (
    <SettingsScreen
      settings={settings}
      onChange={onChange}
      onReset={onReset}
      saved={saved}
      afterKitchen={
        <HardnessCard
          settings={settings}
          onChange={onChange}
          canLocate={false}
          why="Hard water makes a tighter dough and soft water a slacker one. It does not change the rise time here: no measurements were found to base a figure on."
        />
      }
    />
  );
}
