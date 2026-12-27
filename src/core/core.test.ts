import { createElement } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act, fireEvent } from '@testing-library/react';
import {
  STORAGE_KEY,
  COMPARE_MAX_CARDS,
  HISTORY_MAX_ITEMS,
  RECENT_ANTI_REPEAT_WINDOW,
  WHEEL_WINDOW_SIZE,
  DIMENSION_META,
  SEED_PACKS,
  SEED_SLICES,
  SEED_CATALYSTS,
  createId,
  getActiveSlices,
  pickRandomSlice,
  buildWheelWindow,
  spinComboFromPools,
  loadPersistedState,
  savePersistedState,
  playTickSound,
  exportIdeasToMarkdown,
  serializeBackup,
  parseBackupJson,
  mergeBackupState,
  createInitialAppState,
  appReducer,
  AppProvider,
  useAppStore,
} from './index';
import type {
  DimensionKey,
  CatalystLens,
  PersistedState,
  SavedIdea,
  SpinCombo,
  WheelSlice,
  IdeaPack,
} from './index';

const DIMENSIONS: DimensionKey[] = ['who', 'doingWhat', 'where', 'forWhat'];
const LENSES: CatalystLens[] = ['website', 'twist', 'constraint', 'audience'];
const PACK_IDS = ['everyday', 'surreal', 'web', 'future'];

function makeCombo(overrides: Partial<SpinCombo> = {}): SpinCombo {
  return {
    who: 'Sleep-deprived raccoon',
    doingWhat: 'auctioning cursed bookmarks',
    where: 'inside a 24-hour laundromat',
    forWhat: 'to fund a neighborhood cheese library',
    sliceIds: {
      who: 'w-1',
      doingWhat: 'd-1',
      where: 'l-1',
      forWhat: 'f-1',
    },
    ...overrides,
  };
}

