import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AppProvider,
  createDefaultPersistedState,
  exportIdeasToMarkdown,
  serializeBackup,
  useAppStore,
} from '../../core';
import type { HistoryEntry, PersistedState, SavedIdea, SpinCombo } from '../../core';
import { VaultView, filterAndSortIdeas } from './index';

function makeCombo(overrides: Partial<SpinCombo> = {}): SpinCombo {
  return {
    who: 'Sleepy botanist',
    doingWhat: 'Catalogs glowing moss',
    where: 'Subway greenhouse',
    forWhat: 'Quiet midnight commuters',
    ...overrides,
  };
}

function makeIdea(overrides: Partial<SavedIdea> = {}): SavedIdea {
  return {
    id: 'idea-1',
    title: 'Moss Map',
    combo: makeCombo(),
    notes: 'Interactive night-shift field guide.',
    tags: ['botany', 'night'],
    rating: 4,
    starred: false,
    parentIds: [],
    parentSnapshots: [],
    linkedIds: [],
    createdAt: '2026-01-10T10:00:00.000Z',
    updatedAt: '2026-01-10T12:00:00.000Z',
    ...overrides,
  };
}

function makeHistory(overrides: Partial<HistoryEntry> = {}): HistoryEntry {
  return {
    id: 'hist-1',
    combo: makeCombo({
      who: 'Retired cartographer',
      doingWhat: 'Sketches lost bus routes',
      where: 'Ferry terminal cafe',
      forWhat: 'Curious weekend wanderers',
    }),
    spunAt: '2026-01-15T14:30:00.000Z',
    activePackIds: ['pack-everyday'],
    ...overrides,
  };
}

function StoreObserver({
  onSnapshot,
}: {
  onSnapshot: (snapshot: {
    savedIdeas: SavedIdea[];
    compareCount: number;
    historyCount: number;
    packNames: string[];
  }) => void;
}) {
  const { state } = useAppStore();
  onSnapshot({
    savedIdeas: state.savedIdeas,
    compareCount: state.compareCards.length,
    historyCount: state.history.length,
    packNames: state.packs.map((p) => p.name),
  });
  return null;
}

function renderVault({
  savedIdeas = [],
  history = [],
  renderCatalyst,
  onSnapshot,
}: {
  savedIdeas?: SavedIdea[];
  history?: HistoryEntry[];
  renderCatalyst?: (combo: SpinCombo) => React.ReactNode;
  onSnapshot?: (snapshot: {
    savedIdeas: SavedIdea[];
    compareCount: number;
    historyCount: number;
    packNames: string[];
  }) => void;
} = {}) {
  const base = createDefaultPersistedState();
  return render(
    <AppProvider
      initialState={{
        ...base,
        savedIdeas,
        history,
        preferences: { ...base.preferences, activeTab: 'vault' },
      }}
    >
      {onSnapshot ? <StoreObserver onSnapshot={onSnapshot} /> : null}
      <VaultView renderCatalyst={renderCatalyst} />
    </AppProvider>
  );
}

