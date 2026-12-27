import { SEED_PACKS, SEED_SLICES } from '../data';
import {
  COMPARE_MAX_CARDS,
  DIMENSION_KEYS,
  HISTORY_MAX_ITEMS,
  STORAGE_KEY,
  WORKSPACE_TABS,
} from './types';
import type {
  AppPreferences,
  CompareCard,
  DimensionKey,
  HistoryEntry,
  IdeaPack,
  ParentSnapshot,
  PersistedState,
  SavedIdea,
  SpinCombo,
  WheelSlice,
  WorkspaceTab,
} from './types';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isDimensionKey(value: unknown): value is DimensionKey {
  return typeof value === 'string' && (DIMENSION_KEYS as readonly string[]).includes(value);
}

function isWorkspaceTab(value: unknown): value is WorkspaceTab {
  return typeof value === 'string' && (WORKSPACE_TABS as readonly string[]).includes(value);
}

function isSpinCombo(value: unknown): value is SpinCombo {
  if (!isRecord(value)) return false;
  if (
    typeof value.who !== 'string' ||
    typeof value.doingWhat !== 'string' ||
    typeof value.where !== 'string' ||
    typeof value.forWhat !== 'string'
  ) {
    return false;
  }
  if (value.sliceIds !== undefined) {
    if (!isRecord(value.sliceIds)) return false;
    for (const [k, v] of Object.entries(value.sliceIds)) {
      if (!isDimensionKey(k)) return false;
      if (v !== undefined && typeof v !== 'string') return false;
    }
  }
  return true;
}

function isIdeaPack(value: unknown): value is IdeaPack {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isNonEmptyString(value.name) &&
    typeof value.description === 'string' &&
    typeof value.color === 'string' &&
    typeof value.enabled === 'boolean' &&
    typeof value.isCustom === 'boolean'
  );
}

function isWheelSlice(value: unknown): value is WheelSlice {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isDimensionKey(value.dimension) &&
    isNonEmptyString(value.text) &&
    isNonEmptyString(value.packId) &&
    typeof value.enabled === 'boolean' &&
    typeof value.isCustom === 'boolean'
  );
}

function isParentSnapshot(value: unknown): value is ParentSnapshot {
  return isRecord(value) && isNonEmptyString(value.id) && typeof value.title === 'string';
}

function isSavedIdea(value: unknown): value is SavedIdea {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    typeof value.title === 'string' &&
    isSpinCombo(value.combo) &&
    typeof value.notes === 'string' &&
    isStringArray(value.tags) &&
    typeof value.rating === 'number' &&
    Number.isFinite(value.rating) &&
    typeof value.starred === 'boolean' &&
    (value.catalystPrompt === undefined || typeof value.catalystPrompt === 'string') &&
    isStringArray(value.parentIds) &&
    Array.isArray(value.parentSnapshots) &&
    value.parentSnapshots.every(isParentSnapshot) &&
    isStringArray(value.linkedIds) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  );
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    isSpinCombo(value.combo) &&
    typeof value.spunAt === 'string' &&
    isStringArray(value.activePackIds)
  );
}

function isCompareCard(value: unknown): value is CompareCard {
  if (!isRecord(value)) return false;
  return (
    isNonEmptyString(value.id) &&
    (value.sourceIdeaId === undefined || typeof value.sourceIdeaId === 'string') &&
    isSpinCombo(value.combo) &&
    typeof value.title === 'string' &&
    typeof value.notes === 'string' &&
    typeof value.rating === 'number' &&
    Number.isFinite(value.rating) &&
    typeof value.addedAt === 'string'
  );
}

function isAppPreferences(value: unknown): value is AppPreferences {
  if (!isRecord(value)) return false;
  return (
    typeof value.soundEnabled === 'boolean' &&
    typeof value.quickSpin === 'boolean' &&
    isWorkspaceTab(value.activeTab)
  );
}

function cloneCombo(combo: SpinCombo): SpinCombo {
  return {
    who: combo.who,
    doingWhat: combo.doingWhat,
    where: combo.where,
    forWhat: combo.forWhat,
    ...(combo.sliceIds ? { sliceIds: { ...combo.sliceIds } } : {}),
  };
}

