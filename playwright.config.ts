import { defineConfig } from '@playwright/test';

/** Uses the installed Edge, so no browser download is needed. Run npm run build first. Port 4399 keeps the tests away from npm run dev. */
const port = 4399;
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}`, channel: process.env['CI'] ? undefined : 'msedge' },
  webServer: { command: `npm run preview -- --port ${port}`, port, reuseExistingServer: false },
});
