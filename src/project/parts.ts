/**
 * What a project page is made of, from back to front. A part moves as a whole while the page scrolls.
 * The header is here for its bar on a narrow screen: what stands in it are parts of their own.
 */
const parts = [
  '.project__title',
  '.info__text',
  '.gallery__place',
  '.gallery__next',
  '.header',
  '.header__home',
  '.header__nav',
  '.info__visit',
];

/** The parts of this page that blur under the mouse. There are none on the home page. */
export function findParts(): readonly HTMLElement[] {
  return parts.flatMap((part) => [
    ...document.querySelectorAll<HTMLElement>(`.project-page ${part}`),
  ]);
}
