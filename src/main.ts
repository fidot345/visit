import { startBackground } from './background/background.ts';

const stopBackground = startBackground();

window.addEventListener('pagehide', ({ persisted }) => {
  // A page kept for the Back button goes on from where it was.
  if (!persisted) stopBackground();
});
