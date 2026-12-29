import { statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { projects } from './projects.ts';

it('projects have their full names', () => {
  expect(projects.map(({ name }) => name)).toEqual(['Vanta Cruiser', 'Schreinerei Tannrieder']);
});

it.each(projects)('the cover of $name is described and weighs up to 300 KB', ({ cover }) => {
  expect(cover.alt.trim()).not.toBe('');
  expect(statSync(`public${cover.src}`).size).toBeLessThanOrEqual(300 * 1024);
});
