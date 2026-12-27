# Idea Creator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build **Idea Creator**, a standalone, 100% client-side Level C creative brainstorm workspace centered on 4 interactive random spin wheels (**Who**, **Doing What**, **Where**, **For What**), organized into strictly isolated feature modules so parallel AI subagents can implement each feature in separate files and deploy cleanly to both GitHub Pages and Vercel.

**Architecture:** Phase 1 establishes a small typed core (`src/core/`), 400+ curated seed slices & 40+ catalyst templates (`src/data/`), and shared visual primitives (`src/styles/`, `src/components/`) on local `main`. Phase 2 dispatches 6 independent feature modules (`src/features/{wheels,catalyst,pools,sprint,compare,vault}/`) that import ONLY from `src/core`, `src/components`, and their own folder. Phase 3 wires all 6 modules into the 5-tab hash-synced shell (`src/App.tsx`), runs cross-feature integration tests, verifies `tsc` + `vite build`, and checks the live app in the browser.

**Tech Stack:** React 19, TypeScript 5, Vite 6 (`base: './'`), Vitest 3 + React Testing Library + jsdom, `lucide-react`, CSS custom properties (modular semantic CSS), Web Audio API (synthesized wheel ticks), `localStorage` (`idea-creator:v1`).

**Spec:** `docs/superpowers/specs/2026-12-27-idea-creator-design.md`

---

## Global Constraints

- **Node/npm toolchain:** Windows workstation with Node `v24.20.0` and npm `11.19.0`.
- **100% client-side & zero APIs:** No external network requests, no AI API keys, no PWA Service Worker in v1.
- **Static hosting compatibility (GitHub Pages + Vercel):** `vite.config.ts` sets `base: './'`; top-level navigation syncs with URL hash (`#spin`, `#sprint`, `#compare`, `#vault`, `#pools`); `.github/workflows/deploy.yml` builds and publishes `dist/` to GitHub Pages on push to `main`.
- **Persistence:** Versioned `localStorage` key `idea-creator:v1` with schema validation, safe `QuotaExceededError` / corruption fallback, and full JSON backup export/import + Markdown export.
- **Module isolation:** Files in `src/features/<name>/*` may ONLY import from `src/core`, `src/components`, third-party packages, and their own folder. Cross-feature coordination happens exclusively through `src/core/store.tsx` or render-slot props in `src/App.tsx`.
- **Seed volume & anti-repeat:** 4 built-in packs (`everyday`, `surreal`, `web`, `future`) × 4 dimensions (`who`, `doingWhat`, `where`, `forWhat`) × ≥25 unique items per pack/dimension (≥400 seed slices total); 40+ offline catalyst templates across 4 lenses (`website`, `twist`, `constraint`, `audience`); 10-spin anti-repeat session window per wheel; 12-slice readable wheel rendering window.
- **Compare & Vault invariants:** Compare Board caps at 6 cards; Vault-backed Compare cards update in place (plus "Save as Copy"); Mashup save and bidirectional linking (`linkedIds`) auto-promote any unsaved Compare parent/target to the Vault first and persist `parentSnapshots` so lineage never breaks if a parent is later deleted.
- **Local Git workflow:** Initialize local Git on `main`, commit at every task milestone, and merge feature branches cleanly into `main`; do NOT push to remote or run live deployment until the user asks.

---

## Review Focus

