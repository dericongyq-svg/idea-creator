import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  AppProvider,
  CATALYST_LENSES,
  SEED_CATALYSTS,
  createInitialAppState,
  useAppStore,
} from '../../core';
import type { CatalystTemplate, SpinCombo } from '../../core';
import { CatalystCard, interpolateCatalyst, pickNextCatalyst } from './index';

const SAMPLE_COMBO: SpinCombo = {
  who: 'A sleepy librarian',
  doingWhat: 'trading secret blueprints',
  where: 'inside a floating greenhouse',
  forWhat: 'to win a neighborhood bet',
};

function StoreObserver() {
  const { state } = useAppStore();
  const latestIdea = state.savedIdeas[0];
  return (
    <div data-testid="store-observer">
      <span data-testid="saved-count">{state.savedIdeas.length}</span>
      <span data-testid="saved-title">{latestIdea?.title ?? ''}</span>
      <span data-testid="saved-catalyst">{latestIdea?.catalystPrompt ?? ''}</span>
      <span data-testid="notice-tone">{state.notice?.tone ?? ''}</span>
      <span data-testid="notice-message">{state.notice?.message ?? ''}</span>
    </div>
  );
}

function renderWithStore(ui: React.ReactElement) {
  const initialState = createInitialAppState();
  return render(
    <AppProvider initialState={initialState}>
      {ui}
      <StoreObserver />
    </AppProvider>
  );
}

function mockClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
}

describe('catalyst engine', () => {
  it('interpolates all four placeholders including repeated occurrences', () => {
    const template =
      '{who} meets {who} while {doingWhat} {where} — yes, {doingWhat} {where} {forWhat} ({forWhat}).';

    const result = interpolateCatalyst(template, SAMPLE_COMBO);

    expect(result).toBe(
      'A sleepy librarian meets A sleepy librarian while trading secret blueprints inside a floating greenhouse — yes, trading secret blueprints inside a floating greenhouse to win a neighborhood bet (to win a neighborhood bet).'
    );
    expect(result).not.toMatch(/\{(who|doingWhat|where|forWhat)\}/);
  });

  it('does not re-interpolate placeholder-like text inside combo values', () => {
    const combo: SpinCombo = {
      who: '{where} fox',
      doingWhat: 'chasing',
      where: 'a pier',
      forWhat: 'fun',
    };

    expect(interpolateCatalyst('{who} {doingWhat} {where} {forWhat}', combo)).toBe(
      '{where} fox chasing a pier fun'
    );
  });

  it('filters templates strictly by lens and supports "all"', () => {
    for (const lens of CATALYST_LENSES) {
      const picked = pickNextCatalyst(SEED_CATALYSTS, lens, undefined, () => 0.37);
      expect(picked.lens).toBe(lens);
    }

    const fromAll = pickNextCatalyst(SEED_CATALYSTS, 'all', undefined, () => 0);
    expect(fromAll.id).toBe(SEED_CATALYSTS[0].id);

    const lastFromAll = pickNextCatalyst(SEED_CATALYSTS, 'all', undefined, () => 0.9999);
    expect(lastFromAll.id).toBe(SEED_CATALYSTS[SEED_CATALYSTS.length - 1].id);
  });

  it('avoids returning excludeId when multiple candidates match the lens', () => {
    const subset: CatalystTemplate[] = [
      { id: 't-1', lens: 'twist', label: 'One', template: 'A {who}' },
      { id: 't-2', lens: 'twist', label: 'Two', template: 'B {who}' },
      { id: 'w-1', lens: 'website', label: 'Web', template: 'W {who}' },
    ];

    const picked = pickNextCatalyst(subset, 'twist', 't-1', () => 0);
    expect(picked.id).toBe('t-2');
  });

  it('returns the sole matching candidate even if it matches excludeId', () => {
    const subset: CatalystTemplate[] = [
      { id: 'only', lens: 'constraint', label: 'Solo', template: 'Solo {who}' },
      { id: 'other', lens: 'website', label: 'Web', template: 'Web {who}' },
    ];

    const picked = pickNextCatalyst(subset, 'constraint', 'only', () => 0.5);
    expect(picked.id).toBe('only');
  });
});

