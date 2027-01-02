import { startBackground } from './background/background.ts';
import { enableAddressCopy } from './contact/copy-address.ts';

enableAddressCopy();

const stopBackground = startBackground();

window.addEventListener('pagehide', ({ persisted }) => {
  // A page kept for the Back button goes on from where it was.
  if (!persisted) stopBackground();
});
