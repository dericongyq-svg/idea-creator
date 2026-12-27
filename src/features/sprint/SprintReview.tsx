import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Columns3,
  Layers,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../components';
import { DIMENSION_KEYS } from '../../core';
import type { Notice, SprintSpark, WorkspaceTab } from '../../core';
import { formatCountdown } from './timerUtils';

export interface SprintReviewProps {
  durationSec: number;
  sparks: SprintSpark[];
  compareCount: number;
  maxCompareCards: number;
  notice: Notice | null;
  onPromote: (sparkIds: string[], target: 'vault' | 'compare' | 'both') => void;
  onDismissNotice: () => void;
  onOpenTab: (tab: WorkspaceTab) => void;
  onStartNewSprint: () => void;
}

function getSparkLabel(spark: SprintSpark): string {
  return spark.note || `${spark.combo.who} — ${spark.combo.doingWhat}`;
}

export function SprintReview({
  durationSec,
  sparks,
  compareCount,
  maxCompareCards,
  notice,
  onPromote,
  onDismissNotice,
  onOpenTab,
  onStartNewSprint,
}: SprintReviewProps) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());
  const [promotionState, setPromotionState] = useState<{
    attempted: boolean;
    baselineNoticeId: string | null;
  }>({ attempted: false, baselineNoticeId: null });

  const visibleNotice =
    promotionState.attempted &&
    notice !== null &&
    notice.id !== promotionState.baselineNoticeId
      ? notice
      : null;

  const validSparkIds = useMemo(() => new Set(sparks.map((spark) => spark.id)), [sparks]);
  const selectedSparkIds = useMemo(
    () => [...selectedIds].filter((id) => validSparkIds.has(id)),
    [selectedIds, validSparkIds]
  );

  const selectedCount = selectedSparkIds.length;
  const promotedCount = useMemo(
    () => sparks.filter((spark) => spark.promoted).length,
    [sparks]
  );
  const remainingCompareSlots = Math.max(0, maxCompareCards - compareCount);
  const exceedsCompareSlots =
    selectedCount > 0 && remainingCompareSlots > 0 && selectedCount > remainingCompareSlots;
  const compareIsFull = remainingCompareSlots === 0;

  function toggleSpark(sparkId: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(sparkId)) {
        next.delete(sparkId);
      } else {
        next.add(sparkId);
      }
      return next;
    });
  }

  function handleSelectAll() {
    setSelectedIds(new Set(sparks.map((spark) => spark.id)));
  }

  function handleClearSelection() {
    setSelectedIds(new Set());
  }

  function handlePromote(target: 'vault' | 'compare' | 'both') {
    if (selectedSparkIds.length === 0) return;
    setPromotionState({
      attempted: true,
      baselineNoticeId: notice?.id ?? null,
    });
    onPromote(selectedSparkIds, target);
    setSelectedIds(new Set());
  }

  function handleDismissNotice() {
    setPromotionState({ attempted: false, baselineNoticeId: null });
    onDismissNotice();
  }

  return (
    <div className="sprint-review">
      <Card elevated className="sprint-review__summary">
        <div className="sprint-review__header">
          <div>
            <h2 className="sprint-title">Sprint Review</h2>
            <p className="sprint-subtitle">
              You finished a {formatCountdown(durationSec)} sprint and captured {sparks.length}{' '}
              {sparks.length === 1 ? 'spark' : 'sparks'}. Pick the keepers to promote.
            </p>
          </div>

          <div className="sprint-review__badges">
            <Badge tone={compareIsFull || exceedsCompareSlots ? 'warning' : 'neutral'}>
              Compare slots: {compareCount} / {maxCompareCards} · {remainingCompareSlots} remaining
            </Badge>
            {promotedCount > 0 ? (
              <Badge tone="success">
                <CheckCircle2 size={12} aria-hidden="true" />
                <span>{promotedCount} promoted</span>
              </Badge>
            ) : null}
          </div>
        </div>

        <div className="sprint-review__nav">
          <Button variant="secondary" size="sm" onClick={() => onOpenTab('vault')}>
            <Archive size={14} aria-hidden="true" />
            <span>Open Vault</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onOpenTab('compare')}>
            <Columns3 size={14} aria-hidden="true" />
            <span>Open Compare Board</span>
          </Button>
          <Button variant="primary" size="sm" onClick={onStartNewSprint}>
            <RotateCcw size={14} aria-hidden="true" />
            <span>Start New Sprint</span>
          </Button>
        </div>
      </Card>

      {visibleNotice ? (
        <div
          className={`sprint-notice sprint-notice--${visibleNotice.tone}`}
          role={visibleNotice.tone === 'warning' ? 'alert' : 'status'}
        >
          <div className="sprint-notice__body">
            {visibleNotice.tone === 'warning' ? (
              <AlertTriangle size={18} aria-hidden="true" />
            ) : (
              <CheckCircle2 size={18} aria-hidden="true" />
            )}
            <span>{visibleNotice.message}</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="sprint-notice__dismiss"
            aria-label="Dismiss notice"
            onClick={handleDismissNotice}
          >
            <X size={15} aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      {sparks.length === 0 ? (
        <EmptyState
          icon={<Sparkles size={22} aria-hidden="true" />}
          title="No sparks captured this round"
          description="Try another sprint and press Enter whenever a combo sparks an idea worth saving."
          action={
            <Button variant="primary" onClick={onStartNewSprint}>
              <RotateCcw size={15} aria-hidden="true" />
              <span>Start New Sprint</span>
            </Button>
          }
        />
      ) : (
        <Card className="sprint-review__list-card">
          <div className="sprint-review__toolbar">
            <div className="sprint-review__selection-tools">
              <Button variant="ghost" size="sm" onClick={handleSelectAll}>
                Select All
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearSelection}
                disabled={selectedCount === 0}
              >
                Clear
              </Button>
              <span className="sprint-review__selected-count">{selectedCount} selected</span>
            </div>

            <div className="sprint-review__promote-actions">
              <Button
                variant="primary"
                size="sm"
                disabled={selectedCount === 0}
                onClick={() => handlePromote('vault')}
              >
                <Archive size={14} aria-hidden="true" />
                <span>Save Selected to Vault</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={selectedCount === 0 || compareIsFull}
                onClick={() => handlePromote('compare')}
              >
                <Columns3 size={14} aria-hidden="true" />
                <span>Send Selected to Compare</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={selectedCount === 0}
                onClick={() => handlePromote('both')}
              >
                <Layers size={14} aria-hidden="true" />
                <span>Save to Both</span>
              </Button>
            </div>
          </div>

          {compareIsFull ? (
            <p className="sprint-review__capacity-note sprint-review__capacity-note--warning">
              Compare Board is full ({maxCompareCards}/{maxCompareCards}). Remove a card in Compare
              or save selected sparks to Vault instead.
            </p>
          ) : exceedsCompareSlots ? (
            <p className="sprint-review__capacity-note sprint-review__capacity-note--warning">
              Only {remainingCompareSlots} Compare {remainingCompareSlots === 1 ? 'slot remains' : 'slots remain'} — sending {selectedCount} sparks will fill the board to {maxCompareCards} and skip the rest.
            </p>
          ) : null}

          <ul className="sprint-review__list" aria-label="Sprint sparks to review">
            {sparks.map((spark) => {
              const checked = selectedIds.has(spark.id);
              const label = getSparkLabel(spark);
              const checkboxId = `sprint-spark-check-${spark.id}`;
              return (
                <li
                  key={spark.id}
                  className={`sprint-review__item ${checked ? 'sprint-review__item--selected' : ''}`}
                >
                  <label className="sprint-review__item-label" htmlFor={checkboxId}>
                    <input
                      id={checkboxId}
                      type="checkbox"
                      className="sprint-review__checkbox"
                      checked={checked}
                      onChange={() => toggleSpark(spark.id)}
                      aria-label={label}
                    />
                    <div className="sprint-review__item-content">
                      <div className="sprint-review__item-top">
                        <span className="sprint-review__item-title">{label}</span>
                        {spark.promoted ? <Badge tone="success">Promoted</Badge> : null}
                      </div>
                      <div className="sprint-spark-chips">
                        {DIMENSION_KEYS.map((dim) => (
                          <Badge key={dim} tone={dim}>
                            {spark.combo[dim]}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
