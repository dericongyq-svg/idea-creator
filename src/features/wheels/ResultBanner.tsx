import { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Check, Columns2, Copy, Sparkles } from 'lucide-react';
import { Badge, Button, Card } from '../../components';
import type { SpinCombo } from '../../core';

export interface ResultBannerProps {
  combo: SpinCombo | null;
  isSpinning: boolean;
  onSaveToVault: (combo: SpinCombo) => void;
  onSendToCompare: (combo: SpinCombo) => void;
  onCopy: (combo: SpinCombo, sentence: string) => Promise<boolean>;
}

export function formatComboSentence(combo: SpinCombo): string {
  const parts = [combo.who, combo.doingWhat, combo.where, combo.forWhat]
    .map((part) => (typeof part === 'string' ? part.trim() : ''))
    .filter(Boolean);
  if (parts.length === 0) return '';
  return `${parts.join(' ')}.`;
}

export function ResultBanner({
  combo,
  isSpinning,
  onSaveToVault,
  onSendToCompare,
  onCopy,
}: ResultBannerProps) {
  const [copied, setCopied] = useState(false);
  const resetTimerRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);
  const copyRequestIdRef = useRef(0);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, []);

  if (!combo) {
    return (
      <Card
        elevated
        className="result-banner result-banner--empty"
        data-testid="result-banner"
        aria-live="polite"
      >
        <div className="result-banner__empty-copy">
          <div className="result-banner__empty-icon" aria-hidden="true">
            <Sparkles size={18} />
          </div>
          <div>
            <p className="result-banner__eyebrow">Creative Brief</p>
            <p className="result-banner__placeholder">
              {isSpinning
                ? 'Spinning up a fresh mashup…'
                : 'Hit Spin All or press Space to spark your next idea.'}
            </p>
          </div>
        </div>
      </Card>
    );
  }

  const sentence = formatComboSentence(combo);

  const handleCopyClick = async () => {
    const requestId = ++copyRequestIdRef.current;
    const ok = await onCopy(combo, sentence);
    if (!isMountedRef.current || requestId !== copyRequestIdRef.current) return;
    if (!ok) {
      setCopied(false);
      return;
    }
    setCopied(true);
    if (resetTimerRef.current !== null) {
      window.clearTimeout(resetTimerRef.current);
    }
    resetTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Card
      elevated
      className={`result-banner${isSpinning ? ' result-banner--spinning' : ''}`}
      data-testid="result-banner"
      aria-live="polite"
    >
      <div className="result-banner__top">
        <div className="result-banner__meta">
          <Badge tone="neutral">
            <Sparkles size={12} aria-hidden="true" />
            <span>{isSpinning ? 'Spinning…' : 'Current Spark'}</span>
          </Badge>
        </div>

        <div className="result-banner__actions">
          <Button
            variant="primary"
            size="sm"
            onClick={() => onSaveToVault(combo)}
            disabled={isSpinning}
          >
            <BookmarkPlus size={15} aria-hidden="true" />
            <span>Save to Vault</span>
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onSendToCompare(combo)}
            disabled={isSpinning}
          >
            <Columns2 size={15} aria-hidden="true" />
            <span>Send to Compare</span>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void handleCopyClick()}
            disabled={isSpinning}
          >
            {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </Button>
        </div>
      </div>

      <p className="result-banner__sentence">
        <span className="result-chip result-chip--who">{combo.who || '—'}</span>{' '}
        <span className="result-chip result-chip--doingWhat">{combo.doingWhat || '—'}</span>{' '}
        <span className="result-chip result-chip--where">{combo.where || '—'}</span>{' '}
        <span className="result-chip result-chip--forWhat">{combo.forWhat || '—'}</span>
        <span className="result-banner__period">.</span>
      </p>
    </Card>
  );
}