describe('CatalystCard', () => {
  const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

  afterEach(() => {
    if (originalClipboard) {
      Object.defineProperty(navigator, 'clipboard', originalClipboard);
    } else {
      Reflect.deleteProperty(navigator as unknown as Record<string, unknown>, 'clipboard');
    }
    vi.restoreAllMocks();
  });

  it('renders an inviting prompt when combo is null and notifies undefined', () => {
    const onActivePromptChange = vi.fn();
    renderWithStore(
      <CatalystCard combo={null} onActivePromptChange={onActivePromptChange} />
    );

    expect(
      screen.getByText(/Spin the wheels to unlock a creative catalyst/i)
    ).toBeInTheDocument();
    expect(onActivePromptChange).toHaveBeenCalledWith(undefined);
    expect(screen.queryByRole('button', { name: /Shuffle Catalyst/i })).not.toBeInTheDocument();
  });

  it('renders interpolated prompt, all lens tabs, and action buttons when combo is provided', () => {
    const onActivePromptChange = vi.fn();
    renderWithStore(
      <CatalystCard combo={SAMPLE_COMBO} onActivePromptChange={onActivePromptChange} />
    );

    const promptText = screen.getByTestId('catalyst-prompt').textContent ?? '';
    expect(promptText.length).toBeGreaterThan(15);
    expect(promptText).not.toMatch(/\{(who|doingWhat|where|forWhat)\}/);
    expect(onActivePromptChange).toHaveBeenCalledWith(promptText);

    expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Website Concept' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Mechanic & Twist' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Tiny Constraint' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Audience Flip' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: /Shuffle Catalyst/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Copy$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save Idea \+ Catalyst/i })).toBeInTheDocument();
  });

  it('filters to the chosen lens when a lens tab is clicked', async () => {
    const user = userEvent.setup();
    renderWithStore(<CatalystCard combo={SAMPLE_COMBO} />);

    const websiteTemplates = new Set(
      SEED_CATALYSTS.filter((t) => t.lens === 'website').map((t) =>
        interpolateCatalyst(t.template, SAMPLE_COMBO)
      )
    );

    await user.click(screen.getByRole('tab', { name: 'Website Concept' }));

    expect(screen.getByRole('tab', { name: 'Website Concept' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    const promptText = screen.getByTestId('catalyst-prompt').textContent ?? '';
    expect(websiteTemplates.has(promptText)).toBe(true);
  });

  it('updates prompt and invokes onActivePromptChange when clicking Shuffle Catalyst', async () => {
    const user = userEvent.setup();
    const onActivePromptChange = vi.fn();
    renderWithStore(
      <CatalystCard combo={SAMPLE_COMBO} onActivePromptChange={onActivePromptChange} />
    );

    const firstPrompt = screen.getByTestId('catalyst-prompt').textContent ?? '';
    onActivePromptChange.mockClear();

    await user.click(screen.getByRole('button', { name: /Shuffle Catalyst/i }));

    const secondPrompt = screen.getByTestId('catalyst-prompt').textContent ?? '';
    expect(secondPrompt).not.toBe(firstPrompt);
    expect(onActivePromptChange).toHaveBeenCalledWith(secondPrompt);
  });

  it('dispatches SAVE_IDEA with the currently visible interpolated catalystPrompt', async () => {
    const user = userEvent.setup();
    renderWithStore(<CatalystCard combo={SAMPLE_COMBO} />);

    const visiblePrompt = screen.getByTestId('catalyst-prompt').textContent ?? '';
    await user.click(screen.getByRole('button', { name: /Save Idea \+ Catalyst/i }));

    expect(screen.getByTestId('saved-count')).toHaveTextContent('1');
    expect(screen.getByTestId('saved-title')).toHaveTextContent(
      'A sleepy librarian trading secret blueprints'
    );
    expect(screen.getByTestId('saved-catalyst')).toHaveTextContent(visiblePrompt);
  });

  it('shows "Copied" only when navigator.clipboard.writeText succeeds', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    mockClipboard(writeText);

    renderWithStore(<CatalystCard combo={SAMPLE_COMBO} />);
    const visiblePrompt = screen.getByTestId('catalyst-prompt').textContent ?? '';

    await user.click(screen.getByRole('button', { name: /^Copy$/i }));

    expect(writeText).toHaveBeenCalledWith(visiblePrompt);
    expect(await screen.findByRole('button', { name: /Copied/i })).toBeInTheDocument();
    expect(screen.getByTestId('notice-tone')).toHaveTextContent('success');
  });

  it('does not show "Copied" and displays notice when clipboard write fails', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockRejectedValue(new Error('Permission denied'));
    mockClipboard(writeText);

    renderWithStore(<CatalystCard combo={SAMPLE_COMBO} />);

    await user.click(screen.getByRole('button', { name: /^Copy$/i }));

    await waitFor(() => {
      expect(screen.getByTestId('notice-tone')).toHaveTextContent('info');
    });
    expect(screen.getByTestId('notice-message').textContent).toMatch(/clipboard/i);
    expect(screen.queryByRole('button', { name: /Copied/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Copy$/i })).toBeInTheDocument();
  });

  it('keeps Shuffle and Copy available in compact mode while hiding Save Idea + Catalyst', () => {
    renderWithStore(<CatalystCard combo={SAMPLE_COMBO} compact />);

    const card = screen.getByTestId('catalyst-card');
    expect(card).toHaveClass('catalyst-card--compact');
    expect(screen.getByRole('button', { name: /Shuffle Catalyst/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Copy$/i })).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Save Idea \+ Catalyst/i })
    ).not.toBeInTheDocument();
  });
});
