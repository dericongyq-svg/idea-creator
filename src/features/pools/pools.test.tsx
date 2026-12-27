import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AppProvider,
  DIMENSION_KEYS,
  DIMENSION_META,
  SEED_PACKS,
  SEED_SLICES,
  createInitialAppState,
  getActiveSlices,
  useAppStore,
} from '../../core';
import type { AppState, IdeaPack, WheelSlice } from '../../core';
import { PoolsStudio, parseBulkLines, parsePackImport, serializePackExport } from './index';

function StoreObserver() {
  const { state } = useAppStore();
  const activeCounts = Object.fromEntries(
    DIMENSION_KEYS.map((dim) => [dim, getActiveSlices(state.slices, state.packs, dim).length])
  );
  return (
    <div data-testid="store-observer">
      <span data-testid="pack-count">{state.packs.length}</span>
      <span data-testid="pack-names">{state.packs.map((p) => p.name).join('|')}</span>
      <span data-testid="pack-enabled">
        {state.packs.map((p) => `${p.id}:${p.enabled}`).join('|')}
      </span>
      <span data-testid="slice-count">{state.slices.length}</span>
      <span data-testid="active-counts">{JSON.stringify(activeCounts)}</span>
      <span data-testid="custom-pack-count">
        {state.packs.filter((p) => p.isCustom).length}
      </span>
      <span data-testid="custom-slice-count">
        {state.slices.filter((s) => s.isCustom).length}
      </span>
      <span data-testid="notice-message">{state.notice?.message ?? ''}</span>
    </div>
  );
}

function renderPools(overrides?: Partial<AppState>) {
  const base = createInitialAppState();
  const initialState: AppState = overrides ? { ...base, ...overrides } : base;
  return render(
    <AppProvider initialState={initialState}>
      <PoolsStudio />
      <StoreObserver />
    </AppProvider>
  );
}

const SAMPLE_PACK: IdeaPack = {
  id: 'pack-custom-test',
  name: 'Retro Sci-Fi',
  description: 'Analog space stations and cassette futurism',
  color: '#0f766e',
  enabled: true,
  isCustom: true,
};

const SAMPLE_SLICES: WheelSlice[] = [
  {
    id: 'slice-1',
    dimension: 'who',
    text: 'A tired orbital botanist',
    packId: 'pack-custom-test',
    enabled: true,
    isCustom: true,
  },
  {
    id: 'slice-2',
    dimension: 'doingWhat',
    text: 'calibrating a solar kite',
    packId: 'pack-custom-test',
    enabled: true,
    isCustom: true,
  },
  {
    id: 'slice-other',
    dimension: 'where',
    text: 'should not be exported with another pack',
    packId: 'different-pack-id',
    enabled: true,
    isCustom: true,
  },
];

