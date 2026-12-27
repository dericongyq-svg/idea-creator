import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Check,
  Columns3,
  Copy,
  GitFork,
  Link2,
  Star,
  Trash2,
  Unlink,
} from 'lucide-react';
import { Badge, Button, Modal } from '../../components';
import { DIMENSION_KEYS, DIMENSION_META, useAppStore } from '../../core';
import type { SavedIdea, SpinCombo } from '../../core';
import {
  copyTextToClipboard,
  formatIdeaPrompt,
  formatShortTimestamp,
  parseTagsInput,
} from './vaultFilters';

export interface IdeaDetailModalProps {
  idea: SavedIdea | null;
  allIdeas: SavedIdea[];
  open: boolean;
  onClose: () => void;
  onSelectIdea: (ideaId: string) => void;
  renderCatalyst?: (combo: SpinCombo) => ReactNode;
}

interface LineageItem {
  id: string;
  title: string;
  liveIdea: SavedIdea | null;
}

export function IdeaDetailModal({
  idea,
  allIdeas,
  open,
  onClose,
  onSelectIdea,
  renderCatalyst,
}: IdeaDetailModalProps) {
  const { dispatch } = useAppStore();
  const titleId = useId();
  const notesId = useId();
  const tagsId = useId();
  const linkSelectId = useId();

  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [selectedLinkId, setSelectedLinkId] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const clearCopyTimer = () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  };

  useEffect(() => {
    clearCopyTimer();
    setConfirmDelete(false);
    setSelectedLinkId('');
    setCopied(false);
    setCopyError(null);

    if (idea) {
      setTitle(idea.title);
      setNotes(idea.notes);
      setTagsInput(idea.tags.join(', '));
    }
  }, [idea?.id, open]);

  useEffect(() => () => clearCopyTimer(), []);

  const ideasById = useMemo(() => {
    const map = new Map<string, SavedIdea>();
    for (const item of allIdeas) {
      map.set(item.id, item);
    }
    return map;
  }, [allIdeas]);

  const lineageItems = useMemo<LineageItem[]>(() => {
    if (!idea) return [];
    const snapshotById = new Map(idea.parentSnapshots.map((snap) => [snap.id, snap]));
    const orderedIds: string[] = [];
    const seen = new Set<string>();

    for (const id of idea.parentIds) {
      if (!seen.has(id)) {
        seen.add(id);
        orderedIds.push(id);
      }
    }
    for (const snap of idea.parentSnapshots) {
      if (!seen.has(snap.id)) {
        seen.add(snap.id);
        orderedIds.push(snap.id);
      }
    }

    return orderedIds.map((id) => {
      const liveIdea = ideasById.get(id) ?? null;
      const snapshotTitle = snapshotById.get(id)?.title?.trim();
      return {
        id,
        title: liveIdea ? liveIdea.title : snapshotTitle || 'Deleted idea',
        liveIdea,
      };
    });
  }, [idea, ideasById]);

  const liveLinkedIdeas = useMemo<SavedIdea[]>(() => {
    if (!idea) return [];
    const list: SavedIdea[] = [];
    for (const linkedId of idea.linkedIds) {
      const found = ideasById.get(linkedId);
      if (found) {
        list.push(found);
      }
    }
    return list;
  }, [idea, ideasById]);

  const linkCandidates = useMemo<SavedIdea[]>(() => {
    if (!idea) return [];
    const alreadyLinked = new Set(idea.linkedIds);
    return allIdeas.filter(
      (candidate) => candidate.id !== idea.id && !alreadyLinked.has(candidate.id)
    );
  }, [allIdeas, idea]);

  if (!idea) {
    return null;
  }

  const handleTitleChange = (value: string) => {
    setTitle(value);
    dispatch({ type: 'UPDATE_IDEA', id: idea.id, patch: { title: value } });
  };

  const handleNotesChange = (value: string) => {
    setNotes(value);
    dispatch({ type: 'UPDATE_IDEA', id: idea.id, patch: { notes: value } });
  };

  const handleTagsChange = (value: string) => {
    setTagsInput(value);
    dispatch({
      type: 'UPDATE_IDEA',
      id: idea.id,
      patch: { tags: parseTagsInput(value) },
    });
  };

  const handleRating = (nextRating: number) => {
    dispatch({ type: 'UPDATE_IDEA', id: idea.id, patch: { rating: nextRating } });
  };

  const handleToggleStar = () => {
    dispatch({ type: 'UPDATE_IDEA', id: idea.id, patch: { starred: !idea.starred } });
  };

  const handleAddLink = () => {
    if (!selectedLinkId) return;
    dispatch({ type: 'LINK_IDEAS', ideaIdA: idea.id, ideaIdB: selectedLinkId });
    setSelectedLinkId('');
  };

  const handleUnlink = (targetId: string) => {
    dispatch({ type: 'UNLINK_IDEAS', ideaIdA: idea.id, ideaIdB: targetId });
  };

  const handleCompare = () => {
    dispatch({
      type: 'ADD_TO_COMPARE',
      card: {
        sourceIdeaId: idea.id,
        combo: idea.combo,
        title: title.trim() || idea.title,
        notes,
        rating: idea.rating,
      },
    });
  };

  const handleDelete = () => {
    dispatch({ type: 'DELETE_IDEA', id: idea.id });
    onClose();
  };

  const handleCopyPrompt = async () => {
    clearCopyTimer();
    setCopyError(null);
    const ok = await copyTextToClipboard(
      formatIdeaPrompt({
        title: title.trim() || idea.title,
        combo: idea.combo,
        notes,
        catalystPrompt: idea.catalystPrompt,
      })
    );
    if (ok) {
      setCopied(true);
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } else {
      setCopied(false);
      setCopyError('Could not copy automatically. Please copy the details manually.');
      dispatch({
        type: 'SHOW_NOTICE',
        tone: 'warning',
        message: 'Clipboard access was blocked. Copy the prompt manually.',
      });
    }
  };

  const modalFooter = (
    <div className="vault-detail__footer">
      <div className="vault-detail__footer-left">
        {confirmDelete ? (
          <div className="vault-confirm-inline">
            <Button variant="danger" size="sm" onClick={handleDelete}>
              Confirm delete
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="vault-danger-ghost"
            onClick={() => setConfirmDelete(true)}
          >
            <Trash2 size={15} aria-hidden="true" />
            Delete
          </Button>
        )}
      </div>

      <div className="vault-detail__footer-right">
        <Button variant="secondary" size="sm" onClick={handleCompare}>
          <Columns3 size={15} aria-hidden="true" />
          Compare
        </Button>
        <Button variant="secondary" size="sm" onClick={handleCopyPrompt}>
          {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy prompt'}
        </Button>
        <Button variant="primary" size="sm" onClick={onClose}>
          Done
        </Button>
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      title={title.trim() || 'Idea Details'}
      onClose={onClose}
      footer={modalFooter}
    >
      <div className="vault-detail">
        <div className="vault-detail__meta-bar">
          <div className="vault-detail__rating-group" role="group" aria-label="Idea rating">
            {[1, 2, 3, 4, 5].map((value) => {
              const filled = value <= idea.rating;
              return (
                <button
                  key={value}
                  type="button"
                  className={`vault-star-btn ${filled ? 'vault-star-btn--filled' : ''}`}
                  onClick={() => handleRating(value)}
                  aria-label={`Rate ${value} out of 5`}
                  aria-pressed={idea.rating === value}
                >
                  <Star
                    size={18}
                    fill={filled ? 'currentColor' : 'none'}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
            <span className="vault-detail__rating-text">{idea.rating}/5</span>
          </div>

          <Button
            variant={idea.starred ? 'secondary' : 'ghost'}
            size="sm"
            onClick={handleToggleStar}
            aria-label={idea.starred ? 'Unstar idea' : 'Star idea'}
            aria-pressed={idea.starred}
            className={idea.starred ? 'vault-star-toggle--active' : ''}
          >
            <Star
              size={15}
              fill={idea.starred ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            {idea.starred ? 'Starred' : 'Star'}
          </Button>
        </div>

        {copyError ? (
          <p className="vault-inline-error" role="alert">
            {copyError}
          </p>
        ) : null}

        <div className="vault-field">
          <label htmlFor={titleId} className="vault-label">
            Title
          </label>
          <input
            id={titleId}
            type="text"
            className="vault-input vault-input--title"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Give this idea a memorable title"
          />
        </div>

        <div className="vault-detail__combo" aria-label="Spin combo dimensions">
          {DIMENSION_KEYS.map((key) => (
            <div key={key} className="vault-combo-item">
              <Badge tone={key}>{DIMENSION_META[key].label}</Badge>
              <span className="vault-combo-item__value">{idea.combo[key]}</span>
            </div>
          ))}
        </div>

        {lineageItems.length > 0 ? (
          <section className="vault-detail__section" aria-label="Remix lineage">
            <h3 className="vault-section-heading">
              <GitFork size={14} aria-hidden="true" />
              Lineage
            </h3>
            <p className="vault-lineage-line">
              <span>Remixed from </span>
              {lineageItems.map((entry, idx) => (
                <span key={entry.id} className="vault-lineage-entry">
                  {idx > 0 ? ', ' : null}
                  {entry.liveIdea ? (
                    <button
                      type="button"
                      className="vault-inline-link"
                      onClick={() => onSelectIdea(entry.liveIdea!.id)}
                    >
                      {entry.title}
                    </button>
                  ) : (
                    <span className="vault-lineage-snapshot">
                      {entry.title} <Badge tone="neutral">Deleted</Badge>
                    </span>
                  )}
                </span>
              ))}
            </p>
          </section>
        ) : null}

        {idea.catalystPrompt?.trim() ? (
          <section className="vault-detail__section">
            <h3 className="vault-section-heading">Saved catalyst</h3>
            <blockquote className="vault-catalyst-quote">{idea.catalystPrompt}</blockquote>
          </section>
        ) : null}

        {renderCatalyst ? (
          <section className="vault-detail__section">
            <h3 className="vault-section-heading">Catalyst preview</h3>
            <div className="vault-detail__catalyst">{renderCatalyst(idea.combo)}</div>
          </section>
        ) : null}

        <div className="vault-field">
          <label htmlFor={notesId} className="vault-label">
            Notes
          </label>
          <textarea
            id={notesId}
            className="vault-textarea"
            rows={4}
            value={notes}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder="Sketch mechanics, next steps, or open questions..."
          />
        </div>

        <div className="vault-field">
          <label htmlFor={tagsId} className="vault-label">
            Tags (comma-separated)
          </label>
          <input
            id={tagsId}
            type="text"
            className="vault-input"
            value={tagsInput}
            onChange={(e) => handleTagsChange(e.target.value)}
            placeholder="e.g. web, weekend, playful"
          />
        </div>

        <section className="vault-detail__section" aria-label="Linked ideas">
          <h3 className="vault-section-heading">
            <Link2 size={14} aria-hidden="true" />
            Linked ideas ({liveLinkedIdeas.length})
          </h3>

          {liveLinkedIdeas.length > 0 ? (
            <ul className="vault-linked-list">
              {liveLinkedIdeas.map((linked) => (
                <li key={linked.id} className="vault-linked-item">
                  <button
                    type="button"
                    className="vault-inline-link vault-linked-item__title"
                    onClick={() => onSelectIdea(linked.id)}
                  >
                    {linked.title}
                  </button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleUnlink(linked.id)}
                    aria-label={`Unlink ${linked.title}`}
                  >
                    <Unlink size={14} aria-hidden="true" />
                    Unlink
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vault-muted-note">No linked ideas yet.</p>
          )}

          {linkCandidates.length > 0 ? (
            <div className="vault-link-picker">
              <label htmlFor={linkSelectId} className="sr-only">
                Link another idea
              </label>
              <select
                id={linkSelectId}
                className="vault-select"
                value={selectedLinkId}
                onChange={(e) => setSelectedLinkId(e.target.value)}
              >
                <option value="">Choose an idea to link...</option>
                {linkCandidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.title}
                  </option>
                ))}
              </select>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleAddLink}
                disabled={!selectedLinkId}
              >
                <Link2 size={14} aria-hidden="true" />
                Link idea
              </Button>
            </div>
          ) : (
            <p className="vault-muted-note">No other ideas available to link.</p>
          )}
        </section>

        <p className="vault-detail__timestamps">
          Created {formatShortTimestamp(idea.createdAt)} · Updated{' '}
          {formatShortTimestamp(idea.updatedAt)}
        </p>
      </div>
    </Modal>
  );
}
