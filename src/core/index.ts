export {
  STORAGE_KEY,
  COMPARE_MAX_CARDS,
  HISTORY_MAX_ITEMS,
  RECENT_ANTI_REPEAT_WINDOW,
  WHEEL_WINDOW_SIZE,
  DIMENSION_KEYS,
  WORKSPACE_TABS,
  CATALYST_LENSES,
  DIMENSION_META,
} from './types';

export type {
  DimensionKey,
  WorkspaceTab,
  CatalystLens,
  DimensionMeta,
  WheelSlice,
  IdeaPack,
  SpinCombo,
  HistoryEntry,
  ParentSnapshot,
  SavedIdea,
  CompareCard,
  SprintSpark,
  SprintSession,
  AppPreferences,
  CatalystTemplate,
  Notice,
  PersistedState,
  AppState,
} from './types';

export { SEED_PACKS, SEED_SLICES, SEED_CATALYSTS } from '../data';

export { createId } from './ids';

export {
  getActiveSlices,
  pickRandomSlice,
  buildWheelWindow,
  spinComboFromPools,
} from './random';
export type { SpinResult } from './random';

export {
  createDefaultPersistedState,
  validatePersistedState,
  loadPersistedState,
  savePersistedState,
} from './storage';

export { playTickSound } from './audio';

export {
  exportIdeasToMarkdown,
  serializeBackup,
  parseBackupJson,
  mergeBackupState,
} from './export';

export { AppProvider, useAppStore, createInitialAppState, appReducer } from './store';
export type { AppAction, AppProviderProps } from './store';
