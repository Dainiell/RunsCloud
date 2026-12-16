import { defineConfig } from '@playwright/test';

/** Uses Playwright's headless shell, which opens no windows. Edge left blank ones in Task View. Get it once with: npx playwright install chromium-headless-shell. Run npm run build first. Port 4399 keeps the tests away from npm run dev. */
const port = 4399;
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}` },
  webServer: { command: `npm run preview -- --port ${port}`, port, reuseExistingServer: false },
});
