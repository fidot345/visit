import { header } from '../data/copy.ts';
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

  return (
    `<header class="header">` +
    `<a class="header__logo" href="/" aria-label="${escapeHtml(header.homeLabel)}">${markSvg}</a>` +
    `<nav class="header__nav" aria-label="${escapeHtml(header.navLabel)}">${items}</nav>` +
    `</header>`
  );
}
