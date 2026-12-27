import { useMemo, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import {
  Archive,
  GitFork,
  History,
  Link2,
  Search,
  Star,
} from 'lucide-react';
import { Badge, Button, Card, EmptyState } from '../../components';
import { DIMENSION_KEYS, DIMENSION_META, useAppStore } from '../../core';
import type { SavedIdea, SpinCombo } from '../../core';
import { ExportImportBar } from './ExportImportBar';
import { HistoryList } from './HistoryList';
import { IdeaDetailModal } from './IdeaDetailModal';
import {
  collectAllTags,
  filterAndSortIdeas,
  formatShortTimestamp,
} from './vaultFilters';
import type { VaultSortBy } from './vaultFilters';
import './vault.css';

export interface VaultViewProps {
  renderCatalyst?: (combo: SpinCombo) => ReactNode;
}

type VaultSubTab = 'saved' | 'history';

export function VaultView({ renderCatalyst }: VaultViewProps) {
  const { state, dispatch } = useAppStore();
  const [subTab, setSubTab] = useState<VaultSubTab>('saved');
  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [starredOnly, setStarredOnly] = useState(false);
  const [sortBy, setSortBy] = useState<VaultSortBy>('newest');
  const [selectedIdeaId, setSelectedIdeaId] = useState<string | null>(null);

  const allTags = useMemo(() => collectAllTags(state.savedIdeas), [state.savedIdeas]);

  const filteredIdeas = useMemo(
    () =>
      filterAndSortIdeas(state.savedIdeas, {
        query,
        tag: selectedTag,
        starredOnly,
        sortBy,
      }),
    [state.savedIdeas, query, selectedTag, starredOnly, sortBy]
  );

  const selectedIdea: SavedIdea | null = useMemo(() => {
    if (!selectedIdeaId) return null;
    return state.savedIdeas.find((idea) => idea.id === selectedIdeaId) ?? null;
  }, [state.savedIdeas, selectedIdeaId]);

  const hasActiveFilters = query.trim().length > 0 || selectedTag !== null || starredOnly;

  const handleResetFilters = () => {
    setQuery('');
    setSelectedTag(null);
    setStarredOnly(false);
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      setSubTab((prev) => (prev === 'saved' ? 'history' : 'saved'));
    }
  };

  const handleToggleStar = (idea: SavedIdea) => {
    dispatch({
      type: 'UPDATE_IDEA',
      id: idea.id,
      patch: { starred: !idea.starred },
    });
  };

  return (
    <div className="vault-view">
      <header className="vault-header">
        <div className="vault-header__copy">
          <h1 className="vault-title">Idea Vault</h1>
          <p className="vault-subtitle">
            Browse saved concepts, trace remix lineage, review spin history, and back up your workspace.
          </p>
        </div>
        <div className="vault-header__counts">
          <Badge tone="neutral">{state.savedIdeas.length} saved</Badge>
          <Badge tone="neutral">{state.history.length} spins</Badge>
        </div>
      </header>

      <div className="vault-subtabs" role="tablist" aria-label="Vault sections">
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'saved'}
          tabIndex={subTab === 'saved' ? 0 : -1}
          className={`vault-subtab ${subTab === 'saved' ? 'vault-subtab--active' : ''}`}
          onClick={() => setSubTab('saved')}
          onKeyDown={handleTabKeyDown}
        >
          <Archive size={16} aria-hidden="true" />
          Saved Ideas
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subTab === 'history'}
          tabIndex={subTab === 'history' ? 0 : -1}
          className={`vault-subtab ${subTab === 'history' ? 'vault-subtab--active' : ''}`}
          onClick={() => setSubTab('history')}
          onKeyDown={handleTabKeyDown}
        >
          <History size={16} aria-hidden="true" />
          Spin History
        </button>
      </div>

      {subTab === 'saved' ? (
        <div className="vault-saved-panel" role="tabpanel" aria-label="Saved Ideas">
          <ExportImportBar />

          <div className="vault-controls">
            <div className="vault-search-wrap">
              <Search size={16} className="vault-search-icon" aria-hidden="true" />
              <label htmlFor="vault-search-input" className="sr-only">
                Search saved ideas
              </label>
              <input
                id="vault-search-input"
                type="search"
                className="vault-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search title, combo, notes, or tags..."
              />
            </div>

            <div className="vault-control-group">
              <Button
                variant={starredOnly ? 'secondary' : 'ghost'}
                size="sm"
                onClick={() => setStarredOnly((prev) => !prev)}
                aria-pressed={starredOnly}
                className={starredOnly ? 'vault-star-toggle--active' : ''}
              >
                <Star
                  size={15}
                  fill={starredOnly ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
                Starred only
              </Button>

              <label htmlFor="vault-sort-select" className="vault-sort-label">
                <span className="sr-only">Sort ideas</span>
                <select
                  id="vault-sort-select"
                  className="vault-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as VaultSortBy)}
                >
                  <option value="newest">Newest</option>
                  <option value="rating">Highest rated</option>
                  <option value="updated">Recently updated</option>
                </select>
              </label>

              {hasActiveFilters ? (
                <Button variant="ghost" size="sm" onClick={handleResetFilters}>
                  Clear filters
                </Button>
              ) : null}
            </div>
          </div>

          {allTags.length > 0 ? (
            <div className="vault-tag-bar" role="group" aria-label="Filter by tag">
              <button
                type="button"
                className={`vault-tag-chip ${selectedTag === null ? 'vault-tag-chip--active' : ''}`}
                aria-pressed={selectedTag === null}
                onClick={() => setSelectedTag(null)}
              >
                All tags
              </button>
              {allTags.map((tag) => {
                const active = selectedTag?.toLowerCase() === tag.toLowerCase();
                return (
                  <button
                    key={tag}
                    type="button"
                    className={`vault-tag-chip ${active ? 'vault-tag-chip--active' : ''}`}
                    aria-pressed={active}
                    onClick={() => setSelectedTag(active ? null : tag)}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          ) : null}

          {state.savedIdeas.length === 0 ? (
            <EmptyState
              icon={<Archive size={22} aria-hidden="true" />}
              title="Your Vault is empty"
              description="Spin up a wild combo or promote ideas from Sprint or Compare to build your personal studio library."
              action={
                <Button
                  variant="primary"
                  onClick={() => dispatch({ type: 'SET_TAB', tab: 'spin' })}
                >
                  Go to Spin Wheels
                </Button>
              }
            />
          ) : filteredIdeas.length === 0 ? (
            <EmptyState
              icon={<Search size={22} aria-hidden="true" />}
              title="No matching ideas"
              description="Try loosening your search query, clearing the tag filter, or showing unstarred ideas."
              action={
                <Button variant="secondary" onClick={handleResetFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <div className="vault-grid">
              {filteredIdeas.map((idea) => {
                const isRemixed =
                  idea.parentIds.length > 0 || idea.parentSnapshots.length > 0;
                const linkedCount = idea.linkedIds.filter((id) =>
                  state.savedIdeas.some((other) => other.id === id)
                ).length;

                return (
                  <Card key={idea.id} className="vault-card">
                    <div className="vault-card__header">
                      <button
                        type="button"
                        className="vault-card__title-btn"
                        onClick={() => setSelectedIdeaId(idea.id)}
                      >
                        {idea.title}
                      </button>
                      <button
                        type="button"
                        className={`vault-star-btn ${idea.starred ? 'vault-star-btn--filled' : ''}`}
                        onClick={() => handleToggleStar(idea)}
                        aria-label={
                          idea.starred ? `Unstar ${idea.title}` : `Star ${idea.title}`
                        }
                        aria-pressed={idea.starred}
                      >
                        <Star
                          size={17}
                          fill={idea.starred ? 'currentColor' : 'none'}
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <div className="vault-card__badges">
                      <Badge tone="warning">★ {idea.rating}/5</Badge>
                      {isRemixed ? (
                        <Badge tone="neutral">
                          <GitFork size={12} aria-hidden="true" />
                          Remixed
                        </Badge>
                      ) : null}
                      {linkedCount > 0 ? (
                        <Badge tone="neutral">
                          <Link2 size={12} aria-hidden="true" />
                          {linkedCount} linked
                        </Badge>
                      ) : null}
                    </div>

                    <div className="vault-card__dims">
                      {DIMENSION_KEYS.map((key) => (
                        <div key={key} className="vault-dim-chip">
                          <Badge tone={key}>{DIMENSION_META[key].shortLabel}</Badge>
                          <span className="vault-dim-chip__text">{idea.combo[key]}</span>
                        </div>
                      ))}
                    </div>

                    {idea.notes.trim() ? (
                      <p className="vault-card__notes">{idea.notes}</p>
                    ) : null}

                    {idea.tags.length > 0 ? (
                      <div className="vault-card__tags">
                        {idea.tags.map((tag) => (
                          <Badge key={tag} tone="neutral">
                            #{tag}
                          </Badge>
                        ))}
                      </div>
                    ) : null}

                    <div className="vault-card__footer">
                      <time className="vault-timestamp" dateTime={idea.updatedAt}>
                        {formatShortTimestamp(idea.updatedAt)}
                      </time>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setSelectedIdeaId(idea.id)}
                        aria-label={`Open ${idea.title}`}
                      >
                        Open
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div role="tabpanel" aria-label="Spin History">
          <HistoryList />
        </div>
      )}

      <IdeaDetailModal
        idea={selectedIdea}
        allIdeas={state.savedIdeas}
        open={selectedIdea !== null}
        onClose={() => setSelectedIdeaId(null)}
        onSelectIdea={(nextId) => setSelectedIdeaId(nextId)}
        renderCatalyst={renderCatalyst}
      />
    </div>
  );
}
