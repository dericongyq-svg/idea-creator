import { createContext, useContext, useEffect, useReducer, useRef } from 'react';
import type { Dispatch, ReactNode } from 'react';
import { SEED_PACKS, SEED_SLICES } from '../data';
import { createId } from './ids';
import { mergeBackupState } from './export';
import { createDefaultPersistedState, loadPersistedState, savePersistedState } from './storage';
import {
  COMPARE_MAX_CARDS,
  DIMENSION_KEYS,
  HISTORY_MAX_ITEMS,
  RECENT_ANTI_REPEAT_WINDOW,
  WORKSPACE_TABS,
} from './types';
import type {
  AppPreferences,
  AppState,
  CompareCard,
  DimensionKey,
  IdeaPack,
  Notice,
  ParentSnapshot,
  PersistedState,
  SavedIdea,
  SpinCombo,
  WheelSlice,
  WorkspaceTab,
} from './types';

export type AppAction =
  | { type: 'SET_TAB'; tab: WorkspaceTab }
  | { type: 'SET_PREFERENCES'; preferences: Partial<AppPreferences> }
  | { type: 'RECORD_SPIN'; combo: SpinCombo; spunAt?: string; activePackIds?: string[] }
  | { type: 'TOGGLE_LOCK'; dimension: DimensionKey }
  | { type: 'SET_ALL_LOCKS'; locked: boolean }
  | { type: 'SET_CURRENT_COMBO'; combo: SpinCombo | null }
  | { type: 'TOGGLE_PACK'; packId: string }
  | { type: 'ENABLE_ALL_PACKS' }
  | {
      type: 'ADD_PACK';
      pack: { id?: string; name: string; description: string; color: string; enabled?: boolean };
    }
  | {
      type: 'RENAME_PACK';
      packId: string;
      name: string;
      description?: string;
      color?: string;
    }
  | { type: 'DELETE_PACK'; packId: string }
  | { type: 'ADD_SLICES'; packId: string; dimension: DimensionKey; texts: string[] }
  | {
      type: 'UPDATE_SLICE';
      sliceId: string;
      text: string;
      enabled?: boolean;
      dimension?: DimensionKey;
    }
  | { type: 'DELETE_SLICE'; sliceId: string }
  | { type: 'TOGGLE_SLICE'; sliceId: string }
  | { type: 'IMPORT_PACK'; pack: IdeaPack; slices: WheelSlice[] }
  | { type: 'RESET_BUILTIN_DEFAULTS'; keepCustom?: boolean }
  | {
      type: 'SAVE_IDEA';
      idea: {
        id?: string;
        title: string;
        combo: SpinCombo;
        notes?: string;
        tags?: string[];
        rating?: number;
        starred?: boolean;
        catalystPrompt?: string;
        parentIds?: string[];
        parentSnapshots?: ParentSnapshot[];
        linkedIds?: string[];
        createdAt?: string;
      };
    }
  | {
      type: 'UPDATE_IDEA';
      id: string;
      patch: Partial<
        Pick<
          SavedIdea,
          'title' | 'combo' | 'notes' | 'tags' | 'rating' | 'starred' | 'catalystPrompt'
        >
      >;
    }
  | { type: 'DELETE_IDEA'; id: string }
  | { type: 'LINK_IDEAS'; ideaIdA: string; ideaIdB: string }
  | { type: 'UNLINK_IDEAS'; ideaIdA: string; ideaIdB: string }
  | {
      type: 'ADD_TO_COMPARE';
      card: {
        id?: string;
        sourceIdeaId?: string;
        combo: SpinCombo;
        title: string;
        notes?: string;
        rating?: number;
        addedAt?: string;
      };
    }
  | {
      type: 'UPDATE_COMPARE_CARD';
      id: string;
      patch: Partial<Pick<CompareCard, 'title' | 'notes' | 'rating' | 'combo'>>;
    }
  | { type: 'REMOVE_COMPARE_CARD'; id: string }
  | { type: 'CLEAR_COMPARE' }
  | { type: 'SYNC_COMPARE_TO_VAULT'; cardId: string; mode: 'update' | 'copy' }
  | {
      type: 'SAVE_MASHUP_TO_VAULT';
      mashup: {
        id?: string;
        title: string;
        combo: SpinCombo;
        notes?: string;
        tags?: string[];
        rating?: number;
        starred?: boolean;
        catalystPrompt?: string;
      };
      parentCompareCardIds: string[];
    }
  | {
      type: 'LINK_COMPARE_OR_VAULT_IDEAS';
      a: { kind: 'compare' | 'vault'; id: string };
      b: { kind: 'compare' | 'vault'; id: string };
    }
  | {
      type: 'SPRINT_START';
      durationSec: number;
      combo?: SpinCombo | null;
      startedAt?: string;
    }
  | { type: 'SPRINT_PAUSE' }
  | { type: 'SPRINT_RESUME' }
  | { type: 'SPRINT_TICK'; deltaSec?: number }
  | { type: 'SPRINT_FINISH' }
  | { type: 'SPRINT_RESET'; durationSec?: number }
  | { type: 'SPRINT_SET_COMBO'; combo: SpinCombo | null }
  | {
      type: 'SPRINT_CAPTURE_SPARK';
      combo: SpinCombo;
      note: string;
      id?: string;
      capturedAt?: string;
    }
  | {
      type: 'SPRINT_PROMOTE_SPARKS';
      sparkIds: string[];
      target: 'vault' | 'compare' | 'both';
    }
  | { type: 'IMPORT_BACKUP'; data: PersistedState; mode: 'merge' | 'replace' }
  | { type: 'CLEAR_HISTORY' }
  | { type: 'DISMISS_NOTICE' }
  | { type: 'SHOW_NOTICE'; tone: Notice['tone']; message: string };

