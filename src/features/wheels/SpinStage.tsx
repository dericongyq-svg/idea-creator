import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  Dices,
  Lock,
  Settings2,
  Sparkles,
  Unlock,
} from 'lucide-react';
import { Button, EmptyState } from '../../components';
import {
  DIMENSION_KEYS,
  DIMENSION_META,
  WHEEL_WINDOW_SIZE,
  buildWheelWindow,
  getActiveSlices,
  spinComboFromPools,
  useAppStore,
} from '../../core';
import type { DimensionKey, SpinCombo, WheelSlice } from '../../core';
import { ResultBanner } from './ResultBanner';
import { SpinWheel } from './SpinWheel';
import { VibeMixerBar } from './VibeMixerBar';
import './wheels.css';

export interface SpinStageProps {
  catalystSlot?: ReactNode;
}

interface WheelSpinState {
  windowSlices: WheelSlice[];
  targetWinnerId: string | null;
  spinToken: number;
}

interface PendingSpin {
  token: number;
  nextCombo: SpinCombo;
  expectedDims: Set<DimensionKey>;
  completedDims: Set<DimensionKey>;
  activePackIds: string[];
}

const WHEEL_DURATIONS_MS: Record<DimensionKey, number> = {
  who: 1800,
  doingWhat: 2050,
  where: 2300,
  forWhat: 2550,
};

const WHEEL_EXTRA_TURNS: Record<DimensionKey, number> = {
  who: 5,
  doingWhat: 6,
  where: 7,
  forWhat: 8,
};

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  const ceAttr = target.getAttribute('contenteditable');
  if (ceAttr === 'true' || ceAttr === '') return true;
  return Boolean(target.closest('[contenteditable="true"], [contenteditable=""]'));
}

function buildInitialWheelStates(): Record<DimensionKey, WheelSpinState> {
  return {
    who: { windowSlices: [], targetWinnerId: null, spinToken: 0 },
    doingWhat: { windowSlices: [], targetWinnerId: null, spinToken: 0 },
    where: { windowSlices: [], targetWinnerId: null, spinToken: 0 },
    forWhat: { windowSlices: [], targetWinnerId: null, spinToken: 0 },
  };
}

function deriveIdeaTitle(combo: SpinCombo): string {
  const combined = `${combo.who} ${combo.doingWhat}`.trim();
  if (!combined) return 'Untitled Idea';
  return combined.length > 72 ? `${combined.slice(0, 69).trimEnd()}...` : combined;
}

function reconcileWindow(
  stored: WheelSlice[],
  activePool: WheelSlice[],
  selectedSliceId: string | undefined,
  locked: boolean
): WheelSlice[] {
  if (locked && stored.length > 0 && selectedSliceId) {
    return stored;
  }
  if (activePool.length === 0) {
    return [];
  }

  const activeById = new Map(activePool.map((slice) => [slice.id, slice]));
  const desiredSize = Math.min(WHEEL_WINDOW_SIZE, activePool.length);

  const stillValid =
    stored.length >= desiredSize &&
    stored.length <= WHEEL_WINDOW_SIZE &&
    stored.every((slice) => activeById.has(slice.id)) &&
    (!selectedSliceId || !activeById.has(selectedSliceId) || stored.some((s) => s.id === selectedSliceId));

  if (stillValid) {
    // Keep text synchronized if a slice was edited in place
    return stored.map((slice) => activeById.get(slice.id) ?? slice);
  }

  const initial = activePool.slice(0, desiredSize);
  if (selectedSliceId && activeById.has(selectedSliceId)) {
    const selected = activeById.get(selectedSliceId)!;
    if (!initial.some((slice) => slice.id === selected.id)) {
      initial[0] = selected;
    }
  }
  return initial;
}

