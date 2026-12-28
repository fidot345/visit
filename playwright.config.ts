import { defineConfig, devices } from '@playwright/test';

const port = 4173;

export default defineConfig({
  testDir: 'tests',
  fullyParallel: true,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${port.toString()}`,
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${port.toString()} --strictPort`,
    port,
  },
});
