export interface Project {
  readonly slug: string;
  readonly name: string;
  readonly description: string;
}

export const projects: readonly Project[] = [
  {
    slug: 'vanta-cruiser',
    name: 'Vanta Cruiser',
    description:
      'An interactive 3D motorcycle that comes apart as you scroll: 35 parts, each with its own specs. The whole model is built in code.',
  },
  {
    slug: 'tannrieder',
    name: 'Tannrieder',
    description:
      'A website concept for a German joinery workshop. A wardrobe builds itself from boards as you scroll. Concept, fictional company.',
  },
];
