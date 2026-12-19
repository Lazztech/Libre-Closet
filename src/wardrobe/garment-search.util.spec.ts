import {
  colorCondition,
  escapeLike,
  keywordCondition,
  parseColors,
} from './garment-search.util';

describe('parseColors', () => {
  it('handles undefined, string, csv and arrays', () => {
    expect(parseColors(undefined)).toEqual([]);
    expect(parseColors('Red')).toEqual(['red']);
    expect(parseColors('red, blue')).toEqual(['red', 'blue']);
    expect(parseColors(['red', 'green,blue'])).toEqual([
      'red',
      'green',
      'blue',
    ]);
  });
});

describe('colorCondition', () => {
  it('matches the color at any position in a comma-joined list', () => {
    expect(colorCondition('blue')).toEqual({
      $or: [
        { color: 'blue' },
        { color: { $like: 'blue,%' } },
        { color: { $like: '%,blue' } },
        { color: { $like: '%,blue,%' } },
      ],
    });
  });
});

describe('keywordCondition', () => {
  it('searches category as well as name, notes and brand', () => {
    const cond = keywordCondition('top') as any;
    expect(cond.$or).toContainEqual({ category: { $like: '%top%' } });
    expect(cond.$or).toContainEqual({ name: { $like: '%top%' } });
  });

  it('includes categories matched through their localized label', () => {
    const cond = keywordCondition('haut', ['tops']) as any;
    expect(cond.$or).toContainEqual({ category: { $in: ['tops'] } });
  });

  it('escapes LIKE wildcards', () => {
    expect(escapeLike('50%_off')).toBe('50\\%\\_off');
  });
});

describe('garment search against sqlite', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { MikroORM } = require('@mikro-orm/core');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { BetterSqliteDriver } = require('@mikro-orm/better-sqlite');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Garment } = require('../dal/entity/garment.entity');
  let orm: any;

  beforeAll(async () => {
    orm = await MikroORM.init({
      driver: BetterSqliteDriver,
      dbName: ':memory:',
      entities: ['./src/dal/entity/**/*.entity.ts'],
      discovery: { warnWhenNoEntities: false },
    });
    await orm.schema.createSchema();
    const em = orm.em.fork();
    const mk = (name: string, category: string, color: string) =>
      em.create(Garment, { name, category, color, archived: false } as any);
    mk('a', 'tops', 'red');
    mk('b', 'tops', 'red,blue');
    mk('c', 'tops', 'green,blue,red');
    mk('d', 'bottoms', 'blue');
    mk('e', 'bottoms', 'darkblue');
    await em.flush();
  });
  afterAll(() => orm?.close());

  it('color filter finds multicolor garments at any position, not substrings', async () => {
    const res = await orm.em
      .fork()
      .find(Garment, colorCondition('blue') as any);
    expect(res.map((g: any) => g.name).sort()).toEqual(['b', 'c', 'd']);
  });

  it('keyword search finds garments by category', async () => {
    const res = await orm.em
      .fork()
      .find(Garment, keywordCondition('bottom') as any);
    expect(res.map((g: any) => g.name).sort()).toEqual(['d', 'e']);
  });

  it('keyword search finds garments by localized category label', async () => {
    const res = await orm.em
      .fork()
      .find(Garment, keywordCondition('hauts', ['tops']) as any);
    expect(res.map((g: any) => g.name).sort()).toEqual(['a', 'b', 'c']);
  });
});
