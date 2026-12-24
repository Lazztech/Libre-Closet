import { ConfigService } from '@nestjs/config';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import sharp from 'sharp';
import { LocalFileService } from './local-file.service';

describe('LocalFileService rotation', () => {
  let dir: string;
  let service: LocalFileService;

  const makeImage = (name: string, width: number, height: number) =>
    sharp({
      create: {
        width,
        height,
        channels: 3,
        background: { r: 200, g: 10, b: 10 },
      },
    })
      .webp()
      .toFile(path.join(dir, name));

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rotation-'));
    const config = { getOrThrow: () => dir } as unknown as ConfigService;
    const repo = { create: (v: any) => v } as any;
    const em = { persistAndFlush: jest.fn() } as any;
    service = new LocalFileService(config, repo, em);
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('copyImage swaps width and height for a 90 degree rotation', async () => {
    await makeImage('a.webp', 40, 20);
    const copy = await service.copyImage('a.webp', 1, 90);
    const meta = await sharp(path.join(dir, copy!.fileName)).metadata();
    expect(meta.height! / meta.width!).toBeCloseTo(2, 1);
  });

  it('copyImage keeps dimensions without rotation', async () => {
    await makeImage('a.webp', 40, 20);
    const copy = await service.copyImage('a.webp', 1);
    const meta = await sharp(path.join(dir, copy!.fileName)).metadata();
    expect(meta.width! / meta.height!).toBeCloseTo(2, 1);
  });

  it('rotateNobgVariant writes a rotated nobg file for the new name', async () => {
    await makeImage('a-nobg.webp', 40, 20);
    await service.rotateNobgVariant('a.webp', 'b.webp', 90);
    const meta = await sharp(path.join(dir, 'b-nobg.webp')).metadata();
    expect(meta.height! / meta.width!).toBeCloseTo(2, 1);
  });

  it('rotateNobgVariant is a no-op when no nobg variant exists', async () => {
    await service.rotateNobgVariant('a.webp', 'b.webp', 90);
    expect(fs.existsSync(path.join(dir, 'b-nobg.webp'))).toBe(false);
  });
});
