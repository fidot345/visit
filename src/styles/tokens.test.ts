import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

const css = readFileSync('src/styles/tokens.css', 'utf8');

it('Monocraft sizes are multiples of 9 and not below 18 px', () => {
  const sizes = [...css.matchAll(/--text-\d+:\s*([^;]+);/g)].map((match) => match[1] ?? '');

  expect(sizes.length).toBeGreaterThan(0);
  for (const size of sizes) {
    expect(size).toMatch(/^\d+px$/);
    expect(parseInt(size, 10) % 9).toBe(0);
    expect(parseInt(size, 10)).toBeGreaterThanOrEqual(18);
  }
});

it('the marquee size changes only in steps of 9 px', () => {
  const sizes = [...css.matchAll(/--text-marquee:\s*([^;]+);/g)].map((match) => match[1]);

  expect(sizes.length).toBeGreaterThan(0);
  for (const size of sizes) expect(size).toMatch(/^round\(down, [\d.]+vw, 9px\)$/);
});
