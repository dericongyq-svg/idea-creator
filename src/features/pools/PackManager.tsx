import { memo, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import {
  Check,
  Download,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Badge, Button, Card, Modal } from '../../components';
import { createId } from '../../core';
import type { IdeaPack, WheelSlice } from '../../core';
import {
  PACK_COLOR_PRESETS,
  parsePackImport,
  serializePackExport,
  slugifyFilename,
  triggerJsonDownload,
} from './poolUtils';

export interface PackManagerProps {
  packs: IdeaPack[];
  slices: WheelSlice[];
  selectedPackId: string;
  onSelectPack: (packId: string) => void;
  onTogglePack: (packId: string) => void;
  onEnableAllPacks: () => void;
  onAddPack: (pack: { id: string; name: string; description: string; color: string }) => void;
  onRenamePack: (packId: string, name: string) => void;
  onDeletePack: (packId: string) => void;
  onImportPack: (pack: IdeaPack, slices: WheelSlice[]) => void;
  onExportNotice: (packName: string) => void;
}

export const PackManager = memo(function PackManager({
  packs,
  slices,
  selectedPackId,
  onSelectPack,
  onTogglePack,
  onEnableAllPacks,
  onAddPack,
  onRenamePack,
  onDeletePack,
  onImportPack,
  onExportNotice,
}: PackManagerProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newColor, setNewColor] = useState<string>(PACK_COLOR_PRESETS[0]);
  const [createError, setCreateError] = useState<string | null>(null);

  const [renamingPackId, setRenamingPackId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);

  const [packPendingDelete, setPackPendingDelete] = useState<IdeaPack | null>(null);

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const enabledCount = packs.filter((pack) => pack.enabled).length;
  const sliceCountByPack = new Map<string, number>();
  for (const slice of slices) {
    sliceCountByPack.set(slice.packId, (sliceCountByPack.get(slice.packId) ?? 0) + 1);
  }

  const handleCreateSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) {
      setCreateError('Give your pack a name first.');
      return;
    }
    const id = createId('pack');
    onAddPack({
      id,
      name: trimmedName,
      description: newDescription.trim(),
      color: newColor,
    });
    onSelectPack(id);
    setNewName('');
    setNewDescription('');
    setNewColor(PACK_COLOR_PRESETS[0]);
    setCreateError(null);
    setShowCreateForm(false);
  };

  const beginRename = (pack: IdeaPack) => {
    setRenamingPackId(pack.id);
    setRenameDraft(pack.name);
    setRenameError(null);
  };

  const cancelRename = () => {
    setRenamingPackId(null);
    setRenameDraft('');
    setRenameError(null);
  };

  const commitRename = (packId: string) => {
    const trimmed = renameDraft.trim();
    if (!trimmed) {
      setRenameError('Pack name cannot be empty.');
      return;
    }
    onRenamePack(packId, trimmed);
    cancelRename();
  };

  const handleExport = (pack: IdeaPack) => {
    const json = serializePackExport(pack, slices);
    triggerJsonDownload(slugifyFilename(pack.name), json);
    onExportNotice(pack.name);
  };

  const closeImportModal = () => {
    setImportOpen(false);
    setImportText('');
    setImportError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleFileUpload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      setImportText(content);
      setImportError(null);
    } catch {
      setImportError('Could not read the selected file.');
    }
  };

  const handleImportSubmit = () => {
    const parsed = parsePackImport(importText);
    if (!parsed.ok) {
      setImportError(parsed.error);
      return;
    }

    const packId = createId('pack');
    const newPack: IdeaPack = {
      id: packId,
      name: parsed.pack.name,
      description: parsed.pack.description,
      color: parsed.pack.color,
      enabled: true,
      isCustom: true,
    };
    const newSlices: WheelSlice[] = parsed.slices.map((slice) => ({
      id: createId('slice'),
      dimension: slice.dimension,
      text: slice.text,
      packId,
      enabled: true,
      isCustom: true,
    }));

    onImportPack(newPack, newSlices);
    onSelectPack(packId);
    closeImportModal();
  };

  const pendingDeleteCount = packPendingDelete
    ? (sliceCountByPack.get(packPendingDelete.id) ?? 0)
    : 0;

  return (
    <Card className="pools-packs-panel">
      <div className="pools-panel-header">
        <div className="pools-panel-header__title">
          <h2>Idea Packs</h2>
          <Badge tone={enabledCount === 0 ? 'warning' : 'neutral'}>
            {enabledCount} / {packs.length} on
          </Badge>
        </div>
        <p className="pools-subtle">
          Toggle packs on or off, or select a pack to add slices to it.
        </p>
      </div>

      <div className="pools-pack-toolbar">
        <Button
          variant="primary"
          size="sm"
          onClick={() => {
            setShowCreateForm((prev) => !prev);
            setCreateError(null);
          }}
        >
          <Plus size={14} aria-hidden="true" />
          New Pack
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={onEnableAllPacks}
          disabled={enabledCount === packs.length}
        >
          <Sparkles size={14} aria-hidden="true" />
          Enable All
        </Button>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setImportOpen(true);
            setImportError(null);
          }}
        >
          <Upload size={14} aria-hidden="true" />
          Import Pack JSON
        </Button>
      </div>

      {showCreateForm ? (
        <form className="pools-create-pack" onSubmit={handleCreateSubmit} noValidate>
          <div className="pools-field">
            <label htmlFor="new-pack-name" className="pools-label">
              Pack name
            </label>
            <input
              id="new-pack-name"
              type="text"
              className="pools-input"
              value={newName}
              onChange={(event) => {
                setNewName(event.target.value);
                if (createError) setCreateError(null);
              }}
              placeholder="e.g. Coastal Mystery"
              autoFocus
            />
          </div>

          <div className="pools-field">
            <label htmlFor="new-pack-desc" className="pools-label">
              Description
            </label>
            <input
              id="new-pack-desc"
              type="text"
              className="pools-input"
              value={newDescription}
              onChange={(event) => setNewDescription(event.target.value)}
              placeholder="Short theme or vibe"
            />
          </div>

          <div className="pools-field">
            <span className="pools-label">Pack color</span>
            <div className="pools-color-swatches" role="radiogroup" aria-label="Pack color">
              {PACK_COLOR_PRESETS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  role="radio"
                  aria-checked={newColor === hex}
                  aria-label={`Color ${hex}`}
                  className={`pools-swatch${newColor === hex ? ' pools-swatch--selected' : ''}`}
                  style={{ backgroundColor: hex }}
                  onClick={() => setNewColor(hex)}
                />
              ))}
            </div>
          </div>

          {createError ? (
            <p className="pools-error" role="alert">
              {createError}
            </p>
          ) : null}

          <div className="pools-form-actions">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setShowCreateForm(false);
                setCreateError(null);
              }}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" type="submit">
              Create Pack
            </Button>
          </div>
        </form>
      ) : null}

      <ul className="pools-pack-list">
        {packs.map((pack) => {
          const isSelected = pack.id === selectedPackId;
          const isRenaming = renamingPackId === pack.id;
          const count = sliceCountByPack.get(pack.id) ?? 0;

          return (
            <li
              key={pack.id}
              className={[
                'pools-pack-card',
                isSelected ? 'pools-pack-card--selected' : '',
                pack.enabled ? '' : 'pools-pack-card--disabled',
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {isRenaming ? (
                <div className="pools-pack-rename">
                  <input
                    type="text"
                    className="pools-input"
                    value={renameDraft}
                    autoFocus
                    aria-label="Rename pack"
                    onChange={(event) => {
                      setRenameDraft(event.target.value);
                      if (renameError) setRenameError(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault();
                        commitRename(pack.id);
                      } else if (event.key === 'Escape') {
                        event.preventDefault();
                        cancelRename();
                      }
                    }}
                  />
                  <div className="pools-pack-rename__actions">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => commitRename(pack.id)}
                      aria-label="Save pack name"
                    >
                      <Check size={14} aria-hidden="true" />
                      Save
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={cancelRename}
                      aria-label="Cancel rename"
                    >
                      <X size={14} aria-hidden="true" />
                    </Button>
                  </div>
                  {renameError ? (
                    <p className="pools-error" role="alert">
                      {renameError}
                    </p>
                  ) : null}
                </div>
              ) : (
                <>
                  <div className="pools-pack-card__top">
                    <label className="pools-pack-toggle">
                      <input
                        type="checkbox"
                        className="pools-checkbox"
                        checked={pack.enabled}
                        onChange={() => onTogglePack(pack.id)}
                        aria-label={`Toggle ${pack.name}`}
                      />
                    </label>
                    <button
                      type="button"
                      className="pools-pack-select"
                      onClick={() => onSelectPack(pack.id)}
                      aria-pressed={isSelected}
                    >
                      <span
                        className="pools-color-dot pools-color-dot--lg"
                        style={{ backgroundColor: pack.color }}
                        aria-hidden="true"
                      />
                      <span className="pools-pack-select__copy">
                        <span className="pools-pack-select__name">{pack.name}</span>
                        {pack.description ? (
                          <span className="pools-pack-select__desc">{pack.description}</span>
                        ) : null}
                      </span>
                    </button>
                  </div>

                  <div className="pools-pack-card__bottom">
                    <div className="pools-pack-badges">
                      <Badge tone={pack.isCustom ? 'who' : 'neutral'}>
                        {pack.isCustom ? 'Custom' : 'Built-in'}
                      </Badge>
                      <span className="pools-subtle">
                        {count} {count === 1 ? 'slice' : 'slices'}
                      </span>
                    </div>

                    <div className="pools-pack-actions">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="pools-icon-btn"
                        onClick={() => handleExport(pack)}
                        aria-label={`Export ${pack.name} JSON`}
                        title="Export pack JSON"
                      >
                        <Download size={14} aria-hidden="true" />
                      </Button>

                      {pack.isCustom ? (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="pools-icon-btn"
                            onClick={() => beginRename(pack)}
                            aria-label={`Rename ${pack.name}`}
                            title="Rename pack"
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="pools-icon-btn pools-icon-btn--danger"
                            onClick={() => setPackPendingDelete(pack)}
                            aria-label={`Delete ${pack.name}`}
                            title="Delete pack"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>

      <Modal
        open={importOpen}
        onClose={closeImportModal}
        title="Import Pack JSON"
        footer={
          <>
            <Button variant="secondary" onClick={closeImportModal}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleImportSubmit}>
              Import Pack
            </Button>
          </>
        }
      >
        <div className="pools-modal-stack">
          <p className="pools-muted">
            Upload a pack <code>.json</code> file or paste exported pack JSON below. Imported packs
            are added as custom packs without changing your existing pools.
          </p>

          <div className="pools-field">
            <label htmlFor="import-pack-file" className="pools-label">
              Upload JSON file
            </label>
            <input
              ref={fileInputRef}
              id="import-pack-file"
              type="file"
              accept=".json,application/json"
              className="pools-file-input"
              onChange={handleFileUpload}
            />
          </div>

          <div className="pools-field">
            <label htmlFor="import-pack-json" className="pools-label">
              Pack JSON
            </label>
            <textarea
              id="import-pack-json"
              className="pools-textarea pools-textarea--code"
              rows={8}
              value={importText}
              onChange={(event) => {
                setImportText(event.target.value);
                if (importError) setImportError(null);
              }}
              placeholder='{"format": "idea-creator-pack", "version": 1, "pack": { ... }, "slices": [ ... ]}'
            />
          </div>

          {importError ? (
            <p className="pools-error" role="alert">
              {importError}
            </p>
          ) : null}
        </div>
      </Modal>

      <Modal
        open={packPendingDelete !== null}
        onClose={() => setPackPendingDelete(null)}
        title="Delete Custom Pack?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setPackPendingDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (packPendingDelete) {
                  onDeletePack(packPendingDelete.id);
                }
                setPackPendingDelete(null);
              }}
            >
              Delete Pack
            </Button>
          </>
        }
      >
        <p className="pools-muted">
          Delete <strong>{packPendingDelete?.name}</strong> and its{' '}
          <strong>
            {pendingDeleteCount} {pendingDeleteCount === 1 ? 'slice' : 'slices'}
          </strong>
          ? Saved ideas in your Vault will not be affected.
        </p>
      </Modal>
    </Card>
  );
});
