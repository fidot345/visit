import { startBackground } from './background/background.ts';
import { enableAddressCopy } from './contact/copy-address.ts';
import { findParts } from './project/parts.ts';

enableAddressCopy();

const stopBackground = startBackground(findParts());

window.addEventListener('pagehide', ({ persisted }) => {
  // A page kept for the Back button goes on from where it was.
  if (!persisted) stopBackground();
});
