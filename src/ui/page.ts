import { renderContact } from '../contact/contact.ts';
import { contacts } from '../data/contacts.ts';
import { site } from '../data/copy.ts';
import { projects } from '../data/projects.ts';
import { renderHero } from '../hero/hero.ts';
import { renderWork } from '../work/cards.ts';
import { type HeaderKind, renderHeader } from './header.ts';
import { escapeHtml } from './html.ts';

export interface Page {
  readonly kind: HeaderKind;
  /** HTML file the page is built from, relative to the project root. */
  readonly file: string;
  readonly title: string;
  readonly description: string;
  readonly heading: string;
}

export const pages: readonly Page[] = [
  {
    kind: 'home',
    file: 'index.html',
    title: site.title,
    description: site.description,
    heading: site.title,
  },
  ...projects.map((project): Page => ({
    kind: 'project',
    file: `work/${project.slug}.html`,
    title: `${project.name} — ${site.name}`,
    description: project.description,
    heading: project.name,
  })),
];

/**
 * Windows smooths text sideways, which blurs the pixel font even at multiples of 9. The filter keeps
 * only pixels covered at least by half. Used by the `crisp` class.
 */
const crispFilter =
  `<svg width="0" height="0" style="position:absolute" aria-hidden="true">` +
  `<filter id="crisp" x="0" y="-0.5" width="1" height="2" color-interpolation-filters="sRGB">` +
  `<feComponentTransfer><feFuncA type="discrete" tableValues="0 1"/></feComponentTransfer>` +
  `</filter></svg>`;

function renderMain(page: Page, heroCode: readonly string[]): string {
  if (page.kind === 'home') {
    return (
      `<main>${renderHero(page.heading, heroCode)}${renderWork(projects)}` +
      `${renderContact(contacts)}</main>`
    );
  }
  return `<main class="page"><h1 class="page__title crisp">${escapeHtml(page.heading)}</h1></main>`;
}

/** Puts the page content into the HTML shell, so it is readable without JavaScript. */
export function renderPage(
  shell: string,
  page: Page,
  markSvg: string,
  heroCode: readonly string[],
): string {
  const head =
    `<title>${escapeHtml(page.title)}</title>\n` +
    `    <meta name="description" content="${escapeHtml(page.description)}" />`;
  const body =
    `${crispFilter}\n    ${renderHeader(page.kind, markSvg)}\n` +
    `    ${renderMain(page, heroCode)}`;

  return shell.replace('<!--page-head-->', () => head).replace('<!--page-body-->', () => body);
}
