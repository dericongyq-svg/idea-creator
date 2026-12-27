# Idea Creator — Design Document

**Date:** 2026-12-27  
**Status:** Ready for User Approval  
**Project Size:** Full project (modular client-side web application)

---

## 1. Intent & Why

**Idea Creator** is a standalone, 100% client-side creative spin-wheel web application (zero backend or API dependencies) designed to help the user think more creatively and generate unique concepts for their tasks and future websites.

The core creative mechanic is **forced combinatorial randomness**: every spin pulls from four independent, highly random dimensions:

1. **Who** — different kinds of people, characters, roles, or audiences
2. **Doing What** — different kinds of actions, activities, or verbs
3. **Where (Environment)** — different settings, worlds, or contexts
4. **For What** — the purpose, goal, stakes, or twist behind the action

By colliding unexpected slices across all four wheels — and wrapping that spin mechanic in a full brainstorm workspace — the user can rapidly spark unusual ideas, remix pieces they like, run timed ideation sprints, compare/mash up competing directions, and keep a persistent vault of their best website and project ideas.

The user's top priorities are **strong functionality first** and a **user-friendly, uncluttered UI**, built with **clean modular file separation** so different AI agents can build independent parts in separate files without stepping on each other.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Tactile, genuinely random 4-wheel spinning:** Spin all 4 circular wheels together (or individually), lock any wheels worth keeping, and re-spin the unlocked ones.
- **100% standalone & instant (Option 1):** Zero API keys, zero network dependency, zero latency — powered by a rich built-in dataset plus full user customization.
- **Level C Full Brainstorm Workspace without UI clutter:** Organize the richer toolkit into 5 clean top-level workspace tabs so the main Spin Stage remains crisp and inviting:
  1. **Spin Stage** (4 circular spin wheels, Vibe/Pool mixer, lock & re-spin, result card, 1-click offline Catalyst prompts, quick Save / Send to Compare)
  2. **Sprint Mode** (timed rapid-fire spin-and-capture sessions with summary promotion to Vault or Compare)
  3. **Compare & Mashup Board** (side-by-side comparison of candidate spins, ratings/notes, slice-by-slice Mashup Composer, and idea linking)
  4. **Idea Vault** (saved ideas + spin history, personal project title/notes/tags, search/filter, linked ideas, Markdown & JSON export/import)
  5. **Pools & Slice Studio** (browse/toggle built-in packs, add/edit/delete custom slices and custom packs, import/export packs as JSON, reset defaults)
- **Strict multi-agent modular boundaries:** Every feature lives in its own isolated directory (`src/features/<feature>/`) behind a shared typed core (`src/core/`), so separate AI subagents can implement and unit-test each module in parallel.
- **GitHub & live deployment ready:** Clean Git history from day one for branching/merging/pushing to GitHub, and zero-cost static hosting on **GitHub Pages** or **Vercel**.

### Non-Goals
- No AI API calls, prompt-generation backends, or API key configuration.
- No server-side database, user accounts, or multi-device real-time cloud sync (backup/transfer uses explicit JSON export/import).
- No multiplayer or social sharing feeds.

### Anti-Goals (Failure Modes to Avoid)
- **Dashboard soup:** Cramming timers, comparison tables, pool editors, and vault lists onto the same screen as the 4 wheels.
- **Shallow randomness:** Tiny pools (e.g., 10 items per wheel) that repeat within minutes and feel stale.
- **Lifeless spinning:** Instant text swaps instead of smooth physical wheel deceleration and visual pointer feedback.
- **Monolithic tangled files:** Cross-feature imports that break parallel agent work or cause painful Git merge conflicts.
- **Silent data loss:** Losing saved ideas or custom slices on reload, bad JSON imports, or schema changes.

---

## 3. Constraints

