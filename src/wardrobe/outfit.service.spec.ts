import { OutfitService } from './outfit.service';

describe('OutfitService garment ownership', () => {
  const makeService = (ownedGarments: { id: number }[]) => {
    const garmentRepository = {
      find: jest.fn().mockResolvedValue(ownedGarments),
    };
    const em = {
      persistAndFlush: jest.fn().mockResolvedValue(undefined),
    };
    const outfit: any = {
      garments: { set: jest.fn() },
    };
    const outfitRepository = {
      create: jest
        .fn()
        .mockImplementation((data) => Object.assign(outfit, data)),
      getEntityManager: () => em,
    };
    const userRepository = {
      findOneOrFail: jest.fn().mockResolvedValue({ id: 1 }),
    };
    const service = new OutfitService(
      outfitRepository as any,
      garmentRepository as any,
      userRepository as any,
      {} as any,
    );
    return { service, garmentRepository, outfit };
  };

  it('scopes the garment lookup to the owner', async () => {
    const { service, garmentRepository } = makeService([{ id: 1 }]);
    await service.create({ slots: [{ category: 'tops', garmentId: 1 }] }, 7);
    expect(garmentRepository.find).toHaveBeenCalledWith({
      id: { $in: [1] },
      owner: { id: 7 },
    });
  });

  it('drops garments the user does not own from slots and relation', async () => {
    const { service, outfit } = makeService([{ id: 1 }]);
    await service.create(
      {
        slots: [
          { category: 'tops', garmentId: 1 },
          { category: 'shoes', garmentId: 99 },
        ],
      },
      7,
    );
    expect(outfit.slots).toEqual([
      { category: 'tops', garmentId: 1 },
      { category: 'shoes', garmentId: null },
    ]);
    expect(outfit.garments.set).toHaveBeenCalledWith([{ id: 1 }]);
  });
});
