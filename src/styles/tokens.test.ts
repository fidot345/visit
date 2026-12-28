import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('Monocraft sizes are multiples of 9 and not below 18 px', () => {
  const css = readFileSync('src/styles/tokens.css', 'utf8');
  const sizes = [...css.matchAll(/--text-\d+:\s*([^;]+);/g)].map((match) => match[1] ?? '');

  expect(sizes.length).toBeGreaterThan(0);
  for (const size of sizes) {
    expect(size).toMatch(/^\d+px$/);
    expect(parseInt(size, 10) % 9).toBe(0);
    expect(parseInt(size, 10)).toBeGreaterThanOrEqual(18);
  }
});
