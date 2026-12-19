import { OutfitSlot } from '../dal/entity/outfit.entity';

/**
 * Returns an outfit's garments ordered according to its saved `slots` array,
 * falling back to appending any linked garments not present in `slots`.
 */
export function orderOutfitGarments<T extends { id: number }>(outfit: {
  slots?: OutfitSlot[] | null;
  garments: { getItems(): T[] };
}): T[] {
  const items = outfit.garments.getItems();
  if (!outfit.slots?.length) {
    return [...items];
  }

  const byId = new Map(items.map((g) => [g.id, g]));
  const ordered: T[] = [];
  const seen = new Set<number>();

  for (const slot of outfit.slots) {
    if (slot.garmentId == null || seen.has(slot.garmentId)) continue;
    const garment = byId.get(slot.garmentId);
    if (garment) {
      ordered.push(garment);
      seen.add(slot.garmentId);
    }
  }

  for (const garment of items) {
    if (!seen.has(garment.id)) {
      ordered.push(garment);
    }
  }

  return ordered;
}
