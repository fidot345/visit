export interface Project {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
  readonly cover: {
    /** A 2:1 picture in `public/`. */
    readonly src: string;
    readonly alt: string;
  };
}

export const projects: readonly Project[] = [
  {
    slug: 'vanta-cruiser',
    name: 'Vanta Cruiser',
    description:
      'An interactive 3D motorcycle that comes apart as you scroll: 35 parts, each with its own specs. The whole model is built in code.',
    cover: {
      src: '/work/vanta-cruiser/cover.webp',
      alt: 'First screen of the Vanta Cruiser website: a black motorcycle in a light studio',
    },
  },
  {
    slug: 'tannrieder',
    name: 'Schreinerei Tannrieder',
    description:
      'A website concept for a German joinery workshop. A wardrobe builds itself from boards as you scroll. Concept, fictional company.',
    cover: {
      src: '/work/tannrieder/cover.webp',
      alt: 'First screen of the workshop website: a hand plane, wood shavings and a large German headline',
    },
  },
];
