import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { BookmarkPlus, Check, Copy, Shuffle, Sparkles } from 'lucide-react';
import { Badge, Button, Card } from '../../components';
import type { BadgeTone } from '../../components';
import { CATALYST_LENSES, SEED_CATALYSTS, useAppStore } from '../../core';
import type { CatalystLens, CatalystTemplate, SpinCombo } from '../../core';
import { interpolateCatalyst, pickNextCatalyst } from './engine';
import './catalyst.css';

export interface CatalystCardProps {
  combo: SpinCombo | null;
  compact?: boolean;
  onActivePromptChange?: (prompt: string | undefined) => void;
}

type LensFilter = CatalystLens | 'all';

const LENS_LABELS: Record<CatalystLens, string> = {
  website: 'Website Concept',
  twist: 'Mechanic & Twist',
  constraint: 'Tiny Constraint',
  audience: 'Audience Flip',
};

const LENS_BADGE_TONE: Record<CatalystLens, BadgeTone> = {
  website: 'where',
  twist: 'doingWhat',
  constraint: 'forWhat',
  audience: 'who',
};

const LENS_OPTIONS: readonly { value: LensFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...CATALYST_LENSES.map((lens) => ({ value: lens, label: LENS_LABELS[lens] })),
];

const UNINITIALIZED_PROMPT = Symbol('uninitialized');

function deriveIdeaTitle(combo: SpinCombo): string {
  const combined = `${combo.who} ${combo.doingWhat}`.trim();
  if (!combined) return 'Untitled Idea';
  return combined.length > 72 ? `${combined.slice(0, 69).trimEnd()}...` : combined;
}

