import { DIMENSION_KEYS } from '../../core';
import type { SavedIdea, SpinCombo } from '../../core';

export type VaultSortBy = 'newest' | 'rating' | 'updated';

export interface VaultFilterOptions {
  query: string;
  tag: string | null;
  starredOnly: boolean;
  sortBy: VaultSortBy;
}

function compareIsoDesc(a: string, b: string): number {
  const timeA = Date.parse(a);
  const timeB = Date.parse(b);
  if (!Number.isNaN(timeA) && !Number.isNaN(timeB) && timeA !== timeB) {
    return timeB - timeA;
  }
  return b.localeCompare(a);
}

/**
 * Filters saved ideas by query (title, all 4 combo dimensions, notes, tags),
 * tag chip, and starred flag, then sorts without mutating the input array.
 */
export function filterAndSortIdeas(
  ideas: SavedIdea[],
  opts: VaultFilterOptions
): SavedIdea[] {
  const normalizedQuery = opts.query.trim().toLowerCase();
  const normalizedTag = opts.tag ? opts.tag.trim().replace(/^#/, '').toLowerCase() : '';

  const filtered = ideas.filter((idea) => {
    if (opts.starredOnly && !idea.starred) {
      return false;
    }

    if (
      normalizedTag &&
      !idea.tags.some((tag) => tag.trim().replace(/^#/, '').toLowerCase() === normalizedTag)
    ) {
      return false;
    }

    if (normalizedQuery) {
      const comboParts = DIMENSION_KEYS.map((key) => idea.combo[key]);
      const haystack = [idea.title, ...comboParts, idea.notes, ...idea.tags]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    switch (opts.sortBy) {
      case 'rating':
        if (b.rating !== a.rating) {
          return b.rating - a.rating;
        }
        return compareIsoDesc(a.updatedAt, b.updatedAt);
      case 'updated': {
        const updatedDiff = compareIsoDesc(a.updatedAt, b.updatedAt);
        return updatedDiff !== 0 ? updatedDiff : compareIsoDesc(a.createdAt, b.createdAt);
      }
      case 'newest':
      default: {
        const createdDiff = compareIsoDesc(a.createdAt, b.createdAt);
        return createdDiff !== 0 ? createdDiff : compareIsoDesc(a.updatedAt, b.updatedAt);
      }
    }
  });
}

/**
 * Collects unique tags across saved ideas (case-insensitive dedup, sorted alphabetically).
 */
export function collectAllTags(ideas: SavedIdea[]): string[] {
  const byLower = new Map<string, string>();
  for (const idea of ideas) {
    for (const raw of idea.tags) {
      const trimmed = raw.trim().replace(/^#/, '');
      if (!trimmed) continue;
      const lower = trimmed.toLowerCase();
      if (!byLower.has(lower)) {
        byLower.set(lower, trimmed);
      }
    }
  }
  return [...byLower.values()].sort((a, b) => a.localeCompare(b));
}

/**
 * Parses a comma-separated tag string into deduplicated clean tags.
 */
export function parseTagsInput(raw: string): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const part of raw.split(',')) {
    const cleaned = part.trim().replace(/^#/, '');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      tags.push(cleaned);
    }
  }
  return tags;
}

/**
 * Formats an ISO timestamp for display with a safe fallback.
 */
export function formatShortTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * Formats a concise copy-ready text prompt for a saved idea.
 */
export function formatIdeaPrompt(idea: {
  title: string;
  combo: SpinCombo;
  notes?: string;
  catalystPrompt?: string;
}): string {
  const lines = [
    idea.title.trim() || 'Untitled Idea',
    `Who: ${idea.combo.who}`,
    `Doing What: ${idea.combo.doingWhat}`,
    `Where: ${idea.combo.where}`,
    `For What: ${idea.combo.forWhat}`,
  ];
  if (idea.catalystPrompt?.trim()) {
    lines.push(`Catalyst: ${idea.catalystPrompt.trim()}`);
  }
  if (idea.notes?.trim()) {
    lines.push(`Notes: ${idea.notes.trim()}`);
  }
  return lines.join('\n');
}

/**
 * Safely writes text to the clipboard. Returns true only if writeText resolves cleanly.
 */
export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
    return false;
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Triggers a browser download for a text file when URL.createObjectURL is available.
 */
export function downloadTextFile(filename: string, content: string, mimeType: string): boolean {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return false;
  }
  try {
    const blob = new Blob([content], { type: mimeType });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    link.remove();
    if (typeof URL.revokeObjectURL === 'function') {
      globalThis.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    }
    return true;
  } catch {
    return false;
  }
}
