export const site = {
  name: 'DevByMaxon',
  title: 'DevByMaxon — Web & 3D Developer',
  description:
    "I'm Max. I build websites and 3D for the browser. See two projects: Vanta Cruiser and Schreinerei Tannrieder.",
} as const;

export const hero = {
  role: 'Web & 3D Developer',
  scroll: 'Scroll',
} as const;

/** The section of the home page with the projects. */
export const work = {
  id: 'work',
  label: 'Work',
} as const;

export const header = {
  homeLabel: 'DevByMaxon, home page',
  navLabel: 'Main',
  menu: [
    { label: work.label, href: `#${work.id}` },
    { label: 'Contact', href: '#contact' },
  ],
  close: { label: 'Close', href: `/#${work.id}` },
} as const;