describe('poolUtils', () => {
  it('parseBulkLines trims whitespace, drops empty lines, and deduplicates case-insensitively', () => {
    const raw = '  A sleepy baker \r\n\n   \na SLEEPY BAKER\nClockwork fox\r\n  Existing Hero  \nclockwork FOX\n';
    const result = parseBulkLines(raw, ['existing hero', '  Another one  ']);
    expect(result).toEqual(['A sleepy baker', 'Clockwork fox']);
  });

  it('parsePackImport round-trips serializePackExport cleanly and filters to target pack', () => {
    const exported = serializePackExport(SAMPLE_PACK, SAMPLE_SLICES);
    const parsed = parsePackImport(exported);

    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.pack).toEqual({
      name: 'Retro Sci-Fi',
      description: 'Analog space stations and cassette futurism',
      color: '#0f766e',
      enabled: true,
    });
    expect(parsed.slices).toEqual([
      { dimension: 'who', text: 'A tired orbital botanist' },
      { dimension: 'doingWhat', text: 'calibrating a solar kite' },
    ]);
  });

  it('parsePackImport rejects empty, malformed JSON, wrong shape, invalid fields, and empty slices', () => {
    expect(parsePackImport('   ').ok).toBe(false);
    expect(parsePackImport('{not json').ok).toBe(false);
    expect(parsePackImport('[]').ok).toBe(false);
    expect(parsePackImport('null').ok).toBe(false);

    expect(
      parsePackImport(
        JSON.stringify({
          format: 'wrong-format',
          version: 1,
          pack: { name: 'Bad', description: '', color: '#4f46e5', enabled: true },
          slices: [{ dimension: 'who', text: 'Someone' }],
        })
      ).ok
    ).toBe(false);

    expect(
      parsePackImport(
        JSON.stringify({
          format: 'idea-creator-pack',
          version: 99,
          pack: { name: 'Bad', description: '', color: '#4f46e5', enabled: true },
          slices: [{ dimension: 'who', text: 'Someone' }],
        })
      ).ok
    ).toBe(false);

    expect(
      parsePackImport(
        JSON.stringify({
          format: 'idea-creator-pack',
          version: 1,
          pack: { name: '   ', description: '', color: '#4f46e5', enabled: true },
          slices: [{ dimension: 'who', text: 'Someone' }],
        })
      ).ok
    ).toBe(false);

    expect(
      parsePackImport(
        JSON.stringify({
          format: 'idea-creator-pack',
          version: 1,
          pack: { name: 'Bad Color', description: '', color: 'red;position:fixed', enabled: true },
          slices: [{ dimension: 'who', text: 'Someone' }],
        })
      ).ok
    ).toBe(false);

    expect(
      parsePackImport(
        JSON.stringify({
          format: 'idea-creator-pack',
          version: 1,
          pack: { name: 'Missing Slices', description: '', color: '#4f46e5', enabled: true },
          slices: 'nope',
        })
      ).ok
    ).toBe(false);

    expect(
      parsePackImport(
        JSON.stringify({
          format: 'idea-creator-pack',
          version: 1,
          pack: { name: 'Bad Dim', description: '', color: '#4f46e5', enabled: true },
          slices: [{ dimension: 'invalidDim', text: 'Someone' }],
        })
      ).ok
    ).toBe(false);

    expect(
      parsePackImport(
        JSON.stringify({
          format: 'idea-creator-pack',
          version: 1,
          pack: { name: 'Empty Slice', description: '', color: '#4f46e5', enabled: true },
          slices: [{ dimension: 'who', text: '   ' }],
        })
      ).ok
    ).toBe(false);

    expect(
      parsePackImport(
        JSON.stringify({
          format: 'idea-creator-pack',
          version: 1,
          pack: { name: 'Empty', description: '', color: '#4f46e5', enabled: true },
          slices: [],
        })
      ).ok
    ).toBe(false);
  });

  it('parsePackImport deduplicates case-insensitive duplicate slices within the same dimension', () => {
    const raw = JSON.stringify({
      format: 'idea-creator-pack',
      version: 1,
      pack: { name: 'Dedup Pack', description: 'Checks dedup', color: '#4f46e5', enabled: true },
      slices: [
        { dimension: 'who', text: 'Moon diver' },
        { dimension: 'who', text: 'MOON DIVER' },
        { dimension: 'where', text: 'Moon diver' },
      ],
    });
    const parsed = parsePackImport(raw);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.slices).toEqual([
      { dimension: 'who', text: 'Moon diver' },
      { dimension: 'where', text: 'Moon diver' },
    ]);
  });
});

