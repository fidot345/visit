import { placesAfterCover, type Project } from '../data/projects.ts';
import { escapeHtml } from '../ui/html.ts';

/** The photos of a project, one under another, and the way to the other project after them. */
export function renderGallery({ cover }: Project, next: Project): string {
  return (
    `<div class="gallery">` +
    `<div class="gallery__place gallery__place--cover">` +
    `<img class="gallery__photo" src="${escapeHtml(cover.src)}" alt="${escapeHtml(cover.alt)}" />` +
    `</div>` +
    `<div class="gallery__place"></div>`.repeat(placesAfterCover) +
    `<a class="gallery__next" href="/work/${escapeHtml(next.slug)}">` +
    `<span class="crisp">${escapeHtml(next.name)}</span></a>` +
    `</div>`
  );
}
