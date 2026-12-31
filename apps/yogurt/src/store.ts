import { loadSettings } from '@sourdough/core/settings';
import { loadJson, removeKey, saveJson } from '@sourdough/core/storage';
import { DEFAULT_STATE, fromV1, normalizeState, type AppState } from './state';

/** Versioned, and scoped to this app by the origin: each calculator keeps its own on this device. */
export const STATE_KEY = 'yogurt.v2';
export const SETTINGS_KEY = 'yogurt.settings.v1';
/** Kept by the first version. Read once, and left alone until a reset. */
export const V1_STATE_KEY = 'yogurt.v1';

export function loadState(): AppState {
  const now = loadJson<AppState | null>(STATE_KEY, null, (r) => normalizeState(r));
  return now ?? loadJson(V1_STATE_KEY, DEFAULT_STATE, (r) => fromV1(r, loadSettings(SETTINGS_KEY).kitchenTempC));
}
export const saveState = (s: AppState): boolean => saveJson(STATE_KEY, s);

export const resetAll = (): void => {
  for (const k of [STATE_KEY, SETTINGS_KEY, V1_STATE_KEY]) removeKey(k);
};
