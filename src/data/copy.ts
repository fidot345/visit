export const site = {
  name: 'DevByMaxon',
  title: 'DevByMaxon — Web & 3D Developer',
  description:
    "I'm Max. I build websites and 3D for the browser. See two projects: Vanta Cruiser and Tannrieder.",
} as const;

export const hero = {
  marquee: { name: 'DevByMaxon', separator: '—' },
  role: 'Web & 3D Developer',
  scroll: 'Scroll',
} as const;

export const header = {
  homeLabel: 'DevByMaxon, home page',
  navLabel: 'Main',
  menu: [
    { label: 'Work', href: '#work' },
    { label: 'Contact', href: '#contact' },
  ],
  close: { label: 'Close', href: '/' },
} as const;
