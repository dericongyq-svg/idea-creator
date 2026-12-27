export type DimensionKey = 'who' | 'doingWhat' | 'where' | 'forWhat';

export type WorkspaceTab = 'spin' | 'sprint' | 'compare' | 'vault' | 'pools';

export type CatalystLens = 'website' | 'twist' | 'constraint' | 'audience';

export interface DimensionMeta {
  key: DimensionKey;
  label: string;
  shortLabel: string;
  placeholder: string;
  accentColor: string;
  softColor: string;
  inkColor: string;
  accentVar: string;
  softVar: string;
  inkVar: string;
}

export interface WheelSlice {
  id: string;
  dimension: DimensionKey;
  text: string;
  packId: string;
  enabled: boolean;
  isCustom: boolean;
}

export interface IdeaPack {
  id: string;
  name: string;
  description: string;
  color: string;
  enabled: boolean;
  isCustom: boolean;
}

export interface SpinCombo {
  who: string;
  doingWhat: string;
  where: string;
  forWhat: string;
  sliceIds?: Partial<Record<DimensionKey, string>>;
}

export interface HistoryEntry {
  id: string;
  combo: SpinCombo;
  spunAt: string;
  activePackIds: string[];
}

export interface ParentSnapshot {
  id: string;
  title: string;
}

export interface SavedIdea {
  id: string;
  title: string;
  combo: SpinCombo;
  notes: string;
  tags: string[];
  rating: number;
  starred: boolean;
  catalystPrompt?: string;
  parentIds: string[];
  parentSnapshots: ParentSnapshot[];
  linkedIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CompareCard {
  id: string;
  sourceIdeaId?: string;
  combo: SpinCombo;
  title: string;
  notes: string;
  rating: number;
  addedAt: string;
}

export interface SprintSpark {
  id: string;
  combo: SpinCombo;
  note: string;
  capturedAt: string;
  promoted: boolean;
}

export interface SprintSession {
  status: 'idle' | 'running' | 'paused' | 'finished';
  durationSec: number;
  remainingSec: number;
  sparks: SprintSpark[];
  currentCombo: SpinCombo | null;
  startedAt?: string;
}

export interface AppPreferences {
  soundEnabled: boolean;
  quickSpin: boolean;
  activeTab: WorkspaceTab;
}

export interface CatalystTemplate {
  id: string;
  lens: CatalystLens;
  label: string;
  template: string;
}

export interface Notice {
  id: string;
  tone: 'info' | 'success' | 'warning';
  message: string;
}

export interface PersistedState {
  version: 1;
  packs: IdeaPack[];
  slices: WheelSlice[];
  savedIdeas: SavedIdea[];
  history: HistoryEntry[];
  compareCards: CompareCard[];
  preferences: AppPreferences;
}

export interface AppState extends PersistedState {
  currentCombo: SpinCombo | null;
  locks: Record<DimensionKey, boolean>;
  recentByDim: Record<DimensionKey, string[]>;
  sprint: SprintSession;
  notice: Notice | null;
}

export const STORAGE_KEY = 'idea-creator:v1';
export const COMPARE_MAX_CARDS = 6;
export const HISTORY_MAX_ITEMS = 50;
export const RECENT_ANTI_REPEAT_WINDOW = 10;
export const WHEEL_WINDOW_SIZE = 12;

export const DIMENSION_KEYS: readonly DimensionKey[] = [
  'who',
  'doingWhat',
  'where',
  'forWhat',
] as const;

export const WORKSPACE_TABS: readonly WorkspaceTab[] = [
  'spin',
  'sprint',
  'compare',
  'vault',
  'pools',
] as const;

export const CATALYST_LENSES: readonly CatalystLens[] = [
  'website',
  'twist',
  'constraint',
  'audience',
] as const;

export const DIMENSION_META: Record<DimensionKey, DimensionMeta> = {
  who: {
    key: 'who',
    label: 'Who',
    shortLabel: 'Who',
    placeholder: 'Character, team, or creature',
    accentColor: '#4f46e5',
    softColor: '#eef2ff',
    inkColor: '#3730a3',
    accentVar: 'var(--accent-who)',
    softVar: 'var(--accent-who-soft)',
    inkVar: 'var(--accent-who-ink)',
  },
  doingWhat: {
    key: 'doingWhat',
    label: 'Doing What',
    shortLabel: 'Action',
    placeholder: 'Action or core mechanic',
    accentColor: '#c2410c',
    softColor: '#fff7ed',
    inkColor: '#9a3412',
    accentVar: 'var(--accent-doing)',
    softVar: 'var(--accent-doing-soft)',
    inkVar: 'var(--accent-doing-ink)',
  },
  where: {
    key: 'where',
    label: 'Where',
    shortLabel: 'Place',
    placeholder: 'Setting, medium, or venue',
    accentColor: '#0f766e',
    softColor: '#f0fdfa',
    inkColor: '#115e59',
    accentVar: 'var(--accent-where)',
    softVar: 'var(--accent-where-soft)',
    inkVar: 'var(--accent-where-ink)',
  },
  forWhat: {
    key: 'forWhat',
    label: 'For What',
    shortLabel: 'Goal',
    placeholder: 'Outcome, stakes, or payoff',
    accentColor: '#be123c',
    softColor: '#fff1f2',
    inkColor: '#9f1239',
    accentVar: 'var(--accent-forWhat)',
    softVar: 'var(--accent-forWhat-soft)',
    inkVar: 'var(--accent-forWhat-ink)',
  },
};
