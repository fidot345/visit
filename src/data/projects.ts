export interface Project {
  readonly slug: string;
  readonly name: string;
  /** The live website. */
  readonly url: string;
  readonly description: string;
  readonly type: string;
  readonly role: string;
  readonly tech: string;
  readonly languages?: string;
  /** Shown on a phone next to the link to the live website. */
  readonly phoneNote?: string;
  readonly cover: {
    /** A 2:1 picture in `public/`. */
    readonly src: string;
    readonly alt: string;
  };
}

/** Photos and videos after the cover. Until they are ready, grey blocks keep their places. */
export const placesAfterCover = 5;

export const projects: readonly [Project, Project] = [
  {
    slug: 'vanta-cruiser',
    name: 'Vanta Cruiser',
    url: 'https://vanta-cruiser.vercel.app/',
    description:
      'An interactive 3D motorcycle that comes apart as you scroll: 35 parts, each with its own specs. The whole model is built in code.',
    type: 'Personal project',
    role: '3D, design, development',
    tech: 'Three.js, TypeScript, GSAP',
    phoneNote: 'Interactive version runs on desktop',
    cover: {
      src: '/work/vanta-cruiser/cover.webp',
      alt: 'First screen of the Vanta Cruiser website: a black motorcycle in a light studio',
    },
  },
  {
    slug: 'tannrieder',
    name: 'Schreinerei Tannrieder',
    url: 'https://schr1.vercel.app/',
    description:
      'A website concept for a German joinery workshop. A wardrobe builds itself from boards as you scroll.',
    type: 'Concept, fictional company',
    role: 'Design, development, 3D animation',
    tech: 'Next.js, Three.js',
    languages: 'German, English',
    cover: {
      src: '/work/tannrieder/cover.webp',
      alt: 'First screen of the workshop website: a hand plane, wood shavings and a large German headline',
    },
  },
];
