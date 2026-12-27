import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AppProvider,
  COMPARE_MAX_CARDS,
  createDefaultPersistedState,
  createInitialAppState,
  useAppStore,
} from '../../core';
import type {
  AppAction,
  AppState,
  CompareCard,
  IdeaPack,
  SavedIdea,
  SpinCombo,
  WheelSlice,
} from '../../core';
import { CompareBoard, buildMashupDraft } from './index';

function StoreProbe({
  onUpdate,
}: {
  onUpdate: (state: AppState, dispatch: React.Dispatch<AppAction>) => void;
}) {
  const { state, dispatch } = useAppStore();
  onUpdate(state, dispatch);
  return null;
}

function makeTestPacks(): IdeaPack[] {
  return [
    {
      id: 'pack-a',
      name: 'Alpha Pack',
      description: 'First test pack',
      color: '#4f46e5',
      enabled: true,
      isCustom: false,
    },
  ];
}

function makeTestSlices(): WheelSlice[] {
  return [
    { id: 'w1', dimension: 'who', text: 'A sleepy wizard', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'w2', dimension: 'who', text: 'Two rival bakers', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'd1', dimension: 'doingWhat', text: 'trading secrets', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'd2', dimension: 'doingWhat', text: 'building a shortcut', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'p1', dimension: 'where', text: 'inside a botanical train', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'p2', dimension: 'where', text: 'on a floating bookshop', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'f1', dimension: 'forWhat', text: 'to save Sunday brunch', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'f2', dimension: 'forWhat', text: 'to unlock an ancient recipe', packId: 'pack-a', enabled: true, isCustom: false },
  ];
}

function makeCompareCard(overrides: Partial<CompareCard> & { id: string }): CompareCard {
  return {
    combo: {
      who: `Who ${overrides.id}`,
      doingWhat: `doing ${overrides.id}`,
      where: `where ${overrides.id}`,
      forWhat: `for ${overrides.id}`,
    },
    title: `Card ${overrides.id}`,
    notes: '',
    rating: 3,
    addedAt: '2026-12-27T10:00:00.000Z',
    ...overrides,
  };
}

function makeSavedIdea(overrides: Partial<SavedIdea> & { id: string }): SavedIdea {
  return {
    title: `Vault Idea ${overrides.id}`,
    combo: {
      who: `Vault Who ${overrides.id}`,
      doingWhat: `vault action ${overrides.id}`,
      where: `vault place ${overrides.id}`,
      forWhat: `vault goal ${overrides.id}`,
    },
    notes: 'Original vault notes',
    tags: [],
    rating: 3,
    starred: false,
    parentIds: [],
    parentSnapshots: [],
    linkedIds: [],
    createdAt: '2026-12-27T09:00:00.000Z',
    updatedAt: '2026-12-27T09:00:00.000Z',
    ...overrides,
  };
}

function makeTestState(overrides?: Partial<AppState>): AppState {
  const base = createInitialAppState({
    ...createDefaultPersistedState(),
    packs: makeTestPacks(),
    slices: makeTestSlices(),
    preferences: {
      soundEnabled: false,
      quickSpin: true,
      activeTab: 'compare',
    },
  });

  return {
    ...base,
    ...overrides,
    preferences: {
      ...base.preferences,
      ...(overrides?.preferences ?? {}),
    },
  };
}

function renderCompare(
  initialState?: Partial<AppState>,
  props?: { renderCatalyst?: (combo: SpinCombo) => React.ReactNode }
) {
  let latestState!: AppState;
  let latestDispatch!: React.Dispatch<AppAction>;

  const result = render(
    <AppProvider initialState={initialState}>
      <CompareBoard renderCatalyst={props?.renderCatalyst} />
      <StoreProbe
        onUpdate={(state, dispatch) => {
          latestState = state;
          latestDispatch = dispatch;
        }}
      />
    </AppProvider>
  );

  return {
    ...result,
    getState: () => latestState,
    dispatch: (action: AppAction) => {
      act(() => {
        latestDispatch(action);
      });
    },
  };
}

