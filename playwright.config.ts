import { defineConfig } from '@playwright/test';

const port = Number(process.env.E2E_PORT ?? 3100);
const widths = [360, 768, 1024, 1440];

// Runs against the production build: `pnpm build` first.
export default defineConfig({
  testDir: 'tests/e2e',
  globalSetup: './tests/e2e/global-setup.ts',
  fullyParallel: true,
  workers: 3,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  // Catalogue pages query the database; under three workers a navigation can take a few seconds.
  expect: { timeout: 10_000 },
  use: { baseURL: `http://localhost:${port}`, trace: 'retain-on-failure' },
  projects: widths.map((width) => ({
    name: `w${width}`,
    use: { browserName: 'chromium' as const, viewport: { width, height: width < 768 ? 740 : 900 } },
  })),
  webServer: {
    // Next directly, not through pnpm, which may check the registry first and miss the start-up time.
    command: `node node_modules/next/dist/bin/next start --port ${port}`,
    port,
    reuseExistingServer: !process.env.CI,
  },
});