describe('filterAndSortIdeas', () => {
  const ideaAlpha = makeIdea({
    id: 'a',
    title: 'Solar Loom',
    combo: makeCombo({
      who: 'Weaver guild',
      doingWhat: 'Compiles daylight patterns',
      where: 'Rooftop pavilion',
      forWhat: 'Textile students',
    }),
    notes: 'Uses weather forecasts for color shifts.',
    tags: ['craft', 'solar'],
    rating: 3,
    starred: false,
    createdAt: '2026-01-01T10:00:00.000Z',
    updatedAt: '2026-01-05T10:00:00.000Z',
  });

  const ideaBeta = makeIdea({
    id: 'b',
    title: 'Pocket Tide',
    combo: makeCombo({
      who: 'Kayak instructor',
      doingWhat: 'Logs bioluminescent trails',
      where: 'Coastal cove',
      forWhat: 'Evening paddlers',
    }),
    notes: 'Offline map with moonlight alerts.',
    tags: ['ocean', 'maps'],
    rating: 5,
    starred: true,
    createdAt: '2026-01-03T10:00:00.000Z',
    updatedAt: '2026-01-03T12:00:00.000Z',
  });

  const ideaGamma = makeIdea({
    id: 'c',
    title: 'Quiet Pantry',
    combo: makeCombo({
      who: 'Night bakers',
      doingWhat: 'Swaps sourdough starters',
      where: 'Corner laundromat',
      forWhat: 'Apartment neighbors',
    }),
    notes: 'Simple locker drop-off schedule.',
    tags: ['food', 'solar'],
    rating: 5,
    starred: false,
    createdAt: '2026-01-02T10:00:00.000Z',
    updatedAt: '2026-01-08T10:00:00.000Z',
  });

  const list = [ideaAlpha, ideaBeta, ideaGamma];

  it('matches search query across title, all 4 combo dimensions, notes, and tags', () => {
    const baseOpts = { tag: null, starredOnly: false, sortBy: 'newest' as const };

    expect(filterAndSortIdeas(list, { ...baseOpts, query: 'solar loom' }).map((i) => i.id)).toEqual(['a']);
    expect(filterAndSortIdeas(list, { ...baseOpts, query: 'kayak instructor' }).map((i) => i.id)).toEqual(['b']);
    expect(filterAndSortIdeas(list, { ...baseOpts, query: 'sourdough starters' }).map((i) => i.id)).toEqual(['c']);
    expect(filterAndSortIdeas(list, { ...baseOpts, query: 'rooftop pavilion' }).map((i) => i.id)).toEqual(['a']);
    expect(filterAndSortIdeas(list, { ...baseOpts, query: 'evening paddlers' }).map((i) => i.id)).toEqual(['b']);
    expect(filterAndSortIdeas(list, { ...baseOpts, query: 'weather forecasts' }).map((i) => i.id)).toEqual(['a']);
    expect(filterAndSortIdeas(list, { ...baseOpts, query: 'ocean' }).map((i) => i.id)).toEqual(['b']);
  });

  it('filters by tag (case-insensitive) and starredOnly', () => {
    expect(
      filterAndSortIdeas(list, {
        query: '',
        tag: 'SOLAR',
        starredOnly: false,
        sortBy: 'newest',
      }).map((i) => i.id)
    ).toEqual(['c', 'a']);

    expect(
      filterAndSortIdeas(list, {
        query: '',
        tag: null,
        starredOnly: true,
        sortBy: 'newest',
      }).map((i) => i.id)
    ).toEqual(['b']);
  });

  it('sorts accurately by newest, rating, and updated without mutating input', () => {
    const snapshot = list.map((i) => i.id);

    expect(
      filterAndSortIdeas(list, { query: '', tag: null, starredOnly: false, sortBy: 'newest' }).map((i) => i.id)
    ).toEqual(['b', 'c', 'a']);

    expect(
      filterAndSortIdeas(list, { query: '', tag: null, starredOnly: false, sortBy: 'rating' }).map((i) => i.id)
    ).toEqual(['c', 'b', 'a']);

    expect(
      filterAndSortIdeas(list, { query: '', tag: null, starredOnly: false, sortBy: 'updated' }).map((i) => i.id)
    ).toEqual(['c', 'a', 'b']);

    expect(list.map((i) => i.id)).toEqual(snapshot);
  });
});

