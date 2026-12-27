import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Play,
  Settings2,
  Sparkles,
  Timer,
} from 'lucide-react';
import { Badge, Button, Card } from '../../components';
import {
  COMPARE_MAX_CARDS,
  DIMENSION_KEYS,
  DIMENSION_META,
  getActiveSlices,
  playTickSound,
  spinComboFromPools,
  useAppStore,
} from '../../core';
import type { DimensionKey, SpinCombo, WorkspaceTab } from '../../core';
import { SprintReview } from './SprintReview';
import { SprintRunner } from './SprintRunner';
import {
  MAX_SPRINT_MINUTES,
  MIN_SPRINT_MINUTES,
  SPRINT_PRESET_MINUTES,
  clampCustomMinutes,
  formatCountdown,
} from './timerUtils';
import './sprint.css';

const ALL_UNLOCKED: Record<DimensionKey, boolean> = {
  who: false,
  doingWhat: false,
  where: false,
  forWhat: false,
};

function createEmptyRecent(): Record<DimensionKey, string[]> {
  return {
    who: [],
    doingWhat: [],
    where: [],
    forWhat: [],
  };
}

export function SprintMode() {
  const { state, dispatch } = useAppStore();
  const { sprint } = state;

  const initialMinutes = clampCustomMinutes(Math.round(sprint.durationSec / 60));
  const [selectedPreset, setSelectedPreset] = useState<number>(
    (SPRINT_PRESET_MINUTES as readonly number[]).includes(initialMinutes) ? initialMinutes : 3
  );
  const [customMinutesInput, setCustomMinutesInput] = useState<string>(
    (SPRINT_PRESET_MINUTES as readonly number[]).includes(initialMinutes)
      ? ''
      : String(initialMinutes)
  );

  // Sprint-local anti-repeat memory keeps consecutive sprint combos varied without polluting Spin history.
  const sprintRecentRef = useRef<Record<DimensionKey, string[]>>(createEmptyRecent());
  const prevRemainingRef = useRef<number>(sprint.remainingSec);

  const activeCounts = useMemo(() => {
    const counts: Record<DimensionKey, number> = {
      who: 0,
      doingWhat: 0,
      where: 0,
      forWhat: 0,
    };
    for (const dim of DIMENSION_KEYS) {
      counts[dim] = getActiveSlices(state.slices, state.packs, dim).length;
    }
    return counts;
  }, [state.slices, state.packs]);

  const emptyDimensions = useMemo(
    () => DIMENSION_KEYS.filter((dim) => activeCounts[dim] === 0),
    [activeCounts]
  );

  const hasDisabledPack = useMemo(
    () => state.packs.some((pack) => !pack.enabled),
    [state.packs]
  );

  const enabledPackCount = useMemo(
    () => state.packs.filter((pack) => pack.enabled).length,
    [state.packs]
  );

  const usingCustomMinutes = customMinutesInput.trim().length > 0;
  const effectiveMinutes = usingCustomMinutes
    ? clampCustomMinutes(Number(customMinutesInput))
    : selectedPreset;
  const effectiveDurationSec = effectiveMinutes * 60;

  // Play a subtle audio cue on the final 5 seconds when ticked by the shared top-level interval.
  useEffect(() => {
    const prev = prevRemainingRef.current;
    prevRemainingRef.current = sprint.remainingSec;

    if (
      sprint.status === 'running' &&
      sprint.remainingSec !== prev &&
      sprint.remainingSec > 0 &&
      sprint.remainingSec <= 5
    ) {
      playTickSound(state.preferences.soundEnabled);
    }
  }, [sprint.remainingSec, sprint.status, state.preferences.soundEnabled]);

  const spinNextCombo = useCallback(
    (avoidCombo?: SpinCombo | null): SpinCombo | null => {
      const mergedRecent = createEmptyRecent();
      for (const dim of DIMENSION_KEYS) {
        const ids = [
          ...(avoidCombo?.sliceIds?.[dim] ? [avoidCombo.sliceIds[dim] as string] : []),
          ...sprintRecentRef.current[dim],
          ...state.recentByDim[dim],
        ];
        mergedRecent[dim] = [...new Set(ids)].slice(0, 10);
      }

      const result = spinComboFromPools(
        state.slices,
        state.packs,
        ALL_UNLOCKED,
        null,
        mergedRecent
      );

      if (!result.ok) {
        return null;
      }

      for (const dim of DIMENSION_KEYS) {
        const sliceId = result.combo.sliceIds?.[dim];
        if (sliceId) {
          sprintRecentRef.current[dim] = [
            sliceId,
            ...sprintRecentRef.current[dim].filter((id) => id !== sliceId),
          ].slice(0, 10);
        }
      }

      return result.combo;
    },
    [state.slices, state.packs, state.recentByDim]
  );

  function handleSelectPreset(minutes: number) {
    setSelectedPreset(minutes);
    setCustomMinutesInput('');
  }

  function handleCustomBlur() {
    if (!customMinutesInput.trim()) return;
    setCustomMinutesInput(String(clampCustomMinutes(Number(customMinutesInput))));
  }

  function handleStartSprint() {
    const combo = spinNextCombo(sprint.currentCombo);
    if (!combo) return;
    playTickSound(state.preferences.soundEnabled);
    dispatch({
      type: 'SPRINT_START',
      durationSec: effectiveDurationSec,
      combo,
    });
  }

  function handleCapture(note: string) {
    if (!sprint.currentCombo) return;
    const previousCombo = sprint.currentCombo;
    dispatch({
      type: 'SPRINT_CAPTURE_SPARK',
      combo: previousCombo,
      note,
    });
    const nextCombo = spinNextCombo(previousCombo);
    dispatch({ type: 'SPRINT_SET_COMBO', combo: nextCombo });
    playTickSound(state.preferences.soundEnabled);
  }

  function handleSkip() {
    const nextCombo = spinNextCombo(sprint.currentCombo);
    if (!nextCombo) return;
    dispatch({ type: 'SPRINT_SET_COMBO', combo: nextCombo });
    playTickSound(state.preferences.soundEnabled);
  }

  function handleReset() {
    dispatch({ type: 'SPRINT_RESET', durationSec: effectiveDurationSec });
  }

  function handleStartNewSprint() {
    dispatch({ type: 'SPRINT_RESET', durationSec: sprint.durationSec });
  }

  function handlePromote(sparkIds: string[], target: 'vault' | 'compare' | 'both') {
    dispatch({ type: 'SPRINT_PROMOTE_SPARKS', sparkIds, target });
  }

  function handleOpenTab(tab: WorkspaceTab) {
    dispatch({ type: 'SET_TAB', tab });
  }

  const emptyDimensionLabels = emptyDimensions.map((dim) => DIMENSION_META[dim].label);

  return (
    <section className="sprint-mode" aria-label="Sprint mode workspace">
      {sprint.status !== 'finished' && emptyDimensions.length > 0 ? (
        <div className="sprint-alert" role="alert">
          <div className="sprint-alert__icon" aria-hidden="true">
            <AlertTriangle size={20} />
          </div>
          <div className="sprint-alert__body">
            <p className="sprint-alert__title">
              Missing active slices in {emptyDimensionLabels.join(', ')}
            </p>
            <p className="sprint-alert__text">
              Enable a pack or re-enable slices in Pools Studio so Sprint Mode can spin all four
              dimensions without stalling.
            </p>
          </div>
          <div className="sprint-alert__actions">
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
              <span>Open Pools Studio</span>
            </Button>
          </div>
        </div>
      ) : null}

      {sprint.status === 'idle' ? (
        <div className="sprint-setup">
          <header className="sprint-header">
            <div>
              <h2 className="sprint-title">Sprint Mode</h2>
              <p className="sprint-subtitle">
                Race the clock with back-to-back combos. Log fast 1-line sparks, then promote your
                favorites to Vault or Compare.
              </p>
            </div>
            <Badge tone="neutral">
              <Timer size={13} aria-hidden="true" />
              <span>{enabledPackCount} active {enabledPackCount === 1 ? 'pack' : 'packs'}</span>
            </Badge>
          </header>

          <Card elevated className="sprint-setup__card">
            <div className="sprint-setup__section">
              <h3 className="sprint-setup__label">Pick a sprint duration</h3>
              <div className="sprint-presets" role="group" aria-label="Duration presets">
                {SPRINT_PRESET_MINUTES.map((minutes) => {
                  const isSelected = !usingCustomMinutes && selectedPreset === minutes;
                  return (
                    <button
                      key={minutes}
                      type="button"
                      className={`sprint-preset-btn ${
                        isSelected ? 'sprint-preset-btn--active' : ''
                      }`}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectPreset(minutes)}
                    >
                      <span className="sprint-preset-btn__value">{minutes} min</span>
                      <span className="sprint-preset-btn__hint">
                        {minutes === 3 ? 'Warmup' : minutes === 5 ? 'Classic' : 'Deep jam'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="sprint-setup__section sprint-setup__custom-row">
              <div className="sprint-custom-field">
                <label className="sprint-setup__label" htmlFor="sprint-custom-minutes">
                  Custom minutes ({MIN_SPRINT_MINUTES}–{MAX_SPRINT_MINUTES})
                </label>
                <input
                  id="sprint-custom-minutes"
                  type="number"
                  min={MIN_SPRINT_MINUTES}
                  max={MAX_SPRINT_MINUTES}
                  step={1}
                  inputMode="numeric"
                  className="sprint-input sprint-custom-field__input"
                  aria-label="Custom minutes"
                  placeholder={String(selectedPreset)}
                  value={customMinutesInput}
                  onChange={(event) => setCustomMinutesInput(event.target.value)}
                  onBlur={handleCustomBlur}
                />
              </div>

              <div className="sprint-duration-preview">
                <span className="sprint-duration-preview__caption">Timer starts at</span>
                <span className="sprint-duration-preview__clock">
                  {formatCountdown(effectiveDurationSec)}
                </span>
              </div>
            </div>

            <div className="sprint-setup__pools">
              {DIMENSION_KEYS.map((dim) => (
                <Badge key={dim} tone={activeCounts[dim] === 0 ? 'warning' : dim}>
                  {DIMENSION_META[dim].label}: {activeCounts[dim]}
                </Badge>
              ))}
            </div>

            <div className="sprint-setup__footer">
              <p className="sprint-setup__tip">
                Every spark you log immediately deals a fresh combo across all 4 dimensions.
              </p>
              <Button variant="primary" size="lg" onClick={handleStartSprint}>
                <Play size={18} aria-hidden="true" />
                <span>Start Sprint</span>
              </Button>
            </div>
          </Card>
        </div>
      ) : null}

      {sprint.status === 'running' || sprint.status === 'paused' ? (
        <SprintRunner
          status={sprint.status}
          durationSec={sprint.durationSec}
          remainingSec={sprint.remainingSec}
          currentCombo={sprint.currentCombo}
          sparks={sprint.sparks}
          emptyDimensions={emptyDimensions}
          onCapture={handleCapture}
          onSkip={handleSkip}
          onPause={() => dispatch({ type: 'SPRINT_PAUSE' })}
          onResume={() => dispatch({ type: 'SPRINT_RESUME' })}
          onFinishEarly={() => dispatch({ type: 'SPRINT_FINISH' })}
          onReset={handleReset}
        />
      ) : null}

      {sprint.status === 'finished' ? (
        <SprintReview
          durationSec={sprint.durationSec}
          sparks={sprint.sparks}
          compareCount={state.compareCards.length}
          maxCompareCards={COMPARE_MAX_CARDS}
          notice={state.notice}
          onPromote={handlePromote}
          onDismissNotice={() => dispatch({ type: 'DISMISS_NOTICE' })}
          onOpenTab={handleOpenTab}
          onStartNewSprint={handleStartNewSprint}
        />
      ) : null}
    </section>
  );
}