- **Local toolchain:** Windows environment with Node `v24.20.0` and npm `11.19.0`.
- **GitHub & live deployment scope (confirmed by user):**
  - **Hosting targets:** Ready for **both GitHub Pages and Vercel** — Vite configured with relative `base: './'` and hash-synced tab navigation (`#spin`, `#sprint`, `#compare`, `#vault`, `#pools`) so it works identically on Vercel root URLs and GitHub Pages repo subpaths, plus a ready-to-use `.github/workflows/deploy.yml` for GitHub Pages auto-deployment.
  - **Build-time Git workflow:** **Clean local Git + deploy config ready** — initialize the local Git repository on `main`, use clean feature branches and milestone commits/merges locally during development, and stop at a locally verified production build & repo (pushing to GitHub and triggering live deployment only when the user asks).
- **100% client-side & local persistence (no PWA Service Worker in v1):** Once loaded in the browser, every feature runs locally with zero network or API calls; browser `localStorage` under a versioned key (`idea-creator:v1`) handles persistence with schema validation, graceful fallback if storage is unavailable/full, and full JSON export/import backup. (True offline-reload Service Worker / PWA caching is intentionally omitted in v1 to avoid stale-cache deployment issues and can be added later if desired.)
- **Accessibility & usability:** Full keyboard support for core spinning (`Space` to spin unlocked wheels, `1`–`4` to lock/unlock individual wheels when not typing in an input), responsive layout across desktop and mobile viewports, and a mute toggle for synthesized tick audio (muted or gentle by default; never blocks interaction).
- **Module isolation rule:** Feature modules under `src/features/*` may only import from `src/core/*`, `src/components/*`, and their own folder. Cross-feature actions flow strictly through shared state/actions in `src/core/store.tsx`.

---

## 4. Approaches Considered & Selected

### Approach 1 — React + TypeScript + Vite Modular Workspace *(Selected by user)*
- **Structure:** Small shared typed core (`src/core/`, `src/data/`, `src/components/`, `src/styles/`) plus 6 isolated feature modules (`wheels`, `catalyst`, `pools`, `sprint`, `compare`, `vault`), each with its own UI components, logic helpers, and Vitest unit tests.
- **Why selected:** TypeScript interfaces serve as an exact compile-time contract between parallel AI subagents; produces a tiny, fast static bundle for free GitHub Pages / Vercel hosting; minimal config boilerplate keeps Git diffs and merges clean.
- **Tradeoff:** Uses a standard `npm run dev` / `npm run build` workflow rather than opening a raw `.html` file straight from disk.

### Approach 2 — Zero-Build Vanilla HTML + ES Modules *(Not selected)*
- **Structure:** Plain `index.html` + separate vanilla `.js` files communicating through an event bus.
- **Tradeoff:** Managing complex interactive state across 5 workspaces (active sprint timer, mashup slice picker, live pool editing, vault search/linking) without TypeScript or a component framework becomes brittle and raises integration risk across parallel agents.

### Approach 3 — Next.js Full-Stack App *(Not selected)*
- **Structure:** App Router pages per workspace (`/spin`, `/sprint`, `/compare`, `/vault`, `/pools`).
- **Tradeoff:** Unnecessary server/client boundary complexity for a 100% standalone browser tool and extra friction for plain GitHub Pages static deployment.

---

## 5. Product & Architecture Specification

### 5.1 Decisions Confirmed by User
- **Core mechanic:** 4 random wheels (**Who**, **Doing What**, **Where / Environment**, **For What**), everything highly random, used to spark creative ideas for tasks and unique websites.
- **Data source:** Option 1 — Instant Standalone (curated built-in pools + user customization, no AI API).
- **Scope:** Level C — Full Brainstorm Workspace (Spin Stage, Vibe/Pool Mixer, Offline Idea Catalyst, Custom Pool Editor, Sprint Mode, Compare & Mashup Board, Idea Vault).
- **Execution style:** Separated into clean independent modules/files built by separate AI agents.
- **Git & deployment:** Ready for **both GitHub Pages and Vercel**; handled via **clean local Git + deploy config ready** during build (local branches/milestone commits/merges + `.github/workflows/deploy.yml` included; user controls when to push to GitHub and deploy live).
- **Stack:** Approach 1 — React + TypeScript + Vite.

### 5.2 Design & Architecture Calls Made by Architect *(for user review)*

The following concrete product and technical calls fill in details not specified by the user; any of these can be adjusted before planning:

