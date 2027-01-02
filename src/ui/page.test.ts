import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { header, hero, site, work } from '../data/copy.ts';
import { projects } from '../data/projects.ts';
import { escapeHtml } from './html.ts';
import { pages, renderPage } from './page.ts';

const mark = '<svg></svg>';
const code = ['const a = 1;', 'let b = 2;', 'type C = 3;'];

describe('pages', () => {
  it('have their own title and description', () => {
    expect(new Set(pages.map(({ title }) => title)).size).toBe(pages.length);
    expect(new Set(pages.map(({ description }) => description)).size).toBe(pages.length);
  });

  it.each(pages)('$file is rendered from data into its shell', (page) => {
    expect(existsSync(page.file)).toBe(true);
    const html = renderPage(readFileSync(page.file, 'utf8'), page, mark, code);

    expect(html.match(/<title>/g)).toHaveLength(1);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain(`>${escapeHtml(page.heading)}</h1>`);
    expect(html).toContain(mark);
    expect(html).not.toContain('<!--');
    expect(html).toContain(`${mark}<span class="header__name crisp">${site.name}</span></a>`);

    const isHome = page.kind === 'home';
    expect(html.includes('class="hero"')).toBe(isHome);
    expect(html.match(/<pre /g) ?? []).toHaveLength(isHome ? code.length : 0);
    expect(html.includes(`>${escapeHtml(hero.role)}</p>`)).toBe(isHome);
    expect(html.includes('class="contact"')).toBe(isHome);
    expect(html.includes('class="info"')).toBe(!isHome);
    expect(html.includes('class="gallery"')).toBe(!isHome);

    const cards = [...html.matchAll(/<a class="card" href="([^"]+)"[^>]*>.*?<h2[^>]*>([^<]+)</g)];
    expect(cards.map(([, href, name]) => ({ href, name }))).toEqual(
      isHome ? projects.map(({ slug, name }) => ({ href: `/work/${slug}`, name })) : [],
    );
  });

  it('each project leads to the other one', () => {
    const links = pages.flatMap((page) =>
      page.kind === 'project' ? [[page.project.slug, page.next.slug]] : [],
    );

    expect(links).toEqual([
      ['vanta-cruiser', 'tannrieder'],
      ['tannrieder', 'vanta-cruiser'],
    ]);
  });

  it('the concept is called a concept in the description for search engines', () => {
    const page = pages.find(({ file }) => file === 'work/tannrieder.html');

    expect(page?.description).toMatch(/ Concept, fictional company\.$/);
  });

  it('Work and Close lead to the section with the projects', () => {
    const [home] = pages;
    if (!home) throw new Error('No home page');
    const html = renderPage('<!--page-body-->', home, mark, code);

    expect(html).toContain(`<section class="work" id="${work.id}"`);
    expect(header.menu[0].href).toBe(`#${work.id}`);
    expect(header.close.href).toBe(`/#${work.id}`);
  });

  it('escapes text from data', () => {
    const page = { ...pages[0], title: 'Web & 3D <b>', description: 'a "quote"' };
    const html = renderPage('<!--page-head-->', page as (typeof pages)[number], mark, code);

    expect(html).toContain('<title>Web &amp; 3D &lt;b&gt;</title>');
    expect(html).toContain('content="a &quot;quote&quot;"');
  });
});
