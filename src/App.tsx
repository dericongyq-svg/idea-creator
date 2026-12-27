import { useEffect } from 'react';
import type { ComponentType } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Columns3,
  Dices,
  Info,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Badge, Button } from './components';
import {
  AppProvider,
  COMPARE_MAX_CARDS,
  WORKSPACE_TABS,
  useAppStore,
} from './core';
import type { AppState, Notice, WorkspaceTab } from './core';
import { CatalystCard } from './features/catalyst';
import { CompareBoard } from './features/compare';
import { PoolsStudio } from './features/pools';
import { SprintMode, formatCountdown } from './features/sprint';
import { VaultView } from './features/vault';
import { SpinStage } from './features/wheels';
import './App.css';

export interface AppProps {
  initialState?: Partial<AppState>;
}

interface TabConfig {
  id: WorkspaceTab;
  label: string;
  Icon: ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
}

const TAB_META: Record<WorkspaceTab, Omit<TabConfig, 'id'>> = {
  spin: { label: 'Spin Stage', Icon: Dices },
  sprint: { label: 'Sprint Mode', Icon: Timer },
  compare: { label: 'Compare & Mashup', Icon: Columns3 },
  vault: { label: 'Idea Vault', Icon: Archive },
  pools: { label: 'Pools', Icon: SlidersHorizontal },
};

const TABS: readonly TabConfig[] = WORKSPACE_TABS.map((id) => ({
  id,
  ...TAB_META[id],
}));

const SPRINT_PROMOTION_NOTICE_RE =
  /^(Promoted |Added \d+ to Compare|Saved \d+ to Vault and added )/;

function NoticeIcon({ tone }: { tone: Notice['tone'] }) {
  if (tone === 'success') return <CheckCircle2 size={16} aria-hidden="true" />;
  if (tone === 'warning') return <AlertTriangle size={16} aria-hidden="true" />;
  return <Info size={16} aria-hidden="true" />;
}

function AppShell() {
  const { state, dispatch } = useAppStore();
  const activeTab = state.preferences.activeTab;
  const { soundEnabled } = state.preferences;
  const { sprint } = state;

  // Single global sprint ticker so switching tabs keeps the timer accurate with zero double-tick drift.
  useEffect(() => {
    if (sprint.status !== 'running') return;
    const intervalId = window.setInterval(() => {
      dispatch({ type: 'SPRINT_TICK' });
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [sprint.status, dispatch]);

  const compareCount = state.compareCards.length;
  const vaultCount = state.savedIdeas.length;
  const showSprintCountdown =
    sprint.status === 'running' || sprint.status === 'paused';
  const sprintUrgent =
    sprint.status === 'running' && sprint.remainingSec > 0 && sprint.remainingSec <= 30;

  // SprintReview renders its own inline promotion notice on the finished sprint screen.
  const isScopedSprintPromotionNotice =
    activeTab === 'sprint' &&
    sprint.status === 'finished' &&
    state.notice !== null &&
    SPRINT_PROMOTION_NOTICE_RE.test(state.notice.message);
  const visibleNotice = isScopedSprintPromotionNotice ? null : state.notice;

  const renderCompactCatalyst = (combo: NonNullable<AppState['currentCombo']>) => (
    <CatalystCard combo={combo} compact />
  );

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header__inner">
          <a
            href="#spin"
            className="app-brand"
            onClick={(event) => {
              event.preventDefault();
              dispatch({ type: 'SET_TAB', tab: 'spin' });
            }}
          >
            <span className="app-brand__mark" aria-hidden="true">
              <Sparkles size={18} />
            </span>
            <span className="app-brand__text">Idea Creator</span>
          </a>

          <nav className="app-nav" aria-label="Workspace navigation">
            {TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  className={`app-nav__tab${isActive ? ' app-nav__tab--active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => dispatch({ type: 'SET_TAB', tab: id })}
                >
                  <Icon size={16} aria-hidden={true} />
                  <span className="app-nav__label">{label}</span>

                  {id === 'sprint' && showSprintCountdown ? (
                    <Badge
                      tone={sprint.status === 'paused' ? 'warning' : sprintUrgent ? 'forWhat' : 'success'}
                      className="app-nav__badge app-nav__badge--timer"
                      data-testid="sprint-nav-countdown"
                    >
                      {formatCountdown(sprint.remainingSec)}
                    </Badge>
                  ) : null}

                  {id === 'compare' && compareCount > 0 ? (
                    <Badge
                      tone={compareCount >= COMPARE_MAX_CARDS ? 'warning' : 'neutral'}
                      className="app-nav__badge"
                    >
                      {compareCount}/{COMPARE_MAX_CARDS}
                    </Badge>
                  ) : null}

                  {id === 'vault' && vaultCount > 0 ? (
                    <Badge tone="neutral" className="app-nav__badge">
                      {vaultCount}
                    </Badge>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="app-header__actions">
            <Button
              variant="ghost"
              size="sm"
              className={`app-sound-btn${soundEnabled ? '' : ' app-sound-btn--muted'}`}
              aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
              aria-pressed={soundEnabled}
              title={soundEnabled ? 'Sound on (click to mute)' : 'Sound muted (click to unmute)'}
              onClick={() =>
                dispatch({
                  type: 'SET_PREFERENCES',
                  preferences: { soundEnabled: !soundEnabled },
                })
              }
            >
              {soundEnabled ? (
                <Volume2 size={18} aria-hidden="true" />
              ) : (
                <VolumeX size={18} aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="app-main">
        {activeTab === 'spin' ? (
          <SpinStage catalystSlot={<CatalystCard combo={state.currentCombo} />} />
        ) : null}
        {activeTab === 'sprint' ? <SprintMode /> : null}
        {activeTab === 'compare' ? (
          <CompareBoard renderCatalyst={renderCompactCatalyst} />
        ) : null}
        {activeTab === 'vault' ? (
          <VaultView renderCatalyst={renderCompactCatalyst} />
        ) : null}
        {activeTab === 'pools' ? <PoolsStudio /> : null}
      </main>

      {visibleNotice ? (
        <div
          className={`app-toast app-toast--${visibleNotice.tone}`}
          role={visibleNotice.tone === 'warning' ? 'alert' : 'status'}
          aria-live={visibleNotice.tone === 'warning' ? 'assertive' : 'polite'}
          data-testid="global-notice-toast"
        >
          <span className="app-toast__icon">
            <NoticeIcon tone={visibleNotice.tone} />
          </span>
          <p className="app-toast__message">{visibleNotice.message}</p>
          <Button
            variant="ghost"
            size="sm"
            className="app-toast__dismiss"
            onClick={() => dispatch({ type: 'DISMISS_NOTICE' })}
            aria-label="Dismiss notice"
          >
            <X size={14} aria-hidden="true" />
            <span>Dismiss</span>
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export function App({ initialState }: AppProps = {}) {
  return (
    <AppProvider initialState={initialState}>
      <AppShell />
    </AppProvider>
  );
}