describe('VaultView', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.location.hash = '#vault';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('switches between Saved Ideas and Spin History sub-tabs and promotes history entries', async () => {
    const user = userEvent.setup();
    let latestSnapshot = {
      savedIdeas: [] as SavedIdea[],
      compareCount: 0,
      historyCount: 0,
      packNames: [] as string[],
    };

    renderVault({
      history: [makeHistory()],
      onSnapshot: (s) => {
        latestSnapshot = s;
      },
    });

    await user.click(screen.getByRole('tab', { name: /spin history/i }));

    expect(screen.getByText('Retired cartographer')).toBeInTheDocument();
    expect(screen.getByText('Sketches lost bus routes')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /save to vault/i }));
    await user.click(screen.getByRole('button', { name: /^compare$/i }));

    expect(latestSnapshot.savedIdeas).toHaveLength(1);
    expect(latestSnapshot.savedIdeas[0].combo.who).toBe('Retired cartographer');
    expect(latestSnapshot.compareCount).toBe(1);

    await user.click(screen.getByRole('tab', { name: /saved ideas/i }));
    expect(screen.getByText(/Retired cartographer Sketches lost bus routes/i)).toBeInTheDocument();
  });

  it('edits title, notes, comma-separated tags, rating, and star toggle inside IdeaDetailModal and links/unlinks ideas', async () => {
    const user = userEvent.setup();
    let latestSnapshot = {
      savedIdeas: [] as SavedIdea[],
      compareCount: 0,
      historyCount: 0,
      packNames: [] as string[],
    };

    renderVault({
      savedIdeas: [
        makeIdea({ id: 'idea-1', title: 'Moss Map', rating: 3, starred: false, tags: ['botany'] }),
        makeIdea({ id: 'idea-2', title: 'Tide Atlas', rating: 4, tags: ['ocean'] }),
      ],
      renderCatalyst: (combo) => <div data-testid="catalyst-preview">Prompt for {combo.who}</div>,
      onSnapshot: (s) => {
        latestSnapshot = s;
      },
    });

    await user.click(screen.getByRole('button', { name: /open moss map/i }));
    const dialog = screen.getByRole('dialog');

    expect(within(dialog).getByTestId('catalyst-preview')).toHaveTextContent(
      'Prompt for Sleepy botanist'
    );

    const titleInput = within(dialog).getByLabelText(/title/i);
    await user.clear(titleInput);
    await user.type(titleInput, 'Glow Moss Guide');

    const notesInput = within(dialog).getByLabelText(/notes/i);
    await user.clear(notesInput);
    await user.type(notesInput, 'Add glow intensity slider.');

    const tagsInput = within(dialog).getByLabelText(/tags/i);
    await user.clear(tagsInput);
    await user.type(tagsInput, 'nature, subway, night');

    await user.click(within(dialog).getByRole('button', { name: /rate 5 out of 5/i }));
    await user.click(within(dialog).getByRole('button', { name: /star idea/i }));

    // Link Tide Atlas
    await user.selectOptions(within(dialog).getByLabelText(/link another idea/i), 'idea-2');
    await user.click(within(dialog).getByRole('button', { name: /^link idea$/i }));

    expect(within(dialog).getByRole('button', { name: /^tide atlas$/i })).toBeInTheDocument();

    const updatedIdea1 = latestSnapshot.savedIdeas.find((i) => i.id === 'idea-1')!;
    const updatedIdea2 = latestSnapshot.savedIdeas.find((i) => i.id === 'idea-2')!;
    expect(updatedIdea1.title).toBe('Glow Moss Guide');
    expect(updatedIdea1.notes).toBe('Add glow intensity slider.');
    expect(updatedIdea1.tags).toEqual(['nature', 'subway', 'night']);
    expect(updatedIdea1.rating).toBe(5);
    expect(updatedIdea1.starred).toBe(true);
    expect(updatedIdea1.linkedIds).toEqual(['idea-2']);
    expect(updatedIdea2.linkedIds).toEqual(['idea-1']);

    // Unlink Tide Atlas
    await user.click(within(dialog).getByRole('button', { name: /unlink tide atlas/i }));
    expect(latestSnapshot.savedIdeas.find((i) => i.id === 'idea-1')!.linkedIds).toEqual([]);
    expect(latestSnapshot.savedIdeas.find((i) => i.id === 'idea-2')!.linkedIds).toEqual([]);
  });

  it('Review Focus #3: gracefully renders deleted-parent snapshot lineage and navigates live parent & linked ideas', async () => {
    const user = userEvent.setup();

    const liveParent = makeIdea({
      id: 'parent-live',
      title: 'Live Parent Concept',
      combo: makeCombo({ who: 'Jazz drummer' }),
    });
    const linkedIdea = makeIdea({
      id: 'linked-live',
      title: 'Companion Sketch',
      combo: makeCombo({ who: 'Origami architect' }),
      linkedIds: ['mashup-1'],
    });
    const mashup = makeIdea({
      id: 'mashup-1',
      title: 'Hybrid Remix',
      parentIds: ['parent-deleted', 'parent-live'],
      parentSnapshots: [
        { id: 'parent-deleted', title: 'Archived Spark' },
        { id: 'parent-live', title: 'Old Parent Title' },
      ],
      linkedIds: ['linked-live'],
    });

    renderVault({ savedIdeas: [mashup, liveParent, linkedIdea] });

    await user.click(screen.getByRole('button', { name: /open hybrid remix/i }));
    const dialog = screen.getByRole('dialog');

    // Deleted parent falls back to snapshot title without crashing
    expect(within(dialog).getByText(/Remixed from/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Archived Spark/i)).toBeInTheDocument();

    // Live parent uses current live title and is clickable
    const liveParentBtn = within(dialog).getByRole('button', { name: /live parent concept/i });
    await user.click(liveParentBtn);
    expect(within(screen.getByRole('dialog')).getByLabelText(/title/i)).toHaveValue(
      'Live Parent Concept'
    );

    // Close and reopen mashup, then jump via live linked idea
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /close modal/i }));
    await user.click(screen.getByRole('button', { name: /open hybrid remix/i }));
    await user.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: /^companion sketch$/i })
    );
    expect(within(screen.getByRole('dialog')).getByLabelText(/title/i)).toHaveValue(
      'Companion Sketch'
    );
  });

  it('guards clipboard copy feedback so "Copied" only shows when writeText resolves', async () => {
    const user = userEvent.setup();
    const writeTextMock = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('Denied'));
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    renderVault({ savedIdeas: [makeIdea({ title: 'Moss Map' })] });
    await user.click(screen.getByRole('button', { name: /open moss map/i }));

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /copy prompt/i }));

    await waitFor(() => {
      expect(within(dialog).getByRole('alert')).toBeInTheDocument();
    });
    expect(within(dialog).queryByText(/^copied$/i)).not.toBeInTheDocument();

    // Now resolve cleanly
    writeTextMock.mockResolvedValueOnce(undefined);
    await user.click(within(dialog).getByRole('button', { name: /copy prompt/i }));

    await waitFor(() => {
      expect(within(dialog).getByRole('button', { name: /copied/i })).toBeInTheDocument();
    });
  });

  it('Review Focus #4: shows inline error for malformed or wrong-schema JSON backup and leaves state untouched', async () => {
    const user = userEvent.setup();
    const existing = makeIdea({ id: 'keep-me', title: 'Untouched Idea' });
    let latestSnapshot = {
      savedIdeas: [] as SavedIdea[],
      compareCount: 0,
      historyCount: 0,
      packNames: [] as string[],
    };

    renderVault({
      savedIdeas: [existing],
      onSnapshot: (s) => {
        latestSnapshot = s;
      },
    });
    const initialPackNames = [...latestSnapshot.packNames];

    await user.click(screen.getByRole('button', { name: /import json/i }));
    const textarea = screen.getByLabelText(/backup json/i);

    // Malformed syntax
    fireEvent.change(textarea, { target: { value: '{broken json' } });
    await user.click(screen.getByRole('button', { name: /import backup/i }));

    expect(screen.getByRole('alert')).toHaveTextContent(/invalid json/i);
    expect(latestSnapshot.savedIdeas.map((i) => i.id)).toEqual(['keep-me']);
    expect(latestSnapshot.packNames).toEqual(initialPackNames);

    // Wrong schema
    fireEvent.change(textarea, { target: { value: JSON.stringify({ version: 99, packs: 'nope' }) } });
    await user.click(screen.getByRole('button', { name: /import backup/i }));

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(latestSnapshot.savedIdeas.map((i) => i.id)).toEqual(['keep-me']);
    expect(latestSnapshot.packNames).toEqual(initialPackNames);
  });

  it('supports valid JSON import in both Merge and Replace modes and exports valid Markdown', async () => {
    const user = userEvent.setup();
    const existing = makeIdea({ id: 'local-1', title: 'Local Idea' });
    const incomingIdea = makeIdea({ id: 'remote-1', title: 'Remote Idea' });

    const base = createDefaultPersistedState();
    const backupState: PersistedState = {
      ...base,
      packs: [
        {
          id: 'pack-custom-imp',
          name: 'Imported Pack',
          description: 'Backup pack',
          color: '#0f766e',
          enabled: true,
          isCustom: true,
        },
      ],
      savedIdeas: [incomingIdea],
    };
    const backupJson = serializeBackup(backupState);

    let capturedBlob: Blob | null = null;
    const createObjectURLMock = vi.fn((blob: Blob) => {
      capturedBlob = blob;
      return 'blob:mock-url';
    });
    const revokeObjectURLMock = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURLMock, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURLMock, configurable: true });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    let latestSnapshot = {
      savedIdeas: [] as SavedIdea[],
      compareCount: 0,
      historyCount: 0,
      packNames: [] as string[],
    };

    renderVault({
      savedIdeas: [existing],
      onSnapshot: (s) => {
        latestSnapshot = s;
      },
    });

    // Export Markdown uses exportIdeasToMarkdown output
    const setTimeoutSpy = vi.spyOn(globalThis, 'setTimeout');
    await user.click(screen.getByRole('button', { name: /export markdown/i }));
    expect(createObjectURLMock).toHaveBeenCalledTimes(1);
    expect(capturedBlob).not.toBeNull();
    const exportedText = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(reader.error);
      reader.readAsText(capturedBlob!);
    });
    expect(exportedText).toBe(exportIdeasToMarkdown([existing]));
    expect(revokeObjectURLMock).not.toHaveBeenCalled();
    const revokeCall = setTimeoutSpy.mock.calls.find(([, delay]) => delay === 1000);
    expect(revokeCall).toBeDefined();
    (revokeCall![0] as () => void)();
    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:mock-url');
    setTimeoutSpy.mockRestore();

    // Merge mode
    await user.click(screen.getByRole('button', { name: /import json/i }));
    fireEvent.change(screen.getByLabelText(/backup json/i), { target: { value: backupJson } });
    await user.click(screen.getByRole('radio', { name: /merge/i }));
    await user.click(screen.getByRole('button', { name: /import backup/i }));

    expect(latestSnapshot.savedIdeas.map((i) => i.id).sort()).toEqual(['local-1', 'remote-1']);
    expect(latestSnapshot.packNames).toContain('Imported Pack');

    // Replace mode
    await user.click(screen.getByRole('button', { name: /import json/i }));
    fireEvent.change(screen.getByLabelText(/backup json/i), { target: { value: backupJson } });
    await user.click(screen.getByRole('radio', { name: /replace/i }));
    await user.click(screen.getByRole('button', { name: /import backup/i }));

    expect(latestSnapshot.savedIdeas.map((i) => i.id)).toEqual(['remote-1']);
    expect(latestSnapshot.packNames).toEqual(['Imported Pack']);
  });

  it('deletes an idea with inline confirmation and clears history with inline confirmation', async () => {
    const user = userEvent.setup();
    let latestSnapshot = {
      savedIdeas: [] as SavedIdea[],
      compareCount: 0,
      historyCount: 0,
      packNames: [] as string[],
    };

    renderVault({
      savedIdeas: [makeIdea({ id: 'del-1', title: 'Temporary Sketch' })],
      history: [makeHistory()],
      onSnapshot: (s) => {
        latestSnapshot = s;
      },
    });

    await user.click(screen.getByRole('button', { name: /open temporary sketch/i }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /^delete$/i }));
    await user.click(within(dialog).getByRole('button', { name: /confirm delete/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(latestSnapshot.savedIdeas).toHaveLength(0);

    await user.click(screen.getByRole('tab', { name: /spin history/i }));
    await user.click(screen.getByRole('button', { name: /clear history/i }));
    await user.click(screen.getByRole('button', { name: /confirm clear/i }));

    expect(latestSnapshot.historyCount).toBe(0);
    expect(screen.getByText(/no spin history yet/i)).toBeInTheDocument();
  });
});
