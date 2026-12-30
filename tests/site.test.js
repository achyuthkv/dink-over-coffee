import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

// Playladder is a separate site with its own code, database and accounts.
// This site keeps only redirects for old links that were shared from here.
const files = (dir) => readdirSync(dir).flatMap(f => {
  if (f === 'node_modules' || f === 'dist') return [];
  const p = join(dir, f);
  return statSync(p).isDirectory() ? files(p) : [p];
});

describe('stands alone', () => {
  it('has no Playladder code', () => {
    const tied = ['api', 'frontend/src', 'frontend/index.html', 'supabase/templates', 'scripts'].flatMap(p => statSync(p).isDirectory() ? files(p) : [p])
      .filter(p => /\.(jsx?|mjs|html|css)$/.test(p))
      .filter(p => /playladder/i.test(readFileSync(p, 'utf8')));
    expect(tied).toEqual([]);
  });
  it('sends old ladder links on to playladder.in', () => {
    const { redirects } = JSON.parse(readFileSync('vercel.json', 'utf8'));
    const to = Object.fromEntries(redirects.map(r => [r.source, r.destination]));
    expect(to['/ladders']).toBe('https://playladder.in/');
    for (const p of ['/clubs', '/host', '/c/:path*', '/join/:path*', '/score/:path*']) expect(to[p]).toBe('https://playladder.in' + p);
  });
});
