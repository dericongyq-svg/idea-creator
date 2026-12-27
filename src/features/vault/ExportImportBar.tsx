import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Check, Copy, Download, FileText, Upload, X } from 'lucide-react';
import { Button, Card } from '../../components';
import {
  exportIdeasToMarkdown,
  parseBackupJson,
  serializeBackup,
  useAppStore,
} from '../../core';
import { copyTextToClipboard, downloadTextFile } from './vaultFilters';

export function ExportImportBar() {
  const { state, dispatch } = useAppStore();
  const textareaId = useId();
  const fileInputId = useId();
  const modeGroupName = useId();

  const [importOpen, setImportOpen] = useState(false);
  const [rawJson, setRawJson] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importError, setImportError] = useState<string | null>(null);
  const [copiedMd, setCopiedMd] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const clearCopyTimer = () => {
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  };

  useEffect(() => () => clearCopyTimer(), []);

  const handleExportMarkdown = () => {
    const markdown = exportIdeasToMarkdown(state.savedIdeas);
    const downloaded = downloadTextFile(
      'idea-vault.md',
      markdown,
      'text/markdown;charset=utf-8'
    );
    dispatch({
      type: 'SHOW_NOTICE',
      tone: downloaded ? 'success' : 'info',
      message: downloaded
        ? `Exported ${state.savedIdeas.length} idea${state.savedIdeas.length === 1 ? '' : 's'} to Markdown.`
        : 'Generated Markdown export (browser download unavailable in this environment).',
    });
  };

  const handleCopyMarkdown = async () => {
    clearCopyTimer();
    setCopyError(null);
    const markdown = exportIdeasToMarkdown(state.savedIdeas);
    const ok = await copyTextToClipboard(markdown);
    if (ok) {
      setCopiedMd(true);
      copyTimerRef.current = window.setTimeout(() => {
        setCopiedMd(false);
        copyTimerRef.current = null;
      }, 2000);
    } else {
      setCopiedMd(false);
      setCopyError('Could not copy Markdown to clipboard. Use Export Markdown instead.');
      dispatch({
        type: 'SHOW_NOTICE',
        tone: 'warning',
        message: 'Clipboard copy failed. Try Export Markdown to download a file.',
      });
    }
  };

  const handleExportJson = () => {
    const json = serializeBackup({
      version: 1,
      packs: state.packs,
      slices: state.slices,
      savedIdeas: state.savedIdeas,
      history: state.history,
      compareCards: state.compareCards,
      preferences: state.preferences,
    });
    const downloaded = downloadTextFile(
      'idea-creator-backup.json',
      json,
      'application/json;charset=utf-8'
    );
    dispatch({
      type: 'SHOW_NOTICE',
      tone: downloaded ? 'success' : 'info',
      message: downloaded
        ? 'Exported full JSON workspace backup.'
        : 'Generated JSON backup (browser download unavailable in this environment).',
    });
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRawJson(text);
      setImportError(null);
    } catch {
      setImportError('Could not read the selected file.');
    }
    event.target.value = '';
  };

  const handleImportSubmit = () => {
    const parsed = parseBackupJson(rawJson);
    if (!parsed.ok) {
      setImportError(parsed.error);
      return;
    }
    setImportError(null);
    dispatch({ type: 'IMPORT_BACKUP', data: parsed.data, mode: importMode });
    setRawJson('');
    setImportOpen(false);
  };

  return (
    <div className="vault-backup">
      <div className="vault-backup__actions">
        <Button variant="secondary" size="sm" onClick={handleExportMarkdown}>
          <FileText size={15} aria-hidden="true" />
          Export Markdown
        </Button>
        <Button variant="ghost" size="sm" onClick={handleCopyMarkdown}>
          {copiedMd ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
          {copiedMd ? 'Copied' : 'Copy Markdown'}
        </Button>
        <Button variant="secondary" size="sm" onClick={handleExportJson}>
          <Download size={15} aria-hidden="true" />
          Export JSON
        </Button>
        <Button
          variant={importOpen ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => {
            setImportOpen((prev) => !prev);
            setImportError(null);
          }}
          aria-expanded={importOpen}
        >
          <Upload size={15} aria-hidden="true" />
          Import JSON
        </Button>
      </div>

      {copyError ? (
        <p className="vault-inline-error" role="alert">
          {copyError}
        </p>
      ) : null}

      {importOpen ? (
        <Card className="vault-import-panel">
          <div className="vault-import-panel__header">
            <div>
              <h3 className="vault-import-panel__title">Import JSON Backup</h3>
              <p className="vault-muted-note">
                Upload a backup file or paste exported JSON below. Invalid backups will not modify your workspace.
              </p>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setImportOpen(false);
                setImportError(null);
              }}
              aria-label="Close import panel"
            >
              <X size={16} aria-hidden="true" />
            </Button>
          </div>

          <div className="vault-field">
            <label htmlFor={fileInputId} className="vault-label">
              Upload JSON file
            </label>
            <input
              id={fileInputId}
              type="file"
              accept=".json,application/json"
              className="vault-file-input"
              onChange={handleFileChange}
            />
          </div>

          <div className="vault-field">
            <label htmlFor={textareaId} className="vault-label">
              Backup JSON
            </label>
            <textarea
              id={textareaId}
              className="vault-textarea vault-textarea--mono"
              rows={5}
              value={rawJson}
              onChange={(e) => {
                setRawJson(e.target.value);
                if (importError) setImportError(null);
              }}
              placeholder='{"version": 1, "packs": [], ...}'
            />
          </div>

          <fieldset className="vault-import-modes">
            <legend className="vault-label">Import mode</legend>
            <label className="vault-radio">
              <input
                type="radio"
                name={modeGroupName}
                value="merge"
                checked={importMode === 'merge'}
                onChange={() => setImportMode('merge')}
              />
              <span>Merge (keep existing items and add new IDs)</span>
            </label>
            <label className="vault-radio">
              <input
                type="radio"
                name={modeGroupName}
                value="replace"
                checked={importMode === 'replace'}
                onChange={() => setImportMode('replace')}
              />
              <span>Replace (overwrite ideas, pools, history, and compare board)</span>
            </label>
          </fieldset>

          {importError ? (
            <p className="vault-inline-error" role="alert">
              {importError}
            </p>
          ) : null}

          <div className="vault-import-panel__footer">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setImportOpen(false);
                setImportError(null);
              }}
            >
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleImportSubmit}>
              Import backup
            </Button>
          </div>
        </Card>
      ) : null}
    </div>
  );
}
