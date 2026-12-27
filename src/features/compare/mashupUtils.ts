import { DIMENSION_KEYS } from '../../core';
import type { DimensionKey, SpinCombo } from '../../core';

export interface MashupSelection {
  cardId: string;
  text: string;
}

export type MashupSelections = Partial<Record<DimensionKey, MashupSelection>>;

export interface MashupDraft {
  isComplete: boolean;
  parentCardIds: string[];
  combo: SpinCombo | null;
}

export function buildMashupDraft(selections: MashupSelections): MashupDraft {
  const parentCardIdSet = new Set<string>();
  const resolved: Partial<Record<DimensionKey, string>> = {};

  for (const dim of DIMENSION_KEYS) {
    const entry = selections[dim];
    if (!entry) continue;
    const cardId = entry.cardId.trim();
    const text = entry.text.trim();
    if (!cardId || !text) continue;
    parentCardIdSet.add(cardId);
    resolved[dim] = text;
  }

  const parentCardIds = Array.from(parentCardIdSet);
  const isComplete = DIMENSION_KEYS.every((dim) => typeof resolved[dim] === 'string');

  if (!isComplete) {
    return {
      isComplete: false,
      parentCardIds,
      combo: null,
    };
  }

  return {
    isComplete: true,
    parentCardIds,
    combo: {
      who: resolved.who as string,
      doingWhat: resolved.doingWhat as string,
      where: resolved.where as string,
      forWhat: resolved.forWhat as string,
    },
  };
}

export function deriveMashupTitle(combo: SpinCombo): string {
  const combined = `${combo.who} ${combo.doingWhat}`.trim();
  if (!combined) return 'Untitled Idea';
  return combined.length > 72 ? `${combined.slice(0, 69).trimEnd()}...` : combined;
}