1. **Zero enabled slices in a dimension** (user disables all packs or all slices for `who` in Pools Studio, then tries to spin): must never crash or show `undefined`; random engine returns a typed empty-dimension error and Spin Stage / Sprint Mode display a clear recovery banner linking to Pools Studio. *(Pinned in Tasks 2, 3, 6)*
2. **Keyboard shortcuts firing while typing** (`Space` or `1`–`4` pressed inside `<input>`, `<textarea>`, `<select>`, or `contentEditable`): must be ignored so users can type notes/titles without triggering spins or lock toggles. *(Pinned in Task 3)*
3. **Compare Board 6-card cap & deleted-parent mashup lineage** (sending a 7th card or bulk-promoting Sprint sparks past 6 cards; deleting a Vault idea that is referenced in another idea's `parentIds` or `linkedIds`): must enforce cap cleanly with feedback without data loss, render `"Remixed from <snapshot title>"` when a parent is deleted, and strip deleted IDs from surviving `linkedIds`. *(Pinned in Tasks 2, 6, 7, 8)*
4. **Corrupted `localStorage`, quota errors, and malformed JSON imports**: startup must recover gracefully to defaults without white-screening; `localStorage.setItem` errors must not crash state updates; malformed or wrong-schema JSON imports must return an actionable error while leaving current data untouched. *(Pinned in Tasks 2, 8)*
5. **Sprint timer surviving tab switches & rapid double-spin clicks**: active sprint timer runs from shared app-level interval without double-tick drift when switching tabs; clicking Spin mid-animation must not record duplicate history entries. *(Pinned in Tasks 3, 6, 9)*

---

## File Structure & Multi-Agent Ownership

| Phase / Owner | Directory / Files | Responsibility |
|---|---|---|
| **Task 1 (Phase 1a — Lead)** | `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig*.json`, `index.html`, `.gitignore`, `.github/workflows/deploy.yml`, `src/styles/*`, `src/components/*`, `src/test/setup.ts` | Scaffold, local Git init, GitHub Pages + Vercel config, design tokens, shared UI primitives. |
| **Task 2 (Phase 1b — Lead)** | `src/core/{types,ids,random,storage,audio,export,store,index}.ts(x)`, `src/data/{seedPools,seedCatalysts,index}.ts`, `src/core/core.test.ts` | Shared TypeScript contract, 400+ seed slices, 40+ catalysts, persistence, reducer/store, audio & export utils. |
| **Task 3 (Phase 2 — Agent A)** | `src/features/wheels/*` | 4 circular SVG spin wheels with physics, lock/respin, Vibe mixer bar, keyboard shortcuts, Result Banner, Spin Stage. |
| **Task 4 (Phase 2 — Agent B)** | `src/features/catalyst/*` | Offline catalyst lens engine, template interpolation, Catalyst Card with shuffle & save-with-catalyst. |
| **Task 5 (Phase 2 — Agent C)** | `src/features/pools/*` | Pools & Slice Studio: pack toggles, custom packs, single & bulk slice editor, JSON pack import/export, reset defaults. |
| **Task 6 (Phase 2 — Agent D)** | `src/features/sprint/*` | Sprint Mode: timer controls, rapid spin-and-capture loop, session review & batch promotion to Vault/Compare. |
| **Task 7 (Phase 2 — Agent E)** | `src/features/compare/*` | Compare & Mashup Board (≤6 cards): ratings/notes, Vault sync/fork, 4-slot Mashup Composer, bidirectional linking. |
| **Task 8 (Phase 2 — Agent F)** | `src/features/vault/*` | Idea Vault & Spin History: search/tags/star/sort, editor modal, lineage & link viewer, Markdown & JSON backup import/export. |
| **Task 9 (Phase 3 — Lead)** | `src/App.tsx`, `src/main.tsx`, `src/App.css`, `src/App.test.tsx` | 5-tab hash-synced shell, shared sprint tick lifecycle, cross-feature wiring & integration tests, build & browser QA. |

---

## Phase 1: Foundation (Sequential — Lead Agent)

### Task 1: Project Scaffold, Local Git, Deploy Config & Shared UI Primitives

**Files:**
- Create: `package.json`, `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `index.html`, `.gitignore`, `.github/workflows/deploy.yml`
- Create: `src/test/setup.ts`
- Create: `src/styles/tokens.css`, `src/styles/global.css`, `src/styles/ui.css`
- Create: `src/components/Button.tsx`, `src/components/Card.tsx`, `src/components/Badge.tsx`, `src/components/Modal.tsx`, `src/components/EmptyState.tsx`, `src/components/index.ts`
- Test: `src/components/components.test.tsx`

**Interfaces:**
- Consumes: none (greenfield workspace).
- Produces:
  - npm scripts: `dev`, `build`, `preview`, `test`, `typecheck`
  - `src/components/index.ts` exports:
    - `Button` (`variant?: 'primary' | 'secondary' | 'ghost' | 'danger'`, `size?: 'sm' | 'md' | 'lg'`, standard `<button>` props)
    - `Card` (`elevated?: boolean`, `accent?: 'who' | 'doingWhat' | 'where' | 'forWhat'`, standard `<div>` props)
    - `Badge` (`tone?: 'neutral' | 'who' | 'doingWhat' | 'where' | 'forWhat' | 'success' | 'warning'`, standard `<span>` props)
    - `Modal` (`open: boolean`, `title: string`, `onClose: () => void`, `children: React.ReactNode`, `footer?: React.ReactNode`)
    - `EmptyState` (`icon?: React.ReactNode`, `title: string`, `description: string`, `action?: React.ReactNode`)
  - `src/styles/tokens.css` defines CSS custom properties: `--bg`, `--surface`, `--surface-muted`, `--border`, `--text`, `--text-muted`, `--accent-who`, `--accent-doing`, `--accent-where`, `--accent-forWhat`, `--radius-sm/md/lg`, `--shadow-sm/md`, `--font-sans`, `--font-display`.

- [ ] **Step 1: Initialize local Git repository & project manifest/configs**
  - Run `git init -b main` in workspace root.
  - Create `.gitignore` ignoring `node_modules/`, `dist/`, `.vite/`, `*.local`.
  - Create `package.json` with `react`, `react-dom`, `lucide-react` and devDependencies `vite`, `@vitejs/plugin-react`, `typescript`, `@types/react`, `@types/react-dom`, `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`.
  - Create `vite.config.ts` with `base: './'` and `@vitejs/plugin-react`.
  - Create `vitest.config.ts` configured with `environment: 'jsdom'`, `setupFiles: ['./src/test/setup.ts']`, `globals: true`.
  - Create `tsconfig.json`, `tsconfig.app.json` (`strict: true`, `noUnusedLocals: true`, `noUnusedParameters: true`), `tsconfig.node.json`, `index.html`, and `.github/workflows/deploy.yml` (official `actions/checkout@v4`, `actions/setup-node@v4`, `npm ci`, `npm run build`, `actions/upload-pages-artifact@v3` from `./dist`, `actions/deploy-pages@v4`).
  - Run `npm install` and verify exit code `0`.

- [ ] **Step 2: Write the failing component tests in `src/components/components.test.tsx`**

```tsx
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Badge, Button, Card, EmptyState, Modal } from './index';

