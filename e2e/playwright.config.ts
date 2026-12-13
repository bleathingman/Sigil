import { defineConfig, devices } from '@playwright/test';
import { E2E_BASE_URL, E2E_ENV, E2E_PORT } from './env';

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  globalSetup: './global-setup.ts',
  timeout: 60_000,
  use: {
    baseURL: E2E_BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command:
      'pnpm turbo run build --filter=@sigil/web --output-logs=errors-only && pnpm --filter @sigil/web start',
    cwd: '..',
    url: `${E2E_BASE_URL}/sign-in`,
    reuseExistingServer: !process.env.CI,
    timeout: 300_000,
    env: {
      ...(process.env as Record<string, string>),
      ...E2E_ENV,
      PORT: String(E2E_PORT),
      HOSTNAME: '127.0.0.1',
    },
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
