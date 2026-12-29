import { work } from '../data/copy.ts';
import type { Project } from '../data/projects.ts';
import { escapeHtml } from '../ui/html.ts';

/** The cover keeps the 4:3 shape and cuts the corners of whatever is put inside it. */
function renderCard({ slug, name }: Project): string {
  return (
    `<a class="card" href="/work/${escapeHtml(slug)}">` +
    `<div class="card__cover"></div>` +
    `<h2 class="card__name crisp">${escapeHtml(name)}</h2>` +
    `</a>`
  );
}

export function renderWork(projects: readonly Project[]): string {
  return (
    `<section class="work" id="${escapeHtml(work.id)}" aria-label="${escapeHtml(work.label)}">` +
    `${projects.map(renderCard).join('')}</section>`
  );
}
