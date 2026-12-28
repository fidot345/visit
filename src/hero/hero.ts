import { hero } from '../data/copy.ts';
import { escapeHtml } from '../ui/html.ts';
import { highlight } from './highlight.ts';

/** The heading says everything the picture does, so the rest is hidden from screen readers. */
export function renderHero(heading: string, snippets: readonly string[]): string {
  const columns = snippets
    .map((code) => `<pre class="hero__column"><code>${highlight(code.trimEnd())}</code></pre>`)
    .join('');

  return (
    `<section class="hero">` +
    `<h1 class="visually-hidden">${escapeHtml(heading)}</h1>` +
    `<div class="hero__code" aria-hidden="true">${columns}</div>` +
    `<div class="hero__footer" aria-hidden="true">` +
    `<p class="hero__role crisp">${escapeHtml(hero.role)}</p>` +
    `<p class="hero__scroll crisp">${escapeHtml(hero.scroll)}</p>` +
    `</div>` +
    `</section>`
  );
}
