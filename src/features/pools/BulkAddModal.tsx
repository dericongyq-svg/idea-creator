import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Modal } from '../../components';
import { DIMENSION_META } from '../../core';
import type { DimensionKey } from '../../core';
import { parseBulkLines } from './poolUtils';

export interface BulkAddModalProps {
  open: boolean;
  onClose: () => void;
  dimension: DimensionKey;
  packName: string;
  existingTexts: string[];
  onAdd: (texts: string[]) => void;
}

const PLACEHOLDER_BY_DIMENSION: Record<DimensionKey, string> = {
  who: 'A sleepless archivist\nTwo rival pastry chefs\nA retired lighthouse keeper',
  doingWhat: 'rewriting an old map\nrunning a midnight swap meet\nbuilding a tin-can radio',
  where: 'inside a flooded conservatory\non a night ferry\nabove a busy laundromat',
  forWhat: 'to settle a decades-old rumor\nto save a dying festival\nto win one quiet hour',
};

export function BulkAddModal({
  open,
  onClose,
  dimension,
  packName,
  existingTexts,
  onAdd,
}: BulkAddModalProps) {
  const [raw, setRaw] = useState('');

  useEffect(() => {
    if (!open) {
      setRaw('');
    }
  }, [open]);

  const meta = DIMENSION_META[dimension];

  const { parsed, skippedCount } = useMemo(() => {
    const nonEmptyCount = raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean).length;
    const unique = parseBulkLines(raw, existingTexts);
    return {
      parsed: unique,
      skippedCount: Math.max(0, nonEmptyCount - unique.length),
    };
  }, [raw, existingTexts]);

  const handleSubmit = () => {
    if (parsed.length === 0) return;
    onAdd(parsed);
    setRaw('');
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Bulk Add ${meta.label} Slices`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" disabled={parsed.length === 0} onClick={handleSubmit}>
            {parsed.length === 1 ? 'Add 1 Slice' : `Add ${parsed.length} Slices`}
          </Button>
        </>
      }
    >
      <div className="pools-modal-stack">
        <p className="pools-muted">
          Adding to <strong>{packName}</strong> ({meta.label}). Paste one slice per line. Blank
          lines and case-insensitive duplicates are removed automatically.
        </p>

        <div className="pools-field">
          <label htmlFor="bulk-slices-input" className="pools-label">
            Paste slices one per line
          </label>
          <textarea
            id="bulk-slices-input"
            className="pools-textarea"
            rows={7}
            value={raw}
            onChange={(event) => setRaw(event.target.value)}
            placeholder={PLACEHOLDER_BY_DIMENSION[dimension]}
          />
        </div>

        <div className="pools-bulk-summary" aria-live="polite">
          <Badge tone={parsed.length > 0 ? dimension : 'neutral'}>
            {parsed.length === 1 ? '1 new slice ready' : `${parsed.length} new slices ready`}
          </Badge>
          {skippedCount > 0 ? (
            <span className="pools-subtle">
              {skippedCount} duplicate {skippedCount === 1 ? 'line' : 'lines'} skipped
            </span>
          ) : null}
        </div>
      </div>
    </Modal>
  );
}
