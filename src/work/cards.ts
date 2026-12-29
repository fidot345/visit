import { work } from '../data/copy.ts';
import type { Project } from '../data/projects.ts';
import { escapeHtml } from '../ui/html.ts';

/** The link is called by the name alone: the description of the photo is not a part of it. */
function renderCard({ slug, name, cover }: Project): string {
  const nameId = escapeHtml(`${slug}-name`);
  return (
    `<a class="card" href="/work/${escapeHtml(slug)}" aria-labelledby="${nameId}">` +
    `<div class="card__cover">` +
    `<img class="card__photo" src="${escapeHtml(cover.src)}" alt="${escapeHtml(cover.alt)}" />` +
    `</div>` +
    `<h2 class="card__name crisp" id="${nameId}">${escapeHtml(name)}</h2>` +
    `</a>`
  );
}

export function renderWork(projects: readonly Project[]): string {
  return (
    `<section class="work" id="${escapeHtml(work.id)}" aria-label="${escapeHtml(work.label)}">` +
    `${projects.map(renderCard).join('')}</section>`
  );
}
