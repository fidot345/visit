import { defineConfig, devices } from '@playwright/test';

const port = 4173;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${port.toString()}`,
    // Without it the live background is drawn by the processor, and the tests wait for each other.
    launchOptions: { args: ['--enable-gpu'] },
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${port.toString()} --strictPort`,
    port,
  },
});