1. **5-Tab Workspace Layout (`#spin`, `#sprint`, `#compare`, `#vault`, `#pools`):**
   - Top navigation bar keeps all 5 views one click away, with live badge counts (e.g., active Sprint timer indicator if running, Compare tray count, Vault saved count).
   - **Spin Stage** is the default landing view so opening the site immediately puts the 4 wheels front and center.

2. **Four Simultaneous Circular Spin Wheels (Canvas/SVG + Physics):**
   - Rendered in a clean 2×2 responsive grid on desktop/tablet (and clean compact grid/stack on narrow screens).
   - Each wheel shows a vivid slice of active candidates (when a pool has >12 active items, the wheel renders a 12-slice visual window sampled fresh per spin that always includes the randomly selected winning slice so labels stay readable and never turn into microscopic slivers).
   - Smooth ease-out rotational physics (~1.8s–2.6s staggered stop left-to-right so each reveal builds anticipation!), optional Web Audio API tick sounds (no external MP3 files needed), plus a "Quick Spin" toggle for ultra-rapid brainstorming.
   - Anti-repeat memory: tracks the last 10 results per wheel during a session so consecutive spins never feel repetitive while still sampling uniformly across all active entries.

3. **Built-In Seed Library (`src/data/seedPools.ts`):**
   - Four distinct built-in packs users can mix freely (multi-select checkboxes per pack, or quick presets like **Pure Chaos [All Packs]**, **Everyday**, **Surreal & Sci-Fi**, **Web & Product**):
     - **Everyday & Human** — relatable roles, quirky daily actions, real-world spaces, human motivations
     - **Wild & Surreal** — weird characters, bizarre activities, impossible environments, absurd stakes
     - **Web & Product** — niche internet communities, digital behaviors, browser/device contexts, indie-maker goals
     - **Future & Culture** — speculative roles, creative rituals, atmospheric settings, cultural/social goals
   - **Volume target:** At least **25 unique entries per dimension per pack** (100+ items per wheel, 400+ total entries = over **100,000,000** unique 4-part combinations out of the box).

4. **Offline Idea Catalyst Engine (`src/features/catalyst/`):**
   - Located cleanly right beneath the Spin Result banner on the Spin Stage (and available inside Compare & Vault).
   - Uses 40+ curated offline reframing templates across 4 lenses:
     - **Website Concept** (e.g., *"Turn this into a 1-page website: what single interactive tool would {who} open while {doingWhat} {where}?"*)
     - **Mechanic & Twist** (e.g., *"What if this worked in reverse — users only succeed when they avoid {forWhat}?"*)
     - **Tiny Constraint** (e.g., *"Design a version with zero text — only sound, color, or motion — for {who}."*)
     - **Audience Flip** (e.g., *"Keep '{doingWhat} {where}', but build it for a complete beginner trying to learn."*)
   - Clicking **Shuffle Catalyst** cycles fresh angles for the current combo; saving an idea optionally attaches the active catalyst prompt.

5. **Sprint Mode (`src/features/sprint/`):**
   - Dedicated distraction-free rapid-ideation view with preset timers (**3 min**, **5 min**, **10 min**, or custom minutes), Pause/Resume, and Reset.
   - Features a compact 4-slot rapid spinner (or full spin trigger) paired with a fast **"Capture Spark"** input: spin → type a quick 1-line website/task idea → hit Enter to log it to the current sprint list and automatically advance/spin again.
   - When the sprint finishes (or user ends early), a **Sprint Review** summary lists all captured sparks with checkboxes to bulk-save chosen ones into the **Idea Vault** or send top contenders to the **Compare Board**.
   - Navigating away while a sprint timer is running keeps the timer alive in shared store state with a subtle countdown badge in the top nav.

