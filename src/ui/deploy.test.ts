import { readFileSync } from 'node:fs';
import { build } from 'vite';
import { beforeAll, describe, expect, it } from 'vitest';
import { projects } from '../data/projects.ts';
import { pages } from './page.ts';

interface VercelConfig {
  readonly cleanUrls?: boolean;
  readonly headers?: readonly {
    readonly source: string;
    readonly headers: readonly { readonly key: string; readonly value: string }[];
  }[];
}

describe('vercel.json', () => {
  const config = JSON.parse(readFileSync('vercel.json', 'utf8')) as VercelConfig;

  it('opens the pages without .html', () => {
    expect(config.cleanUrls).toBe(true);
  });

  // Delete this test together with the header when the site is launched.
  it('hides every address from search engines until the launch', () => {
    expect(config.headers).toEqual([
      { source: '/(.*)', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
    ]);
  });
});

describe('finished site', () => {
  let files: string[] = [];
  let sources: string[] = [];

  beforeAll(async () => {
    const result = await build({ logLevel: 'silent', build: { write: false } });
    if (!('output' in result)) throw new Error('Expected a single build');
    files = result.output.map(({ fileName }) => fileName);
    sources = result.output.flatMap((file) => (file.type === 'chunk' ? file.moduleIds : []));
  }, 30_000);

  it('has a file for every address and no other pages', () => {
    const html = files.filter((file) => file.endsWith('.html')).sort();

    expect(html).toEqual(pages.map(({ file }) => file).sort());
    expect(html).toEqual(['index.html', ...projects.map(({ slug }) => `work/${slug}.html`)].sort());
  });

  it('has nothing from the prototype', () => {
    expect(sources.some((source) => source.endsWith('/src/main.ts'))).toBe(true);
    expect([...files, ...sources].filter((name) => name.includes('prototype'))).toEqual([]);
  });
});