describe('buildMashupDraft', () => {
  it('returns isComplete: false and combo: null when fewer than 4 dimensions are selected', () => {
    const empty = buildMashupDraft({});
    expect(empty).toEqual({
      isComplete: false,
      parentCardIds: [],
      combo: null,
    });

    const partial = buildMashupDraft({
      who: { cardId: 'c1', text: 'A sleepy wizard' },
      where: { cardId: 'c2', text: 'on a floating bookshop' },
      forWhat: { cardId: 'c1', text: 'to save Sunday brunch' },
    });
    expect(partial.isComplete).toBe(false);
    expect(partial.combo).toBeNull();
    expect(partial.parentCardIds).toEqual(['c1', 'c2']);
  });

  it('returns isComplete: false when any selected text is blank/whitespace', () => {
    const draft = buildMashupDraft({
      who: { cardId: 'c1', text: 'A sleepy wizard' },
      doingWhat: { cardId: 'c2', text: '   ' },
      where: { cardId: 'c1', text: 'inside a train' },
      forWhat: { cardId: 'c2', text: 'to win' },
    });
    expect(draft.isComplete).toBe(false);
    expect(draft.combo).toBeNull();
  });

  it('returns isComplete: true with deduplicated parentCardIds and complete combo when all 4 are selected', () => {
    const draft = buildMashupDraft({
      who: { cardId: 'c1', text: 'A sleepy wizard' },
      doingWhat: { cardId: 'c2', text: 'trading secrets' },
      where: { cardId: 'c1', text: 'inside a botanical train' },
      forWhat: { cardId: 'c2', text: 'to unlock an ancient recipe' },
    });

    expect(draft).toEqual({
      isComplete: true,
      parentCardIds: ['c1', 'c2'],
      combo: {
        who: 'A sleepy wizard',
        doingWhat: 'trading secrets',
        where: 'inside a botanical train',
        forWhat: 'to unlock an ancient recipe',
      },
    });
  });
});

