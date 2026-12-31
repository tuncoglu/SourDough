import { loadJson, removeKey, saveJson } from '@sourdough/core/storage';
import { DEFAULT_STATE, fromV1, normalizeState, type AppState } from './state';

/** Versioned, and scoped to this app by the origin: each calculator keeps its own on this device. */
export const STATE_KEY = 'bread.v2';
export const SETTINGS_KEY = 'bread.settings.v1';
/** Kept by the first version: the loaf in percentages, the feeding log and the saved loaves. Left alone until a reset. */
export const V1_KEYS = { state: 'bread.v1', feedings: 'bread.feedings.v1', loaves: 'bread.loaves.v1' } as const;

export function loadState(): AppState {
  const now = loadJson<AppState | null>(STATE_KEY, null, (r) => normalizeState(r));
  return now ?? loadJson(V1_KEYS.state, DEFAULT_STATE, (r) => fromV1(r));
}
export const saveState = (s: AppState): boolean => saveJson(STATE_KEY, s);

export const resetAll = (): void => {
  for (const k of [STATE_KEY, SETTINGS_KEY, ...Object.values(V1_KEYS)]) removeKey(k);
};