export function createDefaultPersistedState(): PersistedState {
  return {
    version: 1,
    packs: SEED_PACKS.map((p) => ({ ...p })),
    slices: SEED_SLICES.map((s) => ({ ...s })),
    savedIdeas: [],
    history: [],
    compareCards: [],
    preferences: {
      soundEnabled: true,
      quickSpin: false,
      activeTab: 'spin',
    },
  };
}

export function validatePersistedState(
  input: unknown
): { ok: true; data: PersistedState } | { ok: false; error: string } {
  if (!isRecord(input)) {
    return { ok: false, error: 'Backup must be a JSON object.' };
  }
  if (input.version !== 1) {
    return { ok: false, error: 'Unsupported backup version. Expected version 1.' };
  }
  if (!Array.isArray(input.packs) || !input.packs.every(isIdeaPack)) {
    return { ok: false, error: 'Backup field "packs" is missing or invalid.' };
  }
  if (!Array.isArray(input.slices) || !input.slices.every(isWheelSlice)) {
    return { ok: false, error: 'Backup field "slices" is missing or invalid.' };
  }
  if (!Array.isArray(input.savedIdeas) || !input.savedIdeas.every(isSavedIdea)) {
    return { ok: false, error: 'Backup field "savedIdeas" is missing or invalid.' };
  }
  if (!Array.isArray(input.history) || !input.history.every(isHistoryEntry)) {
    return { ok: false, error: 'Backup field "history" is missing or invalid.' };
  }
  if (!Array.isArray(input.compareCards) || !input.compareCards.every(isCompareCard)) {
    return { ok: false, error: 'Backup field "compareCards" is missing or invalid.' };
  }
  if (!isAppPreferences(input.preferences)) {
    return { ok: false, error: 'Backup field "preferences" is missing or invalid.' };
  }

  return {
    ok: true,
    data: {
      version: 1,
      packs: input.packs.map((p) => ({ ...p })),
      slices: input.slices.map((s) => ({ ...s })),
      savedIdeas: input.savedIdeas.map((idea) => ({
        ...idea,
        combo: cloneCombo(idea.combo),
        tags: [...idea.tags],
        parentIds: [...idea.parentIds],
        parentSnapshots: idea.parentSnapshots.map((snap) => ({ ...snap })),
        linkedIds: [...idea.linkedIds],
      })),
      history: input.history.slice(0, HISTORY_MAX_ITEMS).map((entry) => ({
        ...entry,
        combo: cloneCombo(entry.combo),
        activePackIds: [...entry.activePackIds],
      })),
      compareCards: input.compareCards.slice(0, COMPARE_MAX_CARDS).map((card) => ({
        ...card,
        combo: cloneCombo(card.combo),
      })),
      preferences: { ...input.preferences },
    },
  };
}

function getSafeBrowserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadPersistedState(storage?: Pick<Storage, 'getItem'>): PersistedState {
  const target = storage ?? getSafeBrowserStorage();
  if (!target) {
    return createDefaultPersistedState();
  }

  try {
    const raw = target.getItem(STORAGE_KEY);
    if (!raw) {
      return createDefaultPersistedState();
    }
    const parsed: unknown = JSON.parse(raw);
    const validated = validatePersistedState(parsed);
    if (!validated.ok) {
      return createDefaultPersistedState();
    }
    return validated.data;
  } catch {
    return createDefaultPersistedState();
  }
}

export function savePersistedState(
  state: PersistedState,
  storage?: Pick<Storage, 'setItem'>
): boolean {
  const target = storage ?? getSafeBrowserStorage();
  if (!target) {
    return false;
  }

  try {
    const payload: PersistedState = {
      version: 1,
      packs: state.packs,
      slices: state.slices,
      savedIdeas: state.savedIdeas,
      history: state.history,
      compareCards: state.compareCards,
      preferences: state.preferences,
    };
    target.setItem(STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}