describe('CompareBoard', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders empty state with Spin New Candidate that adds a fresh card, and shows slot count', () => {
    const { getState } = renderCompare(makeTestState());

    expect(screen.getByText(/0\s*\/\s*6/)).toBeInTheDocument();
    const spinBtn = screen.getByRole('button', { name: /spin new candidate/i });
    expect(spinBtn).toBeEnabled();

    fireEvent.click(spinBtn);

    expect(getState().compareCards).toHaveLength(1);
    expect(screen.getByText(/1\s*\/\s*6/)).toBeInTheDocument();
  });

  it('disables Spin New Candidate and displays 6 / 6 when compare board reaches max capacity', () => {
    const fullCards = Array.from({ length: COMPARE_MAX_CARDS }, (_, idx) =>
      makeCompareCard({ id: `cmp-${idx + 1}`, title: `Candidate ${idx + 1}` })
    );

    renderCompare(makeTestState({ compareCards: fullCards }));

    expect(screen.getByText(/6\s*\/\s*6/)).toBeInTheDocument();
    const spinBtn = screen.getByRole('button', { name: /spin new candidate/i });
    expect(spinBtn).toBeDisabled();
  });

  it('guards empty pools cleanly when clicking Spin New Candidate without crashing', () => {
    const emptyPoolsState = makeTestState({
      slices: makeTestSlices().filter((slice) => slice.dimension !== 'who'),
    });

    const { getState } = renderCompare(emptyPoolsState);

    fireEvent.click(screen.getByRole('button', { name: /spin new candidate/i }));

    expect(getState().compareCards).toHaveLength(0);
    expect(screen.getByRole('alert')).toHaveTextContent(/who/i);
    expect(getState().notice?.tone).toBe('warning');

    fireEvent.click(screen.getByRole('button', { name: /open pools studio/i }));
    expect(getState().preferences.activeTab).toBe('pools');
  });

  it('updates title, notes, and 1-5 star rating; Vault-backed cards Save Changes in place and Save as Copy appends', () => {
    const existingIdea = makeSavedIdea({
      id: 'idea-existing',
      title: 'Original Vault Title',
      notes: 'Original notes',
      rating: 2,
    });
    const vaultBackedCard = makeCompareCard({
      id: 'cmp-backed',
      sourceIdeaId: 'idea-existing',
      title: 'Original Vault Title',
      notes: 'Original notes',
      rating: 2,
      combo: { ...existingIdea.combo },
    });
    const unsavedCard = makeCompareCard({
      id: 'cmp-unsaved',
      title: 'Fresh Unsaved',
      notes: 'Draft note',
      rating: 3,
    });

    const { getState } = renderCompare(
      makeTestState({
        savedIdeas: [existingIdea],
        compareCards: [vaultBackedCard, unsavedCard],
      })
    );

    const backedEl = screen.getByTestId('compare-card-cmp-backed');
    const unsavedEl = screen.getByTestId('compare-card-cmp-unsaved');

    // Unsaved card shows "Save to Vault" only (not Save Changes to Vault / Save as Copy)
    expect(within(unsavedEl).getByRole('button', { name: /^save to vault$/i })).toBeInTheDocument();
    expect(
      within(unsavedEl).queryByRole('button', { name: /save changes to vault/i })
    ).not.toBeInTheDocument();
    expect(within(unsavedEl).queryByRole('button', { name: /save as copy/i })).not.toBeInTheDocument();

    // Edit title, notes, and rating on Vault-backed card
    fireEvent.change(within(backedEl).getByLabelText(/title/i), {
      target: { value: 'Refined Vault Title' },
    });
    fireEvent.change(within(backedEl).getByLabelText(/notes/i), {
      target: { value: 'Refined notes for v2' },
    });
    fireEvent.click(within(backedEl).getByRole('button', { name: /rate 5 stars/i }));

    const editedCard = getState().compareCards.find((c) => c.id === 'cmp-backed')!;
    expect(editedCard.title).toBe('Refined Vault Title');
    expect(editedCard.notes).toBe('Refined notes for v2');
    expect(editedCard.rating).toBe(5);

    // Save Changes to Vault updates existing SavedIdea in place
    fireEvent.click(within(backedEl).getByRole('button', { name: /save changes to vault/i }));

    expect(getState().savedIdeas).toHaveLength(1);
    expect(getState().savedIdeas[0]).toMatchObject({
      id: 'idea-existing',
      title: 'Refined Vault Title',
      notes: 'Refined notes for v2',
      rating: 5,
    });

    // Save as Copy appends a new SavedIdea while keeping the original
    fireEvent.change(within(backedEl).getByLabelText(/title/i), {
      target: { value: 'Alternate Copy Title' },
    });
    fireEvent.click(within(backedEl).getByRole('button', { name: /save as copy/i }));

    expect(getState().savedIdeas).toHaveLength(2);
    expect(getState().savedIdeas.some((i) => i.id === 'idea-existing' && i.title === 'Refined Vault Title')).toBe(
      true
    );
    expect(
      getState().savedIdeas.some((i) => i.id !== 'idea-existing' && i.title === 'Alternate Copy Title')
    ).toBe(true);
  });

  it('supports slice-by-slice Mashup Composer picking across cards and auto-promotes parents into Vault', () => {
    const card1 = makeCompareCard({
      id: 'cmp-1',
      title: 'Card One',
      combo: {
        who: 'Clockwork owl',
        doingWhat: 'forging maps',
        where: 'inside a sunken clocktower',
        forWhat: 'to outwit a guild',
      },
    });
    const card2 = makeCompareCard({
      id: 'cmp-2',
      title: 'Card Two',
      combo: {
        who: 'Tired barista',
        doingWhat: 'stealing time',
        where: 'atop a cloud pier',
        forWhat: 'to reopen a lost cafe',
      },
    });

    const { getState } = renderCompare(makeTestState({ compareCards: [card1, card2] }));

    const saveMashupBtn = screen.getByRole('button', { name: /save mashup to vault/i });
    expect(saveMashupBtn).toBeDisabled();

    const card1El = screen.getByTestId('compare-card-cmp-1');
    const card2El = screen.getByTestId('compare-card-cmp-2');

    // Pick Who (Card 1), Doing What (Card 2), Where (Card 1), For What (Card 2)
    const whoChip1 = within(card1El).getByRole('button', { name: /who:.*clockwork owl/i });
    const doingChip2 = within(card2El).getByRole('button', { name: /doing what:.*stealing time/i });
    const whereChip1 = within(card1El).getByRole('button', { name: /where:.*sunken clocktower/i });
    const forWhatChip2 = within(card2El).getByRole('button', { name: /for what:.*reopen a lost cafe/i });

    fireEvent.click(whoChip1);
    expect(whoChip1).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(doingChip2);
    expect(saveMashupBtn).toBeDisabled();
    fireEvent.click(whereChip1);
    expect(saveMashupBtn).toBeDisabled();
    fireEvent.click(forWhatChip2);

    expect(saveMashupBtn).toBeEnabled();

    fireEvent.change(screen.getByLabelText(/mashup title/i), {
      target: { value: 'Owl Cafe Heist' },
    });
    fireEvent.click(saveMashupBtn);

    const state = getState();
    // 2 auto-promoted parents + 1 mashup = 3 SavedIdeas
    expect(state.savedIdeas).toHaveLength(3);
    const mashup = state.savedIdeas.find((idea) => idea.title === 'Owl Cafe Heist')!;
    expect(mashup).toBeDefined();
    expect(mashup.combo).toEqual({
      who: 'Clockwork owl',
      doingWhat: 'stealing time',
      where: 'inside a sunken clocktower',
      forWhat: 'to reopen a lost cafe',
    });
    expect(mashup.parentIds).toHaveLength(2);
    expect(mashup.parentSnapshots.map((s) => s.title).sort()).toEqual(['Card One', 'Card Two']);

    // Compare cards now carry sourceIdeaId pointing to their promoted parents
    const updatedCard1 = state.compareCards.find((c) => c.id === 'cmp-1')!;
    const updatedCard2 = state.compareCards.find((c) => c.id === 'cmp-2')!;
    expect(updatedCard1.sourceIdeaId).toBeDefined();
    expect(updatedCard2.sourceIdeaId).toBeDefined();
    expect(mashup.parentIds).toContain(updatedCard1.sourceIdeaId);
    expect(mashup.parentIds).toContain(updatedCard2.sourceIdeaId);

    // Composer resets cleanly after save
    expect(saveMashupBtn).toBeDisabled();
  });

  it('prunes mashup selections when the source card is removed', () => {
    const card1 = makeCompareCard({
      id: 'cmp-1',
      title: 'Card One',
      combo: { who: 'W1', doingWhat: 'D1', where: 'P1', forWhat: 'F1' },
    });
    const card2 = makeCompareCard({
      id: 'cmp-2',
      title: 'Card Two',
      combo: { who: 'W2', doingWhat: 'D2', where: 'P2', forWhat: 'F2' },
    });

    renderCompare(makeTestState({ compareCards: [card1, card2] }));

    const card1El = screen.getByTestId('compare-card-cmp-1');
    const card2El = screen.getByTestId('compare-card-cmp-2');

    fireEvent.click(within(card1El).getByRole('button', { name: /who:.*w1/i }));
    fireEvent.click(within(card2El).getByRole('button', { name: /doing what:.*d2/i }));
    fireEvent.click(within(card2El).getByRole('button', { name: /where:.*p2/i }));
    fireEvent.click(within(card2El).getByRole('button', { name: /for what:.*f2/i }));

    const saveMashupBtn = screen.getByRole('button', { name: /save mashup to vault/i });
    expect(saveMashupBtn).toBeEnabled();

    fireEvent.click(within(card1El).getByRole('button', { name: /remove/i }));
    expect(saveMashupBtn).toBeDisabled();
  });

  it('links an unsaved Compare card bidirectionally to a Vault idea and to another unsaved Compare card (excluding self)', () => {
    const vaultIdea = makeSavedIdea({ id: 'vault-1', title: 'Existing Vault Gem' });
    const cardA = makeCompareCard({ id: 'cmp-a', title: 'Compare Alpha' });
    const cardB = makeCompareCard({ id: 'cmp-b', title: 'Compare Beta' });

    const { getState } = renderCompare(
      makeTestState({
        savedIdeas: [vaultIdea],
        compareCards: [cardA, cardB],
      })
    );

    const cardAEl = screen.getByTestId('compare-card-cmp-a');
    fireEvent.click(within(cardAEl).getByRole('button', { name: /link ideas/i }));

    const dialog = screen.getByRole('dialog');
    // Self ("Compare Alpha") must not appear as a linkable target row
    expect(within(dialog).queryByText('Compare Alpha')).not.toBeInTheDocument();
    expect(within(dialog).getByText('Compare Beta')).toBeInTheDocument();
    expect(within(dialog).getByText('Existing Vault Gem')).toBeInTheDocument();

    // Link Compare Alpha (unsaved) to Existing Vault Gem
    const vaultRow = within(dialog).getByTestId('link-target-vault-vault-1');
    fireEvent.click(within(vaultRow).getByRole('button', { name: /^link$/i }));

    const afterFirstLink = getState();
    const promotedAId = afterFirstLink.compareCards.find((c) => c.id === 'cmp-a')!.sourceIdeaId!;
    expect(promotedAId).toBeDefined();
    expect(afterFirstLink.savedIdeas.find((i) => i.id === 'vault-1')!.linkedIds).toContain(promotedAId);
    expect(afterFirstLink.savedIdeas.find((i) => i.id === promotedAId)!.linkedIds).toContain('vault-1');

    // Now reopen Link Ideas on Compare Alpha and link to unsaved Compare Beta
    fireEvent.click(within(screen.getByTestId('compare-card-cmp-a')).getByRole('button', { name: /link ideas/i }));
    const dialog2 = screen.getByRole('dialog');

    // Already linked Vault Gem shows Linked and is disabled
    const vaultRow2 = within(dialog2).getByTestId('link-target-vault-vault-1');
    expect(within(vaultRow2).getByRole('button', { name: /linked/i })).toBeDisabled();

    // Link to Compare Beta
    const cardBRow = within(dialog2).getByTestId('link-target-compare-cmp-b');
    fireEvent.click(within(cardBRow).getByRole('button', { name: /^link$/i }));

    const afterSecondLink = getState();
    const promotedBId = afterSecondLink.compareCards.find((c) => c.id === 'cmp-b')!.sourceIdeaId!;
    expect(promotedBId).toBeDefined();
    expect(afterSecondLink.savedIdeas.find((i) => i.id === promotedAId)!.linkedIds).toContain(promotedBId);
    expect(afterSecondLink.savedIdeas.find((i) => i.id === promotedBId)!.linkedIds).toContain(promotedAId);
  });

  it('toggles optional renderCatalyst preview on a card and on a completed mashup draft', () => {
    const card = makeCompareCard({
      id: 'cmp-cat',
      title: 'Catalyst Card',
      combo: {
        who: 'Fox courier',
        doingWhat: 'delivering vows',
        where: 'through misty piers',
        forWhat: 'to heal a rift',
      },
    });
    const renderCatalyst = vi.fn((combo: SpinCombo) => (
      <div data-testid="catalyst-preview">Catalyst for {combo.who}</div>
    ));

    renderCompare(makeTestState({ compareCards: [card] }), { renderCatalyst });

    const cardEl = screen.getByTestId('compare-card-cmp-cat');
    fireEvent.click(within(cardEl).getByRole('button', { name: /catalyst/i }));
    expect(within(cardEl).getByTestId('catalyst-preview')).toHaveTextContent('Catalyst for Fox courier');

    // Complete mashup draft using the card and verify mashup Catalyst preview toggles
    fireEvent.click(within(cardEl).getByRole('button', { name: /who:/i }));
    fireEvent.click(within(cardEl).getByRole('button', { name: /doing what:/i }));
    fireEvent.click(within(cardEl).getByRole('button', { name: /where:/i }));
    fireEvent.click(within(cardEl).getByRole('button', { name: /for what:/i }));

    const composer = screen.getByRole('region', { name: /mashup composer/i });
    fireEvent.click(within(composer).getByRole('button', { name: /catalyst/i }));
    expect(within(composer).getByTestId('catalyst-preview')).toHaveTextContent('Catalyst for Fox courier');
  });
});
