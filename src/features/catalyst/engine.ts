import type { CatalystLens, CatalystTemplate, SpinCombo } from '../../core';

const PLACEHOLDER_PATTERN = /\{(who|doingWhat|where|forWhat)\}/g;

export function interpolateCatalyst(template: string, combo: SpinCombo): string {
  return template.replace(PLACEHOLDER_PATTERN, (_match, key: keyof Omit<SpinCombo, 'sliceIds'>) => {
    const value = combo[key];
    return typeof value === 'string' ? value.trim() : '';
  });
}

export function pickNextCatalyst(
  templates: CatalystTemplate[],
  lens: CatalystLens | 'all',
  excludeId?: string,
  rng: () => number = Math.random
): CatalystTemplate {
  if (templates.length === 0) {
    throw new Error('No catalyst templates available.');
  }

  const lensMatches = lens === 'all' ? templates : templates.filter((item) => item.lens === lens);
  const pool = lensMatches.length > 0 ? lensMatches : templates;

  const withoutExcluded =
    excludeId && pool.length > 1 ? pool.filter((item) => item.id !== excludeId) : pool;
  const candidates = withoutExcluded.length > 0 ? withoutExcluded : pool;

  const sample = rng();
  const normalized = Number.isFinite(sample) ? sample : 0;
  const index = Math.min(candidates.length - 1, Math.max(0, Math.floor(normalized * candidates.length)));

  return candidates[index];
}
