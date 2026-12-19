import { existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const runId = process.env.UI_REVIEW_RUN_ID || new Date().toISOString().replace(/[:.]/g, '-');
if (!/^[0-9A-Za-z_-]+$/.test(runId)) throw Error('Invalid UI run ID');
const evidenceDir = resolve(root, 'tests/k6/results', `ui-review-${runId}`);
process.env.UI_REVIEW_OUTPUT_DIR = evidenceDir;
const browser = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
].find(existsSync);

if (!browser || !existsSync(browser)) {
  throw new Error('Chromium not found. Set PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH to installed Chrome/Chromium.');
}

export default defineConfig({
  testDir: './specs',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 5_000 },
  outputDir: resolve(evidenceDir, 'test-artifacts'),
  reporter: [
    ['list'],
    ['html', { outputFolder: resolve(evidenceDir, 'html-report'), open: 'never' }],
    ['junit', { outputFile: resolve(evidenceDir, 'junit.xml') }],
    ['json', { outputFile: resolve(evidenceDir, 'result.json') }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    browserName: 'chromium',
    headless: true,
    launchOptions: {
      executablePath: browser,
      // Preserve the frontend URL and browser CORS checks. Only the TCP destination changes.
      args: process.env.UI_LOCAL_PROFILE === '1'
        ? ['--host-resolver-rules=MAP localhost:8080 127.0.0.1:18080'] : [],
    },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
    video: 'off',
  },
  webServer: {
    // Test the production bundle. StrictMode development remounts abort the first lab fetches.
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',
    cwd: resolve(root, 'frontend'),
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 90_000,
  },
});