describe('PoolsStudio', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('moves focus and roving tabIndex across dimension tabs on ArrowRight, ArrowLeft, End, and Home', async () => {
    const user = userEvent.setup({ delay: null });
    renderPools();

    const whoTab = screen.getByRole('tab', { name: /^Who/i });
    const doingTab = screen.getByRole('tab', { name: /^Doing What/i });
    const whereTab = screen.getByRole('tab', { name: /^Where/i });
    const forWhatTab = screen.getByRole('tab', { name: /^For What/i });

    whoTab.focus();
    expect(whoTab).toHaveFocus();
    expect(whoTab).toHaveAttribute('tabindex', '0');
    expect(doingTab).toHaveAttribute('tabindex', '-1');

    await user.keyboard('{ArrowRight}');
    expect(doingTab).toHaveFocus();
    expect(doingTab).toHaveAttribute('aria-selected', 'true');
    expect(doingTab).toHaveAttribute('tabindex', '0');
    expect(whoTab).toHaveAttribute('tabindex', '-1');

    await user.keyboard('{End}');
    expect(forWhatTab).toHaveFocus();
    expect(forWhatTab).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{ArrowLeft}');
    expect(whereTab).toHaveFocus();
    expect(whereTab).toHaveAttribute('aria-selected', 'true');

    await user.keyboard('{Home}');
    expect(whoTab).toHaveFocus();
    expect(whoTab).toHaveAttribute('aria-selected', 'true');
  });

  it('switches dimension tabs, displays live active counts, and warns when a dimension has 0 active slices', async () => {
    const user = userEvent.setup({ delay: null });
    renderPools();

    const firstWho = SEED_SLICES.find((s) => s.dimension === 'who')!;
    const firstDoing = SEED_SLICES.find((s) => s.dimension === 'doingWhat')!;
    const firstWhere = SEED_SLICES.find((s) => s.dimension === 'where')!;
    const firstForWhat = SEED_SLICES.find((s) => s.dimension === 'forWhat')!;

    expect(screen.getByText(firstWho.text)).toBeInTheDocument();

    for (const dim of DIMENSION_KEYS) {
      const expectedCount = getActiveSlices(SEED_SLICES, SEED_PACKS, dim).length;
      const tab = screen.getByRole('tab', { name: new RegExp(DIMENSION_META[dim].label, 'i') });
      expect(tab).toHaveTextContent(String(expectedCount));
    }

    await user.click(screen.getByRole('tab', { name: /Doing What/i }));
    expect(screen.getByText(firstDoing.text)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Where/i }));
    expect(screen.getByText(firstWhere.text)).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /For What/i }));
    expect(screen.getByText(firstForWhat.text)).toBeInTheDocument();

    // Disable all packs to verify 0-active warning badge on every dimension tab
    for (const pack of SEED_PACKS) {
      await user.click(screen.getByRole('checkbox', { name: new RegExp(`Toggle ${pack.name}`, 'i') }));
    }

    for (const dim of DIMENSION_KEYS) {
      const tab = screen.getByRole('tab', { name: new RegExp(DIMENSION_META[dim].label, 'i') });
      expect(tab).toHaveTextContent('0');
    }
    expect(screen.getByRole('status')).toHaveTextContent(/0 active/i);
  });

  it('adds a single slice, rejects duplicates inline, and bulk-pastes deduplicated slices', async () => {
    const user = userEvent.setup({ delay: null });
    renderPools();

    const initialSliceCount = SEED_SLICES.length;

    // Add single custom slice
    const input = screen.getByLabelText(/new slice text/i);
    await user.click(input);
    await user.paste('A midnight cartographer');
    await user.click(screen.getByRole('button', { name: /^add slice$/i }));

    expect(screen.getByText('A midnight cartographer')).toBeInTheDocument();
    expect(Number(screen.getByTestId('slice-count').textContent)).toBe(initialSliceCount + 1);

    // Duplicate single slice shows inline error without mutating store
    await user.click(input);
    await user.paste('a MIDNIGHT cartographer');
    await user.click(screen.getByRole('button', { name: /^add slice$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/already exists/i);
    expect(Number(screen.getByTestId('slice-count').textContent)).toBe(initialSliceCount + 1);

    // Bulk add via modal (one duplicate of existing, one duplicate within paste, two new)
    await user.click(screen.getByRole('button', { name: /bulk paste/i }));
    const dialog = screen.getByRole('dialog', { name: /bulk add/i });
    const textarea = within(dialog).getByLabelText(/paste slices one per line/i);
    await user.click(textarea);
    await user.paste(
      'A midnight cartographer\n  Rooftop beekeeper \n\nrooftop beekeeper\nSubway harpist'
    );
    expect(within(dialog).getByText(/2 new slices/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /add 2 slices/i }));

    expect(screen.getByText('Rooftop beekeeper')).toBeInTheDocument();
    expect(screen.getByText('Subway harpist')).toBeInTheDocument();
    expect(Number(screen.getByTestId('slice-count').textContent)).toBe(initialSliceCount + 3);
  });

  it('inline-edits, toggles, and deletes a custom slice', async () => {
    const user = userEvent.setup({ delay: null });
    const customSliceA: WheelSlice = {
      id: 'custom-slice-a',
      dimension: 'who',
      text: 'Rooftop beekeeper',
      packId: SEED_PACKS[0].id,
      enabled: true,
      isCustom: true,
    };
    const customSliceB: WheelSlice = {
      id: 'custom-slice-b',
      dimension: 'who',
      text: 'Subway harpist',
      packId: SEED_PACKS[0].id,
      enabled: true,
      isCustom: true,
    };
    renderPools({ slices: [...SEED_SLICES, customSliceA, customSliceB] });

    const initialSliceCount = SEED_SLICES.length + 2;
    const initialWhoActive = getActiveSlices(SEED_SLICES, SEED_PACKS, 'who').length + 2;

    // Inline edit slice
    await user.click(screen.getByRole('button', { name: /edit rooftop beekeeper/i }));
    const editInput = screen.getByLabelText(/edit slice text/i);
    await user.clear(editInput);
    await user.click(editInput);
    await user.paste('Solar-powered beekeeper');
    await user.keyboard('{Enter}');
    expect(screen.getByText('Solar-powered beekeeper')).toBeInTheDocument();
    expect(screen.queryByText('Rooftop beekeeper')).not.toBeInTheDocument();

    // Toggle slice enabled/disabled
    const toggleBox = screen.getByRole('checkbox', { name: /toggle subway harpist/i });
    expect(toggleBox).toBeChecked();
    await user.click(toggleBox);
    expect(toggleBox).not.toBeChecked();
    const afterToggleCounts = JSON.parse(screen.getByTestId('active-counts').textContent || '{}');
    expect(afterToggleCounts.who).toBe(initialWhoActive - 1);

    // Delete custom slice
    await user.click(screen.getByRole('button', { name: /delete subway harpist/i }));
    expect(screen.queryByText('Subway harpist')).not.toBeInTheDocument();
    expect(Number(screen.getByTestId('slice-count').textContent)).toBe(initialSliceCount - 1);
  });

  it('creates, toggles, renames, and deletes custom packs', async () => {
    const user = userEvent.setup({ delay: null });
    renderPools();

    const initialPackCount = SEED_PACKS.length;
    const packsSidebar = screen.getByRole('complementary');

    // Create custom pack
    await user.click(screen.getByRole('button', { name: /new pack/i }));
    const nameInput = screen.getByLabelText(/pack name/i);
    await user.click(nameInput);
    await user.paste('Coastal Mystery');
    const descInput = screen.getByLabelText(/description/i);
    await user.click(descInput);
    await user.paste('Lighthouses, foghorns, and lost maps');
    await user.click(screen.getByRole('button', { name: /create pack/i }));

    expect(within(packsSidebar).getByText('Coastal Mystery')).toBeInTheDocument();
    expect(Number(screen.getByTestId('pack-count').textContent)).toBe(initialPackCount + 1);

    // Toggle pack off and back on
    const packToggle = screen.getByRole('checkbox', { name: /toggle coastal mystery/i });
    expect(packToggle).toBeChecked();
    await user.click(packToggle);
    expect(packToggle).not.toBeChecked();
    await user.click(packToggle);
    expect(packToggle).toBeChecked();

    // Rename custom pack
    await user.click(screen.getByRole('button', { name: /rename coastal mystery/i }));
    const renameInput = within(packsSidebar).getByLabelText(/rename pack/i);
    await user.clear(renameInput);
    await user.click(renameInput);
    await user.paste('Harbor Noir');
    await user.keyboard('{Enter}');
    expect(within(packsSidebar).getByText('Harbor Noir')).toBeInTheDocument();

    // Delete custom pack via confirmation modal
    await user.click(screen.getByRole('button', { name: /delete harbor noir/i }));
    const deleteDialog = screen.getByRole('dialog', { name: /delete custom pack/i });
    await user.click(within(deleteDialog).getByRole('button', { name: /delete pack/i }));
    expect(within(packsSidebar).queryByText('Harbor Noir')).not.toBeInTheDocument();
    expect(Number(screen.getByTestId('pack-count').textContent)).toBe(initialPackCount);
  });

  it('validates pack JSON import inline without mutating pools and imports valid packs', async () => {
    const user = userEvent.setup({ delay: null });
    renderPools();

    const initialPackCount = SEED_PACKS.length;
    const packsSidebar = screen.getByRole('complementary');

    // Import malformed JSON shows inline error and leaves pools untouched
    await user.click(screen.getByRole('button', { name: /import pack json/i }));
    const importDialog = screen.getByRole('dialog', { name: /import pack json/i });
    const jsonArea = within(importDialog).getByLabelText(/pack json/i);
    await user.click(jsonArea);
    await user.paste('{invalid json');
    await user.click(within(importDialog).getByRole('button', { name: /^import pack$/i }));

    expect(within(importDialog).getByRole('alert')).toHaveTextContent(/malformed json/i);
    expect(Number(screen.getByTestId('pack-count').textContent)).toBe(initialPackCount);

    // Import valid JSON creates custom pack with slices
    const validExport = serializePackExport(SAMPLE_PACK, SAMPLE_SLICES);
    await user.clear(jsonArea);
    await user.click(jsonArea);
    await user.paste(validExport);
    await user.click(within(importDialog).getByRole('button', { name: /^import pack$/i }));

    expect(screen.queryByRole('dialog', { name: /import pack json/i })).not.toBeInTheDocument();
    expect(within(packsSidebar).getByText('Retro Sci-Fi')).toBeInTheDocument();
    expect(Number(screen.getByTestId('pack-count').textContent)).toBe(initialPackCount + 1);
    expect(screen.getByText('A tired orbital botanist')).toBeInTheDocument();
  });

  it('confirms Reset Built-In Defaults in a Modal and preserves custom packs/slices by default', async () => {
    const user = userEvent.setup({ delay: null });
    const targetBuiltIn = SEED_SLICES.find((s) => s.dimension === 'who')!;
    const modifiedSlices = SEED_SLICES.filter((s) => s.id !== targetBuiltIn.id);
    renderPools({
      packs: [...SEED_PACKS, SAMPLE_PACK],
      slices: [...modifiedSlices, ...SAMPLE_SLICES.filter((s) => s.packId === SAMPLE_PACK.id)],
    });

    const packsSidebar = screen.getByRole('complementary');
    expect(screen.queryByText(targetBuiltIn.text)).not.toBeInTheDocument();
    expect(within(packsSidebar).getByText('Retro Sci-Fi')).toBeInTheDocument();

    // Open Reset modal and confirm with default (keepCustom: true)
    await user.click(screen.getByRole('button', { name: /reset built-in defaults/i }));
    const resetDialog = screen.getByRole('dialog', { name: /reset built-in defaults/i });
    expect(resetDialog).toHaveTextContent(/custom packs and custom slices will be kept/i);
    const removeCustomBox = within(resetDialog).getByRole('checkbox', {
      name: /also remove all custom packs and custom slices/i,
    });
    expect(removeCustomBox).not.toBeChecked();

    await user.click(within(resetDialog).getByRole('button', { name: /restore defaults/i }));

    expect(screen.getByText(targetBuiltIn.text)).toBeInTheDocument();
    expect(within(packsSidebar).getByText('Retro Sci-Fi')).toBeInTheDocument();
    expect(Number(screen.getByTestId('custom-pack-count').textContent)).toBe(1);
    expect(Number(screen.getByTestId('custom-slice-count').textContent)).toBe(2);

    // Confirm again with checkbox checked (keepCustom: false)
    await user.click(screen.getByRole('button', { name: /reset built-in defaults/i }));
    const resetDialog2 = screen.getByRole('dialog', { name: /reset built-in defaults/i });
    await user.click(
      within(resetDialog2).getByRole('checkbox', {
        name: /also remove all custom packs and custom slices/i,
      })
    );
    await user.click(within(resetDialog2).getByRole('button', { name: /restore defaults/i }));

    expect(Number(screen.getByTestId('custom-pack-count').textContent)).toBe(0);
    expect(Number(screen.getByTestId('custom-slice-count').textContent)).toBe(0);
    expect(within(packsSidebar).queryByText('Retro Sci-Fi')).not.toBeInTheDocument();
  });
});
