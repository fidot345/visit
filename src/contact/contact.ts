import type { ContactLink, Contacts } from '../data/contacts.ts';
import { contact } from '../data/copy.ts';
import { escapeHtml } from '../ui/html.ts';

function renderLink({ label, url }: ContactLink): string {
  return (
    `<a class="contact__link" href="${escapeHtml(url)}" target="_blank" rel="noopener">` +
    `<span class="crisp">${escapeHtml(label)}</span></a>`
  );
}

/** Screen readers get the title without the signs of the command line around it. */
export function renderContact([main, ...links]: Contacts): string {
  const email = escapeHtml(main.email);
  return (
    `<section class="contact" id="${escapeHtml(contact.id)}" aria-label="${escapeHtml(contact.label)}">` +
    `<div class="contact__main">` +
    `<h2 class="contact__title crisp"><span aria-hidden="true">${escapeHtml(contact.prompt)} </span>` +
    `${escapeHtml(contact.title)}<span aria-hidden="true">${escapeHtml(contact.cursor)}</span></h2>` +
    `<p class="contact__intro crisp">${escapeHtml(contact.intro)}</p>` +
    `<a class="contact__button" href="mailto:${email}">` +
    `<span class="crisp">${escapeHtml(main.label)}</span></a>` +
    `<span class="contact__address"><span class="crisp">${email}</span></span>` +
    `<p class="contact__status crisp" role="status"></p>` +
    `</div>` +
    `<div class="contact__footer">` +
    `<div class="contact__links">${links.map(renderLink).join('')}</div>` +
    `<p class="contact__copyright crisp">${escapeHtml(contact.copyright)}</p>` +
    `</div></section>`
  );
}
