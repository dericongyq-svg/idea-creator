import { useCallback, useMemo, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import {
  AlertTriangle,
  ListPlus,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { Badge, Button, Card, Modal } from '../../components';
import {
  DIMENSION_KEYS,
  DIMENSION_META,
  getActiveSlices,
  useAppStore,
} from '../../core';
import type { DimensionKey, IdeaPack, WheelSlice } from '../../core';
import { BulkAddModal } from './BulkAddModal';
import { PackManager } from './PackManager';
import { SliceList } from './SliceList';
import './pools.css';

type PackScope = 'all' | 'selected';

export function PoolsStudio() {
  const { state, dispatch } = useAppStore();

  const [activeDimension, setActiveDimension] = useState<DimensionKey>('who');
  const [selectedPackId, setSelectedPackId] = useState<string>(() => state.packs[0]?.id ?? '');
  const [packScope, setPackScope] = useState<PackScope>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [singleSliceText, setSingleSliceText] = useState('');
  const [singleSliceError, setSingleSliceError] = useState<string | null>(null);

  const [bulkOpen, setBulkOpen] = useState(false);

  const [resetOpen, setResetOpen] = useState(false);
  const [removeCustomOnReset, setRemoveCustomOnReset] = useState(false);

  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const effectivePackId = useMemo(() => {
    if (state.packs.some((pack) => pack.id === selectedPackId)) {
      return selectedPackId;
    }
    return state.packs[0]?.id ?? '';
  }, [state.packs, selectedPackId]);

  const packsById = useMemo(() => {
    const map = new Map<string, IdeaPack>();
    for (const pack of state.packs) {
      map.set(pack.id, pack);
    }
    return map;
  }, [state.packs]);

  const selectedPack = packsById.get(effectivePackId) ?? null;

  const activeCounts = useMemo(() => {
    const counts: Record<DimensionKey, number> = {
      who: 0,
      doingWhat: 0,
      where: 0,
      forWhat: 0,
    };
    for (const dim of DIMENSION_KEYS) {
      counts[dim] = getActiveSlices(state.slices, state.packs, dim).length;
    }
    return counts;
  }, [state.slices, state.packs]);

  const emptyDimensions = useMemo(
    () => DIMENSION_KEYS.filter((dim) => activeCounts[dim] === 0),
    [activeCounts]
  );

  const existingTextsForTarget = useMemo(
    () =>
      state.slices
        .filter((slice) => slice.packId === effectivePackId && slice.dimension === activeDimension)
        .map((slice) => slice.text),
    [state.slices, effectivePackId, activeDimension]
  );

  const visibleSlices = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return state.slices.filter((slice) => {
      if (slice.dimension !== activeDimension) return false;
      if (packScope === 'selected' && slice.packId !== effectivePackId) return false;
      if (normalizedQuery && !slice.text.toLowerCase().includes(normalizedQuery)) return false;
      return true;
    });
  }, [state.slices, activeDimension, packScope, effectivePackId, searchQuery]);

  const activeMeta = DIMENSION_META[activeDimension];
  const anyPackDisabled = state.packs.some((pack) => !pack.enabled);

  const handleSelectPack = useCallback((packId: string) => {
    setSelectedPackId(packId);
    setSingleSliceError(null);
  }, []);

  const handleTogglePack = useCallback(
    (packId: string) => dispatch({ type: 'TOGGLE_PACK', packId }),
    [dispatch]
  );

  const handleEnableAllPacks = useCallback(
    () => dispatch({ type: 'ENABLE_ALL_PACKS' }),
    [dispatch]
  );

  const handleAddPack = useCallback(
    (pack: { id: string; name: string; description: string; color: string }) =>
      dispatch({ type: 'ADD_PACK', pack }),
    [dispatch]
  );

  const handleRenamePack = useCallback(
    (packId: string, name: string) => dispatch({ type: 'RENAME_PACK', packId, name }),
    [dispatch]
  );

  const handleDeletePack = useCallback(
    (packId: string) => dispatch({ type: 'DELETE_PACK', packId }),
    [dispatch]
  );

  const handleImportPack = useCallback(
    (pack: IdeaPack, slices: WheelSlice[]) =>
      dispatch({ type: 'IMPORT_PACK', pack, slices }),
    [dispatch]
  );

  const handleExportNotice = useCallback(
    (packName: string) =>
      dispatch({
        type: 'SHOW_NOTICE',
        tone: 'success',
        message: `Exported "${packName}" as JSON.`,
      }),
    [dispatch]
  );

  const handleClearFilter = useCallback(() => {
    setSearchQuery('');
    setPackScope('all');
  }, []);

  const handleToggleSlice = useCallback(
    (sliceId: string) => dispatch({ type: 'TOGGLE_SLICE', sliceId }),
    [dispatch]
  );

  const handleUpdateSlice = useCallback(
    (sliceId: string, text: string) => dispatch({ type: 'UPDATE_SLICE', sliceId, text }),
    [dispatch]
  );

  const handleDeleteSlice = useCallback(
    (sliceId: string) => dispatch({ type: 'DELETE_SLICE', sliceId }),
    [dispatch]
  );

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % DIMENSION_KEYS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + DIMENSION_KEYS.length) % DIMENSION_KEYS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = DIMENSION_KEYS.length - 1;
    }
    if (nextIndex !== null) {
      event.preventDefault();
      setActiveDimension(DIMENSION_KEYS[nextIndex]);
      setSingleSliceError(null);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  const handleAddSingleSlice = (event: FormEvent) => {
    event.preventDefault();
    if (!effectivePackId || !selectedPack) {
      setSingleSliceError('Create or select a pack before adding slices.');
      return;
    }
    const trimmed = singleSliceText.trim();
    if (!trimmed) {
      setSingleSliceError('Enter slice text before adding.');
      return;
    }
    const exists = existingTextsForTarget.some(
      (text) => text.trim().toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setSingleSliceError(`"${trimmed}" already exists in ${selectedPack.name} (${activeMeta.label}).`);
      return;
    }

    dispatch({
      type: 'ADD_SLICES',
      packId: effectivePackId,
      dimension: activeDimension,
      texts: [trimmed],
    });
    setSingleSliceText('');
    setSingleSliceError(null);
  };

  const handleBulkAdd = (texts: string[]) => {
    if (!effectivePackId || texts.length === 0) return;
    dispatch({
      type: 'ADD_SLICES',
      packId: effectivePackId,
      dimension: activeDimension,
      texts,
    });
    dispatch({
      type: 'SHOW_NOTICE',
      tone: 'success',
      message: `Added ${texts.length} ${texts.length === 1 ? 'slice' : 'slices'} to ${selectedPack?.name ?? 'pack'}.`,
    });
  };

  const handleConfirmReset = () => {
    dispatch({
      type: 'RESET_BUILTIN_DEFAULTS',
      keepCustom: !removeCustomOnReset,
    });
    setResetOpen(false);
    setRemoveCustomOnReset(false);
  };

  const openResetModal = () => {
    setRemoveCustomOnReset(false);
    setResetOpen(true);
  };

  return (
    <section className="pools-studio" aria-label="Pools and Slice Studio">
      <header className="pools-header">
        <div>
          <h1 className="pools-title">Pools &amp; Slice Studio</h1>
          <p className="pools-subtitle">
            Curate packs, edit individual slices, bulk-paste lists, or share custom packs as JSON.
          </p>
        </div>

        <Button variant="secondary" onClick={openResetModal}>
          <RotateCcw size={16} aria-hidden="true" />
          Reset Built-In Defaults
        </Button>
      </header>

      <div className="pools-layout">
        <aside className="pools-sidebar">
          <PackManager
            packs={state.packs}
            slices={state.slices}
            selectedPackId={effectivePackId}
            onSelectPack={handleSelectPack}
            onTogglePack={handleTogglePack}
            onEnableAllPacks={handleEnableAllPacks}
            onAddPack={handleAddPack}
            onRenamePack={handleRenamePack}
            onDeletePack={handleDeletePack}
            onImportPack={handleImportPack}
            onExportNotice={handleExportNotice}
          />
        </aside>

        <div className="pools-main">
          <Card className="pools-slices-card" accent={activeDimension}>
            <div
              className="pools-tabs"
              role="tablist"
              aria-label="Idea dimensions"
            >
              {DIMENSION_KEYS.map((dim, index) => {
                const meta = DIMENSION_META[dim];
                const count = activeCounts[dim];
                const isActive = dim === activeDimension;
                const isEmpty = count === 0;

                return (
                  <button
                    key={dim}
                    ref={(el) => {
                      tabRefs.current[index] = el;
                    }}
                    id={`pools-tab-${dim}`}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-controls={`pools-panel-${dim}`}
                    tabIndex={isActive ? 0 : -1}
                    className={[
                      'pools-tab',
                      isActive ? `pools-tab--active pools-tab--${dim}` : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => {
                      setActiveDimension(dim);
                      setSingleSliceError(null);
                    }}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                  >
                    <span
                      className="pools-color-dot"
                      style={{ backgroundColor: meta.accentColor }}
                      aria-hidden="true"
                    />
                    <span className="pools-tab__label">{meta.label}</span>
                    <Badge tone={isEmpty ? 'warning' : isActive ? dim : 'neutral'}>
                      {isEmpty ? (
                        <>
                          <AlertTriangle size={12} aria-hidden="true" />
                          0
                        </>
                      ) : (
                        count
                      )}
                    </Badge>
                  </button>
                );
              })}
            </div>

            {emptyDimensions.length > 0 ? (
              <div className="pools-warning-banner" role="status">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>
                  {emptyDimensions.map((dim) => DIMENSION_META[dim].label).join(', ')}{' '}
                  {emptyDimensions.length === 1 ? 'has' : 'have'} 0 active slices. Enable a pack or
                  add slices so the wheels can spin.
                </span>
                {anyPackDisabled ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => dispatch({ type: 'ENABLE_ALL_PACKS' })}
                  >
                    Enable All Packs
                  </Button>
                ) : null}
              </div>
            ) : null}

            <div
              id={`pools-panel-${activeDimension}`}
              role="tabpanel"
              aria-labelledby={`pools-tab-${activeDimension}`}
              className="pools-tabpanel"
            >
              <form className="pools-add-bar" onSubmit={handleAddSingleSlice} noValidate>
                <div className="pools-add-bar__row">
                  <input
                    type="text"
                    className="pools-input pools-add-bar__input"
                    aria-label="New slice text"
                    value={singleSliceText}
                    onChange={(event) => {
                      setSingleSliceText(event.target.value);
                      if (singleSliceError) setSingleSliceError(null);
                    }}
                    placeholder={`Add a new ${activeMeta.label} slice to ${selectedPack?.name ?? 'pack'}...`}
                  />
                  <Button variant="primary" type="submit" disabled={!selectedPack}>
                    <Plus size={16} aria-hidden="true" />
                    Add Slice
                  </Button>
                  <Button
                    variant="secondary"
                    type="button"
                    disabled={!selectedPack}
                    onClick={() => setBulkOpen(true)}
                  >
                    <ListPlus size={16} aria-hidden="true" />
                    Bulk Paste
                  </Button>
                </div>

                {singleSliceError ? (
                  <p className="pools-error" role="alert">
                    {singleSliceError}
                  </p>
                ) : null}
              </form>

              <div className="pools-filter-bar">
                <div className="pools-search-wrap">
                  <Search size={15} className="pools-search-icon" aria-hidden="true" />
                  <input
                    type="search"
                    className="pools-input pools-search-input"
                    aria-label="Filter slices"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    placeholder={`Search ${activeMeta.label} slices...`}
                  />
                </div>

                <div className="pools-target-controls">
                  <label htmlFor="pools-target-pack" className="pools-inline-label">
                    Target pack
                  </label>
                  <select
                    id="pools-target-pack"
                    className="pools-select"
                    value={effectivePackId}
                    onChange={(event) => {
                      setSelectedPackId(event.target.value);
                      setSingleSliceError(null);
                    }}
                  >
                    {state.packs.map((pack) => (
                      <option key={pack.id} value={pack.id}>
                        {pack.name}
                        {pack.enabled ? '' : ' (off)'}
                      </option>
                    ))}
                  </select>

                  <div className="pools-scope-toggle" role="group" aria-label="Slice view scope">
                    <button
                      type="button"
                      className={`pools-scope-btn${packScope === 'all' ? ' pools-scope-btn--active' : ''}`}
                      aria-pressed={packScope === 'all'}
                      onClick={() => setPackScope('all')}
                    >
                      All packs
                    </button>
                    <button
                      type="button"
                      className={`pools-scope-btn${packScope === 'selected' ? ' pools-scope-btn--active' : ''}`}
                      aria-pressed={packScope === 'selected'}
                      onClick={() => setPackScope('selected')}
                    >
                      Selected
                    </button>
                  </div>
                </div>
              </div>

              <div className="pools-list-meta">
                <span className="pools-subtle">
                  Showing {visibleSlices.length}{' '}
                  {visibleSlices.length === 1 ? 'slice' : 'slices'} ·{' '}
                  {activeCounts[activeDimension]} active in {activeMeta.label}
                </span>
              </div>

              <SliceList
                dimension={activeDimension}
                slices={visibleSlices}
                packsById={packsById}
                isFiltered={searchQuery.trim().length > 0 || packScope === 'selected'}
                onClearFilter={handleClearFilter}
                onToggleSlice={handleToggleSlice}
                onUpdateSlice={handleUpdateSlice}
                onDeleteSlice={handleDeleteSlice}
              />
            </div>
          </Card>
        </div>
      </div>

      <BulkAddModal
        open={bulkOpen}
        onClose={() => setBulkOpen(false)}
        dimension={activeDimension}
        packName={selectedPack?.name ?? 'Selected pack'}
        existingTexts={existingTextsForTarget}
        onAdd={handleBulkAdd}
      />

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset Built-In Defaults?"
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={removeCustomOnReset ? 'danger' : 'primary'}
              onClick={handleConfirmReset}
            >
              Restore Defaults
            </Button>
          </>
        }
      >
        <div className="pools-modal-stack">
          <p className="pools-muted">
            All built-in idea packs and their default slices will be restored to their original
            wording and enabled states (including any built-in slices you edited, disabled, or
            deleted).
          </p>
          <p className="pools-muted">
            By default, <strong>your custom packs and custom slices will be kept intact</strong>.
            Saved ideas in your Vault, history, and compare board are never affected.
          </p>

          <label className="pools-checkbox-row">
            <input
              type="checkbox"
              className="pools-checkbox"
              checked={removeCustomOnReset}
              onChange={(event) => setRemoveCustomOnReset(event.target.checked)}
            />
            <span>Also remove all custom packs and custom slices</span>
          </label>

          {removeCustomOnReset ? (
            <p className="pools-error" role="status">
              Warning: checking this will permanently remove all custom packs and custom slices.
            </p>
          ) : null}
        </div>
      </Modal>
    </section>
  );
}