export function SpinStage({ catalystSlot }: SpinStageProps) {
  const { state, dispatch } = useAppStore();
  const [wheelStates, setWheelStates] = useState<Record<DimensionKey, WheelSpinState>>(
    buildInitialWheelStates
  );
  const [spinningDims, setSpinningDims] = useState<Set<DimensionKey>>(() => new Set());

  const isSpinningRef = useRef(false);
  const spinTokenCounterRef = useRef(0);
  const pendingSpinRef = useRef<PendingSpin | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const isSpinning = spinningDims.size > 0;

  const activeByDim = useMemo(() => {
    return {
      who: getActiveSlices(state.slices, state.packs, 'who'),
      doingWhat: getActiveSlices(state.slices, state.packs, 'doingWhat'),
      where: getActiveSlices(state.slices, state.packs, 'where'),
      forWhat: getActiveSlices(state.slices, state.packs, 'forWhat'),
    } satisfies Record<DimensionKey, WheelSlice[]>;
  }, [state.slices, state.packs]);

  const unlockedEmptyDimensions = useMemo(() => {
    return DIMENSION_KEYS.filter((dim) => {
      const hasLockedValue =
        state.locks[dim] &&
        state.currentCombo !== null &&
        state.currentCombo[dim].trim().length > 0;
      return !hasLockedValue && activeByDim[dim].length === 0;
    });
  }, [activeByDim, state.currentCombo, state.locks]);

  const allLocked = DIMENSION_KEYS.every((dim) => state.locks[dim]);
  const lockedCount = DIMENSION_KEYS.filter((dim) => state.locks[dim]).length;
  const hasDisabledPack = state.packs.some((pack) => !pack.enabled);

  const launchSpin = useCallback((onlyDimension?: DimensionKey) => {
    if (isSpinningRef.current) return;

    const current = stateRef.current;
    const isSingle = onlyDimension !== undefined;

    if (isSingle && current.locks[onlyDimension]) return;

    const useSingle = isSingle && current.currentCombo !== null;
    const effectiveLocks: Record<DimensionKey, boolean> = useSingle
      ? {
          who: onlyDimension !== 'who',
          doingWhat: onlyDimension !== 'doingWhat',
          where: onlyDimension !== 'where',
          forWhat: onlyDimension !== 'forWhat',
        }
      : current.locks;

    const targetDims = DIMENSION_KEYS.filter((dim) => {
      if (useSingle) return dim === onlyDimension;
      const hasLockedValue =
        effectiveLocks[dim] &&
        current.currentCombo !== null &&
        current.currentCombo[dim].trim().length > 0;
      return !hasLockedValue;
    });

    if (targetDims.length === 0) {
      dispatch({
        type: 'SHOW_NOTICE',
        tone: 'info',
        message: 'All wheels are locked. Unlock at least one wheel to spin.',
      });
      return;
    }

    const result = spinComboFromPools(
      current.slices,
      current.packs,
      effectiveLocks,
      current.currentCombo,
      current.recentByDim
    );

    if (!result.ok) {
      const names = result.emptyDimensions.map((dim) => DIMENSION_META[dim].label).join(', ');
      dispatch({
        type: 'SHOW_NOTICE',
        tone: 'warning',
        message: `Add or enable slices for ${names} before spinning.`,
      });
      return;
    }

    const token = ++spinTokenCounterRef.current;
    const activePackIds = current.packs.filter((pack) => pack.enabled).map((pack) => pack.id);

    pendingSpinRef.current = {
      token,
      nextCombo: result.combo,
      expectedDims: new Set(targetDims),
      completedDims: new Set(),
      activePackIds,
    };

    isSpinningRef.current = true;
    setSpinningDims(new Set(targetDims));

    setWheelStates((prev) => {
      const next = { ...prev };
      for (const dim of targetDims) {
        const candidates = getActiveSlices(current.slices, current.packs, dim);
        const winnerId = result.combo.sliceIds?.[dim];
        const winner =
          candidates.find((slice) => slice.id === winnerId) ??
          candidates.find((slice) => slice.text === result.combo[dim]) ??
          candidates[0];
        if (!winner) continue;

        const windowSlices = buildWheelWindow(candidates, winner, WHEEL_WINDOW_SIZE);
        next[dim] = {
          windowSlices,
          targetWinnerId: winner.id,
          spinToken: token,
        };
      }
      return next;
    });
  }, [dispatch]);

  const handleSpinAll = useCallback(() => {
    launchSpin();
  }, [launchSpin]);

  const handleSpinOne = useCallback(
    (dimension: DimensionKey) => {
      launchSpin(dimension);
    },
    [launchSpin]
  );

  const handleWheelComplete = useCallback(
    (dimension: DimensionKey, token: number) => {
      const pending = pendingSpinRef.current;
      if (!pending || pending.token !== token) return;

      pending.completedDims.add(dimension);
      if (pending.completedDims.size < pending.expectedDims.size) {
        return;
      }

      pendingSpinRef.current = null;
      isSpinningRef.current = false;
      setSpinningDims(new Set());

      dispatch({
        type: 'RECORD_SPIN',
        combo: pending.nextCombo,
        activePackIds: pending.activePackIds,
      });
    },
    [dispatch]
  );

  const handleToggleLock = useCallback(
    (dimension: DimensionKey) => {
      dispatch({ type: 'TOGGLE_LOCK', dimension });
    },
    [dispatch]
  );

  const handleToggleAllLocks = useCallback(() => {
    dispatch({ type: 'SET_ALL_LOCKS', locked: !allLocked });
  }, [allLocked, dispatch]);

  const handleSaveToVault = useCallback(
    (combo: SpinCombo) => {
      dispatch({
        type: 'SAVE_IDEA',
        idea: {
          title: deriveIdeaTitle(combo),
          combo,
        },
      });
    },
    [dispatch]
  );

  const handleSendToCompare = useCallback(
    (combo: SpinCombo) => {
      dispatch({
        type: 'ADD_TO_COMPARE',
        card: {
          title: deriveIdeaTitle(combo),
          combo,
        },
      });
    },
    [dispatch]
  );

  const handleCopyCombo = useCallback(
    async (_combo: SpinCombo, sentence: string): Promise<boolean> => {
      if (!sentence) return false;
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        try {
          await navigator.clipboard.writeText(sentence);
          dispatch({ type: 'SHOW_NOTICE', tone: 'success', message: 'Copied creative brief to clipboard.' });
          return true;
        } catch {
          dispatch({ type: 'SHOW_NOTICE', tone: 'info', message: 'Clipboard unavailable — copy the brief text directly.' });
          return false;
        }
      }
      dispatch({ type: 'SHOW_NOTICE', tone: 'info', message: 'Clipboard unavailable — copy the brief text directly.' });
      return false;
    },
    [dispatch]
  );

  // Global keyboard shortcuts: Space spins unlocked wheels; 1-4 toggle locks
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.repeat) {
        return;
      }
      if (isEditableTarget(event.target)) {
        return;
      }

      if (event.code === 'Space' || event.key === ' ') {
        event.preventDefault();
        launchSpin();
        return;
      }

      if (event.key === '1' || event.key === '2' || event.key === '3' || event.key === '4') {
        if (isSpinningRef.current) return;
        const dim = DIMENSION_KEYS[Number(event.key) - 1];
        if (dim) {
          dispatch({ type: 'TOGGLE_LOCK', dimension: dim });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dispatch, launchSpin]);

  const emptyDimensionLabels = unlockedEmptyDimensions.map((dim) => DIMENSION_META[dim].label);

  return (
    <section className="spin-stage" aria-label="Idea spin stage">
      <div className="spin-stage__topbar">
        <div className="spin-stage__intro">
          <h2 className="spin-stage__title">Spin Your Next Idea</h2>
          <p className="spin-stage__subtitle">
            Lock your favorite slices (<kbd className="spin-kbd spin-kbd--sm">1</kbd>–
            <kbd className="spin-kbd spin-kbd--sm">4</kbd>) and remix the rest.
          </p>
        </div>

        <div className="spin-stage__cta-group">
          <Button
            variant="secondary"
            size="md"
            onClick={handleToggleAllLocks}
            disabled={isSpinning}
          >
            {allLocked ? <Unlock size={16} aria-hidden="true" /> : <Lock size={16} aria-hidden="true" />}
            <span>
              {allLocked ? 'Unlock All' : lockedCount > 0 ? `Lock All (${lockedCount}/4)` : 'Lock All'}
            </span>
          </Button>

          <Button
            variant="primary"
            size="lg"
            className="spin-stage__spin-all-btn"
            onClick={handleSpinAll}
            disabled={isSpinning}
          >
            <Dices size={19} aria-hidden="true" />
            <span>{isSpinning ? 'Spinning…' : 'Spin All'}</span>
            <kbd className="spin-kbd spin-kbd--on-dark">Space</kbd>
          </Button>
        </div>
      </div>

      <VibeMixerBar
        packs={state.packs}
        slices={state.slices}
        preferences={state.preferences}
        disabled={isSpinning}
        onTogglePack={(packId) => dispatch({ type: 'TOGGLE_PACK', packId })}
        onEnableAllPacks={() => dispatch({ type: 'ENABLE_ALL_PACKS' })}
        onToggleQuickSpin={() =>
          dispatch({
            type: 'SET_PREFERENCES',
            preferences: { quickSpin: !state.preferences.quickSpin },
          })
        }
        onToggleSound={() =>
          dispatch({
            type: 'SET_PREFERENCES',
            preferences: { soundEnabled: !state.preferences.soundEnabled },
          })
        }
      />

      {unlockedEmptyDimensions.length > 0 ? (
        <div className="spin-stage__alert" role="alert">
          <div className="spin-stage__alert-icon" aria-hidden="true">
            <AlertTriangle size={20} />
          </div>
          <div className="spin-stage__alert-body">
            <p className="spin-stage__alert-title">
              Missing active slices in {emptyDimensionLabels.join(', ')}
            </p>
            <p className="spin-stage__alert-text">
              Enable a pack or turn slices back on in Pools so every unlocked wheel can spin cleanly.
            </p>
          </div>
          <div className="spin-stage__alert-actions">
            {hasDisabledPack ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => dispatch({ type: 'ENABLE_ALL_PACKS' })}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>Enable All Packs</span>
              </Button>
            ) : null}
            <Button
              variant="primary"
              size="sm"
              onClick={() => dispatch({ type: 'SET_TAB', tab: 'pools' })}
            >
              <Settings2 size={14} aria-hidden="true" />
              <span>Open Pools</span>
            </Button>
          </div>
        </div>
      ) : null}

      <div className="spin-stage__grid">
        {DIMENSION_KEYS.map((dimension, index) => {
          const wheelState = wheelStates[dimension];
          const isWheelSpinning = spinningDims.has(dimension);
          const displayedSlices = isWheelSpinning
            ? wheelState.windowSlices
            : reconcileWindow(
                wheelState.windowSlices,
                activeByDim[dimension],
                state.currentCombo?.sliceIds?.[dimension],
                state.locks[dimension]
              );

          return (
            <SpinWheel
              key={dimension}
              dimension={dimension}
              slices={displayedSlices}
              activePoolCount={activeByDim[dimension].length}
              selectedText={state.currentCombo ? state.currentCombo[dimension] : null}
              locked={state.locks[dimension]}
              shortcutKey={String(index + 1)}
              spinToken={wheelState.spinToken}
              targetWinnerId={wheelState.targetWinnerId}
              durationMs={WHEEL_DURATIONS_MS[dimension]}
              extraTurns={WHEEL_EXTRA_TURNS[dimension]}
              quickSpin={state.preferences.quickSpin}
              soundEnabled={state.preferences.soundEnabled}
              isBusy={isSpinning}
              onToggleLock={handleToggleLock}
              onSpinOne={handleSpinOne}
              onSpinComplete={handleWheelComplete}
            />
          );
        })}
      </div>

      <ResultBanner
        combo={state.currentCombo}
        isSpinning={isSpinning}
        onSaveToVault={handleSaveToVault}
        onSendToCompare={handleSendToCompare}
        onCopy={handleCopyCombo}
      />

      {state.packs.length === 0 ? (
        <EmptyState
          title="No packs available"
          description="Open the Pools tab to add or restore built-in idea packs."
          action={
            <Button variant="primary" onClick={() => dispatch({ type: 'SET_TAB', tab: 'pools' })}>
              Open Pools
            </Button>
          }
        />
      ) : null}

      {catalystSlot ? (
        <div className="spin-stage__catalyst">{catalystSlot}</div>
      ) : null}
    </section>
  );
}
