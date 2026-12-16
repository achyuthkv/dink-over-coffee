import { describe, it, expect, vi, afterEach } from 'vitest';

// lib/site.js reads VITE_PLAYLADDER_ORIGIN when it loads.
async function site(origin) {
  vi.resetModules();
  vi.stubEnv('VITE_PLAYLADDER_ORIGIN', origin);
  return import('../frontend/src/lib/site.js');
}
const at = (url) => { const u = new URL(url); return { hostname: u.hostname, pathname: u.pathname, search: u.search, hash: u.hash }; };
afterEach(() => vi.unstubAllEnvs());

describe('siteRedirect', () => {
  it('changes nothing on dinkovercoffee.com until Playladder has its domain', async () => {
    const { siteRedirect } = await site('');
    expect(siteRedirect(at('https://www.dinkovercoffee.com/ladders'))).toBe(null);
    expect(siteRedirect(at('https://www.dinkovercoffee.com/join/1?t=2'))).toBe(null);
  });
  it('moves Playladder pages to playladder.in, keeping the address', async () => {
    const { siteRedirect } = await site('https://playladder.in/');
    expect(siteRedirect(at('https://www.dinkovercoffee.com/ladders'))).toBe('https://playladder.in/');
    expect(siteRedirect(at('https://www.dinkovercoffee.com/join/1?t=2'))).toBe('https://playladder.in/join/1?t=2');
    expect(siteRedirect(at('https://www.dinkovercoffee.com/score/1?t=2&court=3'))).toBe('https://playladder.in/score/1?t=2&court=3');
    expect(siteRedirect(at('https://www.dinkovercoffee.com/host/smash/settings'))).toBe('https://playladder.in/host/smash/settings');
    expect(siteRedirect(at('https://dinkovercoffee.com/c/smash'))).toBe('https://playladder.in/c/smash');
    expect(siteRedirect(at('https://www.dinkovercoffee.com/host#access_token=x'))).toBe('https://playladder.in/host#access_token=x');
  });
  it('keeps the club pages on dinkovercoffee.com', async () => {
    const { siteRedirect } = await site('https://playladder.in');
    for (const p of ['/', '/events?session=1', '/live', '/fame', '/admin', '/clubsx'])
      expect(siteRedirect(at(`https://www.dinkovercoffee.com${p}`))).toBe(null);
  });
  it('sends club pages on playladder.in back, but not the reset page', async () => {
    const { siteRedirect } = await site('https://playladder.in');
    expect(siteRedirect(at('https://playladder.in/events?session=1'))).toBe('https://www.dinkovercoffee.com/events?session=1');
    expect(siteRedirect(at('https://playladder.in/admin/sessions'))).toBe('https://www.dinkovercoffee.com/admin/sessions');
    expect(siteRedirect(at('https://playladder.in/terms'))).toBe('https://www.dinkovercoffee.com/terms');
    expect(siteRedirect(at('https://playladder.in/admin/reset#access_token=x'))).toBe(null);
    expect(siteRedirect(at('https://playladder.in/'))).toBe(null);
    expect(siteRedirect(at('https://playladder.in/c/smash/1'))).toBe(null);
  });
  it('leaves preview deployments alone', async () => {
    const { siteRedirect } = await site('https://playladder.in');
    expect(siteRedirect(at('https://dink-over-coffee-git-x.vercel.app/ladders'))).toBe(null);
  });
});
