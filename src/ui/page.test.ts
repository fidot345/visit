import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pages, renderPage } from './page.ts';

const mark = '<svg></svg>';

describe('pages', () => {
  it('have their own title and description', () => {
    expect(new Set(pages.map(({ title }) => title)).size).toBe(pages.length);
    expect(new Set(pages.map(({ description }) => description)).size).toBe(pages.length);
  });

  it.each(pages)('$file is rendered from data into its shell', (page) => {
    expect(existsSync(page.file)).toBe(true);
    const html = renderPage(readFileSync(page.file, 'utf8'), page, mark);

    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain(`>${page.heading}</h1>`);
    expect(html).toContain(mark);
    expect(html).not.toContain('<!--');
  });

  it('escapes text from data', () => {
    const page = { ...pages[0], title: 'Web & 3D <b>', description: 'a "quote"' };
    const html = renderPage('<!--page-head-->', page as (typeof pages)[number], mark);

    expect(html).toContain('<title>Web &amp; 3D &lt;b&gt;</title>');
    expect(html).toContain('content="a &quot;quote&quot;"');
  });
});