6. **Compare & Mashup Board (`src/features/compare/`):**
   - Holds up to **6 candidate ideas/combos** side-by-side (sent from Spin Stage, Sprint Review, or Vault, or added directly via a "Spin New Candidate" button on the board).
   - Each card supports a 1–5 star rating, a short working title/note, and a save/sync action to the Vault.
   - **Vault Identity & Sync Rule *(Architect's call)*:** If a Compare card came from the Vault (`sourceIdeaId` is set), clicking **Save Changes to Vault** updates that existing `SavedIdea` in place (title, notes, rating, `updatedAt`) rather than creating a duplicate; users can also explicitly choose **Save as Copy** to fork it.
   - **Mashup Composer & Lineage Rule *(Architect's call)*:** Users can click any individual dimension chip (**Who**, **Doing What**, **Where**, **For What**) across different cards on the board to assemble a brand-new **Hybrid Mashup**. When saving a mashup to the Vault, any unsaved parent Compare cards contributing slices are automatically promoted/saved to the Vault first (recording their Vault IDs in `parentIds`), and lightweight `parentSnapshots` (`{ id, title }`) are also stored on the mashup so `"Remixed from…"` badges stay intact even if a parent is later deleted from the Vault.
   - **Bidirectional Idea Linking Rule *(Architect's call)*:** Links (`linkedIds`) always reference persistent `SavedIdea` IDs and are kept symmetric by `src/core/store.tsx`. If a user links an unsaved Compare card, the store seamlessly promotes it to the Vault first (assigning `sourceIdeaId`) so links never break when the 6-slot Compare tray is cleared.

7. **Idea Vault & History (`src/features/vault/`):**
   - Two clean sub-tabs: **Saved Ideas** and **Recent Spin History** (last 50 spins automatically recorded so a great spin is never accidentally lost!).
   - Saved ideas support: custom project title, detailed notes, custom tags, favorite/star toggle, attached Catalyst prompt, mashup lineage badges ("Remixed from…"), and clickable linked ideas.
   - Search bar + tag filter + favorites-only toggle + sort (Newest, Highest Rated, Recently Updated).
   - **Export / Import:**
     - Export selected or all Saved Ideas as clean **Markdown (`.md`)** (ready to paste into Notion, GitHub, or docs).
     - Full **JSON Backup Export & Import** (restores Vault, Custom Pools, Compare Board, and Preferences with validation and merge-or-replace choice).

8. **Pools & Slice Studio (`src/features/pools/`):**
   - Switch between the 4 dimensions (**Who**, **Doing What**, **Where**, **For What**) and inspect/filter slices by pack.
   - Toggle individual packs or individual slices on/off without deleting them.
   - Add single slices or bulk-paste multi-line lists into any dimension, edit/delete custom slices, and create/rename/delete custom themed packs.
   - Import/export custom packs as JSON and safely "Reset Built-In Defaults" (with confirmation) without wiping custom packs unless explicitly requested.

---

## 6. Shared Data Contract & Multi-Agent Module Map

To allow separate AI agents to build features cleanly in parallel without conflicts, all modules adhere to one shared core contract.

### 6.1 Core Data Types (`src/core/types.ts`)
- `DimensionKey = 'who' | 'doingWhat' | 'where' | 'forWhat'`
- `WheelSlice`: `{ id: string; dimension: DimensionKey; text: string; packId: string; enabled: boolean; isCustom: boolean }`
- `IdeaPack`: `{ id: string; name: string; description: string; color: string; enabled: boolean; isCustom: boolean }`
- `SpinCombo`: `{ who: string; doingWhat: string; where: string; forWhat: string; sliceIds?: Partial<Record<DimensionKey, string>> }`
- `HistoryEntry`: `{ id: string; combo: SpinCombo; spunAt: string; activePackIds: string[] }`
- `SavedIdea`: `{ id: string; title: string; combo: SpinCombo; notes: string; tags: string[]; rating: number; starred: boolean; catalystPrompt?: string; parentIds: string[]; parentSnapshots: { id: string; title: string }[]; linkedIds: string[]; createdAt: string; updatedAt: string }`
- `CompareCard`: `{ id: string; sourceIdeaId?: string; combo: SpinCombo; title: string; notes: string; rating: number; addedAt: string }`
- `SprintSpark`: `{ id: string; combo: SpinCombo; note: string; capturedAt: string; promoted: boolean }`
- `SprintSession`: `{ status: 'idle' | 'running' | 'paused' | 'finished'; durationSec: number; remainingSec: number; sparks: SprintSpark[]; startedAt?: string }`
- `AppPreferences`: `{ soundEnabled: boolean; quickSpin: boolean; activeTab: WorkspaceTab }`
- `WorkspaceTab = 'spin' | 'sprint' | 'compare' | 'vault' | 'pools'`

### 6.2 Directory & Parallel Subagent Ownership

| Phase / Owner | Directory / Files | Responsibility |
|---|---|---|
| **Phase 1: Foundation** *(Lead Agent — sequential first)* | `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, `.gitignore`, `.github/workflows/deploy.yml`, `src/styles/*`, `src/components/*`, `src/core/*`, `src/data/*` | Project scaffold, local Git init on `main`, GitHub Pages + Vercel static deploy config, design system tokens & reusable primitives (`Button`, `Card`, `Badge`, `Modal`, `EmptyState`), core types, `localStorage` persistence, central store/reducer, Web Audio helper, Markdown/JSON export utils, 400+ seed pool entries & 40+ catalyst templates. |
| **Phase 2 — Agent A: Wheels** | `src/features/wheels/*` | Circular spin wheel renderer & physics, lock/respin controls, Vibe/Pack quick-bar, keyboard shortcuts, Spin Stage layout, Result Banner, unit tests. |
| **Phase 2 — Agent B: Catalyst** | `src/features/catalyst/*` | Offline catalyst lens engine, dynamic template interpolation, lens category selector, Spin Stage catalyst card, unit tests. |
| **Phase 2 — Agent C: Pools** | `src/features/pools/*` | Pools & Slice Studio UI, pack toggles, single & bulk slice creation, edit/delete/toggle slices, custom pack manager, pack JSON import/export, unit tests. |
| **Phase 2 — Agent D: Sprint** | `src/features/sprint/*` | Sprint Mode timer controls, rapid spin-and-capture loop, session review & batch promotion to Vault/Compare, unit tests. |
| **Phase 2 — Agent E: Compare** | `src/features/compare/*` | Compare & Mashup Board (up to 6 cards), star ratings, slice-by-slice Mashup Composer, bidirectional idea linking, unit tests. |
| **Phase 2 — Agent F: Vault** | `src/features/vault/*` | Idea Vault & Spin History views, search/tag/star/sort filters, inline idea editor, lineage & link viewer, Markdown & full JSON backup export/import, unit tests. |
| **Phase 3: Integration & Verification** *(Lead Agent)* | `src/App.tsx`, `src/main.tsx`, cross-feature integration tests | Merge feature branches cleanly into `main`, wire all 6 features into the 5-tab workspace shell, verify all cross-feature flows (Spin → Catalyst → Vault/Compare, Sprint → Vault/Compare, Compare Mashup → Vault), run full test suite + TypeScript check + production `vite build` + local browser verification (ready to push to GitHub / deploy to GitHub Pages or Vercel when you say so). |

---

## 7. Left to the Builder

The following implementation details are intentionally left to the implementation plan and builders (constrained by the goals and anti-goals above):
- **Visual design tokens:** Exact color palette (modern, crisp, light-first creative studio aesthetic with distinct accent hues for the 4 wheel dimensions so each wheel is instantly recognizable), typography pairing, spacing scale, and CSS approach (shared CSS custom properties + modular CSS files so all 6 parallel subagents inherit one cohesive look automatically).
- **Wheel rendering medium:** SVG vs. HTML5 Canvas for the circular spin wheels (either is acceptable as long as text stays crisp on Retina displays, spin deceleration is smooth at 60fps, and wheel slice click/lock states are accessible).
- **Exact copy of seed entries & catalyst prompts:** Builders author the 400+ seed entries and 40+ catalyst templates meeting the criteria of vivid, concrete, varied, SFW, and non-cliché creative prompts.
- **Test granularity:** Each feature module must ship with Vitest unit tests covering its core pure logic (random sampling & anti-repeat, catalyst interpolation, mashup lineage, export/import validation, timer transitions, vault filtering) plus integration verification of the full app.
