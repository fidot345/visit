import { header, hero, site } from '../data/copy.ts';
import { escapeHtml } from './html.ts';

interface HeaderLink {
  readonly label: string;
  readonly href: string;
}

export type HeaderKind = 'home' | 'project';

export function renderHeader(kind: HeaderKind, markSvg: string): string {
  const links: readonly HeaderLink[] = kind === 'home' ? header.menu : [header.close];
  const items = links
    .map(
      ({ label, href }) =>
        `<a class="header__link" href="${escapeHtml(href)}"><span class="crisp">${escapeHtml(label)}</span></a>`,
    )
    .join('');
  // Screen readers get the role from the page heading.
  const role =
    kind === 'home'
      ? `<p class="header__role crisp" aria-hidden="true">${escapeHtml(hero.role)}</p>`
      : '';

  return (
    `<header class="header">` +
    `<a class="header__home" href="/" aria-label="${escapeHtml(header.homeLabel)}">` +
    `${markSvg}<span class="header__name crisp">${escapeHtml(site.name)}</span></a>` +
    role +
    `<nav class="header__nav" aria-label="${escapeHtml(header.navLabel)}">${items}</nav>` +
    `</header>`
  );
}
