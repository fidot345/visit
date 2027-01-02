/** The first button and, under the buttons, the address to copy. */
export interface MainContact {
  readonly label: string;
  readonly email: string;
}

/** A button next to the first one. It opens in a new tab. */
export interface ContactLink {
  readonly label: string;
  readonly url: string;
}

export type Contacts = readonly [MainContact, ...ContactLink[]];

/** The main contact goes first. To add one more, add a line with its name and address. */
export const contacts: Contacts = [
  { label: 'Email me', email: 'devbymaxon@gmail.com' },
  { label: 'GitHub', url: 'https://github.com/fidot345' },
];