const DEFAULT_SPRINT_DURATION = 180;

function makeNotice(tone: Notice['tone'], message: string): Notice {
  return { id: createId('notice'), tone, message };
}

function nowIso(): string {
  return new Date().toISOString();
}

function deriveTitle(combo: SpinCombo, fallbackNote?: string): string {
  const note = fallbackNote?.trim();
  if (note) {
    return note.length > 72 ? `${note.slice(0, 69).trimEnd()}...` : note;
  }
  const combined = `${combo.who} ${combo.doingWhat}`.trim();
  return combined.length > 72 ? `${combined.slice(0, 69).trimEnd()}...` : combined || 'Untitled Idea';
}

function addUniqueId(ids: string[], id: string): string[] {
  return ids.includes(id) ? ids : [...ids, id];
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

function promoteCompareCard(
  card: CompareCard,
  timestamp: string
): SavedIdea {
  return {
    id: createId('idea'),
    title: card.title.trim() || deriveTitle(card.combo),
    combo: cloneCombo(card.combo),
    notes: card.notes,
    tags: [],
    rating: card.rating,
    starred: false,
    parentIds: [],
    parentSnapshots: [],
    linkedIds: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

function parseTabFromHash(hash: string): WorkspaceTab | null {
  const cleaned = hash.replace(/^#/, '').trim().toLowerCase();
  return (WORKSPACE_TABS as readonly string[]).includes(cleaned)
    ? (cleaned as WorkspaceTab)
    : null;
}

function extractPersistedState(state: AppState): PersistedState {
  return {
    version: 1,
    packs: state.packs,
    slices: state.slices,
    savedIdeas: state.savedIdeas,
    history: state.history,
    compareCards: state.compareCards,
    preferences: state.preferences,
  };
}

export function createInitialAppState(persisted?: PersistedState): AppState {
  const base = persisted ?? createDefaultPersistedState();
  return {
    version: 1,
    packs: base.packs.map((p) => ({ ...p })),
    slices: base.slices.map((s) => ({ ...s })),
    savedIdeas: base.savedIdeas.map((idea) => ({
      ...idea,
      combo: cloneCombo(idea.combo),
      tags: [...idea.tags],
      parentIds: [...idea.parentIds],
      parentSnapshots: idea.parentSnapshots.map((snap) => ({ ...snap })),
      linkedIds: [...idea.linkedIds],
    })),
    history: base.history.map((entry) => ({
      ...entry,
      combo: cloneCombo(entry.combo),
      activePackIds: [...entry.activePackIds],
    })),
    compareCards: base.compareCards.map((card) => ({
      ...card,
      combo: cloneCombo(card.combo),
    })),
    preferences: { ...base.preferences },
    currentCombo: null,
    locks: {
      who: false,
      doingWhat: false,
      where: false,
      forWhat: false,
    },
    recentByDim: {
      who: [],
      doingWhat: [],
      where: [],
      forWhat: [],
    },
    sprint: {
      status: 'idle',
      durationSec: DEFAULT_SPRINT_DURATION,
      remainingSec: DEFAULT_SPRINT_DURATION,
      sparks: [],
      currentCombo: null,
    },
    notice: null,
  };
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'SET_TAB':
      if (state.preferences.activeTab === action.tab) return state;
      return {
        ...state,
        preferences: { ...state.preferences, activeTab: action.tab },
      };

    case 'SET_PREFERENCES':
      return {
        ...state,
        preferences: { ...state.preferences, ...action.preferences },
      };

    case 'RECORD_SPIN': {
      const spunAt = action.spunAt ?? nowIso();
      const activePackIds =
        action.activePackIds ?? state.packs.filter((p) => p.enabled).map((p) => p.id);
      const combo = cloneCombo(action.combo);
      const entry = {
        id: createId('hist'),
        combo,
        spunAt,
        activePackIds,
      };
      const nextRecent: Record<DimensionKey, string[]> = { ...state.recentByDim };
      for (const dim of DIMENSION_KEYS) {
        if (!state.locks[dim] && combo.sliceIds?.[dim]) {
          const sliceId = combo.sliceIds[dim] as string;
          const deduped = [sliceId, ...nextRecent[dim].filter((id) => id !== sliceId)];
          nextRecent[dim] = deduped.slice(0, RECENT_ANTI_REPEAT_WINDOW);
        }
      }
      return {
        ...state,
        currentCombo: combo,
        history: [entry, ...state.history].slice(0, HISTORY_MAX_ITEMS),
        recentByDim: nextRecent,
      };
    }

    case 'TOGGLE_LOCK':
      return {
        ...state,
        locks: {
          ...state.locks,
          [action.dimension]: !state.locks[action.dimension],
        },
      };

    case 'SET_ALL_LOCKS':
      return {
        ...state,
        locks: {
          who: action.locked,
          doingWhat: action.locked,
          where: action.locked,
          forWhat: action.locked,
        },
      };

    case 'SET_CURRENT_COMBO':
      return {
        ...state,
        currentCombo: action.combo ? cloneCombo(action.combo) : null,
      };

    case 'TOGGLE_PACK':
      return {
        ...state,
        packs: state.packs.map((pack) =>
          pack.id === action.packId ? { ...pack, enabled: !pack.enabled } : pack
        ),
      };

    case 'ENABLE_ALL_PACKS':
      return {
        ...state,
        packs: state.packs.map((pack) => (pack.enabled ? pack : { ...pack, enabled: true })),
        notice: makeNotice('success', 'Pure Chaos activated — all packs enabled.'),
      };

    case 'ADD_PACK': {
      const name = action.pack.name.trim();
      if (!name) return state;
      const newPack: IdeaPack = {
        id: action.pack.id?.trim() || createId('pack'),
        name,
        description: action.pack.description.trim(),
        color: action.pack.color || '#4f46e5',
        enabled: action.pack.enabled ?? true,
        isCustom: true,
      };
      return {
        ...state,
        packs: [...state.packs, newPack],
        notice: makeNotice('success', `Created pack "${newPack.name}".`),
      };
    }

    case 'RENAME_PACK': {
      const name = action.name.trim();
      if (!name) return state;
      return {
        ...state,
        packs: state.packs.map((pack) =>
          pack.id === action.packId
            ? {
                ...pack,
                name,
                ...(action.description !== undefined ? { description: action.description } : {}),
                ...(action.color !== undefined ? { color: action.color } : {}),
              }
            : pack
        ),
      };
    }

    case 'DELETE_PACK': {
      const target = state.packs.find((p) => p.id === action.packId);
      if (!target) return state;
      if (!target.isCustom) {
        return {
          ...state,
          notice: makeNotice('warning', 'Built-in packs cannot be deleted — toggle them off instead.'),
        };
      }
      return {
        ...state,
        packs: state.packs.filter((p) => p.id !== action.packId),
        slices: state.slices.filter((s) => s.packId !== action.packId),
        notice: makeNotice('info', `Deleted custom pack "${target.name}".`),
      };
    }

    case 'ADD_SLICES': {
      if (!state.packs.some((p) => p.id === action.packId)) return state;
      const existingNormalized = new Set(
        state.slices
          .filter((s) => s.packId === action.packId && s.dimension === action.dimension)
          .map((s) => s.text.trim().toLowerCase())
      );

      const additions: WheelSlice[] = [];
      for (const raw of action.texts) {
        const text = raw.trim();
        const key = text.toLowerCase();
        if (!text || existingNormalized.has(key)) continue;
        existingNormalized.add(key);
        additions.push({
          id: createId('slice'),
          dimension: action.dimension,
          text,
          packId: action.packId,
          enabled: true,
          isCustom: true,
        });
      }

      if (additions.length === 0) return state;
      return {
        ...state,
        slices: [...state.slices, ...additions],
      };
    }

    case 'UPDATE_SLICE': {
      const text = action.text.trim();
      if (!text) return state;
      return {
        ...state,
        slices: state.slices.map((slice) =>
          slice.id === action.sliceId
            ? {
                ...slice,
                text,
                ...(action.enabled !== undefined ? { enabled: action.enabled } : {}),
                ...(action.dimension !== undefined ? { dimension: action.dimension } : {}),
              }
            : slice
        ),
      };
    }

    case 'DELETE_SLICE':
      return {
        ...state,
        slices: state.slices.filter((s) => s.id !== action.sliceId),
      };

    case 'TOGGLE_SLICE':
      return {
        ...state,
        slices: state.slices.map((slice) =>
          slice.id === action.sliceId ? { ...slice, enabled: !slice.enabled } : slice
        ),
      };

    case 'IMPORT_PACK': {
      const incomingPackId = state.packs.some((p) => p.id === action.pack.id)
        ? createId('pack')
        : action.pack.id;
      const newPack: IdeaPack = {
        ...action.pack,
        id: incomingPackId,
        isCustom: true,
        enabled: true,
      };
      const existingSliceIds = new Set(state.slices.map((s) => s.id));
      const newSlices: WheelSlice[] = action.slices
        .filter((s) => s.text.trim().length > 0)
        .map((s) => {
          const id = existingSliceIds.has(s.id) ? createId('slice') : s.id;
          existingSliceIds.add(id);
          return {
            ...s,
            id,
            text: s.text.trim(),
            packId: incomingPackId,
            isCustom: true,
          };
        });
      return {
        ...state,
        packs: [...state.packs, newPack],
        slices: [...state.slices, ...newSlices],
        notice: makeNotice('success', `Imported pack "${newPack.name}" (${newSlices.length} slices).`),
      };
    }

    case 'RESET_BUILTIN_DEFAULTS': {
      const keepCustom = action.keepCustom ?? true;
      const customPacks = keepCustom ? state.packs.filter((p) => p.isCustom) : [];
      const customSlices = keepCustom ? state.slices.filter((s) => s.isCustom) : [];
      return {
        ...state,
        packs: [...SEED_PACKS.map((p) => ({ ...p })), ...customPacks],
        slices: [...SEED_SLICES.map((s) => ({ ...s })), ...customSlices],
        notice: makeNotice(
          'success',
          keepCustom
            ? 'Built-in packs and slices restored (custom items kept).'
            : 'All packs and slices reset to built-in defaults.'
        ),
      };
    }

    case 'SAVE_IDEA': {
      const timestamp = action.idea.createdAt ?? nowIso();
      const newIdea: SavedIdea = {
        id: action.idea.id?.trim() || createId('idea'),
        title: action.idea.title.trim() || deriveTitle(action.idea.combo),
        combo: cloneCombo(action.idea.combo),
        notes: action.idea.notes ?? '',
        tags: action.idea.tags ? [...action.idea.tags] : [],
        rating: action.idea.rating ?? 3,
        starred: action.idea.starred ?? false,
        ...(action.idea.catalystPrompt !== undefined
          ? { catalystPrompt: action.idea.catalystPrompt }
          : {}),
        parentIds: action.idea.parentIds ? [...action.idea.parentIds] : [],
        parentSnapshots: action.idea.parentSnapshots
          ? action.idea.parentSnapshots.map((s) => ({ ...s }))
          : [],
        linkedIds: action.idea.linkedIds ? [...action.idea.linkedIds] : [],
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      return {
        ...state,
        savedIdeas: [newIdea, ...state.savedIdeas],
        notice: makeNotice('success', `Saved "${newIdea.title}" to Vault.`),
      };
    }

    case 'UPDATE_IDEA': {
      const updatedAt = nowIso();
      return {
        ...state,
        savedIdeas: state.savedIdeas.map((idea) =>
          idea.id === action.id
            ? {
                ...idea,
                ...action.patch,
                ...(action.patch.combo ? { combo: cloneCombo(action.patch.combo) } : {}),
                ...(action.patch.tags ? { tags: [...action.patch.tags] } : {}),
                updatedAt,
              }
            : idea
        ),
      };
    }

    case 'DELETE_IDEA': {
      const target = state.savedIdeas.find((i) => i.id === action.id);
      if (!target) return state;
      return {
        ...state,
        savedIdeas: state.savedIdeas
          .filter((i) => i.id !== action.id)
          .map((idea) => ({
            ...idea,
            linkedIds: idea.linkedIds.filter((linkedId) => linkedId !== action.id),
            // parentSnapshots remain intentionally intact for remixed lineage history
          })),
        compareCards: state.compareCards.map((card) =>
          card.sourceIdeaId === action.id ? { ...card, sourceIdeaId: undefined } : card
        ),
        notice: makeNotice('info', `Deleted "${target.title}" from Vault.`),
      };
    }

    case 'LINK_IDEAS': {
      if (action.ideaIdA === action.ideaIdB) return state;
      const hasA = state.savedIdeas.some((i) => i.id === action.ideaIdA);
      const hasB = state.savedIdeas.some((i) => i.id === action.ideaIdB);
      if (!hasA || !hasB) return state;
      const updatedAt = nowIso();
      return {
        ...state,
        savedIdeas: state.savedIdeas.map((idea) => {
          if (idea.id === action.ideaIdA) {
            return { ...idea, linkedIds: addUniqueId(idea.linkedIds, action.ideaIdB), updatedAt };
          }
          if (idea.id === action.ideaIdB) {
            return { ...idea, linkedIds: addUniqueId(idea.linkedIds, action.ideaIdA), updatedAt };
          }
          return idea;
        }),
        notice: makeNotice('success', 'Linked ideas in Vault.'),
      };
    }

    case 'UNLINK_IDEAS': {
      const updatedAt = nowIso();
      return {
        ...state,
        savedIdeas: state.savedIdeas.map((idea) => {
          if (idea.id === action.ideaIdA) {
            return {
              ...idea,
              linkedIds: idea.linkedIds.filter((id) => id !== action.ideaIdB),
              updatedAt,
            };
          }
          if (idea.id === action.ideaIdB) {
            return {
              ...idea,
              linkedIds: idea.linkedIds.filter((id) => id !== action.ideaIdA),
              updatedAt,
            };
          }
          return idea;
        }),
      };
    }

    case 'ADD_TO_COMPARE': {
      if (state.compareCards.length >= COMPARE_MAX_CARDS) {
        return {
          ...state,
          notice: makeNotice(
            'warning',
            `Compare Board is full (max ${COMPARE_MAX_CARDS} cards). Remove one before adding another.`
          ),
        };
      }
      const card: CompareCard = {
        id: action.card.id?.trim() || createId('cmp'),
        ...(action.card.sourceIdeaId ? { sourceIdeaId: action.card.sourceIdeaId } : {}),
        combo: cloneCombo(action.card.combo),
        title: action.card.title.trim() || deriveTitle(action.card.combo),
        notes: action.card.notes ?? '',
        rating: action.card.rating ?? 3,
        addedAt: action.card.addedAt ?? nowIso(),
      };
      return {
        ...state,
        compareCards: [...state.compareCards, card],
        notice: makeNotice('success', `Added "${card.title}" to Compare Board.`),
      };
    }

    case 'UPDATE_COMPARE_CARD':
      return {
        ...state,
        compareCards: state.compareCards.map((card) =>
          card.id === action.id
            ? {
                ...card,
                ...action.patch,
                ...(action.patch.combo ? { combo: cloneCombo(action.patch.combo) } : {}),
              }
            : card
        ),
      };

    case 'REMOVE_COMPARE_CARD':
      return {
        ...state,
        compareCards: state.compareCards.filter((card) => card.id !== action.id),
      };

    case 'CLEAR_COMPARE':
      return {
        ...state,
        compareCards: [],
        notice: makeNotice('info', 'Cleared Compare Board.'),
      };

    case 'SYNC_COMPARE_TO_VAULT': {
      const card = state.compareCards.find((c) => c.id === action.cardId);
      if (!card) return state;
      const timestamp = nowIso();
      const existingIndex = card.sourceIdeaId
        ? state.savedIdeas.findIndex((i) => i.id === card.sourceIdeaId)
        : -1;

      if (action.mode === 'update' && existingIndex !== -1) {
        const nextIdeas = state.savedIdeas.map((idea, idx) =>
          idx === existingIndex
            ? {
                ...idea,
                title: card.title,
                notes: card.notes,
                rating: card.rating,
                combo: cloneCombo(card.combo),
                updatedAt: timestamp,
              }
            : idea
        );
        return {
          ...state,
          savedIdeas: nextIdeas,
          notice: makeNotice('success', `Updated "${card.title}" in Vault.`),
        };
      }

      const newIdea = promoteCompareCard(card, timestamp);
      return {
        ...state,
        savedIdeas: [newIdea, ...state.savedIdeas],
        compareCards:
          action.mode === 'update'
            ? state.compareCards.map((c) =>
                c.id === card.id ? { ...c, sourceIdeaId: newIdea.id } : c
              )
            : state.compareCards,
        notice: makeNotice(
          'success',
          action.mode === 'copy'
            ? `Saved a copy of "${newIdea.title}" to Vault.`
            : `Saved "${newIdea.title}" to Vault.`
        ),
      };
    }

    case 'SAVE_MASHUP_TO_VAULT': {
      const timestamp = nowIso();
      const uniqueParentCardIds = [...new Set(action.parentCompareCardIds)];
      let nextIdeas = [...state.savedIdeas];
      let nextCompare = [...state.compareCards];
      const promotedIdeas: SavedIdea[] = [];
      const parentIds: string[] = [];
      const parentSnapshots: ParentSnapshot[] = [];

      for (const cardId of uniqueParentCardIds) {
        const cardIndex = nextCompare.findIndex((c) => c.id === cardId);
        if (cardIndex === -1) continue;
        const card = nextCompare[cardIndex];
        let parentIdea = card.sourceIdeaId
          ? nextIdeas.find((idea) => idea.id === card.sourceIdeaId)
          : undefined;

        if (!parentIdea) {
          parentIdea = promoteCompareCard(card, timestamp);
          promotedIdeas.push(parentIdea);
          nextIdeas = [parentIdea, ...nextIdeas];
          nextCompare = nextCompare.map((c, idx) =>
            idx === cardIndex ? { ...c, sourceIdeaId: parentIdea!.id } : c
          );
        }

        if (!parentIds.includes(parentIdea.id)) {
          parentIds.push(parentIdea.id);
          parentSnapshots.push({ id: parentIdea.id, title: parentIdea.title });
        }
      }

      const mashupIdea: SavedIdea = {
        id: action.mashup.id?.trim() || createId('idea'),
        title: action.mashup.title.trim() || deriveTitle(action.mashup.combo),
        combo: cloneCombo(action.mashup.combo),
        notes: action.mashup.notes ?? '',
        tags: action.mashup.tags ? [...action.mashup.tags] : [],
        rating: action.mashup.rating ?? 3,
        starred: action.mashup.starred ?? false,
        ...(action.mashup.catalystPrompt !== undefined
          ? { catalystPrompt: action.mashup.catalystPrompt }
          : {}),
        parentIds,
        parentSnapshots,
        linkedIds: [],
        createdAt: timestamp,
        updatedAt: timestamp,
      };

      const promotedSuffix =
        promotedIdeas.length > 0
          ? ` (auto-saved ${promotedIdeas.length} parent${promotedIdeas.length === 1 ? '' : 's'})`
          : '';

      return {
        ...state,
        savedIdeas: [mashupIdea, ...nextIdeas],
        compareCards: nextCompare,
        notice: makeNotice('success', `Saved mashup "${mashupIdea.title}"${promotedSuffix}.`),
      };
    }

    case 'LINK_COMPARE_OR_VAULT_IDEAS': {
      // Validate both targets exist and refer to distinct ideas before promoting either side
      if (action.a.kind === action.b.kind && action.a.id === action.b.id) {
        return state;
      }

      const inspectRef = (
        ref: { kind: 'compare' | 'vault'; id: string }
      ):
        | { ok: false }
        | { ok: true; kind: 'vault'; vaultId: string }
        | { ok: true; kind: 'compare'; cardIndex: number; existingVaultId: string | null } => {
        if (ref.kind === 'vault') {
          return state.savedIdeas.some((i) => i.id === ref.id)
            ? { ok: true, kind: 'vault', vaultId: ref.id }
            : { ok: false };
        }
        const cardIndex = state.compareCards.findIndex((c) => c.id === ref.id);
        if (cardIndex === -1) return { ok: false };
        const card = state.compareCards[cardIndex];
        const existingVaultId =
          card.sourceIdeaId && state.savedIdeas.some((i) => i.id === card.sourceIdeaId)
            ? card.sourceIdeaId
            : null;
        return { ok: true, kind: 'compare', cardIndex, existingVaultId };
      };

      const infoA = inspectRef(action.a);
      const infoB = inspectRef(action.b);
      if (!infoA.ok || !infoB.ok) {
        return state;
      }

      const knownIdA = infoA.kind === 'vault' ? infoA.vaultId : infoA.existingVaultId;
      const knownIdB = infoB.kind === 'vault' ? infoB.vaultId : infoB.existingVaultId;
      if (knownIdA !== null && knownIdA === knownIdB) {
        return state;
      }

      const timestamp = nowIso();
      let nextIdeas = [...state.savedIdeas];
      let nextCompare = [...state.compareCards];

      const ensureVaultId = (info: typeof infoA): string => {
        if (info.kind === 'vault') return info.vaultId;
        if (info.existingVaultId) return info.existingVaultId;
        const card = nextCompare[info.cardIndex];
        const promoted = promoteCompareCard(card, timestamp);
        nextIdeas = [promoted, ...nextIdeas];
        nextCompare = nextCompare.map((c, idx) =>
          idx === info.cardIndex ? { ...c, sourceIdeaId: promoted.id } : c
        );
        return promoted.id;
      };

      const idA = ensureVaultId(infoA);
      const idB = ensureVaultId(infoB);

      nextIdeas = nextIdeas.map((idea) => {
        if (idea.id === idA) {
          return { ...idea, linkedIds: addUniqueId(idea.linkedIds, idB), updatedAt: timestamp };
        }
        if (idea.id === idB) {
          return { ...idea, linkedIds: addUniqueId(idea.linkedIds, idA), updatedAt: timestamp };
        }
        return idea;
      });

      return {
        ...state,
        savedIdeas: nextIdeas,
        compareCards: nextCompare,
        notice: makeNotice('success', 'Linked ideas symmetrically in Vault.'),
      };
    }

    case 'SPRINT_START': {
      const durationSec = Math.max(1, Math.round(action.durationSec));
      return {
        ...state,
        sprint: {
          status: 'running',
          durationSec,
          remainingSec: durationSec,
          sparks: [],
          currentCombo: action.combo ? cloneCombo(action.combo) : state.currentCombo,
          startedAt: action.startedAt ?? nowIso(),
        },
      };
    }

    case 'SPRINT_PAUSE':
      if (state.sprint.status !== 'running') return state;
      return {
        ...state,
        sprint: { ...state.sprint, status: 'paused' },
      };

    case 'SPRINT_RESUME':
      if (state.sprint.status !== 'paused' || state.sprint.remainingSec <= 0) return state;
      return {
        ...state,
        sprint: { ...state.sprint, status: 'running' },
      };

    case 'SPRINT_TICK': {
      if (state.sprint.status !== 'running') return state;
      const step = Math.max(0, action.deltaSec ?? 1);
      const nextRemaining = Math.max(0, state.sprint.remainingSec - step);
      return {
        ...state,
        sprint: {
          ...state.sprint,
          remainingSec: nextRemaining,
          status: nextRemaining === 0 ? 'finished' : 'running',
        },
      };
    }

    case 'SPRINT_FINISH':
      return {
        ...state,
        sprint: {
          ...state.sprint,
          remainingSec: 0,
          status: 'finished',
        },
      };

    case 'SPRINT_RESET': {
      const durationSec = Math.max(1, Math.round(action.durationSec ?? state.sprint.durationSec));
      return {
        ...state,
        sprint: {
          status: 'idle',
          durationSec,
          remainingSec: durationSec,
          sparks: [],
          currentCombo: null,
        },
      };
    }

    case 'SPRINT_SET_COMBO':
      return {
        ...state,
        sprint: {
          ...state.sprint,
          currentCombo: action.combo ? cloneCombo(action.combo) : null,
        },
      };

    case 'SPRINT_CAPTURE_SPARK': {
      const spark = {
        id: action.id?.trim() || createId('spark'),
        combo: cloneCombo(action.combo),
        note: action.note.trim(),
        capturedAt: action.capturedAt ?? nowIso(),
        promoted: false,
      };
      return {
        ...state,
        sprint: {
          ...state.sprint,
          sparks: [spark, ...state.sprint.sparks],
        },
      };
    }

    case 'SPRINT_PROMOTE_SPARKS': {
      const wanted = new Set(action.sparkIds);
      const selected = state.sprint.sparks.filter((spark) => wanted.has(spark.id));
      if (selected.length === 0) return state;

      const timestamp = nowIso();
      let nextIdeas = [...state.savedIdeas];
      let nextCompare = [...state.compareCards];
      let vaultAdded = 0;
      let compareAdded = 0;
      let compareSkipped = 0;
      const promotedIds = new Set<string>();

      for (const spark of selected) {
        let vaultIdeaId: string | undefined;
        let didPromoteThisSpark = false;

        if (action.target === 'vault' || action.target === 'both') {
          const newIdea: SavedIdea = {
            id: createId('idea'),
            title: deriveTitle(spark.combo, spark.note),
            combo: cloneCombo(spark.combo),
            notes: spark.note,
            tags: ['sprint'],
            rating: 3,
            starred: false,
            parentIds: [],
            parentSnapshots: [],
            linkedIds: [],
            createdAt: timestamp,
            updatedAt: timestamp,
          };
          vaultIdeaId = newIdea.id;
          nextIdeas = [newIdea, ...nextIdeas];
          vaultAdded += 1;
          didPromoteThisSpark = true;
        }

        if (action.target === 'compare' || action.target === 'both') {
          if (nextCompare.length < COMPARE_MAX_CARDS) {
            const card: CompareCard = {
              id: createId('cmp'),
              ...(vaultIdeaId ? { sourceIdeaId: vaultIdeaId } : {}),
              combo: cloneCombo(spark.combo),
              title: deriveTitle(spark.combo, spark.note),
              notes: spark.note,
              rating: 3,
              addedAt: timestamp,
            };
            nextCompare = [...nextCompare, card];
            compareAdded += 1;
            didPromoteThisSpark = true;
          } else {
            compareSkipped += 1;
          }
        }

        if (didPromoteThisSpark) {
          promotedIds.add(spark.id);
        }
      }

      const nextSparks = state.sprint.sparks.map((spark) =>
        promotedIds.has(spark.id) ? { ...spark, promoted: true } : spark
      );

      let notice: Notice;
      if (compareSkipped > 0) {
        notice = makeNotice(
          'warning',
          vaultAdded > 0
            ? `Saved ${vaultAdded} to Vault and added ${compareAdded} to Compare (${compareSkipped} skipped — Compare Board full at ${COMPARE_MAX_CARDS}).`
            : `Added ${compareAdded} to Compare (${compareSkipped} skipped — Compare Board full at ${COMPARE_MAX_CARDS}).`
        );
      } else {
        const parts: string[] = [];
        if (vaultAdded > 0) parts.push(`${vaultAdded} to Vault`);
        if (compareAdded > 0) parts.push(`${compareAdded} to Compare`);
        notice = makeNotice('success', `Promoted ${parts.join(' and ')}.`);
      }

      return {
        ...state,
        savedIdeas: nextIdeas,
        compareCards: nextCompare,
        sprint: {
          ...state.sprint,
          sparks: nextSparks,
        },
        notice,
      };
    }

    case 'IMPORT_BACKUP': {
      const nextPersisted =
        action.mode === 'replace'
          ? action.data
          : mergeBackupState(extractPersistedState(state), action.data);

      return {
        ...state,
        ...nextPersisted,
        notice: makeNotice(
          'success',
          action.mode === 'replace'
            ? 'Replaced workspace data from backup.'
            : 'Merged backup into workspace.'
        ),
      };
    }

    case 'CLEAR_HISTORY':
      return {
        ...state,
        history: [],
        recentByDim: { who: [], doingWhat: [], where: [], forWhat: [] },
        notice: makeNotice('info', 'Cleared spin history.'),
      };

    case 'DISMISS_NOTICE':
      return {
        ...state,
        notice: null,
      };

    case 'SHOW_NOTICE':
      return {
        ...state,
        notice: makeNotice(action.tone, action.message),
      };

    default:
      return state;
  }
}

interface AppStoreContextValue {
  state: AppState;
  dispatch: Dispatch<AppAction>;
}

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export interface AppProviderProps {
  children: ReactNode;
  initialState?: Partial<AppState>;
}

export function AppProvider({ children, initialState }: AppProviderProps) {
  const [state, dispatch] = useReducer(appReducer, initialState, (seed) => {
    const persisted = loadPersistedState();
    const base = createInitialAppState(persisted);
    const merged: AppState = seed ? { ...base, ...seed } : base;

    if (typeof window !== 'undefined') {
      const hashTab = parseTabFromHash(window.location.hash);
      if (hashTab) {
        merged.preferences = { ...merged.preferences, activeTab: hashTab };
      }
    }

    return merged;
  });

  const isFirstRender = useRef(true);
  const quotaWarnedRef = useRef(false);

  // Sync URL hash -> activeTab on browser hashchange
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleHashChange = () => {
      const nextTab = parseTabFromHash(window.location.hash);
      if (nextTab) {
        dispatch({ type: 'SET_TAB', tab: nextTab });
      }
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Sync activeTab -> URL hash
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const currentHashTab = parseTabFromHash(window.location.hash);
    if (currentHashTab !== state.preferences.activeTab) {
      const nextHash = `#${state.preferences.activeTab}`;
      if (!window.location.hash || currentHashTab === null) {
        window.history.replaceState(
          null,
          '',
          `${window.location.pathname}${window.location.search}${nextHash}`
        );
      } else {
        window.location.hash = nextHash;
      }
    }
  }, [state.preferences.activeTab]);

  // Persist changes cleanly to localStorage
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    const ok = savePersistedState(extractPersistedState(state));
    if (!ok && !quotaWarnedRef.current) {
      quotaWarnedRef.current = true;
      dispatch({
        type: 'SHOW_NOTICE',
        tone: 'warning',
        message: 'Could not save to local storage. Export a JSON backup to keep your ideas safe.',
      });
    } else if (ok) {
      quotaWarnedRef.current = false;
    }
  }, [
    state.packs,
    state.slices,
    state.savedIdeas,
    state.history,
    state.compareCards,
    state.preferences,
  ]);

  return (
    <AppStoreContext.Provider value={{ state, dispatch }}>
      {children}
    </AppStoreContext.Provider>
  );
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside <AppProvider>.');
  }
  return ctx;
}
