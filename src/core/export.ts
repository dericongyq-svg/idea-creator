import { COMPARE_MAX_CARDS, HISTORY_MAX_ITEMS } from './types';
import { validatePersistedState } from './storage';
import type { PersistedState, SavedIdea } from './types';

function mergeById<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  const seen = new Set<string>(current.map((item) => item.id));
  const result = current.map((item) => ({ ...item }));

  for (const item of incoming) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      result.push({ ...item });
    }
  }

  return result;
}

/**
 * Formats saved ideas into a clean, readable Markdown document.
 */
export function exportIdeasToMarkdown(ideas: SavedIdea[]): string {
  const lines: string[] = ['# Saved Ideas', ''];

  if (ideas.length === 0) {
    lines.push('_No saved ideas yet._');
    return lines.join('\n');
  }

  for (const idea of ideas) {
    const title = idea.title.trim() || 'Untitled Idea';
    const starBadge = idea.starred ? ' ★' : '';
    lines.push(`## ${title}${starBadge}`, '');

    const metaParts: string[] = [`Rating: ${idea.rating}/5`];
    if (idea.tags.length > 0) {
      metaParts.push(`Tags: ${idea.tags.map((tag) => `#${tag}`).join(' ')}`);
    }
    lines.push(`_${metaParts.join(' · ')}_`, '');

    lines.push(`- **Who:** ${idea.combo.who}`);
    lines.push(`- **Doing What:** ${idea.combo.doingWhat}`);
    lines.push(`- **Where:** ${idea.combo.where}`);
    lines.push(`- **For What:** ${idea.combo.forWhat}`);

    if (idea.catalystPrompt && idea.catalystPrompt.trim().length > 0) {
      lines.push('', `> **Catalyst Prompt:** ${idea.catalystPrompt.trim()}`);
    }

    if (idea.notes.trim().length > 0) {
      lines.push('', '**Notes**', '', idea.notes.trim());
    }

    if (idea.parentSnapshots.length > 0) {
      lines.push(
        '',
        `**Remixed from:** ${idea.parentSnapshots.map((snap) => snap.title).join(', ')}`
      );
    }

    if (idea.linkedIds.length > 0) {
      lines.push('', `**Linked idea IDs:** ${idea.linkedIds.join(', ')}`);
    }

    lines.push('', '---', '');
  }

  return lines.join('\n').trimEnd() + '\n';
}

/**
 * Serializes persisted application state to pretty-printed JSON.
 */
export function serializeBackup(state: PersistedState): string {
  const payload: PersistedState = {
    version: 1,
    packs: state.packs,
    slices: state.slices,
    savedIdeas: state.savedIdeas,
    history: state.history,
    compareCards: state.compareCards,
    preferences: state.preferences,
  };
  return JSON.stringify(payload, null, 2);
}

/**
 * Parses and validates an imported backup JSON string without mutating existing state.
 */
export function parseBackupJson(
  raw: string
): { ok: true; data: PersistedState } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Invalid JSON file. Please check the backup contents.' };
  }
  return validatePersistedState(parsed);
}

/**
 * Merges an incoming validated backup into current state, deduplicating items by ID
 * and keeping current preferences intact. Does not mutate inputs.
 */
export function mergeBackupState(
  current: PersistedState,
  incoming: PersistedState
): PersistedState {
  const mergedHistory = mergeById(current.history, incoming.history)
    .sort((a, b) => b.spunAt.localeCompare(a.spunAt))
    .slice(0, HISTORY_MAX_ITEMS);

  const mergedCompare = mergeById(current.compareCards, incoming.compareCards).slice(
    0,
    COMPARE_MAX_CARDS
  );

  return {
    version: 1,
    packs: mergeById(current.packs, incoming.packs),
    slices: mergeById(current.slices, incoming.slices),
    savedIdeas: mergeById(current.savedIdeas, incoming.savedIdeas),
    history: mergedHistory,
    compareCards: mergedCompare,
    preferences: { ...current.preferences },
  };
}
