import { ViewContextService } from './view-context.service';

describe('ViewContextService share links', () => {
  const build = (siteUrl: string) =>
    new ViewContextService(
      {} as any,
      { get: (k: string) => (k === 'SITE_URL' ? siteUrl : undefined) } as any,
      {} as any,
    );

  it('builds shareBaseUrl from the request, not SITE_URL', async () => {
    const ctx = await build('https://librecloset.lazz.tech').buildContext({
      url: '/wardrobe/1',
      protocol: 'http',
      hostname: 'closet.example.org',
      headers: {},
      cookies: {},
    } as any);
    expect(ctx.shareBaseUrl).toBe('http://closet.example.org');
  });

  it('honours x-forwarded headers behind a proxy', async () => {
    const ctx = await build('https://librecloset.lazz.tech').buildContext({
      url: '/',
      protocol: 'http',
      hostname: 'internal',
      headers: {
        'x-forwarded-proto': 'https',
        'x-forwarded-host': 'closet.example.org',
      },
      cookies: {},
    } as any);
    expect(ctx.shareBaseUrl).toBe('https://closet.example.org');
  });
});
