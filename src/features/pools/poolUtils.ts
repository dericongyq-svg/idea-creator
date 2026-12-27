import { DIMENSION_KEYS } from '../../core';
import type { DimensionKey, IdeaPack, WheelSlice } from '../../core';

export const PACK_EXPORT_FORMAT = 'idea-creator-pack' as const;
export const PACK_EXPORT_VERSION = 1 as const;

export const PACK_COLOR_PRESETS: readonly string[] = [
  '#4f46e5',
  '#0f766e',
  '#c2410c',
  '#be123c',
  '#0369a1',
  '#6d28d9',
  '#15803d',
  '#a16207',
] as const;

export interface ExportedPackPayload {
  format: typeof PACK_EXPORT_FORMAT;
  version: typeof PACK_EXPORT_VERSION;
  pack: Omit<IdeaPack, 'id' | 'isCustom'>;
  slices: Array<{ dimension: DimensionKey; text: string }>;
}

export type PackImportResult =
  | {
      ok: true;
      pack: Omit<IdeaPack, 'id' | 'isCustom'>;
      slices: Array<{ dimension: DimensionKey; text: string }>;
    }
  | { ok: false; error: string };

const HEX_COLOR_RE = /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/;
const VALID_DIMENSIONS = new Set<string>(DIMENSION_KEYS);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Splits multi-line input, trims whitespace, removes blank entries, and
 * deduplicates case-insensitively against both existingTexts and earlier lines.
 */
export function parseBulkLines(raw: string, existingTexts: string[]): string[] {
  const seen = new Set<string>();
  for (const existing of existingTexts) {
    const normalized = existing.trim().toLowerCase();
    if (normalized) {
      seen.add(normalized);
    }
  }

  const additions: string[] = [];
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    additions.push(trimmed);
  }

  return additions;
}

/**
 * Serializes a single pack and its belonging slices to a portable JSON string.
 */
export function serializePackExport(pack: IdeaPack, slices: WheelSlice[]): string {
  const payload: ExportedPackPayload = {
    format: PACK_EXPORT_FORMAT,
    version: PACK_EXPORT_VERSION,
    pack: {
      name: pack.name.trim(),
      description: pack.description.trim(),
      color: pack.color,
      enabled: Boolean(pack.enabled),
    },
    slices: slices
      .filter((slice) => slice.packId === pack.id && slice.text.trim().length > 0)
      .map((slice) => ({
        dimension: slice.dimension,
        text: slice.text.trim(),
      })),
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Parses and strictly validates an imported pack JSON payload.
 * Never throws and never mutates existing pools.
 */
export function parsePackImport(raw: string): PackImportResult {
  if (!raw.trim()) {
    return { ok: false, error: 'Paste or upload pack JSON before importing.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'Malformed JSON. Check commas, quotes, and braces and try again.' };
  }

  if (!isPlainRecord(parsed)) {
    return { ok: false, error: 'Invalid pack format: expected a JSON object at the top level.' };
  }

  if (parsed.format !== undefined && parsed.format !== PACK_EXPORT_FORMAT) {
    return {
      ok: false,
      error: `Unsupported file format. Expected "${PACK_EXPORT_FORMAT}".`,
    };
  }

  if (parsed.version !== undefined && parsed.version !== PACK_EXPORT_VERSION) {
    return {
      ok: false,
      error: `Unsupported pack version. Expected version ${PACK_EXPORT_VERSION}.`,
    };
  }

  if (!isPlainRecord(parsed.pack)) {
    return { ok: false, error: 'Invalid pack format: missing "pack" metadata object.' };
  }

  const rawName = parsed.pack.name;
  if (typeof rawName !== 'string' || !rawName.trim()) {
    return { ok: false, error: 'Invalid pack format: "pack.name" must be a non-empty string.' };
  }

  const rawDescription = parsed.pack.description;
  if (rawDescription !== undefined && typeof rawDescription !== 'string') {
    return { ok: false, error: 'Invalid pack format: "pack.description" must be a string.' };
  }

  const rawColor = parsed.pack.color;
  let color = PACK_COLOR_PRESETS[0];
  if (rawColor !== undefined) {
    if (typeof rawColor !== 'string' || !HEX_COLOR_RE.test(rawColor.trim())) {
      return {
        ok: false,
        error: 'Invalid pack color: expected a hex color such as #4f46e5.',
      };
    }
    color = rawColor.trim();
  }

  const rawEnabled = parsed.pack.enabled;
  if (rawEnabled !== undefined && typeof rawEnabled !== 'boolean') {
    return { ok: false, error: 'Invalid pack format: "pack.enabled" must be true or false.' };
  }

  if (!Array.isArray(parsed.slices)) {
    return { ok: false, error: 'Invalid pack format: "slices" must be an array.' };
  }

  const seenByDim = new Set<string>();
  const slices: Array<{ dimension: DimensionKey; text: string }> = [];

  for (let i = 0; i < parsed.slices.length; i += 1) {
    const entry = parsed.slices[i];
    if (!isPlainRecord(entry)) {
      return { ok: false, error: `Invalid slice at index ${i}: expected an object.` };
    }
    if (typeof entry.dimension !== 'string' || !VALID_DIMENSIONS.has(entry.dimension)) {
      return {
        ok: false,
        error: `Invalid slice dimension at index ${i}: expected who, doingWhat, where, or forWhat.`,
      };
    }
    if (typeof entry.text !== 'string' || !entry.text.trim()) {
      return {
        ok: false,
        error: `Invalid slice text at index ${i}: must be a non-empty string.`,
      };
    }

    const dimension = entry.dimension as DimensionKey;
    const text = entry.text.trim();
    const dedupeKey = `${dimension}:${text.toLowerCase()}`;
    if (seenByDim.has(dedupeKey)) continue;
    seenByDim.add(dedupeKey);
    slices.push({ dimension, text });
  }

  if (slices.length === 0) {
    return { ok: false, error: 'Pack must contain at least one valid slice.' };
  }

  return {
    ok: true,
    pack: {
      name: rawName.trim(),
      description: rawDescription ? rawDescription.trim() : '',
      color,
      enabled: rawEnabled ?? true,
    },
    slices,
  };
}

export function slugifyFilename(name: string): string {
  const slug = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'idea-pack'}.json`;
}

export function triggerJsonDownload(filename: string, content: string): void {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL) {
    return;
  }
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  if (typeof URL.revokeObjectURL === 'function') {
    globalThis.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
