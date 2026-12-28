import { expect, it } from 'vitest';
import { highlight } from './highlight.ts';

const keywords = (html: string): string[] =>
  [...html.matchAll(/<span class="code__keyword">([^<]*)<\/span>/g)].map((match) => match[1] ?? '');

it('marks keywords and leaves names, strings and comments alone', () => {
  const html = highlight("// return\nconst type = 'const';\nfor (const of of [type]) of;\n");
  expect(keywords(html)).toEqual(['const', 'for', 'const', 'of']);
});

it('keeps the code itself unchanged and escapes it', () => {
  const html = highlight('const less = <T,>(a: T, b: T) => a < b && !b;\n');

  expect(html.replace(/<\/?span[^>]*>/g, '')).toBe(
    'const less = &lt;T,&gt;(a: T, b: T) =&gt; a &lt; b &amp;&amp; !b;\n',
  );
});