describe('Shared UI Primitives', () => {
  it('renders Button variants and invokes onClick', async () => {
    const onClick = vi.fn();
    render(<Button variant="primary" size="lg" onClick={onClick}>Spin All</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Spin All' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders Card and Badge with dimension accents', () => {
    render(
      <Card accent="who">
        <Badge tone="forWhat">Purpose</Badge>
      </Card>
    );
    expect(screen.getByText('Purpose')).toBeInTheDocument();
  });

  it('renders Modal when open and closes on Escape or close button', async () => {
    const onClose = vi.fn();
    render(<Modal open title="Edit Idea" onClose={onClose}>Body</Modal>);
    expect(screen.getByRole('dialog', { name: 'Edit Idea' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('renders EmptyState with title, description, and action', () => {
    render(<EmptyState title="No Ideas" description="Spin to begin" action={<Button>Spin</Button>} />);
    expect(screen.getByText('No Ideas')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Spin' })).toBeInTheDocument();
  });
});
```

- [ ] **Step 3: Run test to verify it fails**
  - Run: `npx vitest run src/components/components.test.tsx`
  - Expected: FAIL (modules not found).

- [ ] **Step 4: Implement design tokens, global/UI CSS, and shared components**
  - Create `src/test/setup.ts` importing `@testing-library/jest-dom/vitest`.
  - Create `src/styles/tokens.css`, `src/styles/global.css`, `src/styles/ui.css` with a crisp, warm light-studio palette and 4 distinct accessible dimension colors (Who = indigo/violet, Doing What = coral/amber, Where = teal/emerald, For What = rose/magenta).
  - Implement `Button.tsx`, `Card.tsx`, `Badge.tsx`, `Modal.tsx` (accessible `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, Escape key & backdrop dismiss), `EmptyState.tsx`, and barrel `src/components/index.ts`.

- [ ] **Step 5: Run tests and typecheck to verify pass**
  - Run: `npx vitest run src/components/components.test.tsx` and `npm run typecheck`
  - Expected: All 4 tests PASS, zero TypeScript errors.

- [ ] **Step 6: Commit Task 1**
  - Run: `git add .` (include design doc & plan too so local Git tracks everything cleanly) and `git commit -m "chore: scaffold Vite React TS workspace, deploy config, and UI primitives"`

---

### Task 2: Core Contract, Seed Library (400+ Slices & 40+ Catalysts), Persistence & Store

**Files:**
- Create: `src/core/types.ts`
- Create: `src/core/ids.ts`
- Create: `src/core/random.ts`
- Create: `src/core/storage.ts`
- Create: `src/core/audio.ts`
- Create: `src/core/export.ts`
- Create: `src/core/store.tsx`
- Create: `src/core/index.ts`
- Create: `src/data/seedPools.ts`
- Create: `src/data/seedCatalysts.ts`
- Create: `src/data/index.ts`
- Test: `src/core/core.test.ts`

**Interfaces:**
- Consumes: Task 1 setup.
- Produces (exported from `src/core/index.ts` and `src/data/index.ts`):
  - Exact types: `DimensionKey`, `DIMENSION_META`, `WheelSlice`, `IdeaPack`, `SpinCombo`, `HistoryEntry`, `SavedIdea`, `ParentSnapshot`, `CompareCard`, `SprintSpark`, `SprintSession`, `AppPreferences`, `WorkspaceTab`, `CatalystLens`, `CatalystTemplate`, `PersistedState`, `AppState`, `AppAction`.
  - Pure utilities:
    - `createId(prefix: string): string`
    - `getActiveSlices(slices: WheelSlice[], packs: IdeaPack[], dimension: DimensionKey): WheelSlice[]`
    - `pickRandomSlice(candidates: WheelSlice[], recentIds: string[], rng?: () => number): WheelSlice | null`
    - `buildWheelWindow(candidates: WheelSlice[], winner: WheelSlice, maxSlices?: number, rng?: () => number): WheelSlice[]`
    - `spinComboFromPools(slices: WheelSlice[], packs: IdeaPack[], locks: Record<DimensionKey, boolean>, current: SpinCombo | null, recentByDim: Record<DimensionKey, string[]>, rng?: () => number): { ok: true; combo: SpinCombo; emptyDimensions: [] } | { ok: false; emptyDimensions: DimensionKey[] }`
    - `loadPersistedState(storage?: Pick<Storage, 'getItem'>): PersistedState`
    - `savePersistedState(state: PersistedState, storage?: Pick<Storage, 'setItem'>): boolean`
    - `playTickSound(enabled: boolean): void`
    - `exportIdeasToMarkdown(ideas: SavedIdea[]): string`
    - `serializeBackup(state: PersistedState): string`
    - `parseBackupJson(raw: string): { ok: true; data: PersistedState } | { ok: false; error: string }`
    - `mergeBackupState(current: PersistedState, incoming: PersistedState): PersistedState`
  - Store & hooks:
    - `AppProvider` (`initialState?: Partial<AppState>`)
    - `useAppStore(): { state: AppState; dispatch: React.Dispatch<AppAction> }`
    - `appReducer(state: AppState, action: AppAction): AppState`
    - Key `AppAction` types: `SET_TAB`, `SET_PREFERENCES`, `RECORD_SPIN`, `TOGGLE_LOCK`, `SET_CURRENT_COMBO`, `TOGGLE_PACK`, `ADD_PACK`, `RENAME_PACK`, `DELETE_PACK`, `ADD_SLICES`, `UPDATE_SLICE`, `DELETE_SLICE`, `TOGGLE_SLICE`, `IMPORT_PACK`, `RESET_BUILTIN_DEFAULTS`, `SAVE_IDEA`, `UPDATE_IDEA`, `DELETE_IDEA`, `LINK_IDEAS`, `UNLINK_IDEAS`, `ADD_TO_COMPARE`, `UPDATE_COMPARE_CARD`, `REMOVE_COMPARE_CARD`, `CLEAR_COMPARE`, `SYNC_COMPARE_TO_VAULT`, `SAVE_MASHUP_TO_VAULT`, `LINK_COMPARE_OR_VAULT_IDEAS`, `SPRINT_START`, `SPRINT_PAUSE`, `SPRINT_RESUME`, `SPRINT_TICK`, `SPRINT_FINISH`, `SPRINT_RESET`, `SPRINT_CAPTURE_SPARK`, `SPRINT_PROMOTE_SPARKS`, `IMPORT_BACKUP`, `CLEAR_HISTORY`, `DISMISS_NOTICE`.
  - Constants & seed re-exports: `STORAGE_KEY = 'idea-creator:v1'`, `COMPARE_MAX_CARDS = 6`, `HISTORY_MAX_ITEMS = 50`, `RECENT_ANTI_REPEAT_WINDOW = 10`, `WHEEL_WINDOW_SIZE = 12`, `SEED_PACKS`, `SEED_SLICES`, `SEED_CATALYSTS`.

- [ ] **Step 1: Write the failing unit tests in `src/core/core.test.ts`**
  Cover:
  1. **Seed dataset integrity:** `SEED_PACKS` has 4 packs (`everyday`, `surreal`, `web`, `future`); every pack × dimension has ≥25 unique non-empty slices (≥400 total); `SEED_CATALYSTS` has ≥40 templates across all 4 lenses with valid placeholders.
  2. **Random engine & anti-repeat + Review Focus #1 (zero enabled slices):** `pickRandomSlice` avoids `recentIds` when alternatives exist, falls back cleanly when pool ≤ window, returns `null` on empty pool; `buildWheelWindow` caps at 12 slices and ALWAYS includes `winner`; `spinComboFromPools` returns `{ ok: false, emptyDimensions: ['who'] }` when `who` has 0 enabled slices.
  3. **Storage & Review Focus #4 (corrupted storage, quota errors, malformed JSON backup):** `loadPersistedState` recovers cleanly from invalid JSON or wrong `version`; `savePersistedState` catches `QuotaExceededError` and returns `false` without throwing; `parseBackupJson` rejects invalid JSON/missing arrays with `{ ok: false, error }` without mutating state; `mergeBackupState` merges without duplicate IDs; `exportIdeasToMarkdown` includes title, all 4 dimensions, notes, tags, and catalyst prompt.
  4. **Reducer invariants & Review Focus #3 (Compare 6-card cap, Vault in-place sync vs copy, Mashup auto-promotion + `parentSnapshots`, bidirectional symmetric linking, deleted-parent cleanup):**
     - `ADD_TO_COMPARE` refuses a 7th card and sets a user-facing `notice` without overwriting existing 6 cards.
     - `SYNC_COMPARE_TO_VAULT` with `mode: 'update'` updates existing `SavedIdea` in place when `sourceIdeaId` is set; `mode: 'copy'` creates a new `SavedIdea`.
     - `SAVE_MASHUP_TO_VAULT` auto-saves any unsaved parent `CompareCard`s first, sets their `sourceIdeaId`, writes their IDs to `parentIds`, and stores `parentSnapshots`.
     - `LINK_COMPARE_OR_VAULT_IDEAS` auto-saves unsaved Compare cards and keeps `linkedIds` symmetric on both ideas.
     - `DELETE_IDEA` removes the deleted ID from every surviving idea's `linkedIds`, while keeping `parentSnapshots` intact on remixed children.
  5. **Sprint reducer actions:** `SPRINT_START` -> `SPRINT_TICK` decrements to `0` and transitions to `'finished'`; `SPRINT_CAPTURE_SPARK` logs spark; `SPRINT_PROMOTE_SPARKS` promotes selected sparks to Vault and/or Compare (respecting `COMPARE_MAX_CARDS`).

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/core/core.test.ts`
  - Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `src/core/types.ts`, `src/data/seedPools.ts`, `src/data/seedCatalysts.ts`, `src/data/index.ts`**
  - Define all interfaces in `src/core/types.ts` matching Section 6.1 of the spec plus `ParentSnapshot`, `CatalystLens`, `CatalystTemplate`, `Notice`, and `AppAction`.
  - Author 4 rich, creative, SFW seed packs in `src/data/seedPools.ts` (≥25 unique vivid items per dimension per pack = ≥400 entries) and ≥40 offline reframing prompts in `src/data/seedCatalysts.ts` across `website`, `twist`, `constraint`, and `audience`.

- [ ] **Step 4: Implement `ids.ts`, `random.ts`, `storage.ts`, `audio.ts`, `export.ts`, `store.tsx`, `index.ts`**
  - Implement pure functions and `appReducer` + `AppProvider` (with debounced `localStorage` persistence and URL hash `#spin`/`#sprint`/`#compare`/`#vault`/`#pools` initialization & sync).
  - Ensure `playTickSound` uses `window.AudioContext || webkitAudioContext` safely inside a `try/catch` (no-op in jsdom or muted mode).

- [ ] **Step 5: Run tests and typecheck**
  - Run: `npx vitest run src/core/core.test.ts` and `npm run typecheck`
  - Expected: All tests PASS, zero TypeScript errors.

- [ ] **Step 6: Commit Task 2**
  - Run: `git add src/core src/data` and `git commit -m "feat(core): add shared types, 400+ seed pools, catalysts, persistence, and store"`

---

## Phase 2: Parallel Feature Modules (6 Isolated Subagents)

> **Parallel Execution Note:** Tasks 3–8 have **zero overlapping files** and strictly import only from `src/core`, `src/components`, `lucide-react`, and their own `src/features/<name>/` directory. Each subagent builds and tests its own module on an isolated feature branch (or in parallel isolated directories) before merging cleanly into `main`.

### Task 3: Spin Wheels Engine & Spin Stage (`Agent A — src/features/wheels/`)

**Files:**
- Create: `src/features/wheels/physics.ts`
- Create: `src/features/wheels/SpinWheel.tsx`
- Create: `src/features/wheels/VibeMixerBar.tsx`
- Create: `src/features/wheels/ResultBanner.tsx`
- Create: `src/features/wheels/SpinStage.tsx`
- Create: `src/features/wheels/wheels.css`
- Create: `src/features/wheels/index.ts`
- Test: `src/features/wheels/wheels.test.tsx`

**Interfaces:**
- Consumes: `src/core` (`useAppStore`, `DIMENSION_META`, `DimensionKey`, `getActiveSlices`, `buildWheelWindow`, `spinComboFromPools`, `playTickSound`), `src/components` (`Button`, `Card`, `Badge`, `EmptyState`).
- Produces (`src/features/wheels/index.ts`):
  - `SpinStage` (`props: { catalystSlot?: React.ReactNode }`)
  - `SpinWheel` (reusable circular SVG wheel component)
  - `computeTargetRotation(currentDeg: number, winnerIndex: number, sliceCount: number, extraTurns?: number): number`
  - `easeOutCubic(t: number): number`

- [ ] **Step 1: Write the failing tests in `src/features/wheels/wheels.test.tsx`**
  Cover:
  1. `computeTargetRotation` lands accurately on the pointer segment for `winnerIndex` across slice counts (`1`, `4`, `12`).
  2. Renders all 4 wheels (**Who**, **Doing What**, **Where**, **For What**) and updates result banner after clicking **Spin All** (with `quickSpin: true` or fake timers so tests are deterministic and fast).
  3. Locking a wheel preserves its text when clicking **Spin All** while unlocked wheels update.
  4. **Review Focus #2 (keyboard shortcuts guard):** Pressing `Space` spins unlocked wheels and pressing `1` toggles lock on `who`, EXCEPT when focus is inside an `<input>` or `<textarea>`, where both are ignored.
  5. **Review Focus #1 (zero enabled slices):** Disabling all slices in `who` shows an actionable recovery banner naming the empty dimension with a button that dispatches `SET_TAB` to `'pools'`, without crashing.
  6. **Review Focus #5 (double-spin guard):** Rapidly clicking **Spin All** twice while a spin is active records only 1 history entry.
  7. Renders `catalystSlot` cleanly inside SpinStage when provided, and clicking **Save to Vault** / **Send to Compare** dispatches the corresponding store actions.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/features/wheels/wheels.test.tsx`
  - Expected: FAIL (modules not found).

- [ ] **Step 3: Implement `physics.ts`, `SpinWheel.tsx`, `VibeMixerBar.tsx`, `ResultBanner.tsx`, `SpinStage.tsx`, `wheels.css`, `index.ts`**
  - `SpinWheel.tsx`: Crisp SVG pie wheel (up to 12 readable slices with truncated labels + hover full text), top pointer triangle, smooth `requestAnimationFrame` ease-out deceleration (~1.8s–2.6s staggered per wheel, or ~200ms in Quick Spin mode), Web Audio tick on slice-boundary crossing, lock button, and individual wheel spin button.
  - `VibeMixerBar.tsx`: Quick pack filter pills (`Pure Chaos` all-packs button + individual pack toggles), Quick Spin toggle, and Sound toggle.
  - `ResultBanner.tsx`: Combines the 4 spun slices into one vivid readable creative sentence, with buttons: **Save to Vault**, **Send to Compare**, and **Copy**.
  - `SpinStage.tsx`: Responsive 2×2 wheel grid, Spin All CTA (`Space`), lock-all/unlock-all helper, empty-dimension alert banner, Result Banner, and `catalystSlot`.

- [ ] **Step 4: Run tests and typecheck**
  - Run: `npx vitest run src/features/wheels/wheels.test.tsx` and `npm run typecheck`
  - Expected: All tests PASS, zero TypeScript errors.

- [ ] **Step 5: Commit Task 3**
  - Run: `git add src/features/wheels` and `git commit -m "feat(wheels): build 4-wheel circular spin stage, physics, locks, and vibe mixer"`

---

### Task 4: Offline Creative Catalyst Engine (`Agent B — src/features/catalyst/`)

**Files:**
- Create: `src/features/catalyst/engine.ts`
- Create: `src/features/catalyst/CatalystCard.tsx`
- Create: `src/features/catalyst/catalyst.css`
- Create: `src/features/catalyst/index.ts`
- Test: `src/features/catalyst/catalyst.test.tsx`

**Interfaces:**
- Consumes: `src/core` (`useAppStore`, `SpinCombo`, `CatalystLens`, `CatalystTemplate`, `SEED_CATALYSTS`), `src/components` (`Button`, `Card`, `Badge`).
- Produces (`src/features/catalyst/index.ts`):
  - `CatalystCard` (`props: { combo: SpinCombo | null; compact?: boolean; onActivePromptChange?: (prompt: string | undefined) => void }`)
  - `interpolateCatalyst(template: string, combo: SpinCombo): string`
  - `pickNextCatalyst(templates: CatalystTemplate[], lens: CatalystLens | 'all', excludeId?: string, rng?: () => number): CatalystTemplate`

- [ ] **Step 1: Write the failing tests in `src/features/catalyst/catalyst.test.tsx`**
  Cover:
  1. `interpolateCatalyst` replaces `{who}`, `{doingWhat}`, `{where}`, `{forWhat}` cleanly (including multiple occurrences).
  2. `pickNextCatalyst` filters by lens (`website`, `twist`, `constraint`, `audience`, or `'all'`) and avoids returning `excludeId` when >1 template exists.
  3. `CatalystCard` renders a friendly prompt to spin first when `combo` is `null`; renders an interpolated catalyst when `combo` is set.
  4. Clicking **Shuffle Catalyst** changes the displayed prompt and notifies `onActivePromptChange`.
  5. Clicking **Save Idea + Catalyst** saves a `SavedIdea` in the store with `catalystPrompt` populated.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/features/catalyst/catalyst.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `engine.ts`, `CatalystCard.tsx`, `catalyst.css`, `index.ts`**
  - Clean lens filter tabs (`All`, `Website Concept`, `Mechanic & Twist`, `Tiny Constraint`, `Audience Flip`), highlighted prompt output, Shuffle button, Copy Prompt button, and 1-click Save Idea with Catalyst button.

- [ ] **Step 4: Run tests and typecheck**
  - Run: `npx vitest run src/features/catalyst/catalyst.test.tsx` and `npm run typecheck`
  - Expected: All tests PASS, zero TypeScript errors.

- [ ] **Step 5: Commit Task 4**
  - Run: `git add src/features/catalyst` and `git commit -m "feat(catalyst): add offline creative catalyst interpolation engine and card"`

---

### Task 5: Pools & Slice Studio (`Agent C — src/features/pools/`)

**Files:**
- Create: `src/features/pools/poolUtils.ts`
- Create: `src/features/pools/PackManager.tsx`
- Create: `src/features/pools/SliceList.tsx`
- Create: `src/features/pools/BulkAddModal.tsx`
- Create: `src/features/pools/PoolsStudio.tsx`
- Create: `src/features/pools/pools.css`
- Create: `src/features/pools/index.ts`
- Test: `src/features/pools/pools.test.tsx`

**Interfaces:**
- Consumes: `src/core` (`useAppStore`, `DIMENSION_META`, `DimensionKey`, `IdeaPack`, `WheelSlice`), `src/components` (`Button`, `Card`, `Badge`, `Modal`, `EmptyState`).
- Produces (`src/features/pools/index.ts`):
  - `PoolsStudio` (no required props)
  - `parseBulkLines(raw: string, existingTexts: string[]): string[]`
  - `serializePackExport(pack: IdeaPack, slices: WheelSlice[]): string`
  - `parsePackImport(raw: string): { ok: true; pack: Omit<IdeaPack, 'id' | 'isCustom'>; slices: Array<{ dimension: DimensionKey; text: string }> } | { ok: false; error: string }`

- [ ] **Step 1: Write the failing tests in `src/features/pools/pools.test.tsx`**
  Cover:
  1. `parseBulkLines` trims whitespace, strips empty lines, and deduplicates case-insensitively against both existing slices and duplicate pasted lines.
  2. `parsePackImport` round-trips `serializePackExport` and returns `{ ok: false, error }` on malformed JSON or missing slices.
  3. Switching dimension tabs (`Who`, `Doing What`, `Where`, `For What`) filters displayed slices and shows active counts per dimension.
  4. Adding a single custom slice, bulk-pasting multiple slices, editing a slice's text, toggling a slice off/on, and deleting a custom slice update store state accurately.
  5. Creating a custom pack, toggling a pack on/off, and clicking **Reset Built-In Defaults** (confirming modal) restores built-in slices while keeping custom packs intact.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/features/pools/pools.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `poolUtils.ts`, `PackManager.tsx`, `SliceList.tsx`, `BulkAddModal.tsx`, `PoolsStudio.tsx`, `pools.css`, `index.ts`**
  - Show live warning badge if any dimension drops to 0 active slices.
  - Provide quick pack toggles, new custom pack form, JSON pack import/export, search filter inside slices, inline slice editing, bulk-add modal, and confirmation modal for Reset Defaults.

- [ ] **Step 4: Run tests and typecheck**
  - Run: `npx vitest run src/features/pools/pools.test.tsx` and `npm run typecheck`
  - Expected: All tests PASS, zero TypeScript errors.

- [ ] **Step 5: Commit Task 5**
  - Run: `git add src/features/pools` and `git commit -m "feat(pools): build Pools and Slice Studio with custom packs and JSON import/export"`

---

### Task 6: Sprint Mode (`Agent D — src/features/sprint/`)

**Files:**
- Create: `src/features/sprint/timerUtils.ts`
- Create: `src/features/sprint/SprintRunner.tsx`
- Create: `src/features/sprint/SprintReview.tsx`
- Create: `src/features/sprint/SprintMode.tsx`
- Create: `src/features/sprint/sprint.css`
- Create: `src/features/sprint/index.ts`
- Test: `src/features/sprint/sprint.test.tsx`

**Interfaces:**
- Consumes: `src/core` (`useAppStore`, `spinComboFromPools`, `DIMENSION_META`, `COMPARE_MAX_CARDS`, `playTickSound`), `src/components` (`Button`, `Card`, `Badge`, `EmptyState`).
- Produces (`src/features/sprint/index.ts`):
  - `SprintMode` (no required props)
  - `formatCountdown(seconds: number): string`
  - `clampCustomMinutes(minutes: number): number`

- [ ] **Step 1: Write the failing tests in `src/features/sprint/sprint.test.tsx`**
  Cover:
  1. `formatCountdown` formats `300 -> '05:00'`, `65 -> '01:05'`, `0 -> '00:00'`; `clampCustomMinutes` clamps to `1..60`.
  2. Idle view allows picking 3 / 5 / 10 min or custom minutes and starting a sprint (which spins an initial combo automatically).
  3. While running: typing a 1-line spark note and pressing `Enter` captures the spark in `state.sprint.sparks`, clears the input, and spins the next combo.
  4. Pause / Resume / Finish Early transitions work cleanly; **Review Focus #1:** if a dimension has 0 enabled slices, Sprint shows a clear recovery message with button to Pools Studio.
  5. **Review Focus #3 (Compare 6-card cap during bulk promotion):** In `SprintReview`, checking sparks and clicking **Save Selected to Vault** saves all selected sparks; clicking **Send Selected to Compare** fills up to the 6-card cap and displays clear feedback if some couldn't fit.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/features/sprint/sprint.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `timerUtils.ts`, `SprintRunner.tsx`, `SprintReview.tsx`, `SprintMode.tsx`, `sprint.css`, `index.ts`**
  - Note on **Review Focus #5:** `SprintMode` does NOT own its own private `setInterval` that dies on unmount — it reads `state.sprint.remainingSec` from the shared store (driven by the single top-level interval in `App.tsx`, and tested cleanly via `SPRINT_TICK` dispatch).

- [ ] **Step 4: Run tests and typecheck**
  - Run: `npx vitest run src/features/sprint/sprint.test.tsx` and `npm run typecheck`
  - Expected: All tests PASS, zero TypeScript errors.

- [ ] **Step 5: Commit Task 6**
  - Run: `git add src/features/sprint` and `git commit -m "feat(sprint): add Sprint Mode rapid ideation runner and batch promotion review"`

---

### Task 7: Compare & Mashup Board (`Agent E — src/features/compare/`)

**Files:**
- Create: `src/features/compare/mashupUtils.ts`
- Create: `src/features/compare/CompareCardItem.tsx`
- Create: `src/features/compare/MashupComposer.tsx`
- Create: `src/features/compare/LinkIdeasModal.tsx`
- Create: `src/features/compare/CompareBoard.tsx`
- Create: `src/features/compare/compare.css`
- Create: `src/features/compare/index.ts`
- Test: `src/features/compare/compare.test.tsx`

**Interfaces:**
- Consumes: `src/core` (`useAppStore`, `spinComboFromPools`, `COMPARE_MAX_CARDS`, `DIMENSION_META`, `DimensionKey`, `CompareCard`), `src/components` (`Button`, `Card`, `Badge`, `Modal`, `EmptyState`).
- Produces (`src/features/compare/index.ts`):
  - `CompareBoard` (`props: { renderCatalyst?: (combo: SpinCombo) => React.ReactNode }`)
  - `buildMashupDraft(selections: Partial<Record<DimensionKey, { cardId: string; text: string }>>): { isComplete: boolean; parentCardIds: string[] }`

- [ ] **Step 1: Write the failing tests in `src/features/compare/compare.test.tsx`**
  Cover:
  1. Empty state offers **Spin New Candidate** button that adds a fresh card to the board; **Review Focus #3:** when 6 cards exist, **Spin New Candidate** is disabled with a clear `6 / 6 slots full` indicator.
  2. Rating a card (1–5 stars) and editing its title/notes updates `CompareCard`; for a Vault-backed card (`sourceIdeaId` set), **Save Changes to Vault** updates the existing `SavedIdea` in place while **Save as Copy** creates a second `SavedIdea`.
  3. **Mashup Composer:** Clicking `who` chip from Card 1, `doingWhat` from Card 2, `where` from Card 1, and `forWhat` from Card 2 enables **Save Mashup to Vault**, which auto-promotes unsaved parent cards and saves the hybrid with both `parentIds` and `parentSnapshots`.
  4. **Bidirectional Linking:** Opening **Link Ideas** on an unsaved Compare card and linking it to a Vault idea (or another Compare card) auto-promotes unsaved card(s) and records symmetric `linkedIds` in the Vault.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/features/compare/compare.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `mashupUtils.ts`, `CompareCardItem.tsx`, `MashupComposer.tsx`, `LinkIdeasModal.tsx`, `CompareBoard.tsx`, `compare.css`, `index.ts`**
  - Make each dimension chip inside every Compare Card clearly clickable to slot into the sticky Mashup Composer bar, highlighting selected source chips with dimension accents.

- [ ] **Step 4: Run tests and typecheck**
  - Run: `npx vitest run src/features/compare/compare.test.tsx` and `npm run typecheck`
  - Expected: All tests PASS, zero TypeScript errors.

- [ ] **Step 5: Commit Task 7**
  - Run: `git add src/features/compare` and `git commit -m "feat(compare): build Compare Board, slice-by-slice Mashup Composer, and bidirectional linking"`

---

### Task 8: Idea Vault & Spin History (`Agent F — src/features/vault/`)

**Files:**
- Create: `src/features/vault/vaultFilters.ts`
- Create: `src/features/vault/IdeaDetailModal.tsx`
- Create: `src/features/vault/HistoryList.tsx`
- Create: `src/features/vault/ExportImportBar.tsx`
- Create: `src/features/vault/VaultView.tsx`
- Create: `src/features/vault/vault.css`
- Create: `src/features/vault/index.ts`
- Test: `src/features/vault/vault.test.tsx`

**Interfaces:**
- Consumes: `src/core` (`useAppStore`, `DIMENSION_META`, `SavedIdea`, `exportIdeasToMarkdown`, `serializeBackup`, `parseBackupJson`), `src/components` (`Button`, `Card`, `Badge`, `Modal`, `EmptyState`).
- Produces (`src/features/vault/index.ts`):
  - `VaultView` (`props: { renderCatalyst?: (combo: SpinCombo) => React.ReactNode }`)
  - `filterAndSortIdeas(ideas: SavedIdea[], opts: { query: string; tag: string | null; starredOnly: boolean; sortBy: 'newest' | 'rating' | 'updated' }): SavedIdea[]`

- [ ] **Step 1: Write the failing tests in `src/features/vault/vault.test.tsx`**
  Cover:
  1. `filterAndSortIdeas` filters by search query (across title, combo dimensions, notes, tags), selected tag, starred-only toggle, and sorts accurately by `newest`, `rating`, and `updated`.
  2. Switching between **Saved Ideas** and **Spin History** sub-tabs works; from History, user can click **Save to Vault** or **Compare**.
  3. Opening `IdeaDetailModal` edits title, notes, comma-separated tags, rating, star toggle, and saves changes back to store.
  4. **Review Focus #3 (deleted-parent mashup lineage):** A mashup whose parent ID was deleted from the Vault still renders `"Remixed from <snapshot title>"` cleanly using `parentSnapshots` without crashing, while live linked ideas are clickable to jump to that linked idea's detail modal.
  5. **Review Focus #4 (malformed JSON backup import):** Uploading/pasting malformed JSON in `ExportImportBar` displays a clear inline error message and leaves existing Vault ideas completely untouched; valid JSON import supports both **Merge** and **Replace** modes.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/features/vault/vault.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `vaultFilters.ts`, `IdeaDetailModal.tsx`, `HistoryList.tsx`, `ExportImportBar.tsx`, `VaultView.tsx`, `vault.css`, `index.ts`**
  - Clean two-tab Vault view, tag cloud filter pills, inline star/compare/delete controls, Markdown copy/download, and JSON full backup export + modal/file import with Merge vs. Replace toggle.

- [ ] **Step 4: Run tests and typecheck**
  - Run: `npx vitest run src/features/vault/vault.test.tsx` and `npm run typecheck`
  - Expected: All tests PASS, zero TypeScript errors.

- [ ] **Step 5: Commit Task 8**
  - Run: `git add src/features/vault` and `git commit -m "feat(vault): add Idea Vault, spin history, lineage viewer, and Markdown/JSON backup"`

---

## Phase 3: Integration, End-to-End Verification & Production Check (Lead Agent)

### Task 9: App Shell Wiring, Global Sprint Ticker & Full-Workspace Verification

**Files:**
- Create: `src/App.tsx`
- Create: `src/main.tsx`
- Create: `src/App.css`
- Test: `src/App.test.tsx`

**Interfaces:**
- Consumes: `src/core` (`AppProvider`, `useAppStore`, `WorkspaceTab`), `src/components`, and the 6 barrel exports (`src/features/{wheels,catalyst,pools,sprint,compare,vault}`).
- Produces: Complete runnable application entry point (`src/main.tsx` + `src/App.tsx`).

- [ ] **Step 1: Write the failing cross-feature integration tests in `src/App.test.tsx`**
  Cover:
  1. Top navigation switches cleanly across all 5 tabs (`#spin`, `#sprint`, `#compare`, `#vault`, `#pools`), syncs `window.location.hash`, and shows live badges for Compare count and Vault count.
  2. End-to-end flow: Spin All on Spin Stage -> Catalyst prompt updates -> Save Idea with Catalyst -> switch to Vault -> verify saved idea & catalyst prompt appear -> send to Compare -> verify Compare count badge updates.
  3. **Review Focus #5 (Sprint timer surviving tab switches):** Start a Sprint on Sprint Mode -> switch to Vault tab -> advance fake timers by 3 seconds -> verify the live countdown badge in the top nav decreased by 3 seconds with zero double-tick drift -> switch back to Sprint Mode and confirm remaining time matches.
  4. Dismissible toast/notice banner renders store notices (e.g., Compare Board full, Idea saved) and clears cleanly.

- [ ] **Step 2: Run test to verify it fails**
  - Run: `npx vitest run src/App.test.tsx`
  - Expected: FAIL.

- [ ] **Step 3: Implement `src/App.tsx`, `src/App.css`, `src/main.tsx`**
  - Single `useEffect` interval in `AppShell` ticks `SPRINT_TICK` once per second while `state.sprint.status === 'running'`.
  - Pass `<CatalystCard combo={state.currentCombo} />` via `catalystSlot` into `<SpinStage />`, and pass a compact `renderCatalyst={(combo) => <CatalystCard combo={combo} compact />}` prop into `<CompareBoard />` and `<VaultView />` (preserving strict module isolation!).
  - Clean sticky top header with brand mark, 5 workspace tabs with live counts/sprint pill, global Sound toggle, and toast notice bar.

- [ ] **Step 4: Run full verification suite (tests, typecheck, production build)**
  - Run: `npx vitest run`
  - Run: `npm run typecheck`
  - Run: `npm run build`
  - Verify `dist/index.html` references relative `./assets/...` paths (ready for both GitHub Pages subpath and Vercel root).
  - Expected: Every unit & integration test PASSES, zero TS errors, clean `dist/` bundle.

- [ ] **Step 5: Live browser visual & interactive QA**
  - Start local Vite dev/preview server and verify in browser: 4 circular wheels animate smoothly, locking & re-spinning works, Catalyst shuffles & saves, Sprint timer runs & promotes sparks, Compare Mashup & linking work, Vault search & Markdown/JSON export work, Pools custom slice add works, responsive layout has no horizontal overflow or console errors.

- [ ] **Step 6: Final commit & local Git check**
  - Verify `git status` is clean, `git log --oneline` shows clean milestone history on `main`, and summarize ready-to-push GitHub / Vercel / GitHub Pages instructions for the user.
