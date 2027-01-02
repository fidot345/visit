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

/** The page of a project. The texts about the projects themselves are in projects.ts. */
export const projectPage = {
  type: 'Type:',
  role: 'Role:',
  tech: 'Tech:',
  languages: 'Languages:',
  visit: 'Visit site',
} as const;

/** The last screen of the home page. The contacts themselves are in contacts.ts. */
export const contact = {
  id: 'contact',
  label: 'Contact',
  prompt: '>',
  title: "let's build something",
  cursor: '_',
  intro: "I'm Max. I build websites and 3D for the browser.",
  /** Said by screen readers before the address. */
  copyLabel: 'Copy',
  copied: 'Copied',
  copyright: `© 2026 ${site.name}`,
} as const;

export const header = {
  homeLabel: 'DevByMaxon, home page',
  navLabel: 'Main',
  menu: [
    { label: work.label, href: `#${work.id}` },
    { label: contact.label, href: `#${contact.id}` },
  ],
  close: { label: 'Close', href: `/#${work.id}` },
} as const;
