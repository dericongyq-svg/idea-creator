import { useMemo, useState } from 'react';
import { BookmarkPlus, Columns3, History, Trash2 } from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../components';
import { DIMENSION_KEYS, DIMENSION_META, useAppStore } from '../../core';
import type { HistoryEntry } from '../../core';
import { formatShortTimestamp } from './vaultFilters';

function deriveHistoryTitle(entry: HistoryEntry): string {
  const combined = `${entry.combo.who} ${entry.combo.doingWhat}`.trim();
  return combined.length > 72 ? `${combined.slice(0, 69).trimEnd()}...` : combined || 'Untitled Idea';
}

export function HistoryList() {
  const { state, dispatch } = useAppStore();
  const [confirmClear, setConfirmClear] = useState(false);

  const packNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const pack of state.packs) {
      map.set(pack.id, pack.name);
    }
    return map;
  }, [state.packs]);

  if (state.history.length === 0) {
    return (
      <EmptyState
        icon={<History size={22} aria-hidden="true" />}
        title="No spin history yet"
        description="Every spin you roll on the Spin Wheels tab is recorded here so you can rescue standout combos later."
        action={
          <Button
            variant="primary"
            onClick={() => dispatch({ type: 'SET_TAB', tab: 'spin' })}
          >
            Go to Spin Wheels
          </Button>
        }
      />
    );
  }

  const handleSaveEntry = (entry: HistoryEntry) => {
    dispatch({
      type: 'SAVE_IDEA',
      idea: {
        title: deriveHistoryTitle(entry),
        combo: entry.combo,
      },
    });
  };

  const handleCompareEntry = (entry: HistoryEntry) => {
    dispatch({
      type: 'ADD_TO_COMPARE',
      card: {
        combo: entry.combo,
        title: deriveHistoryTitle(entry),
      },
    });
  };

  const handleClear = () => {
    dispatch({ type: 'CLEAR_HISTORY' });
    setConfirmClear(false);
  };

  return (
    <section className="vault-history" aria-label="Spin history">
      <div className="vault-history__toolbar">
        <div className="vault-history__summary">
          <Badge tone="neutral">
            {state.history.length} {state.history.length === 1 ? 'spin' : 'spins'}
          </Badge>
          <span className="vault-muted-note">Most recent spins appear first (up to 50).</span>
        </div>

        {confirmClear ? (
          <div className="vault-confirm-inline">
            <Button variant="danger" size="sm" onClick={handleClear}>
              Confirm clear
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            className="vault-danger-ghost"
            onClick={() => setConfirmClear(true)}
          >
            <Trash2 size={15} aria-hidden="true" />
            Clear history
          </Button>
        )}
      </div>

      <ul className="vault-history__list">
        {state.history.map((entry) => {
          const packNames = entry.activePackIds
            .map((id) => packNameById.get(id))
            .filter((name): name is string => Boolean(name));

          return (
            <li key={entry.id}>
              <Card className="vault-history-card">
                <div className="vault-history-card__top">
                  <time className="vault-timestamp" dateTime={entry.spunAt}>
                    {formatShortTimestamp(entry.spunAt)}
                  </time>
                  {packNames.length > 0 ? (
                    <div className="vault-history-card__packs">
                      {packNames.slice(0, 3).map((name) => (
                        <Badge key={name} tone="neutral">
                          {name}
                        </Badge>
                      ))}
                      {packNames.length > 3 ? (
                        <Badge tone="neutral">+{packNames.length - 3} more</Badge>
                      ) : null}
                    </div>
                  ) : null}
                </div>

                <div className="vault-card__dims">
                  {DIMENSION_KEYS.map((key) => (
                    <div key={key} className="vault-dim-chip">
                      <Badge tone={key}>{DIMENSION_META[key].shortLabel}</Badge>
                      <span className="vault-dim-chip__text">{entry.combo[key]}</span>
                    </div>
                  ))}
                </div>

                <div className="vault-history-card__actions">
                  <Button variant="secondary" size="sm" onClick={() => handleSaveEntry(entry)}>
                    <BookmarkPlus size={15} aria-hidden="true" />
                    Save to Vault
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleCompareEntry(entry)}>
                    <Columns3 size={15} aria-hidden="true" />
                    Compare
                  </Button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
