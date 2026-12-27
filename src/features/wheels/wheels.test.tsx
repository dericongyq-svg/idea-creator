import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AppProvider,
  createDefaultPersistedState,
  createInitialAppState,
  useAppStore,
} from '../../core';
import type { AppState, IdeaPack, WheelSlice } from '../../core';
import { SpinStage, computeTargetRotation, easeOutCubic } from './index';

function StateObserver({ onState }: { onState: (state: AppState) => void }) {
  const { state } = useAppStore();
  onState(state);
  return null;
}

function makeSmallTestState(overrides?: Partial<AppState>): AppState {
  const packs: IdeaPack[] = [
    {
      id: 'pack-a',
      name: 'Alpha Pack',
      description: 'First test pack',
      color: '#4f46e5',
      enabled: true,
      isCustom: false,
    },
    {
      id: 'pack-b',
      name: 'Beta Pack',
      description: 'Second test pack',
      color: '#0f766e',
      enabled: true,
      isCustom: false,
    },
  ];

  const slices: WheelSlice[] = [
    { id: 'w1', dimension: 'who', text: 'A grumpy librarian', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'w2', dimension: 'who', text: 'A tiny astronaut', packId: 'pack-b', enabled: true, isCustom: false },
    { id: 'd1', dimension: 'doingWhat', text: 'juggling lanterns', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'd2', dimension: 'doingWhat', text: 'mapping clouds', packId: 'pack-b', enabled: true, isCustom: false },
    { id: 'p1', dimension: 'where', text: 'inside a teacup', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'p2', dimension: 'where', text: 'aboard a night ferry', packId: 'pack-b', enabled: true, isCustom: false },
    { id: 'f1', dimension: 'forWhat', text: 'to save breakfast', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'f2', dimension: 'forWhat', text: 'to win a golden stapler', packId: 'pack-b', enabled: true, isCustom: false },
  ];

  const base = createInitialAppState({
    ...createDefaultPersistedState(),
    packs,
    slices,
    preferences: {
      soundEnabled: false,
      quickSpin: true,
      activeTab: 'spin',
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

function advanceAnimation(ms = 4000) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

function renderStage(options?: {
  initialState?: Partial<AppState>;
  catalystSlot?: React.ReactNode;
}) {
  let latestState!: AppState;
  const result = render(
    <AppProvider initialState={options?.initialState}>
      <SpinStage catalystSlot={options?.catalystSlot} />
      <StateObserver
        onState={(s) => {
          latestState = s;
        }}
      />
    </AppProvider>
  );

  return {
    ...result,
    getState: () => latestState,
  };
}

describe('wheels physics', () => {
  it('easeOutCubic satisfies endpoints and decelerates monotonically', () => {
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(-0.25)).toBe(0);
    expect(easeOutCubic(1.5)).toBe(1);

    const early = easeOutCubic(0.2);
    const mid = easeOutCubic(0.5);
    const late = easeOutCubic(0.8);
    expect(early).toBeGreaterThan(0.2);
    expect(mid).toBeGreaterThan(early);
    expect(late).toBeGreaterThan(mid);
    expect(1 - late).toBeLessThan(early);
  });

  it('computeTargetRotation aligns pointer (0deg top) onto winnerIndex center for counts 1, 4, 12', () => {
    const cases = [
      { currentDeg: 0, winnerIndex: 0, sliceCount: 1, extraTurns: 3 },
      { currentDeg: 0, winnerIndex: 0, sliceCount: 4, extraTurns: 4 },
      { currentDeg: 145, winnerIndex: 2, sliceCount: 4, extraTurns: 2 },
      { currentDeg: 0, winnerIndex: 5, sliceCount: 12, extraTurns: 5 },
      { currentDeg: 780, winnerIndex: 11, sliceCount: 12, extraTurns: 3 },
      { currentDeg: 315, winnerIndex: 0, sliceCount: 4, extraTurns: 3 },
    ];

    for (const { currentDeg, winnerIndex, sliceCount, extraTurns } of cases) {
      const target = computeTargetRotation(currentDeg, winnerIndex, sliceCount, extraTurns);
      const sliceAngle = 360 / sliceCount;
      const segmentCenter = (winnerIndex + 0.5) * sliceAngle;
      const pointerAngle = ((target + segmentCenter) % 360 + 360) % 360;

      expect(Math.min(pointerAngle, 360 - pointerAngle)).toBeLessThan(1e-6);
      expect(target - currentDeg).toBeGreaterThanOrEqual(extraTurns * 360);
      expect(target - currentDeg).toBeLessThan((extraTurns + 1) * 360);
    }
  });
});

describe('SpinStage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders all 4 wheels and updates ResultBanner after clicking Spin All', () => {
    const { getState } = renderStage({
      initialState: makeSmallTestState(),
    });

    expect(screen.getByRole('region', { name: /who wheel/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /doing what wheel/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /where wheel/i })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: /for what wheel/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /spin all/i }));
    advanceAnimation(1000);

    const state = getState();
    expect(state.currentCombo).not.toBeNull();
    expect(state.history).toHaveLength(1);

    const banner = screen.getByTestId('result-banner');
    expect(banner).toHaveTextContent(state.currentCombo!.who);
    expect(banner).toHaveTextContent(state.currentCombo!.doingWhat);
    expect(banner).toHaveTextContent(state.currentCombo!.where);
    expect(banner).toHaveTextContent(state.currentCombo!.forWhat);
  });

  it('preserves locked wheel slice text on next Spin All while unlocked wheels spin to new results', () => {
    const { getState } = renderStage({
      initialState: makeSmallTestState(),
    });

    fireEvent.click(screen.getByRole('button', { name: /spin all/i }));
    advanceAnimation(1000);

    const firstCombo = getState().currentCombo!;
    expect(firstCombo).not.toBeNull();

    const whoRegion = screen.getByRole('region', { name: /who wheel/i });
    const lockBtn = within(whoRegion).getByRole('button', { name: /lock who/i });
    fireEvent.click(lockBtn);
    expect(getState().locks.who).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /spin all/i }));
    advanceAnimation(1000);

    const secondCombo = getState().currentCombo!;
    expect(secondCombo.who).toBe(firstCombo.who);
    expect(secondCombo.doingWhat).not.toBe(firstCombo.doingWhat);
    expect(secondCombo.where).not.toBe(firstCombo.where);
    expect(secondCombo.forWhat).not.toBe(firstCombo.forWhat);
    expect(getState().history).toHaveLength(2);
  });

  it('handles Space and 1-4 shortcuts, ignoring editable controls', () => {
    const { getState } = renderStage({
      initialState: makeSmallTestState(),
      catalystSlot: (
        <div>
          <input aria-label="Notes input" />
          <textarea aria-label="Draft textarea" />
          <select aria-label="Lens select" defaultValue="twist">
            <option value="twist">Twist</option>
          </select>
        </div>
      ),
    });

    const input = screen.getByLabelText('Notes input');
    const textarea = screen.getByLabelText('Draft textarea');
    const select = screen.getByLabelText('Lens select');

    // Keys inside input/textarea/select MUST be ignored
    fireEvent.keyDown(input, { key: ' ', code: 'Space' });
    fireEvent.keyDown(input, { key: '1', code: 'Digit1' });
    fireEvent.keyDown(textarea, { key: ' ', code: 'Space' });
    fireEvent.keyDown(textarea, { key: '1', code: 'Digit1' });
    fireEvent.keyDown(select, { key: ' ', code: 'Space' });
    fireEvent.keyDown(select, { key: '1', code: 'Digit1' });
    advanceAnimation(1000);

    expect(getState().locks.who).toBe(false);
    expect(getState().history).toHaveLength(0);

    // Global shortcut "1" toggles lock on who
    fireEvent.keyDown(window, { key: '1', code: 'Digit1' });
    expect(getState().locks.who).toBe(true);
    fireEvent.keyDown(window, { key: '1', code: 'Digit1' });
    expect(getState().locks.who).toBe(false);

    // Global Space spins unlocked wheels
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    advanceAnimation(1000);
    expect(getState().history).toHaveLength(1);
    expect(getState().currentCombo).not.toBeNull();
  });

  it('shows recovery banner naming Who with Open Pools button when all Who slices are disabled', () => {
    const emptyWhoState = makeSmallTestState();
    emptyWhoState.slices = emptyWhoState.slices.map((slice) =>
      slice.dimension === 'who' ? { ...slice, enabled: false } : slice
    );

    const { container, getState } = renderStage({
      initialState: emptyWhoState,
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Who');
    expect(container.textContent).not.toContain('undefined');

    fireEvent.click(within(alert).getByRole('button', { name: /pools/i }));
    expect(getState().preferences.activeTab).toBe('pools');

    // Attempting to spin must not crash or record empty history
    fireEvent.click(screen.getByRole('button', { name: /spin all/i }));
    advanceAnimation(1000);
    expect(getState().history).toHaveLength(0);
    expect(container.textContent).not.toContain('undefined');
  });

  it('guards against rapid double-spins and records only 1 history entry', () => {
    const { getState } = renderStage({
      initialState: makeSmallTestState({
        preferences: { soundEnabled: false, quickSpin: false, activeTab: 'spin' },
      }),
    });

    const spinButton = screen.getByRole('button', { name: /spin all/i });
    fireEvent.click(spinButton);
    fireEvent.click(spinButton);
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });

    advanceAnimation(4000);
    expect(getState().history).toHaveLength(1);
  });

  it('renders catalystSlot and supports Save to Vault and Send to Compare', () => {
    const { getState } = renderStage({
      initialState: makeSmallTestState(),
      catalystSlot: <div data-testid="test-catalyst">Catalyst Slot Ready</div>,
    });

    expect(screen.getByTestId('test-catalyst')).toHaveTextContent('Catalyst Slot Ready');

    fireEvent.click(screen.getByRole('button', { name: /spin all/i }));
    advanceAnimation(1000);

    fireEvent.click(screen.getByRole('button', { name: /save to vault/i }));
    expect(getState().savedIdeas).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: /send to compare/i }));
    expect(getState().compareCards).toHaveLength(1);
  });

  it('does not show "Copied" when clipboard write fails or is unavailable', async () => {
    const originalClipboard = navigator.clipboard;

    try {
      // Case 1: writeText rejects
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) },
      });

      const { getState } = renderStage({
        initialState: makeSmallTestState(),
      });

      fireEvent.click(screen.getByRole('button', { name: /spin all/i }));
      advanceAnimation(1000);

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /^copy$/i }));
      });

      expect(screen.queryByRole('button', { name: /^copied$/i })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^copy$/i })).toBeInTheDocument();
      expect(getState().notice?.tone).toBe('info');

      // Case 2: clipboard API unavailable
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: undefined,
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /^copy$/i }));
      });

      expect(screen.queryByRole('button', { name: /^copied$/i })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^copy$/i })).toBeInTheDocument();

      // Case 3: writeText succeeds
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      });

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: /^copy$/i }));
      });

      expect(writeText).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('button', { name: /^copied$/i })).toBeInTheDocument();
    } finally {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: originalClipboard,
      });
    }
  });

  it('preserves live rotor transform across mid-spin re-renders when toggling Sound', () => {
    const { container } = renderStage({
      initialState: makeSmallTestState({
        preferences: { soundEnabled: false, quickSpin: false, activeTab: 'spin' },
      }),
    });

    fireEvent.click(screen.getByRole('button', { name: /spin all/i }));
    advanceAnimation(400);

    const rotor = container.querySelector('.spin-wheel__rotor') as SVGGElement;
    expect(rotor).not.toBeNull();
    const midSpinTransform = rotor.style.transform;
    expect(midSpinTransform).not.toBe('');
    expect(midSpinTransform).not.toBe('rotate(0.000deg)');

    // Toggle Sound mid-spin to force SpinWheel to re-render
    fireEvent.click(screen.getByRole('button', { name: /enable tick sound/i }));
    expect(rotor.style.transform).toBe(midSpinTransform);

    advanceAnimation(4000);
  });
});
