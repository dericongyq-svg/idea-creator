import { memo, useState } from 'react';
import { Check, Layers, Pencil, Trash2, X } from 'lucide-react';
import { Badge, Button, EmptyState } from '../../components';
import type { DimensionKey, IdeaPack, WheelSlice } from '../../core';

export interface SliceListProps {
  dimension: DimensionKey;
  slices: WheelSlice[];
  packsById: Map<string, IdeaPack>;
  isFiltered: boolean;
  onClearFilter: () => void;
  onToggleSlice: (sliceId: string) => void;
  onUpdateSlice: (sliceId: string, text: string) => void;
  onDeleteSlice: (sliceId: string) => void;
}

export const SliceList = memo(function SliceList({
  dimension,
  slices,
  packsById,
  isFiltered,
  onClearFilter,
  onToggleSlice,
  onUpdateSlice,
  onDeleteSlice,
}: SliceListProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftText, setDraftText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const startEditing = (slice: WheelSlice) => {
    setEditingId(slice.id);
    setDraftText(slice.text);
    setEditError(null);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setDraftText('');
    setEditError(null);
  };

  const commitEditing = (sliceId: string) => {
    const trimmed = draftText.trim();
    if (!trimmed) {
      setEditError('Slice text cannot be empty.');
      return;
    }
    onUpdateSlice(sliceId, trimmed);
    setEditingId(null);
    setDraftText('');
    setEditError(null);
  };

  if (slices.length === 0) {
    return (
      <EmptyState
        icon={<Layers size={22} aria-hidden="true" />}
        title={isFiltered ? 'No matching slices' : 'No slices in this view yet'}
        description={
          isFiltered
            ? 'Try a different search phrase or switch back to all packs.'
            : 'Add a single slice above or use Bulk Paste to seed this dimension.'
        }
        action={
          isFiltered ? (
            <Button variant="secondary" size="sm" onClick={onClearFilter}>
              Clear filters
            </Button>
          ) : undefined
        }
      />
    );
  }

  return (
    <ul className="pools-slice-list" data-dimension={dimension}>
      {slices.map((slice) => {
        const pack = packsById.get(slice.packId);
        const packEnabled = pack?.enabled ?? false;
        const isActive = slice.enabled && packEnabled;
        const isEditing = editingId === slice.id;

        return (
          <li
            key={slice.id}
            className={`pools-slice-row${isActive ? '' : ' pools-slice-row--inactive'}`}
          >
            {isEditing ? (
              <div className="pools-slice-edit">
                <div className="pools-slice-edit__controls">
                  <input
                    type="text"
                    className="pools-input pools-slice-edit__input"
                    value={draftText}
                    autoFocus
                    aria-label="Edit slice text"
                    onChange={(event) => {
                      setDraftText(event.target.value);
                      if (editError) setEditError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        commitEditing(slice.id);
                      } else if (event.key === 'Escape') {
                        event.preventDefault();
                        cancelEditing();
                      }
                    }}
                  />
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => commitEditing(slice.id)}
                    aria-label="Save slice edit"
                  >
                    <Check size={14} aria-hidden="true" />
                    Save
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={cancelEditing}
                    aria-label="Cancel slice edit"
                  >
                    <X size={14} aria-hidden="true" />
                  </Button>
                </div>
                {editError ? (
                  <p className="pools-error" role="alert">
                    {editError}
                  </p>
                ) : null}
              </div>
            ) : (
              <>
                <div className="pools-slice-row__main">
                  <input
                    type="checkbox"
                    className="pools-checkbox"
                    checked={slice.enabled}
                    onChange={() => onToggleSlice(slice.id)}
                    aria-label={`Toggle ${slice.text}`}
                  />
                  <span className="pools-slice-row__text">{slice.text}</span>
                </div>

                <div className="pools-slice-row__meta">
                  {pack ? (
                    <span
                      className={`pools-pack-chip${packEnabled ? '' : ' pools-pack-chip--off'}`}
                      title={packEnabled ? pack.name : `${pack.name} (pack disabled)`}
                    >
                      <span
                        className="pools-color-dot"
                        style={{ backgroundColor: pack.color }}
                        aria-hidden="true"
                      />
                      <span>{pack.name}</span>
                      {!packEnabled ? <span className="pools-pack-chip__state">off</span> : null}
                    </span>
                  ) : null}

                  {slice.isCustom ? <Badge tone="neutral">Custom</Badge> : null}

                  <div className="pools-slice-row__actions">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="pools-icon-btn"
                      onClick={() => startEditing(slice)}
                      aria-label={`Edit ${slice.text}`}
                      title="Edit slice"
                    >
                      <Pencil size={14} aria-hidden="true" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="pools-icon-btn pools-icon-btn--danger"
                      onClick={() => onDeleteSlice(slice.id)}
                      aria-label={`Delete ${slice.text}`}
                      title="Delete slice"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </li>
        );
      })}
    </ul>
  );
});
