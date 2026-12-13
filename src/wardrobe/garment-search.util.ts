import { FilterQuery } from '@mikro-orm/core';
import type { Garment } from '../dal/entity/garment.entity';

/** Escape LIKE wildcards so user input is matched literally. */
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/**
 * Garment.color holds one or several colors joined by commas ("red,blue").
 * Matches a garment whose list contains the given color, whatever its position.
 */
export function colorCondition(color: string): FilterQuery<Garment> {
  const c = escapeLike(color.trim().toLowerCase());
  return {
    $or: [
      { color: c as any },
      { color: { $like: `${c},%` } },
      { color: { $like: `%,${c}` } },
      { color: { $like: `%,${c},%` } },
    ],
  };
}

/** Colors from a query string: "red", "red,blue" or repeated params. */
export function parseColors(raw?: string | string[]): string[] {
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list
    .flatMap((v) => v.split(','))
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
}

/** Keyword search over name, notes, brand and category (raw value + localized labels). */
export function keywordCondition(
  keyword: string,
  matchingCategories: string[] = [],
): FilterQuery<Garment> {
  const like = `%${escapeLike(keyword)}%`;
  return {
    $or: [
      { name: { $like: like } },
      { notes: { $like: like } },
      { brand: { $like: like } },
      { category: { $like: like } },
      ...(matchingCategories.length
        ? [{ category: { $in: matchingCategories } }]
        : []),
    ],
  };
}
