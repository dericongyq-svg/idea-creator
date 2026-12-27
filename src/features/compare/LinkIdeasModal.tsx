import { Check, Link2 } from 'lucide-react';
import { Badge, Button, Modal } from '../../components';
import { useAppStore } from '../../core';
import type { CompareCard } from '../../core';

export interface LinkIdeasModalProps {
  sourceCard: CompareCard | null;
  onClose: () => void;
}

export function LinkIdeasModal({ sourceCard, onClose }: LinkIdeasModalProps) {
  const { state, dispatch } = useAppStore();

  const sourceVaultIdea = sourceCard?.sourceIdeaId
    ? state.savedIdeas.find((idea) => idea.id === sourceCard.sourceIdeaId)
    : undefined;

  const otherCompareCards = sourceCard
    ? state.compareCards.filter(
        (card) =>
          card.id !== sourceCard.id &&
          !(sourceVaultIdea && card.sourceIdeaId === sourceVaultIdea.id)
      )
    : [];

  const vaultTargets = sourceCard
    ? state.savedIdeas.filter((idea) => !(sourceVaultIdea && idea.id === sourceVaultIdea.id))
    : [];

  const handleLink = (targetKind: 'compare' | 'vault', targetId: string) => {
    if (!sourceCard) return;
    dispatch({
      type: 'LINK_COMPARE_OR_VAULT_IDEAS',
      a: { kind: 'compare', id: sourceCard.id },
      b: { kind: targetKind, id: targetId },
    });
    onClose();
  };

  const hasTargets = otherCompareCards.length > 0 || vaultTargets.length > 0;

  return (
    <Modal
      open={Boolean(sourceCard)}
      title={`Link ideas with "${sourceCard?.title.trim() || 'Untitled card'}"`}
      onClose={onClose}
      footer={
        <Button variant="secondary" size="sm" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="link-modal">
        <p className="link-modal__intro">
          Connect related concepts bidirectionally. Any unsaved Compare card is automatically saved
          to your Vault so both ideas stay symmetrically linked.
        </p>

        {!hasTargets ? (
          <div className="link-modal__empty">
            No other Compare cards or Vault ideas yet. Spin another candidate or save an idea to
            your Vault to create links.
          </div>
        ) : null}

        {otherCompareCards.length > 0 ? (
          <section className="link-modal__section" aria-label="Other Compare cards">
            <h3 className="link-modal__section-title">Compare Board</h3>
            <ul className="link-modal__list">
              {otherCompareCards.map((card) => {
                const targetVaultId =
                  card.sourceIdeaId && state.savedIdeas.some((idea) => idea.id === card.sourceIdeaId)
                    ? card.sourceIdeaId
                    : undefined;
                const isLinked = Boolean(
                  sourceVaultIdea &&
                    targetVaultId &&
                    sourceVaultIdea.linkedIds.includes(targetVaultId)
                );

                return (
                  <li
                    key={card.id}
                    className="link-modal__item"
                    data-testid={`link-target-compare-${card.id}`}
                  >
                    <div className="link-modal__item-body">
                      <div className="link-modal__item-header">
                        <span className="link-modal__item-title">
                          {card.title.trim() || 'Untitled card'}
                        </span>
                        <Badge tone={targetVaultId ? 'success' : 'neutral'}>
                          {targetVaultId ? 'Vault-backed' : 'Draft'}
                        </Badge>
                      </div>
                      <p className="link-modal__item-meta">
                        {card.combo.who} · {card.combo.doingWhat} · {card.combo.where}
                      </p>
                    </div>

                    <Button
                      variant={isLinked ? 'ghost' : 'secondary'}
                      size="sm"
                      disabled={isLinked}
                      onClick={() => handleLink('compare', card.id)}
                    >
                      {isLinked ? (
                        <>
                          <Check size={14} aria-hidden="true" />
                          <span>Linked</span>
                        </>
                      ) : (
                        <>
                          <Link2 size={14} aria-hidden="true" />
                          <span>Link</span>
                        </>
                      )}
                    </Button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {vaultTargets.length > 0 ? (
          <section className="link-modal__section" aria-label="Vault ideas">
            <h3 className="link-modal__section-title">Vault Ideas</h3>
            <ul className="link-modal__list">
              {vaultTargets.map((idea) => {
                const isLinked = Boolean(sourceVaultIdea?.linkedIds.includes(idea.id));
                return (
                  <li
                    key={idea.id}
                    className="link-modal__item"
                    data-testid={`link-target-vault-${idea.id}`}
                  >
                    <div className="link-modal__item-body">
                      <div className="link-modal__item-header">
                        <span className="link-modal__item-title">{idea.title}</span>
                        <Badge tone="who">Vault</Badge>
                      </div>
                      <p className="link-modal__item-meta">
                        {idea.combo.who} · {idea.combo.doingWhat} · {idea.combo.where}
                      </p>
                    </div>

                    <Button
                      variant={isLinked ? 'ghost' : 'secondary'}
                      size="sm"
                      disabled={isLinked}
                      onClick={() => handleLink('vault', idea.id)}
                    >
                      {isLinked ? (
                        <>
                          <Check size={14} aria-hidden="true" />
                          <span>Linked</span>
                        </>
                      ) : (
                        <>
                          <Link2 size={14} aria-hidden="true" />
                          <span>Link</span>
                        </>
                      )}
                    </Button>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </Modal>
  );
}
