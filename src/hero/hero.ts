import { hero } from '../data/copy.ts';
import { escapeHtml } from '../ui/html.ts';
import { highlight } from './highlight.ts';

/** Enough copies to reach past both screen edges with the middle one in the centre. */
const marqueeCopies = 3;

function renderMarquee(): string {
  const name = escapeHtml(hero.marquee.name);
  const separator = `<span class="hero__separator">${escapeHtml(hero.marquee.separator)}</span>`;

  return `${separator} ${`${name} ${separator} `.repeat(marqueeCopies)}`.trimEnd();
}

/** The heading says everything the picture does, so the rest is hidden from screen readers. */
export function renderHero(heading: string, code: string): string {
  return (
    `<section class="hero">` +
    `<h1 class="visually-hidden">${escapeHtml(heading)}</h1>` +
    `<pre class="hero__code" aria-hidden="true"><code>${highlight(code.trimEnd())}</code></pre>` +
    `<p class="hero__marquee" aria-hidden="true"><span class="crisp">${renderMarquee()}</span></p>` +
    `<p class="hero__role crisp" aria-hidden="true">${escapeHtml(hero.role)}</p>` +
    `<p class="hero__scroll crisp" aria-hidden="true">${escapeHtml(hero.scroll)}</p>` +
    `</section>`
  );
}