function makeIdea(overrides: Partial<SavedIdea> = {}): SavedIdea {
  return {
    id: 'idea-1',
    title: 'Laundromat Bookmark Exchange',
    combo: makeCombo(),
    notes: 'Add a glowing spin counter.',
    tags: ['web', 'community'],
    rating: 4,
    starred: false,
    catalystPrompt: 'Turn it into a micro-site with a live map.',
    parentIds: [],
    parentSnapshots: [],
    linkedIds: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('Core constants & seed library integrity', () => {
  it('exports the expected contract constants', () => {
    expect(STORAGE_KEY).toBe('idea-creator:v1');
    expect(COMPARE_MAX_CARDS).toBe(6);
    expect(HISTORY_MAX_ITEMS).toBe(50);
    expect(RECENT_ANTI_REPEAT_WINDOW).toBe(10);
    expect(WHEEL_WINDOW_SIZE).toBe(12);
    for (const dim of DIMENSIONS) {
      expect(DIMENSION_META[dim].key).toBe(dim);
      expect(DIMENSION_META[dim].label.length).toBeGreaterThan(0);
    }
  });

  it('provides 4 built-in packs with >= 25 unique non-empty slices per pack × dimension (>= 400 total)', () => {
    expect(SEED_PACKS.map((p) => p.id).sort()).toEqual([...PACK_IDS].sort());
    for (const pack of SEED_PACKS) {
      expect(pack.enabled).toBe(true);
      expect(pack.isCustom).toBe(false);
      expect(pack.name.trim().length).toBeGreaterThan(0);
      expect(pack.description.trim().length).toBeGreaterThan(0);
      expect(pack.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    }

    expect(SEED_SLICES.length).toBeGreaterThanOrEqual(400);

    const allIds = new Set<string>();
    const allTextsAcrossPackDim = new Set<string>();

    for (const slice of SEED_SLICES) {
      expect(allIds.has(slice.id)).toBe(false);
      allIds.add(slice.id);
      expect(slice.text.trim().length).toBeGreaterThan(0);
      expect(slice.enabled).toBe(true);
      expect(slice.isCustom).toBe(false);
      expect(PACK_IDS).toContain(slice.packId);
      expect(DIMENSIONS).toContain(slice.dimension);
    }

    for (const packId of PACK_IDS) {
      for (const dim of DIMENSIONS) {
        const items = SEED_SLICES.filter((s) => s.packId === packId && s.dimension === dim);
        expect(items.length).toBeGreaterThanOrEqual(25);
        const normalized = new Set(items.map((s) => s.text.trim().toLowerCase()));
        expect(normalized.size).toBe(items.length);
        for (const text of normalized) {
          allTextsAcrossPackDim.add(`${dim}::${text}`);
        }
      }
    }

    // Also guard against accidental duplicate wording across packs within the same dimension
    expect(allTextsAcrossPackDim.size).toBe(SEED_SLICES.length);
  });

  it('provides >= 40 offline catalysts across all 4 lenses with valid placeholders', () => {
    expect(SEED_CATALYSTS.length).toBeGreaterThanOrEqual(40);
    const ids = new Set<string>();
    const allowedTokens = new Set(['who', 'doingWhat', 'where', 'forWhat']);

    for (const lens of LENSES) {
      const items = SEED_CATALYSTS.filter((c) => c.lens === lens);
      expect(items.length).toBeGreaterThanOrEqual(10);
    }

    for (const cat of SEED_CATALYSTS) {
      expect(ids.has(cat.id)).toBe(false);
      ids.add(cat.id);
      expect(cat.label.trim().length).toBeGreaterThan(0);
      expect(cat.template.trim().length).toBeGreaterThan(0);

      const matches = [...cat.template.matchAll(/\{([^}]+)\}/g)];
      expect(matches.length).toBeGreaterThanOrEqual(1);
      for (const match of matches) {
        expect(allowedTokens.has(match[1])).toBe(true);
      }
    }
  });

  it('creates unique prefixed IDs', () => {
    const a = createId('idea');
    const b = createId('idea');
    expect(a.startsWith('idea-')).toBe(true);
    expect(b.startsWith('idea-')).toBe(true);
    expect(a).not.toBe(b);
  });
});

describe('Random engine & wheel window', () => {
  const packs: IdeaPack[] = [
    { id: 'p1', name: 'Pack 1', description: '', color: '#4f46e5', enabled: true, isCustom: false },
    { id: 'p2', name: 'Pack 2', description: '', color: '#0f766e', enabled: false, isCustom: false },
  ];

  const makeSlice = (id: string, dimension: DimensionKey, packId = 'p1', enabled = true): WheelSlice => ({
    id,
    dimension,
    text: `Slice ${id}`,
    packId,
    enabled,
    isCustom: false,
  });

  it('filters active slices by enabled pack and enabled slice', () => {
    const slices = [
      makeSlice('a', 'who', 'p1', true),
      makeSlice('b', 'who', 'p1', false),
      makeSlice('c', 'who', 'p2', true),
      makeSlice('d', 'where', 'p1', true),
    ];
    expect(getActiveSlices(slices, packs, 'who').map((s) => s.id)).toEqual(['a']);
  });

  it('pickRandomSlice respects anti-repeat window, falls back when exhausted, and returns null on empty', () => {
    expect(pickRandomSlice([], [], () => 0)).toBeNull();

    const candidates = [makeSlice('s1', 'who'), makeSlice('s2', 'who'), makeSlice('s3', 'who')];
    const picked = pickRandomSlice(candidates, ['s1', 's2'], () => 0);
    expect(picked?.id).toBe('s3');

    // All candidates in recent window -> graceful fallback to full candidate list
    const fallback = pickRandomSlice(candidates, ['s1', 's2', 's3'], () => 0.4);
    expect(fallback).not.toBeNull();
    expect(candidates.map((c) => c.id)).toContain(fallback?.id);
  });

  it('buildWheelWindow caps at WHEEL_WINDOW_SIZE (12) and always includes winner', () => {
    const candidates = Array.from({ length: 40 }, (_, i) => makeSlice(`s${i}`, 'who'));
    const winner = candidates[35];

    const window = buildWheelWindow(candidates, winner, WHEEL_WINDOW_SIZE, () => 0.25);
    expect(window.length).toBe(WHEEL_WINDOW_SIZE);
    expect(window.some((s) => s.id === winner.id)).toBe(true);
    expect(new Set(window.map((s) => s.id)).size).toBe(window.length);

    // Even if winner is outside candidates array, it is guaranteed to be included
    const outsider = makeSlice('outsider', 'who');
    const windowWithOutsider = buildWheelWindow(candidates, outsider, 12, () => 0.7);
    expect(windowWithOutsider.length).toBe(12);
    expect(windowWithOutsider.some((s) => s.id === 'outsider')).toBe(true);
  });

  it('spinComboFromPools reports emptyDimensions when a wheel has 0 active slices', () => {
    const slices = [
      makeSlice('d1', 'doingWhat'),
      makeSlice('w1', 'where'),
      makeSlice('f1', 'forWhat'),
    ];
    const result = spinComboFromPools(
      slices,
      packs,
      { who: false, doingWhat: false, where: false, forWhat: false },
      null,
      { who: [], doingWhat: [], where: [], forWhat: [] },
      () => 0
    );
    expect(result).toEqual({ ok: false, emptyDimensions: ['who'] });
  });

  it('spinComboFromPools preserves locked dimensions even if their pool is empty', () => {
    const slices = [
      makeSlice('d1', 'doingWhat'),
      makeSlice('w1', 'where'),
      makeSlice('f1', 'forWhat'),
    ];
    const current = makeCombo({ who: 'Locked Astronaut', sliceIds: { who: 'locked-1' } });
    const result = spinComboFromPools(
      slices,
      packs,
      { who: true, doingWhat: false, where: false, forWhat: false },
      current,
      { who: [], doingWhat: [], where: [], forWhat: [] },
      () => 0
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.combo.who).toBe('Locked Astronaut');
      expect(result.combo.sliceIds?.who).toBe('locked-1');
      expect(result.combo.doingWhat).toBe('Slice d1');
      expect(result.combo.where).toBe('Slice w1');
      expect(result.combo.forWhat).toBe('Slice f1');
    }
  });
});

describe('Storage, backup & Markdown export', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('loadPersistedState recovers cleanly from corrupted JSON or wrong version', () => {
    const corrupted = { getItem: () => '{bad json' };
    const loadedCorrupt = loadPersistedState(corrupted);
    expect(loadedCorrupt.version).toBe(1);
    expect(loadedCorrupt.packs.length).toBe(SEED_PACKS.length);
    expect(loadedCorrupt.slices.length).toBe(SEED_SLICES.length);

    const wrongVersion = { getItem: () => JSON.stringify({ version: 99, packs: [] }) };
    const loadedWrong = loadPersistedState(wrongVersion);
    expect(loadedWrong.version).toBe(1);
    expect(loadedWrong.packs.length).toBe(SEED_PACKS.length);
  });

  it('savePersistedState catches QuotaExceededError and returns false', () => {
    const state = loadPersistedState({ getItem: () => null });
    const throwingStorage = {
      setItem: () => {
        const err = new Error('Quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      },
    };
    expect(savePersistedState(state, throwingStorage)).toBe(false);

    const okStorage = { setItem: vi.fn() };
    expect(savePersistedState(state, okStorage)).toBe(true);
    expect(okStorage.setItem).toHaveBeenCalledWith(STORAGE_KEY, expect.any(String));
  });

  it('parseBackupJson rejects malformed or missing-field JSON safely', () => {
    expect(parseBackupJson('not json').ok).toBe(false);
    expect(parseBackupJson(JSON.stringify({ version: 1 })).ok).toBe(false);
    expect(parseBackupJson(JSON.stringify({ version: 2, packs: [], slices: [] })).ok).toBe(false);

    const base = loadPersistedState({ getItem: () => null });
    base.savedIdeas.push(makeIdea());
    const serialized = serializeBackup(base);
    const parsed = parseBackupJson(serialized);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.savedIdeas).toHaveLength(1);
      expect(parsed.data.savedIdeas[0].title).toBe('Laundromat Bookmark Exchange');
    }
  });

  it('mergeBackupState deduplicates by ID without mutating inputs', () => {
    const base = loadPersistedState({ getItem: () => null });
    const idea1 = makeIdea({ id: 'idea-1', title: 'Original' });
    const idea2 = makeIdea({ id: 'idea-2', title: 'Incoming Only' });
    const current: PersistedState = { ...base, savedIdeas: [idea1] };
    const incoming: PersistedState = {
      ...base,
      savedIdeas: [makeIdea({ id: 'idea-1', title: 'Duplicate' }), idea2],
      compareCards: [
        {
          id: 'cmp-1',
          combo: makeCombo(),
          title: 'Card 1',
          notes: '',
          rating: 3,
          addedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    };

    const merged = mergeBackupState(current, incoming);
    expect(merged.savedIdeas.map((i) => i.id)).toEqual(['idea-1', 'idea-2']);
    expect(merged.savedIdeas[0].title).toBe('Original');
    expect(merged.compareCards).toHaveLength(1);
    expect(current.savedIdeas).toHaveLength(1);
    expect(current.compareCards).toHaveLength(0);
  });

  it('exportIdeasToMarkdown includes title, all 4 dimensions, notes, tags, and catalyst prompt', () => {
    const md = exportIdeasToMarkdown([makeIdea()]);
    expect(md).toContain('Laundromat Bookmark Exchange');
    expect(md).toContain('Sleep-deprived raccoon');
    expect(md).toContain('auctioning cursed bookmarks');
    expect(md).toContain('inside a 24-hour laundromat');
    expect(md).toContain('to fund a neighborhood cheese library');
    expect(md).toContain('Add a glowing spin counter.');
    expect(md).toContain('web');
    expect(md).toContain('community');
    expect(md).toContain('Turn it into a micro-site with a live map.');
  });

  it('playTickSound safely no-ops when disabled or in headless jsdom without AudioContext', () => {
    expect(() => playTickSound(false)).not.toThrow();
    expect(() => playTickSound(true)).not.toThrow();
  });
});

describe('Store reducer invariants', () => {
  it('caps Compare Board at 6 cards and emits a warning notice on the 7th', () => {
    let state = createInitialAppState();
    for (let i = 1; i <= COMPARE_MAX_CARDS; i += 1) {
      state = appReducer(state, {
        type: 'ADD_TO_COMPARE',
        card: { id: `cmp-${i}`, title: `Card ${i}`, combo: makeCombo({ who: `Hero ${i}` }) },
      });
    }
    expect(state.compareCards).toHaveLength(6);

    const overflow = appReducer(state, {
      type: 'ADD_TO_COMPARE',
      card: { id: 'cmp-7', title: 'Card 7', combo: makeCombo({ who: 'Hero 7' }) },
    });
    expect(overflow.compareCards).toHaveLength(6);
    expect(overflow.compareCards.map((c) => c.id)).not.toContain('cmp-7');
    expect(overflow.notice?.tone).toBe('warning');
  });

  it('SYNC_COMPARE_TO_VAULT updates existing SavedIdea in place on update, and creates new on copy', () => {
    const existing = makeIdea({ id: 'vault-1', title: 'Old Title', notes: 'Old notes', rating: 2 });
    let state = createInitialAppState();
    state = {
      ...state,
      savedIdeas: [existing],
      compareCards: [
        {
          id: 'cmp-1',
          sourceIdeaId: 'vault-1',
          combo: makeCombo(),
          title: 'Revised Title',
          notes: 'Revised notes',
          rating: 5,
          addedAt: '2026-01-02T00:00:00.000Z',
        },
      ],
    };

    const updated = appReducer(state, {
      type: 'SYNC_COMPARE_TO_VAULT',
      cardId: 'cmp-1',
      mode: 'update',
    });
    expect(updated.savedIdeas).toHaveLength(1);
    expect(updated.savedIdeas[0].id).toBe('vault-1');
    expect(updated.savedIdeas[0].title).toBe('Revised Title');
    expect(updated.savedIdeas[0].notes).toBe('Revised notes');
    expect(updated.savedIdeas[0].rating).toBe(5);

    const copied = appReducer(updated, {
      type: 'SYNC_COMPARE_TO_VAULT',
      cardId: 'cmp-1',
      mode: 'copy',
    });
    expect(copied.savedIdeas).toHaveLength(2);
    expect(copied.savedIdeas[0].id).not.toBe('vault-1');
    expect(copied.savedIdeas[0].title).toBe('Revised Title');
  });

  it('SAVE_MASHUP_TO_VAULT auto-promotes unsaved Compare parents and preserves parentSnapshots', () => {
    let state = createInitialAppState();
    state = {
      ...state,
      compareCards: [
        {
          id: 'cmp-a',
          combo: makeCombo({ who: 'Astronaut' }),
          title: 'Parent A',
          notes: 'Note A',
          rating: 4,
          addedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'cmp-b',
          combo: makeCombo({ who: 'Baker' }),
          title: 'Parent B',
          notes: 'Note B',
          rating: 5,
          addedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    };

    state = appReducer(state, {
      type: 'SAVE_MASHUP_TO_VAULT',
      mashup: {
        title: 'Space Bakery',
        combo: makeCombo({ who: 'Astronaut Baker' }),
        notes: 'Remixed cleanly.',
      },
      parentCompareCardIds: ['cmp-a', 'cmp-b'],
    });

    const cardA = state.compareCards.find((c) => c.id === 'cmp-a')!;
    const cardB = state.compareCards.find((c) => c.id === 'cmp-b')!;
    expect(cardA.sourceIdeaId).toBeTruthy();
    expect(cardB.sourceIdeaId).toBeTruthy();
    expect(state.savedIdeas).toHaveLength(3);

    const mashup = state.savedIdeas.find((i) => i.title === 'Space Bakery')!;
    expect(mashup.parentIds).toEqual([cardA.sourceIdeaId, cardB.sourceIdeaId]);
    expect(mashup.parentSnapshots).toEqual([
      { id: cardA.sourceIdeaId, title: 'Parent A' },
      { id: cardB.sourceIdeaId, title: 'Parent B' },
    ]);
  });

  it('LINK_COMPARE_OR_VAULT_IDEAS auto-promotes unsaved cards and links symmetrically; DELETE_IDEA cleans linkedIds while keeping parentSnapshots', () => {
    const existingVault = makeIdea({ id: 'vault-x', title: 'Vault X' });
    let state = createInitialAppState();
    state = {
      ...state,
      savedIdeas: [existingVault],
      compareCards: [
        {
          id: 'cmp-y',
          combo: makeCombo({ who: 'Beekeeper' }),
          title: 'Compare Y',
          notes: '',
          rating: 4,
          addedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    };

    // Link vault-x and cmp-y (cmp-y gets auto-promoted)
    state = appReducer(state, {
      type: 'LINK_COMPARE_OR_VAULT_IDEAS',
      a: { kind: 'vault', id: 'vault-x' },
      b: { kind: 'compare', id: 'cmp-y' },
    });

    const cardY = state.compareCards.find((c) => c.id === 'cmp-y')!;
    const promotedId = cardY.sourceIdeaId!;
    expect(promotedId).toBeTruthy();

    const vaultX = state.savedIdeas.find((i) => i.id === 'vault-x')!;
    const vaultY = state.savedIdeas.find((i) => i.id === promotedId)!;
    expect(vaultX.linkedIds).toContain(promotedId);
    expect(vaultY.linkedIds).toContain('vault-x');

    // Create a remixed child pointing at promotedId
    state = appReducer(state, {
      type: 'SAVE_MASHUP_TO_VAULT',
      mashup: {
        title: 'Honey Child',
        combo: makeCombo({ who: 'Honey Bot' }),
      },
      parentCompareCardIds: ['cmp-y'],
    });

    // Now delete promotedId
    state = appReducer(state, { type: 'DELETE_IDEA', id: promotedId });

    const survivingX = state.savedIdeas.find((i) => i.id === 'vault-x')!;
    const child = state.savedIdeas.find((i) => i.title === 'Honey Child')!;
    expect(survivingX.linkedIds).not.toContain(promotedId);
    expect(child.parentSnapshots).toEqual([{ id: promotedId, title: 'Compare Y' }]);
    expect(state.compareCards.find((c) => c.id === 'cmp-y')?.sourceIdeaId).toBeUndefined();
  });

  it('LINK_COMPARE_OR_VAULT_IDEAS does not promote or mutate state for invalid targets or self-links', () => {
    const existingVault = makeIdea({ id: 'vault-a', title: 'Vault A' });
    const state = {
      ...createInitialAppState(),
      savedIdeas: [existingVault],
      compareCards: [
        {
          id: 'cmp-unsaved',
          combo: makeCombo({ who: 'Unsaved' }),
          title: 'Unsaved Card',
          notes: '',
          rating: 3,
          addedAt: '2026-01-01T00:00:00.000Z',
        },
        {
          id: 'cmp-backed',
          sourceIdeaId: 'vault-a',
          combo: makeCombo({ who: 'Backed' }),
          title: 'Backed Card',
          notes: '',
          rating: 4,
          addedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    };

    const missingTarget = appReducer(state, {
      type: 'LINK_COMPARE_OR_VAULT_IDEAS',
      a: { kind: 'compare', id: 'cmp-unsaved' },
      b: { kind: 'vault', id: 'does-not-exist' },
    });
    expect(missingTarget).toBe(state);
    expect(missingTarget.savedIdeas).toHaveLength(1);
    expect(missingTarget.compareCards[0].sourceIdeaId).toBeUndefined();

    const selfCompare = appReducer(state, {
      type: 'LINK_COMPARE_OR_VAULT_IDEAS',
      a: { kind: 'compare', id: 'cmp-unsaved' },
      b: { kind: 'compare', id: 'cmp-unsaved' },
    });
    expect(selfCompare).toBe(state);
    expect(selfCompare.savedIdeas).toHaveLength(1);
    expect(selfCompare.compareCards[0].sourceIdeaId).toBeUndefined();

    const sameVaultViaCompare = appReducer(state, {
      type: 'LINK_COMPARE_OR_VAULT_IDEAS',
      a: { kind: 'compare', id: 'cmp-backed' },
      b: { kind: 'vault', id: 'vault-a' },
    });
    expect(sameVaultViaCompare).toBe(state);
  });

  it('SET_TAB is a no-op returning the identical state reference when tab is already active', () => {
    const state = createInitialAppState();
    const next = appReducer(state, { type: 'SET_TAB', tab: state.preferences.activeTab });
    expect(next).toBe(state);
    expect(next.preferences).toBe(state.preferences);
  });

  it('ENABLE_ALL_PACKS atomically enables every pack', () => {
    let state = createInitialAppState();
    state = appReducer(state, { type: 'TOGGLE_PACK', packId: 'everyday' });
    state = appReducer(state, { type: 'TOGGLE_PACK', packId: 'surreal' });
    expect(state.packs.filter((p) => !p.enabled)).toHaveLength(2);

    state = appReducer(state, { type: 'ENABLE_ALL_PACKS' });
    expect(state.packs.every((p) => p.enabled)).toBe(true);
  });

  it('RECORD_SPIN updates history (capped at 50) and anti-repeat recentByDim for unlocked dimensions only', () => {
    let state = createInitialAppState();
    state = appReducer(state, { type: 'TOGGLE_LOCK', dimension: 'who' });

    for (let i = 1; i <= 55; i += 1) {
      state = appReducer(state, {
        type: 'RECORD_SPIN',
        combo: makeCombo({
          who: `Who ${i}`,
          doingWhat: `Do ${i}`,
          sliceIds: { who: `w-${i}`, doingWhat: `d-${i}`, where: `l-${i}`, forWhat: `f-${i}` },
        }),
      });
    }

    expect(state.history).toHaveLength(HISTORY_MAX_ITEMS);
    expect(state.recentByDim.who).toHaveLength(0);
    expect(state.recentByDim.doingWhat).toHaveLength(RECENT_ANTI_REPEAT_WINDOW);
    expect(state.recentByDim.doingWhat[0]).toBe('d-55');
  });

  it('handles sprint lifecycle, spark capture, and promoting sparks while respecting COMPARE_MAX_CARDS', () => {
    let state = createInitialAppState();
    state = appReducer(state, { type: 'SPRINT_START', durationSec: 3, combo: makeCombo() });
    expect(state.sprint.status).toBe('running');
    expect(state.sprint.remainingSec).toBe(3);

    state = appReducer(state, {
      type: 'SPRINT_CAPTURE_SPARK',
      id: 'sp-1',
      combo: makeCombo({ who: 'Spark 1' }),
      note: 'First spark',
    });
    state = appReducer(state, {
      type: 'SPRINT_CAPTURE_SPARK',
      id: 'sp-2',
      combo: makeCombo({ who: 'Spark 2' }),
      note: 'Second spark',
    });

    state = appReducer(state, { type: 'SPRINT_TICK' });
    state = appReducer(state, { type: 'SPRINT_TICK' });
    state = appReducer(state, { type: 'SPRINT_TICK' });
    expect(state.sprint.remainingSec).toBe(0);
    expect(state.sprint.status).toBe('finished');

    // Fill 5 compare cards so only 1 slot remains
    for (let i = 1; i <= 5; i += 1) {
      state = appReducer(state, {
        type: 'ADD_TO_COMPARE',
        card: { id: `c-${i}`, title: `Existing ${i}`, combo: makeCombo() },
      });
    }

    state = appReducer(state, {
      type: 'SPRINT_PROMOTE_SPARKS',
      sparkIds: ['sp-1', 'sp-2'],
      target: 'both',
    });
    expect(state.savedIdeas).toHaveLength(2);
    expect(state.compareCards).toHaveLength(COMPARE_MAX_CARDS);
    expect(state.notice?.tone).toBe('warning');
    expect(state.sprint.sparks.every((s) => s.promoted)).toBe(true);
  });

  it('RESET_BUILTIN_DEFAULTS restores built-ins and keeps custom packs/slices when keepCustom is true', () => {
    let state = createInitialAppState();
    state = appReducer(state, {
      type: 'ADD_PACK',
      pack: { id: 'custom-1', name: 'My Custom', description: 'Mine', color: '#15803d' },
    });
    state = appReducer(state, {
      type: 'ADD_SLICES',
      packId: 'custom-1',
      dimension: 'who',
      texts: ['Tiny wizard'],
    });
    // Mutate a built-in slice
    const firstBuiltIn = state.slices.find((s) => !s.isCustom)!;
    state = appReducer(state, { type: 'DELETE_SLICE', sliceId: firstBuiltIn.id });
    expect(state.slices.find((s) => s.id === firstBuiltIn.id)).toBeUndefined();

    const kept = appReducer(state, { type: 'RESET_BUILTIN_DEFAULTS', keepCustom: true });
    expect(kept.slices.find((s) => s.id === firstBuiltIn.id)).toBeDefined();
    expect(kept.packs.find((p) => p.id === 'custom-1')).toBeDefined();
    expect(kept.slices.some((s) => s.packId === 'custom-1' && s.text === 'Tiny wizard')).toBe(true);

    const wiped = appReducer(kept, { type: 'RESET_BUILTIN_DEFAULTS', keepCustom: false });
    expect(wiped.packs.find((p) => p.id === 'custom-1')).toBeUndefined();
    expect(wiped.slices.length).toBe(SEED_SLICES.length);
  });
});

describe('AppProvider hash sync & persistence', () => {
  beforeEach(() => {
    localStorage.clear();
    window.location.hash = '';
  });

  function Harness() {
    const { state, dispatch } = useAppStore();
    return createElement(
      'div',
      null,
      createElement('span', { 'data-testid': 'active-tab' }, state.preferences.activeTab),
      createElement('button', { onClick: () => dispatch({ type: 'SET_TAB', tab: 'vault' }) }, 'Go Vault'),
      createElement('button', { onClick: () => dispatch({ type: 'SET_TAB', tab: 'pools' }) }, 'Go Pools')
    );
  }

  it('syncs activeTab with URL hash on mount, button change, and hashchange', () => {
    window.location.hash = '#compare';
    render(createElement(AppProvider, null, createElement(Harness)));

    expect(screen.getByTestId('active-tab').textContent).toBe('compare');

    fireEvent.click(screen.getByText('Go Vault'));
    expect(window.location.hash).toBe('#vault');
    expect(screen.getByTestId('active-tab').textContent).toBe('vault');

    act(() => {
      window.location.hash = '#sprint';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByTestId('active-tab').textContent).toBe('sprint');
  });

  it('normalizes an empty initial hash with replaceState without writing to localStorage', () => {
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
    const replaceStateSpy = vi.spyOn(window.history, 'replaceState');

    render(createElement(AppProvider, null, createElement(Harness)));

    expect(window.location.hash).toBe('#spin');
    expect(replaceStateSpy).toHaveBeenCalled();
    expect(setItemSpy).not.toHaveBeenCalled();

    setItemSpy.mockRestore();
    replaceStateSpy.mockRestore();
  });
});
