import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  AlertTriangle,
  Columns3,
  Dices,
  Layers,
  Trash2,
} from 'lucide-react';
import { Badge, Button, EmptyState } from '../../components';
import {
  COMPARE_MAX_CARDS,
  DIMENSION_KEYS,
  DIMENSION_META,
  getActiveSlices,
  spinComboFromPools,
  useAppStore,
} from '../../core';
import type { CompareCard, DimensionKey, SavedIdea, SpinCombo } from '../../core';
import { CompareCardItem } from './CompareCardItem';
import { LinkIdeasModal } from './LinkIdeasModal';
import { MashupComposer } from './MashupComposer';
import { buildMashupDraft, deriveMashupTitle } from './mashupUtils';
import type { MashupSelections } from './mashupUtils';
import './compare.css';

export interface CompareBoardProps {
  renderCatalyst?: (combo: SpinCombo) => ReactNode;
}

const UNLOCKED_ALL: Record<DimensionKey, boolean> = {
  who: false,
  doingWhat: false,
  where: false,
  forWhat: false,
};

export function CompareBoard({ renderCatalyst }: CompareBoardProps) {
  const { state, dispatch } = useAppStore();
  const [mashupSelections, setMashupSelections] = useState<MashupSelections>({});
  const [linkingCardId, setLinkingCardId] = useState<string | null>(null);
  const [emptyPoolDims, setEmptyPoolDims] = useState<DimensionKey[]>([]);
  const [confirmingClear, setConfirmingClear] = useState(false);

  const cardCount = state.compareCards.length;
  const isFull = cardCount >= COMPARE_MAX_CARDS;

  const cardsById = useMemo(() => {
    const map = new Map<string, CompareCard>();
    for (const card of state.compareCards) {
      map.set(card.id, card);
    }
    return map;
  }, [state.compareCards]);

  const savedIdeasById = useMemo(() => {
    const map = new Map<string, SavedIdea>();
    for (const idea of state.savedIdeas) {
      map.set(idea.id, idea);
    }
    return map;
  }, [state.savedIdeas]);

  // Filter out stale selections immediately if a card is removed or board is cleared
  const activeSelections = useMemo(() => {
    const pruned: MashupSelections = {};
    for (const dim of DIMENSION_KEYS) {
      const entry = mashupSelections[dim];
      if (entry && cardsById.has(entry.cardId)) {
        pruned[dim] = entry;
      }
    }
    return pruned;
  }, [mashupSelections, cardsById]);

  useEffect(() => {
    const hasStale = DIMENSION_KEYS.some((dim) => {
      const entry = mashupSelections[dim];
      return Boolean(entry && !cardsById.has(entry.cardId));
    });
    if (hasStale) {
      setMashupSelections(activeSelections);
    }
  }, [mashupSelections, activeSelections, cardsById]);

  useEffect(() => {
    if (cardCount === 0 && confirmingClear) {
      setConfirmingClear(false);
    }
  }, [cardCount, confirmingClear]);

  // Automatically clear the empty-pool recovery alert if active slices are restored
  const activeEmptyPoolDims = useMemo(
    () =>
      emptyPoolDims.filter(
        (dim) => getActiveSlices(state.slices, state.packs, dim).length === 0
      ),
    [emptyPoolDims, state.slices, state.packs]
  );

  const draft = useMemo(() => buildMashupDraft(activeSelections), [activeSelections]);

  const linkingCard = linkingCardId ? cardsById.get(linkingCardId) ?? null : null;

  const handleSpinCandidate = () => {
    if (isFull) return;

    const result = spinComboFromPools(
      state.slices,
      state.packs,
      UNLOCKED_ALL,
      null,
      state.recentByDim
    );

    if (!result.ok) {
      setEmptyPoolDims(result.emptyDimensions);
      const labels = result.emptyDimensions.map((dim) => DIMENSION_META[dim].label).join(', ');
      dispatch({
        type: 'SHOW_NOTICE',
        tone: 'warning',
        message: `Cannot spin a new candidate — no active slices in: ${labels}. Enable a pack or add slices in Pools Studio.`,
      });
      return;
    }

    setEmptyPoolDims([]);
    dispatch({
      type: 'ADD_TO_COMPARE',
      card: {
        combo: result.combo,
        title: deriveMashupTitle(result.combo),
      },
    });
  };

  const handleToggleSlice = (dimension: DimensionKey, cardId: string, text: string) => {
    setMashupSelections((prev) => {
      const existing = prev[dimension];
      if (existing && existing.cardId === cardId) {
        const next = { ...prev };
        delete next[dimension];
        return next;
      }
      return {
        ...prev,
        [dimension]: { cardId, text },
      };
    });
  };

  const handleClearSlot = (dimension: DimensionKey) => {
    setMashupSelections((prev) => {
      const next = { ...prev };
      delete next[dimension];
      return next;
    });
  };

  const handleClearBoard = () => {
    dispatch({ type: 'CLEAR_COMPARE' });
    setMashupSelections({});
    setLinkingCardId(null);
    setConfirmingClear(false);
  };

  return (
    <div className="compare-board">
      <header className="compare-header">
        <div className="compare-header__copy">
          <h1 className="compare-title">Compare &amp; Mashup Board</h1>
          <p className="compare-subtitle">
            Rate and refine up to {COMPARE_MAX_CARDS} candidates side by side, click any slice to
            compose a hybrid mashup, or link related ideas back to your Vault.
          </p>
        </div>

        <div className="compare-header__actions">
          <Badge tone={isFull ? 'warning' : 'neutral'} aria-label="Compare board capacity">
            {cardCount} / {COMPARE_MAX_CARDS} slots{isFull ? ' (Full)' : ''}
          </Badge>

          {cardCount > 0 ? (
            <>
              <Button
                variant="primary"
                size="sm"
                disabled={isFull}
                onClick={handleSpinCandidate}
              >
                <Dices size={15} aria-hidden="true" />
                <span>Spin New Candidate</span>
              </Button>

              {confirmingClear ? (
                <div className="compare-clear-confirm">
                  <Button variant="danger" size="sm" onClick={handleClearBoard}>
                    Confirm Clear
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmingClear(false)}
                  >
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setConfirmingClear(true)}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  <span>Clear Board</span>
                </Button>
              )}
            </>
          ) : null}
        </div>
      </header>

      {activeEmptyPoolDims.length > 0 ? (
        <div className="compare-alert" role="alert">
          <span className="compare-alert__icon" aria-hidden="true">
            <AlertTriangle size={18} />
          </span>
          <div className="compare-alert__body">
            <p className="compare-alert__title">Empty slice pool</p>
            <p className="compare-alert__text">
              Add or enable slices for{' '}
              <strong>
                {activeEmptyPoolDims.map((dim) => DIMENSION_META[dim].label).join(', ')}
              </strong>{' '}
              before spinning a new candidate.
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => dispatch({ type: 'SET_TAB', tab: 'pools' })}
          >
            <Layers size={14} aria-hidden="true" />
            <span>Open Pools Studio</span>
          </Button>
        </div>
      ) : null}

      {cardCount === 0 ? (
        <EmptyState
          icon={<Columns3 size={24} aria-hidden="true" />}
          title="No candidates on the board yet"
          description={`Spin a fresh candidate right here, or send ideas from the Spin Stage and Sprint Mode to compare up to ${COMPARE_MAX_CARDS} concepts side by side.`}
          action={
            <div className="compare-empty-actions">
              <Button
                variant="primary"
                size="md"
                disabled={isFull}
                onClick={handleSpinCandidate}
              >
                <Dices size={16} aria-hidden="true" />
                <span>Spin New Candidate</span>
              </Button>
              <Button
                variant="secondary"
                size="md"
                onClick={() => dispatch({ type: 'SET_TAB', tab: 'spin' })}
              >
                Open Spin Stage
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="compare-grid">
            {state.compareCards.map((card) => (
              <CompareCardItem
                key={card.id}
                card={card}
                vaultIdea={
                  card.sourceIdeaId ? savedIdeasById.get(card.sourceIdeaId) : undefined
                }
                mashupSelections={activeSelections}
                onToggleSlice={handleToggleSlice}
                onOpenLinkModal={(cardId) => setLinkingCardId(cardId)}
                renderCatalyst={renderCatalyst}
              />
            ))}
          </div>

          <MashupComposer
            selections={activeSelections}
            draft={draft}
            cardsById={cardsById}
            onClearSlot={handleClearSlot}
            onClearAll={() => setMashupSelections({})}
            onSaved={() => setMashupSelections({})}
            renderCatalyst={renderCatalyst}
          />
        </>
      )}

      <LinkIdeasModal
        sourceCard={linkingCard}
        onClose={() => setLinkingCardId(null)}
      />
    </div>
  );
}
