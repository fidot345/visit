import { projectPage } from '../data/copy.ts';
import type { Project } from '../data/projects.ts';
import { escapeHtml } from '../ui/html.ts';

function renderDetail(label: string, value: string): string {
  return (
    `<div class="info__detail crisp"><dt>${escapeHtml(label)}</dt> ` +
    `<dd>${escapeHtml(value)}</dd></div>`
  );
}

/** The link to the live website is apart from the text: on a phone it stays at the bottom. */
export function renderInfo(project: Project): string {
  const { url, description, type, role, tech, languages, phoneNote } = project;
  const details = [
    renderDetail(projectPage.type, type),
    renderDetail(projectPage.role, role),
    renderDetail(projectPage.tech, tech),
    languages === undefined ? '' : renderDetail(projectPage.languages, languages),
  ];
  const note =
    phoneNote === undefined ? '' : `<p class="info__note crisp">${escapeHtml(phoneNote)}</p>`;

  return (
    `<div class="info">` +
    `<div class="info__text">` +
    `<p class="info__description crisp">${escapeHtml(description)}</p>` +
    `<dl class="info__details">${details.join('')}</dl>` +
    `</div>` +
    `<div class="info__visit">${note}` +
    `<a class="info__button" href="${escapeHtml(url)}" target="_blank" rel="noopener">` +
    `<span class="crisp">${escapeHtml(projectPage.visit)}</span></a>` +
    `</div>` +
    `</div>`
  );
}
