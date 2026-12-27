import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Flag,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Zap,
} from 'lucide-react';
import { Badge, Button, Card } from '../../components';
import { DIMENSION_KEYS, DIMENSION_META } from '../../core';
import type { DimensionKey, SpinCombo, SprintSpark } from '../../core';
import { formatCountdown } from './timerUtils';

export interface SprintRunnerProps {
  status: 'running' | 'paused';
  durationSec: number;
  remainingSec: number;
  currentCombo: SpinCombo | null;
  sparks: SprintSpark[];
  emptyDimensions: DimensionKey[];
  onCapture: (note: string) => void;
  onSkip: () => void;
  onPause: () => void;
  onResume: () => void;
  onFinishEarly: () => void;
  onReset: () => void;
}

function summarizeCombo(combo: SpinCombo): string {
  return `${combo.who} — ${combo.doingWhat}`;
}

export function SprintRunner({
  status,
  durationSec,
  remainingSec,
  currentCombo,
  sparks,
  emptyDimensions,
  onCapture,
  onSkip,
  onPause,
  onResume,
  onFinishEarly,
  onReset,
}: SprintRunnerProps) {
  const [note, setNote] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const isPaused = status === 'paused';
  const isLowTime = !isPaused && remainingSec > 0 && remainingSec <= 30;
  const hasEmptyDimensions = emptyDimensions.length > 0;
  const canInteractWithCombo = !hasEmptyDimensions && currentCombo !== null;

  const safeDuration = Math.max(1, durationSec);
  const progressPercent = Math.min(
    100,
    Math.max(0, ((safeDuration - Math.max(0, remainingSec)) / safeDuration) * 100)
  );

  useEffect(() => {
    if (canInteractWithCombo) {
      inputRef.current?.focus();
    }
  }, [canInteractWithCombo]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canInteractWithCombo) return;
    onCapture(note);
    setNote('');
    inputRef.current?.focus();
  }

  function handleSkipClick() {
    if (hasEmptyDimensions) return;
    onSkip();
    inputRef.current?.focus();
  }

  return (
    <div className="sprint-runner">
      <Card elevated className="sprint-runner__hud">
        <div className="sprint-runner__timer-row">
          <div className="sprint-runner__timer-block">
            <span
              className={`sprint-runner__clock ${isLowTime ? 'sprint-runner__clock--urgent' : ''} ${
                isPaused ? 'sprint-runner__clock--paused' : ''
              }`}
              aria-live="off"
              aria-label={`Time remaining ${formatCountdown(remainingSec)}`}
            >
              {formatCountdown(remainingSec)}
            </span>

            <div className="sprint-runner__meta">
              <Badge tone={isPaused ? 'warning' : isLowTime ? 'forWhat' : 'success'}>
                {isPaused ? 'Paused' : isLowTime ? 'Final Stretch' : 'Running'}
              </Badge>
              <Badge tone="neutral">
                <Zap size={12} aria-hidden="true" />
                <span>
                  {sparks.length} {sparks.length === 1 ? 'spark' : 'sparks'}
                </span>
              </Badge>
            </div>
          </div>

          <div className="sprint-runner__controls">
            {isPaused ? (
              <Button variant="primary" size="sm" onClick={onResume}>
                <Play size={14} aria-hidden="true" />
                <span>Resume</span>
              </Button>
            ) : (
              <Button variant="secondary" size="sm" onClick={onPause}>
                <Pause size={14} aria-hidden="true" />
                <span>Pause</span>
              </Button>
            )}

            <Button variant="secondary" size="sm" onClick={onFinishEarly}>
              <Flag size={14} aria-hidden="true" />
              <span>Finish Early</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={onReset}
              aria-label="Reset sprint"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>Reset</span>
            </Button>
          </div>
        </div>

        <div
          className="sprint-progress"
          role="progressbar"
          aria-label="Sprint progress"
          aria-valuemin={0}
          aria-valuemax={safeDuration}
          aria-valuenow={Math.min(safeDuration, Math.max(0, safeDuration - remainingSec))}
        >
          <div
            className={`sprint-progress__fill ${isLowTime ? 'sprint-progress__fill--urgent' : ''}`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </Card>

      <Card elevated className="sprint-runner__stage">
        {currentCombo ? (
          <div className="sprint-combo-grid" aria-label="Active sprint combo">
            {DIMENSION_KEYS.map((dim) => {
              const meta = DIMENSION_META[dim];
              return (
                <div
                  key={dim}
                  className={`sprint-combo-tile sprint-combo-tile--${dim}`}
                >
                  <Badge tone={dim}>{meta.label}</Badge>
                  <p className="sprint-combo-tile__text">{currentCombo[dim]}</p>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="sprint-runner__no-combo">
            <p>
              No active combo right now. Restore missing slices using the banner above to continue
              spinning.
            </p>
          </div>
        )}

        <form className="sprint-capture-form" onSubmit={handleSubmit}>
          <label className="sprint-capture-form__label" htmlFor="sprint-spark-note">
            Quick spark note
            <span className="sprint-capture-form__hint">
              Press Enter to log and deal the next combo
            </span>
          </label>
          <div className="sprint-capture-form__row">
            <input
              ref={inputRef}
              id="sprint-spark-note"
              type="text"
              className="sprint-input sprint-capture-form__input"
              aria-label="Spark note"
              placeholder="Jot a 1-line twist, pitch, or angle..."
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={!canInteractWithCombo}
              autoComplete="off"
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={!canInteractWithCombo}
            >
              <Send size={15} aria-hidden="true" />
              <span>Capture &amp; Next</span>
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              onClick={handleSkipClick}
              disabled={hasEmptyDimensions}
            >
              <RefreshCw size={15} aria-hidden="true" />
              <span>Skip / Re-spin</span>
            </Button>
          </div>
          {isPaused ? (
            <p className="sprint-capture-form__paused-note">
              Timer is paused — you can still jot notes or resume when ready.
            </p>
          ) : null}
        </form>
      </Card>

      {sparks.length > 0 ? (
        <section className="sprint-log" aria-label="Captured sprint sparks">
          <div className="sprint-log__header">
            <h3 className="sprint-log__title">Captured Sparks</h3>
            <span className="sprint-log__count">{sparks.length} logged</span>
          </div>
          <ul className="sprint-log__list">
            {sparks.map((spark) => (
              <li key={spark.id} className="sprint-log__item">
                <p className="sprint-log__note">
                  {spark.note || summarizeCombo(spark.combo)}
                </p>
                <div className="sprint-spark-chips">
                  {DIMENSION_KEYS.map((dim) => (
                    <Badge key={dim} tone={dim}>
                      {spark.combo[dim]}
                    </Badge>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
