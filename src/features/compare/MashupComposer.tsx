import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import { Blend, BookmarkPlus, RotateCcw, Sparkles, X } from 'lucide-react';
import { Badge, Button } from '../../components';
import { DIMENSION_KEYS, DIMENSION_META, useAppStore } from '../../core';
import type { CompareCard, DimensionKey, SpinCombo } from '../../core';
import { deriveMashupTitle } from './mashupUtils';
import type { MashupDraft, MashupSelections } from './mashupUtils';

export interface MashupComposerProps {
  selections: MashupSelections;
  draft: MashupDraft;
  cardsById: Map<string, CompareCard>;
  onClearSlot: (dimension: DimensionKey) => void;
  onClearAll: () => void;
  onSaved: () => void;
  renderCatalyst?: (combo: SpinCombo) => ReactNode;
}

export function MashupComposer({
  selections,
  draft,
  cardsById,
  onClearSlot,
  onClearAll,
  onSaved,
  renderCatalyst,
}: MashupComposerProps) {
  const { dispatch } = useAppStore();
  const titleInputId = useId();
  const [title, setTitle] = useState('');
  const [showCatalyst, setShowCatalyst] = useState(false);

  const pickedCount = DIMENSION_KEYS.filter((dim) => Boolean(selections[dim])).length;
  const parentCount = draft.parentCardIds.length;
  const defaultTitle = draft.combo ? deriveMashupTitle(draft.combo) : '';

  useEffect(() => {
    if (!draft.isComplete && showCatalyst) {
      setShowCatalyst(false);
    }
  }, [draft.isComplete, showCatalyst]);

  const handleSave = () => {
    if (!draft.isComplete || !draft.combo) return;
    dispatch({
      type: 'SAVE_MASHUP_TO_VAULT',
      mashup: {
        title: title.trim() || defaultTitle,
        combo: draft.combo,
      },
      parentCompareCardIds: draft.parentCardIds,
    });
    setTitle('');
    setShowCatalyst(false);
    onSaved();
  };

  const handleClearAll = () => {
    setTitle('');
    setShowCatalyst(false);
    onClearAll();
  };

  return (
    <section
      className={`mashup-composer${draft.isComplete ? ' mashup-composer--ready' : ''}`}
      role="region"
      aria-label="Mashup composer"
    >
      <div className="mashup-composer__header">
        <div className="mashup-composer__heading">
          <span className="mashup-composer__title">
            <Blend size={16} aria-hidden="true" />
            <span>Mashup Composer</span>
          </span>
          <Badge tone={draft.isComplete ? 'success' : 'neutral'}>{pickedCount} / 4 slices</Badge>
          {parentCount > 0 ? (
            <Badge tone="who">
              {parentCount} {parentCount === 1 ? 'parent card' : 'parent cards'}
            </Badge>
          ) : null}
        </div>

        <Button
          variant="ghost"
          size="sm"
          disabled={pickedCount === 0 && title.length === 0}
          onClick={handleClearAll}
        >
          <RotateCcw size={14} aria-hidden="true" />
          <span>Clear Picks</span>
        </Button>
      </div>

      <div className="mashup-composer__slots">
        {DIMENSION_KEYS.map((dim) => {
          const meta = DIMENSION_META[dim];
          const picked = selections[dim];
          const sourceCard = picked ? cardsById.get(picked.cardId) : undefined;

          if (!picked) {
            return (
              <div key={dim} className={`mashup-slot mashup-slot--empty mashup-slot--${dim}`}>
                <span className="mashup-slot__label">{meta.label}</span>
                <span className="mashup-slot__placeholder">Pick from any card</span>
              </div>
            );
          }

          return (
            <div key={dim} className={`mashup-slot mashup-slot--filled mashup-slot--${dim}`}>
              <div className="mashup-slot__top">
                <span className="mashup-slot__label">{meta.label}</span>
                <button
                  type="button"
                  className="mashup-slot__clear"
                  aria-label={`Clear ${meta.label} slot`}
                  onClick={() => onClearSlot(dim)}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </div>
              <span className="mashup-slot__text">{picked.text}</span>
              {sourceCard ? (
                <span className="mashup-slot__source">from {sourceCard.title.trim() || 'Untitled'}</span>
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="mashup-composer__controls">
        <div className="mashup-composer__title-field">
          <label htmlFor={titleInputId} className="compare-sr-only">
            Mashup title
          </label>
          <input
            id={titleInputId}
            type="text"
            className="compare-input"
            value={title}
            placeholder={defaultTitle ? `Title (default: ${defaultTitle})` : 'Mashup title (optional)'}
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>

        <div className="mashup-composer__buttons">
          {renderCatalyst ? (
            <Button
              variant="secondary"
              size="sm"
              disabled={!draft.isComplete}
              aria-pressed={showCatalyst}
              onClick={() => setShowCatalyst((prev) => !prev)}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>Catalyst</span>
            </Button>
          ) : null}

          <Button
            variant="primary"
            size="sm"
            disabled={!draft.isComplete}
            onClick={handleSave}
          >
            <BookmarkPlus size={14} aria-hidden="true" />
            <span>Save Mashup to Vault</span>
          </Button>
        </div>
      </div>

      {renderCatalyst && showCatalyst && draft.combo ? (
        <div className="mashup-composer__catalyst">{renderCatalyst(draft.combo)}</div>
      ) : null}
    </section>
  );
}