export function CatalystCard({
  combo,
  compact = false,
  onActivePromptChange,
}: CatalystCardProps) {
  const { dispatch } = useAppStore();
  const [activeLens, setActiveLens] = useState<LensFilter>('all');
  const [activeTemplate, setActiveTemplate] = useState<CatalystTemplate>(() =>
    pickNextCatalyst(SEED_CATALYSTS, 'all')
  );
  const [copied, setCopied] = useState(false);

  const isMountedRef = useRef(true);
  const resetTimerRef = useRef<number | null>(null);
  const copyRequestIdRef = useRef(0);
  const onActivePromptChangeRef = useRef(onActivePromptChange);
  const lastEmittedRef = useRef<string | undefined | typeof UNINITIALIZED_PROMPT>(
    UNINITIALIZED_PROMPT
  );
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  onActivePromptChangeRef.current = onActivePromptChange;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
        resetTimerRef.current = null;
      }
    };
  }, []);

  const interpolatedPrompt = useMemo(
    () => (combo ? interpolateCatalyst(activeTemplate.template, combo) : undefined),
    [combo, activeTemplate.template]
  );

  useEffect(() => {
    if (lastEmittedRef.current === interpolatedPrompt) return;
    lastEmittedRef.current = interpolatedPrompt;
    onActivePromptChangeRef.current?.(interpolatedPrompt);
  }, [interpolatedPrompt]);

  useEffect(() => {
    copyRequestIdRef.current += 1;
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
      resetTimerRef.current = null;
    }
    setCopied(false);
  }, [interpolatedPrompt]);

  const handleSelectLens = useCallback(
    (lens: LensFilter) => {
      setActiveLens(lens);
      setActiveTemplate((prev) => pickNextCatalyst(SEED_CATALYSTS, lens, prev.id));
    },
    []
  );

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % LENS_OPTIONS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + LENS_OPTIONS.length) % LENS_OPTIONS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = LENS_OPTIONS.length - 1;
    }
    if (nextIndex === null) return;
    event.preventDefault();
    const targetOption = LENS_OPTIONS[nextIndex];
    handleSelectLens(targetOption.value);
    tabRefs.current[nextIndex]?.focus();
  };

  const handleShuffle = useCallback(() => {
    setActiveTemplate((prev) => pickNextCatalyst(SEED_CATALYSTS, activeLens, prev.id));
  }, [activeLens]);

  const handleCopy = useCallback(async () => {
    if (!interpolatedPrompt) return;
    const requestId = ++copyRequestIdRef.current;

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(interpolatedPrompt);
        if (!isMountedRef.current || requestId !== copyRequestIdRef.current) return;
        setCopied(true);
        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
        }
        resetTimerRef.current = window.setTimeout(() => {
          setCopied(false);
          resetTimerRef.current = null;
        }, 1800);
        dispatch({
          type: 'SHOW_NOTICE',
          tone: 'success',
          message: 'Copied catalyst prompt to clipboard.',
        });
        return;
      } catch {
        if (!isMountedRef.current || requestId !== copyRequestIdRef.current) return;
        setCopied(false);
        dispatch({
          type: 'SHOW_NOTICE',
          tone: 'info',
          message: 'Clipboard unavailable — copy the catalyst prompt directly.',
        });
        return;
      }
    }

    if (!isMountedRef.current || requestId !== copyRequestIdRef.current) return;
    setCopied(false);
    dispatch({
      type: 'SHOW_NOTICE',
      tone: 'info',
      message: 'Clipboard unavailable — copy the catalyst prompt directly.',
    });
  }, [dispatch, interpolatedPrompt]);

  const handleSaveWithCatalyst = useCallback(() => {
    if (!combo || !interpolatedPrompt) return;
    dispatch({
      type: 'SAVE_IDEA',
      idea: {
        title: deriveIdeaTitle(combo),
        combo,
        catalystPrompt: interpolatedPrompt,
      },
    });
  }, [combo, dispatch, interpolatedPrompt]);

  const cardClasses = [
    'catalyst-card',
    compact ? 'catalyst-card--compact' : '',
    !combo ? 'catalyst-card--empty' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (!combo || !interpolatedPrompt) {
    return (
      <Card
        elevated={!compact}
        role="region"
        aria-label="Creative catalyst"
        className={cardClasses}
        data-testid="catalyst-card"
      >
        <div className="catalyst-card__empty">
          <div className="catalyst-card__empty-icon" aria-hidden="true">
            <Sparkles size={compact ? 16 : 19} />
          </div>
          <div className="catalyst-card__empty-copy">
            <p className="catalyst-card__eyebrow">Creative Catalyst</p>
            <p className="catalyst-card__empty-title">
              Spin the wheels to unlock a creative catalyst
            </p>
            {!compact ? (
              <p className="catalyst-card__empty-hint">
                Switch between Website Concept, Mechanic &amp; Twist, Tiny Constraint, and Audience Flip prompts — 100% offline.
              </p>
            ) : null}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card
      elevated={!compact}
      role="region"
      aria-label="Creative catalyst"
      className={cardClasses}
      data-testid="catalyst-card"
    >
      <div className="catalyst-card__header">
        <div className="catalyst-card__heading">
          <div className="catalyst-card__title-row">
            <span className="catalyst-card__eyebrow">
              <Sparkles size={13} aria-hidden="true" />
              <span>Creative Catalyst</span>
            </span>
            <Badge tone={LENS_BADGE_TONE[activeTemplate.lens]}>
              {LENS_LABELS[activeTemplate.lens]}
            </Badge>
            <Badge tone="neutral">{activeTemplate.label}</Badge>
          </div>
        </div>

        <div className="catalyst-card__tabs" role="tablist" aria-label="Catalyst lenses">
          {LENS_OPTIONS.map((option, index) => {
            const isSelected = activeLens === option.value;
            return (
              <button
                key={option.value}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                className={`catalyst-tab${isSelected ? ' catalyst-tab--active' : ''}`}
                onClick={() => handleSelectLens(option.value)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className={`catalyst-card__prompt-box catalyst-card__prompt-box--${activeTemplate.lens}`}
        aria-live="polite"
      >
        <p className="catalyst-card__prompt" data-testid="catalyst-prompt">
          {interpolatedPrompt}
        </p>
      </div>

      <div className="catalyst-card__actions">
        <div className="catalyst-card__actions-left">
          <Button variant="secondary" size="sm" onClick={handleShuffle}>
            <Shuffle size={14} aria-hidden="true" />
            <span>Shuffle Catalyst</span>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void handleCopy()}>
            {copied ? (
              <Check size={14} aria-hidden="true" />
            ) : (
              <Copy size={14} aria-hidden="true" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </Button>
        </div>

        {!compact ? (
          <Button variant="primary" size="sm" onClick={handleSaveWithCatalyst}>
            <BookmarkPlus size={14} aria-hidden="true" />
            <span>Save Idea + Catalyst</span>
          </Button>
        ) : null}
      </div>
    </Card>
  );
}
