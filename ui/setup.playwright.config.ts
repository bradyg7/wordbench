import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './setup-tests', outputDir: '../test-results/setup', reporter: 'list',
  // a trace and a screenshot of failures only, kept in test-results/setup for CI's failure upload (same as playwright.config.ts)
  use: { baseURL: 'http://127.0.0.1:4177', trace: 'retain-on-failure', screenshot: 'only-on-failure', browserName: 'chromium', channel: process.platform === 'win32' ? 'msedge' : undefined },
  webServer: { command: 'npm run dev -- --port 4177', url: 'http://127.0.0.1:4177/setup.html', reuseExistingServer: false, cwd: '..' },
});
