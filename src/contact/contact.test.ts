import { describe, expect, it } from 'vitest';
import { type Contacts, contacts } from '../data/contacts.ts';
import { contact, header } from '../data/copy.ts';
import { renderContact } from './contact.ts';

const linksOf = (html: string) =>
  [...html.matchAll(/<a [^>]*href="([^"]+)"[^>]*><span[^>]*>([^<]+)</g)].map(([, href, label]) => ({
    href,
    label,
  }));

describe('contacts', () => {
  it('are the buttons Email me and GitHub, nothing else', () => {
    expect(linksOf(renderContact(contacts))).toEqual([
      { href: 'mailto:devbymaxon@gmail.com', label: 'Email me' },
      { href: 'https://github.com/fidot345', label: 'GitHub' },
    ]);
  });

  it('get one more button from one more line in the list', () => {
    const upwork = { label: 'Upwork', url: 'https://example.com/?a=1&b=2' };
    const more: Contacts = [...contacts, upwork];
    const html = renderContact(more);

    expect(linksOf(html)).toHaveLength(contacts.length + 1);
    expect(linksOf(html).at(-1)).toEqual({
      href: 'https://example.com/?a=1&amp;b=2',
      label: 'Upwork',
    });
    expect(html.match(/class="contact__button"/g)).toHaveLength(more.length);
    expect(html.match(/target="_blank" rel="noopener"/g)).toHaveLength(contacts.length);
  });

  it('are where the Contact link leads', () => {
    expect(renderContact(contacts)).toContain(`<section class="contact" id="${contact.id}"`);
    expect(header.menu[1]).toEqual({ label: 'Contact', href: `#${contact.id}` });
  });
});
