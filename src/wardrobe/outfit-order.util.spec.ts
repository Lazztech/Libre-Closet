import { orderOutfitGarments } from './outfit-order.util';

describe('orderOutfitGarments', () => {
  const makeOutfit = (
    items: Array<{ id: number; name: string }>,
    slots?: Array<{ category: string; garmentId: number | null }> | null,
  ) => ({
    slots,
    garments: {
      getItems: () => items,
    },
  });

  it('orders garments according to slots', () => {
    const outfit = makeOutfit(
      [
        { id: 1, name: 'Earrings' },
        { id: 2, name: 'Jacket' },
        { id: 3, name: 'Jeans' },
      ],
      [
        { category: 'outerwear', garmentId: 2 },
        { category: 'bottoms', garmentId: 3 },
        { category: 'accessories', garmentId: 1 },
      ],
    );

    expect(orderOutfitGarments(outfit).map((g) => g.id)).toEqual([2, 3, 1]);
  });

  it('falls back to garment order when slots are missing, empty, or null', () => {
    const items = [
      { id: 10, name: 'Top' },
      { id: 20, name: 'Shoes' },
    ];

    expect(orderOutfitGarments(makeOutfit(items)).map((g) => g.id)).toEqual([
      10, 20,
    ]);
    expect(orderOutfitGarments(makeOutfit(items, [])).map((g) => g.id)).toEqual(
      [10, 20],
    );
    expect(
      orderOutfitGarments(makeOutfit(items, null)).map((g) => g.id),
    ).toEqual([10, 20]);
  });

  it('ignores dangling or deleted garmentIds in slots', () => {
    const outfit = makeOutfit(
      [
        { id: 1, name: 'Top' },
        { id: 2, name: 'Bottom' },
      ],
      [
        { category: 'outerwear', garmentId: 999 },
        { category: 'bottoms', garmentId: 2 },
        { category: 'tops', garmentId: 1 },
      ],
    );

    expect(orderOutfitGarments(outfit).map((g) => g.id)).toEqual([2, 1]);
  });

  it('deduplicates repeated slot garmentIds and appends any unslotted garments', () => {
    const outfit = makeOutfit(
      [
        { id: 1, name: 'First' },
        { id: 2, name: 'Second' },
        { id: 3, name: 'Extra' },
      ],
      [
        { category: 'tops', garmentId: null },
        { category: 'bottoms', garmentId: 2 },
        { category: 'bottoms', garmentId: 2 },
        { category: 'tops', garmentId: 1 },
      ],
    );

    expect(orderOutfitGarments(outfit).map((g) => g.id)).toEqual([2, 1, 3]);
  });
});
