import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AppProvider,
  COMPARE_MAX_CARDS,
  createDefaultPersistedState,
  createInitialAppState,
  useAppStore,
} from '../../core';
import type { AppAction, AppState, CompareCard, IdeaPack, SprintSpark, WheelSlice } from '../../core';
import { SprintMode, clampCustomMinutes, formatCountdown } from './index';

function StoreProbe({
  onUpdate,
}: {
  onUpdate: (state: AppState, dispatch: React.Dispatch<AppAction>) => void;
}) {
  const { state, dispatch } = useAppStore();
  onUpdate(state, dispatch);
  return null;
}

function makeTestState(overrides?: Partial<AppState>): AppState {
  const packs: IdeaPack[] = [
    {
      id: 'pack-a',
      name: 'Alpha Pack',
      description: 'First pack',
      color: '#4f46e5',
      enabled: true,
      isCustom: false,
    },
    {
      id: 'pack-b',
      name: 'Beta Pack',
      description: 'Second pack',
      color: '#0f766e',
      enabled: true,
      isCustom: false,
    },
  ];

  const slices: WheelSlice[] = [
    { id: 'w1', dimension: 'who', text: 'A sleepy wizard', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'w2', dimension: 'who', text: 'Two rival bakers', packId: 'pack-b', enabled: true, isCustom: false },
    { id: 'w3', dimension: 'who', text: 'A retired lighthouse keeper', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'd1', dimension: 'doingWhat', text: 'trading secrets', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'd2', dimension: 'doingWhat', text: 'building a shortcut', packId: 'pack-b', enabled: true, isCustom: false },
    { id: 'd3', dimension: 'doingWhat', text: 'hosting a midnight race', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'p1', dimension: 'where', text: 'inside a botanical train', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'p2', dimension: 'where', text: 'on a floating bookshop', packId: 'pack-b', enabled: true, isCustom: false },
    { id: 'p3', dimension: 'where', text: 'beneath an observatory', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'f1', dimension: 'forWhat', text: 'to save Sunday brunch', packId: 'pack-a', enabled: true, isCustom: false },
    { id: 'f2', dimension: 'forWhat', text: 'to unlock an ancient recipe', packId: 'pack-b', enabled: true, isCustom: false },
    { id: 'f3', dimension: 'forWhat', text: 'to win the village crown', packId: 'pack-a', enabled: true, isCustom: false },
  ];

  const base = createInitialAppState({
    ...createDefaultPersistedState(),
    packs,
    slices,
    preferences: {
      soundEnabled: false,
      quickSpin: true,
      activeTab: 'sprint',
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

function makeSampleSpark(index: number): SprintSpark {
  return {
    id: `spark-${index}`,
    combo: {
      who: `Who ${index}`,
      doingWhat: `doing ${index}`,
      where: `where ${index}`,
      forWhat: `for ${index}`,
    },
    note: `Spark note ${index}`,
    capturedAt: `2026-12-27T11:0${index}:00.000Z`,
    promoted: false,
  };
}

function makeCompareCard(index: number): CompareCard {
  return {
    id: `cmp-${index}`,
    combo: {
      who: `Existing Who ${index}`,
      doingWhat: `existing action ${index}`,
      where: `existing place ${index}`,
      forWhat: `existing goal ${index}`,
    },
    title: `Existing card ${index}`,
    notes: '',
    rating: 3,
    addedAt: `2026-12-27T10:0${index}:00.000Z`,
  };
}

function renderSprint(initialState?: Partial<AppState>) {
  let latestState!: AppState;
  let latestDispatch!: React.Dispatch<AppAction>;

  const result = render(
    <AppProvider initialState={initialState}>
      <SprintMode />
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

describe('timerUtils', () => {
  it('formatCountdown formats positive, zero, and negative seconds as MM:SS', () => {
    expect(formatCountdown(300)).toBe('05:00');
    expect(formatCountdown(65)).toBe('01:05');
    expect(formatCountdown(0)).toBe('00:00');
    expect(formatCountdown(-12)).toBe('00:00');
    expect(formatCountdown(NaN)).toBe('00:00');
  });

  it('clampCustomMinutes clamps invalid, low, high, and valid values', () => {
    expect(clampCustomMinutes(NaN)).toBe(1);
    expect(clampCustomMinutes(0)).toBe(1);
    expect(clampCustomMinutes(-5)).toBe(1);
    expect(clampCustomMinutes(99)).toBe(60);
    expect(clampCustomMinutes(7)).toBe(7);
  });
});

describe('SprintMode', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('lets user pick 3 / 5 / 10 min presets or custom minutes and starts running with an initial combo', () => {
    const { getState } = renderSprint(makeTestState());

    expect(screen.getByRole('button', { name: /3 min/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /5 min/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /10 min/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /10 min/i }));
    fireEvent.click(screen.getByRole('button', { name: /start sprint/i }));

    const afterPreset = getState();
    expect(afterPreset.sprint.status).toBe('running');
    expect(afterPreset.sprint.durationSec).toBe(600);
    expect(afterPreset.sprint.remainingSec).toBe(600);
    expect(afterPreset.sprint.currentCombo).not.toBeNull();
    expect(screen.getByText('10:00')).toBeInTheDocument();

    // Reset back to idle and verify custom minutes clamping (99 -> 60 min)
    fireEvent.click(screen.getByRole('button', { name: /cancel|reset/i }));
    expect(getState().sprint.status).toBe('idle');

    const customInput = screen.getByLabelText(/custom minutes/i);
    fireEvent.change(customInput, { target: { value: '99' } });
    fireEvent.click(screen.getByRole('button', { name: /start sprint/i }));
    expect(getState().sprint.durationSec).toBe(3600);
    expect(screen.getByText('60:00')).toBeInTheDocument();

    // Reset and verify valid custom duration (7 min -> 420 sec)
    fireEvent.click(screen.getByRole('button', { name: /cancel|reset/i }));
    fireEvent.change(screen.getByLabelText(/custom minutes/i), { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: /start sprint/i }));
    expect(getState().sprint.durationSec).toBe(420);
    expect(screen.getByText('07:00')).toBeInTheDocument();
  });

  it('reads timer updates from the shared store via SPRINT_TICK without a private interval', () => {
    vi.useFakeTimers();
    const intervalSpy = vi.spyOn(globalThis, 'setInterval');
    try {
      const { getState, dispatch } = renderSprint(makeTestState());

      fireEvent.click(screen.getByRole('button', { name: /5 min/i }));
      fireEvent.click(screen.getByRole('button', { name: /start sprint/i }));

      expect(screen.getByText('05:00')).toBeInTheDocument();
      expect(intervalSpy).not.toHaveBeenCalled();

      act(() => {
        vi.advanceTimersByTime(5000);
      });
      // Still 05:00 because SprintMode does not run its own setInterval
      expect(getState().sprint.remainingSec).toBe(300);
      expect(screen.getByText('05:00')).toBeInTheDocument();

      // Driven cleanly by top-level SPRINT_TICK
      dispatch({ type: 'SPRINT_TICK', deltaSec: 65 });
      expect(getState().sprint.remainingSec).toBe(235);
      expect(screen.getByText('03:55')).toBeInTheDocument();

      // Hitting 0 transitions directly to SprintReview
      dispatch({ type: 'SPRINT_TICK', deltaSec: 235 });
      expect(getState().sprint.status).toBe('finished');
      expect(screen.getByText(/sprint review/i)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('captures a 1-line spark on submit, clears input, spins a fresh combo, and Skip spins without logging', () => {
    const { getState } = renderSprint(makeTestState());

    fireEvent.click(screen.getByRole('button', { name: /start sprint/i }));
    const initialCombo = getState().sprint.currentCombo!;
    expect(initialCombo).not.toBeNull();

    const input = screen.getByLabelText(/spark note/i) as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Cozy mystery cozy twist' } });
    fireEvent.submit(input.closest('form')!);

    const afterCapture = getState();
    expect(afterCapture.sprint.sparks).toHaveLength(1);
    expect(afterCapture.sprint.sparks[0].note).toBe('Cozy mystery cozy twist');
    expect(afterCapture.sprint.sparks[0].combo).toEqual(initialCombo);
    expect(input.value).toBe('');
    expect(afterCapture.sprint.currentCombo).not.toEqual(initialCombo);

    const beforeSkipCombo = afterCapture.sprint.currentCombo!;
    fireEvent.click(screen.getByRole('button', { name: /skip/i }));

    const afterSkip = getState();
    expect(afterSkip.sprint.sparks).toHaveLength(1);
    expect(afterSkip.sprint.currentCombo).not.toEqual(beforeSkipCombo);
  });

  it('supports Pause, Resume, and Finish Early cleanly', () => {
    const { getState, dispatch } = renderSprint(makeTestState());

    fireEvent.click(screen.getByRole('button', { name: /3 min/i }));
    fireEvent.click(screen.getByRole('button', { name: /start sprint/i }));
    expect(getState().sprint.status).toBe('running');

    fireEvent.click(screen.getByRole('button', { name: /pause/i }));
    expect(getState().sprint.status).toBe('paused');
    expect(screen.getByText(/^paused$/i)).toBeInTheDocument();

    dispatch({ type: 'SPRINT_TICK', deltaSec: 10 });
    expect(getState().sprint.remainingSec).toBe(180);

    fireEvent.click(screen.getByRole('button', { name: /resume/i }));
    expect(getState().sprint.status).toBe('running');

    fireEvent.click(screen.getByRole('button', { name: /finish early/i }));
    expect(getState().sprint.status).toBe('finished');
    expect(screen.getByText(/sprint review/i)).toBeInTheDocument();
  });

  it('shows recovery banner naming Who with Open Pools and Enable All Packs actions when Who has 0 active slices', () => {
    const emptyWhoState = makeTestState();
    emptyWhoState.packs = emptyWhoState.packs.map((pack) =>
      pack.id === 'pack-b' ? { ...pack, enabled: false } : pack
    );
    emptyWhoState.slices = emptyWhoState.slices.map((slice) =>
      slice.dimension === 'who' && slice.packId === 'pack-a'
        ? { ...slice, enabled: false }
        : slice
    );

    const { container, getState } = renderSprint(emptyWhoState);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Who');
    expect(container.textContent).not.toContain('undefined');

    // Trying to start must not crash or enter running state
    fireEvent.click(screen.getByRole('button', { name: /start sprint/i }));
    expect(getState().sprint.status).toBe('idle');

    // Open Pools Studio button dispatches SET_TAB -> pools
    fireEvent.click(within(alert).getByRole('button', { name: /pools studio|open pools/i }));
    expect(getState().preferences.activeTab).toBe('pools');

    // Enable All Packs restores pack-b Who slices and clears the alert
    fireEvent.click(within(alert).getByRole('button', { name: /enable all packs/i }));
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(getState().packs.every((p) => p.enabled)).toBe(true);
  });

  it('in SprintReview, saves selected sparks to Vault and respects Compare 6-card cap with clear notice', () => {
    const sparks = [makeSampleSpark(1), makeSampleSpark(2), makeSampleSpark(3)];
    const compareCards = [
      makeCompareCard(1),
      makeCompareCard(2),
      makeCompareCard(3),
      makeCompareCard(4),
    ];

    const finishedState = makeTestState({
      compareCards,
      sprint: {
        status: 'finished',
        durationSec: 180,
        remainingSec: 0,
        sparks,
        currentCombo: null,
      },
    });

    const { getState } = renderSprint(finishedState);

    expect(screen.getByText(/4\s*\/\s*6/)).toBeInTheDocument();
    expect(screen.getByText(/2\s+remaining/i)).toBeInTheDocument();

    // Select first two sparks and save them to Vault
    const spark1Checkbox = screen.getByRole('checkbox', { name: /spark note 1/i });
    const spark2Checkbox = screen.getByRole('checkbox', { name: /spark note 2/i });
    const spark3Checkbox = screen.getByRole('checkbox', { name: /spark note 3/i });

    fireEvent.click(spark1Checkbox);
    fireEvent.click(spark2Checkbox);
    fireEvent.click(screen.getByRole('button', { name: /save selected to vault/i }));

    expect(getState().savedIdeas).toHaveLength(2);
    expect(getState().sprint.sparks.filter((s) => s.promoted)).toHaveLength(2);

    // Now select all 3 sparks and send to Compare when 4/6 slots are already filled
    fireEvent.click(spark1Checkbox);
    fireEvent.click(spark2Checkbox);
    fireEvent.click(spark3Checkbox);

    // Inline pre-flight capacity hint appears before clicking
    expect(screen.getByText(/only 2 compare slots remain/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /send selected to compare/i }));

    const afterCompare = getState();
    expect(afterCompare.compareCards).toHaveLength(COMPARE_MAX_CARDS);
    expect(afterCompare.notice?.tone).toBe('warning');
    expect(afterCompare.notice?.message).toMatch(/added 2 to compare/i);
    expect(afterCompare.notice?.message).toMatch(/1 skipped/i);
    expect(screen.getByRole('alert')).toHaveTextContent(/added 2 to compare/i);
  });

  it('hides pre-existing unrelated global notices in SprintReview and lets user dismiss promotion notices', () => {
    const sparks = [makeSampleSpark(1), makeSampleSpark(2)];
    const finishedState = makeTestState({
      notice: {
        id: 'notice-stale',
        tone: 'success',
        message: 'Pure Chaos activated — all packs enabled.',
      },
      sprint: {
        status: 'finished',
        durationSec: 180,
        remainingSec: 0,
        sparks,
        currentCombo: null,
      },
    });

    const { getState } = renderSprint(finishedState);

    // Pre-existing unrelated global notice must NOT render inside SprintReview
    expect(screen.queryByText(/pure chaos activated/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    // Promoting sparks produces a fresh notice that DOES render with a Dismiss control
    fireEvent.click(screen.getByRole('checkbox', { name: /spark note 1/i }));
    fireEvent.click(screen.getByRole('button', { name: /save selected to vault/i }));

    const statusBanner = screen.getByRole('status');
    expect(statusBanner).toHaveTextContent(/promoted 1 to vault/i);

    fireEvent.click(within(statusBanner).getByRole('button', { name: /dismiss/i }));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(getState().notice).toBeNull();
  });
});
