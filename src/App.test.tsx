import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { COMPARE_MAX_CARDS, createInitialAppState } from './core';
import type { CompareCard, SavedIdea, SpinCombo } from './core';

const SAMPLE_COMBO: SpinCombo = {
  who: 'Sleepy beekeeper',
  doingWhat: 'trading dream maps',
  where: 'floating greenhouse',
  forWhat: 'saving a forgotten arcade',
};

function makeSavedIdea(id: string, title: string, combo: SpinCombo = SAMPLE_COMBO): SavedIdea {
  const now = '2026-01-01T12:00:00.000Z';
  return {
    id,
    title,
    combo,
    notes: 'Initial studio note',
    tags: ['studio'],
    rating: 4,
    starred: false,
    parentIds: [],
    parentSnapshots: [],
    linkedIds: [],
    createdAt: now,
    updatedAt: now,
  };
}

function makeCompareCard(id: string, title: string, combo: SpinCombo = SAMPLE_COMBO): CompareCard {
  return {
    id,
    combo,
    title,
    notes: '',
    rating: 3,
    addedAt: '2026-01-01T12:00:00.000Z',
  };
}

describe('App Shell Integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    window.localStorage.clear();
    window.history.replaceState(null, '', '/');
  });

  it('switches across all 5 tabs, syncs URL hash, sets aria-current, and renders Compare and Vault badges', async () => {
    const user = userEvent.setup();
    const base = createInitialAppState();
    const initialState = {
      ...base,
      savedIdeas: [makeSavedIdea('idea-1', 'Beekeeper Almanac'), makeSavedIdea('idea-2', 'Rooftop Choir')],
      compareCards: [makeCompareCard('cmp-1', 'Lantern Courier')],
    };

    render(<App initialState={initialState} />);

    const nav = screen.getByRole('navigation', { name: /workspace navigation/i });
    const spinTab = within(nav).getByRole('button', { name: /spin stage/i });
    const sprintTab = within(nav).getByRole('button', { name: /sprint mode/i });
    const compareTab = within(nav).getByRole('button', { name: /compare & mashup/i });
    const vaultTab = within(nav).getByRole('button', { name: /idea vault/i });
    const poolsTab = within(nav).getByRole('button', { name: /pools/i });

    expect(spinTab).toHaveAttribute('aria-current', 'page');
    expect(window.location.hash).toBe('#spin');
    expect(compareTab).toHaveTextContent(`1/${COMPARE_MAX_CARDS}`);
    expect(vaultTab).toHaveTextContent('2');

    await user.click(sprintTab);
    expect(sprintTab).toHaveAttribute('aria-current', 'page');
    expect(spinTab).not.toHaveAttribute('aria-current');
    expect(window.location.hash).toBe('#sprint');
    expect(screen.getByRole('region', { name: /sprint mode workspace/i })).toBeInTheDocument();

    await user.click(compareTab);
    expect(compareTab).toHaveAttribute('aria-current', 'page');
    expect(window.location.hash).toBe('#compare');
    expect(screen.getByDisplayValue('Lantern Courier')).toBeInTheDocument();

    await user.click(vaultTab);
    expect(vaultTab).toHaveAttribute('aria-current', 'page');
    expect(window.location.hash).toBe('#vault');
    expect(screen.getByText('Beekeeper Almanac')).toBeInTheDocument();

    await user.click(poolsTab);
    expect(poolsTab).toHaveAttribute('aria-current', 'page');
    expect(window.location.hash).toBe('#pools');
    expect(screen.getByRole('heading', { name: /pools & slice studio/i })).toBeInTheDocument();

    await user.click(spinTab);
    expect(spinTab).toHaveAttribute('aria-current', 'page');
    expect(window.location.hash).toBe('#spin');
    expect(screen.getByRole('region', { name: /idea spin stage/i })).toBeInTheDocument();
  });

  it('runs end-to-end flow: Spin All -> Catalyst prompt -> Save Idea + Catalyst -> Vault -> Compare -> Compare Board', async () => {
    const user = userEvent.setup();
    const base = createInitialAppState();
    const initialState = {
      ...base,
      preferences: {
        ...base.preferences,
        quickSpin: true,
        activeTab: 'spin' as const,
      },
    };

    render(<App initialState={initialState} />);

    // Confirm empty catalyst state before first spin
    expect(screen.getByText(/spin the wheels to unlock a creative catalyst/i)).toBeInTheDocument();

    // Spin All with quickSpin enabled
    await user.click(screen.getByRole('button', { name: /spin all/i }));

    const promptEl = await screen.findByTestId('catalyst-prompt', {}, { timeout: 2500 });
    const catalystPromptText = promptEl.textContent?.trim() ?? '';
    expect(catalystPromptText.length).toBeGreaterThan(10);

    // Save the spun combo together with its interpolated catalyst prompt
    await user.click(screen.getByRole('button', { name: /save idea \+ catalyst/i }));

    const nav = screen.getByRole('navigation', { name: /workspace navigation/i });
    const vaultTab = within(nav).getByRole('button', { name: /idea vault/i });
    const compareTab = within(nav).getByRole('button', { name: /compare & mashup/i });

    expect(vaultTab).toHaveTextContent('1');

    // Switch to Idea Vault and open the saved idea modal
    await user.click(vaultTab);
    const openBtn = screen.getByRole('button', { name: /^open /i });
    await user.click(openBtn);

    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(catalystPromptText)).toBeInTheDocument();

    // Send the idea to Compare Board from Vault detail modal
    await user.click(within(dialog).getByRole('button', { name: /^compare$/i }));
    expect(compareTab).toHaveTextContent(`1/${COMPARE_MAX_CARDS}`);

    await user.click(within(dialog).getByRole('button', { name: /^done$/i }));
    await user.click(compareTab);

    // Verify card renders on Compare Board and toggling Catalyst reveals the compact CatalystCard slot
    const main = screen.getByRole('main');
    expect(within(main).getByText(`1 / ${COMPARE_MAX_CARDS} slots`)).toBeInTheDocument();
    expect(within(main).getByText('Vault-backed')).toBeInTheDocument();
    const compareCard = within(main).getByRole('article');
    await user.click(within(compareCard).getByRole('button', { name: /^catalyst$/i }));
    expect(within(compareCard).getByTestId('catalyst-card')).toBeInTheDocument();
  });

  it('keeps Sprint timer ticking accurately across tab switches without double-tick drift', () => {
    vi.useFakeTimers();
    const base = createInitialAppState();
    const initialState = {
      ...base,
      preferences: {
        ...base.preferences,
        activeTab: 'sprint' as const,
      },
    };

    render(<App initialState={initialState} />);

    // Start the default 3-minute sprint
    fireEvent.click(screen.getByRole('button', { name: /start sprint/i }));

    const nav = screen.getByRole('navigation', { name: /workspace navigation/i });
    const sprintTab = within(nav).getByRole('button', { name: /sprint mode/i });
    const vaultTab = within(nav).getByRole('button', { name: /idea vault/i });

    expect(within(sprintTab).getByTestId('sprint-nav-countdown')).toHaveTextContent('03:00');

    // Switch away to Idea Vault
    fireEvent.click(vaultTab);
    expect(window.location.hash).toBe('#vault');

    // Advance by exactly 3 seconds
    act(() => {
      vi.advanceTimersByTime(3000);
    });

    // Live countdown pill on the Sprint tab reflects exactly 3 ticks (zero double-tick drift)
    expect(within(sprintTab).getByTestId('sprint-nav-countdown')).toHaveTextContent('02:57');

    // Switch back to Sprint Mode and verify main clock matches 02:57
    fireEvent.click(sprintTab);
    expect(screen.getByLabelText('Time remaining 02:57')).toBeInTheDocument();

    // Advance 1 more second while back on Sprint tab -> single ticker still ticks by exactly 1s
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(within(sprintTab).getByTestId('sprint-nav-countdown')).toHaveTextContent('02:56');
    expect(screen.getByLabelText('Time remaining 02:56')).toBeInTheDocument();

    // Pause stops ticking even while switching tabs
    fireEvent.click(screen.getByRole('button', { name: /^pause$/i }));
    fireEvent.click(vaultTab);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(within(sprintTab).getByTestId('sprint-nav-countdown')).toHaveTextContent('02:56');
  });

  it('renders dismissible global notice toast and toggles global sound preference', async () => {
    const user = userEvent.setup();
    const base = createInitialAppState();
    const initialState = {
      ...base,
      notice: {
        id: 'notice-test-1',
        tone: 'success' as const,
        message: 'Backup restored cleanly.',
      },
    };

    render(<App initialState={initialState} />);

    const toast = screen.getByRole('status');
    expect(toast).toHaveTextContent('Backup restored cleanly.');

    await user.click(within(toast).getByRole('button', { name: /dismiss/i }));
    expect(screen.queryByText('Backup restored cleanly.')).not.toBeInTheDocument();

    const header = screen.getByRole('banner');
    const soundBtn = within(header).getByRole('button', { name: /sound effects/i });
    expect(soundBtn).toHaveAttribute('aria-pressed', 'true');

    await user.click(soundBtn);
    expect(within(header).getByRole('button', { name: /sound effects/i })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    const persisted = JSON.parse(window.localStorage.getItem('idea-creator:v1') ?? '{}');
    expect(persisted.preferences?.soundEnabled).toBe(false);
  });

  it('suppresses duplicate global promotion toast while SprintReview renders its inline notice', () => {
    const base = createInitialAppState();
    const initialState = {
      ...base,
      preferences: {
        ...base.preferences,
        activeTab: 'sprint' as const,
      },
      sprint: {
        status: 'finished' as const,
        durationSec: 180,
        remainingSec: 0,
        sparks: [],
        currentCombo: null,
      },
      notice: {
        id: 'notice-promo-1',
        tone: 'success' as const,
        message: 'Promoted 2 to Vault.',
      },
    };

    render(<App initialState={initialState} />);

    // Global toast wrapper is not rendered for promotion notices on finished Sprint Review
    expect(screen.queryByTestId('global-notice-toast')).not.toBeInTheDocument();
  });
});
