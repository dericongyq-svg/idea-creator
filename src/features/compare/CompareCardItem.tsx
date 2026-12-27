import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import {
  BookmarkPlus,
  Check,
  CopyPlus,
  Link2,
  Save,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { Badge, Button, Card } from '../../components';
import { DIMENSION_KEYS, DIMENSION_META, useAppStore } from '../../core';
import type { CompareCard, DimensionKey, SavedIdea, SpinCombo } from '../../core';
import type { MashupSelections } from './mashupUtils';

export interface CompareCardItemProps {
  card: CompareCard;
  vaultIdea?: SavedIdea;
  mashupSelections: MashupSelections;
  onToggleSlice: (dimension: DimensionKey, cardId: string, text: string) => void;
  onOpenLinkModal: (cardId: string) => void;
  renderCatalyst?: (combo: SpinCombo) => ReactNode;
}

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

export function CompareCardItem({
  card,
  vaultIdea,
  mashupSelections,
  onToggleSlice,
  onOpenLinkModal,
  renderCatalyst,
}: CompareCardItemProps) {
  const { dispatch } = useAppStore();
  const titleId = useId();
  const notesId = useId();
  const [showCatalyst, setShowCatalyst] = useState(false);

  const isVaultBacked = Boolean(vaultIdea);
  const linkCount = vaultIdea?.linkedIds.length ?? 0;

  return (
    <article
      className="compare-card-shell"
      data-testid={`compare-card-${card.id}`}
      aria-label={card.title.trim() || 'Compare candidate'}
    >
      <Card elevated className="compare-card">
        <header className="compare-card__header">
          <div className="compare-card__badges">
            {isVaultBacked ? (
              <Badge tone="success">Vault-backed</Badge>
            ) : (
              <Badge tone="neutral">Draft</Badge>
            )}
            {linkCount > 0 ? (
              <Badge tone="who">
                <Link2 size={11} aria-hidden="true" />
                <span>
                  {linkCount} {linkCount === 1 ? 'link' : 'links'}
                </span>
              </Badge>
            ) : null}
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="compare-card__remove"
            onClick={() => dispatch({ type: 'REMOVE_COMPARE_CARD', id: card.id })}
          >
            <Trash2 size={14} aria-hidden="true" />
            <span>Remove</span>
          </Button>
        </header>

        <div className="compare-card__field">
          <label htmlFor={titleId} className="compare-card__label">
            Title
          </label>
          <input
            id={titleId}
            type="text"
            className="compare-input compare-input--title"
            value={card.title}
            placeholder="Name this candidate..."
            onChange={(event) =>
              dispatch({
                type: 'UPDATE_COMPARE_CARD',
                id: card.id,
                patch: { title: event.target.value },
              })
            }
          />
        </div>

        <div className="compare-card__rating-row">
          <span className="compare-card__label">Rating</span>
          <div className="compare-stars" role="group" aria-label="Rating">
            {STAR_VALUES.map((star) => {
              const filled = star <= card.rating;
              return (
                <button
                  key={star}
                  type="button"
                  className={`compare-star${filled ? ' compare-star--filled' : ''}`}
                  aria-label={`Rate ${star} ${star === 1 ? 'star' : 'stars'}`}
                  aria-pressed={card.rating === star}
                  onClick={() =>
                    dispatch({
                      type: 'UPDATE_COMPARE_CARD',
                      id: card.id,
                      patch: { rating: star },
                    })
                  }
                >
                  <Star
                    size={16}
                    fill={filled ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        </div>

        <div className="compare-card__chips-section">
          <div className="compare-card__chips-header">
            <span className="compare-card__label">Click a slice to remix</span>
          </div>
          <div className="compare-card__chips">
            {DIMENSION_KEYS.map((dim) => {
              const meta = DIMENSION_META[dim];
              const value = card.combo[dim];
              const isSelected = mashupSelections[dim]?.cardId === card.id;
              return (
                <button
                  key={dim}
                  type="button"
                  aria-pressed={isSelected}
                  aria-label={`${meta.label}: ${value}`}
                  className={`compare-chip compare-chip--${dim}${isSelected ? ' compare-chip--selected' : ''}`}
                  onClick={() => onToggleSlice(dim, card.id, value)}
                >
                  <span className="compare-chip__top">
                    <span className="compare-chip__dim">{meta.label}</span>
                    {isSelected ? (
                      <span className="compare-chip__picked">
                        <Check size={12} aria-hidden="true" />
                        <span>Picked</span>
                      </span>
                    ) : null}
                  </span>
                  <span className="compare-chip__text">{value}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="compare-card__field">
          <label htmlFor={notesId} className="compare-card__label">
            Notes
          </label>
          <textarea
            id={notesId}
            className="compare-textarea"
            rows={2}
            value={card.notes}
            placeholder="What works or needs tweaking?"
            onChange={(event) =>
              dispatch({
                type: 'UPDATE_COMPARE_CARD',
                id: card.id,
                patch: { notes: event.target.value },
              })
            }
          />
        </div>

        {renderCatalyst && showCatalyst ? (
          <div className="compare-card__catalyst">{renderCatalyst(card.combo)}</div>
        ) : null}

        <footer className="compare-card__actions">
          <div className="compare-card__sync-actions">
            {isVaultBacked ? (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() =>
                    dispatch({ type: 'SYNC_COMPARE_TO_VAULT', cardId: card.id, mode: 'update' })
                  }
                >
                  <Save size={14} aria-hidden="true" />
                  <span>Save Changes to Vault</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    dispatch({ type: 'SYNC_COMPARE_TO_VAULT', cardId: card.id, mode: 'copy' })
                  }
                >
                  <CopyPlus size={14} aria-hidden="true" />
                  <span>Save as Copy</span>
                </Button>
              </>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  dispatch({ type: 'SYNC_COMPARE_TO_VAULT', cardId: card.id, mode: 'update' })
                }
              >
                <BookmarkPlus size={14} aria-hidden="true" />
                <span>Save to Vault</span>
              </Button>
            )}
          </div>

          <div className="compare-card__utility-actions">
            <Button variant="secondary" size="sm" onClick={() => onOpenLinkModal(card.id)}>
              <Link2 size={14} aria-hidden="true" />
              <span>Link Ideas</span>
            </Button>
            {renderCatalyst ? (
              <Button
                variant="ghost"
                size="sm"
                aria-pressed={showCatalyst}
                onClick={() => setShowCatalyst((prev) => !prev)}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>Catalyst</span>
              </Button>
            ) : null}
          </div>
        </footer>
      </Card>
    </article>
  );
}
