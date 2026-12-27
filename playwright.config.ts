import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.SOJ_WEB_PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid SOJ_WEB_PORT");
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  use: {
    baseURL,
    trace: "on-first-retry",
  },
  webServer: {
    // Serve the same standalone bundle and static assets as deploy-web.yml.
    command: process.env.CI
      ? `cp -R public .next/standalone/ && cp -R .next/static .next/standalone/.next/ && HOSTNAME=127.0.0.1 PORT=${port} node .next/standalone/server.js`
      : `npm run dev -- -H 127.0.0.1 -p ${port}`,
    url: baseURL,
    reuseExistingServer: !process.env.CI && !process.env.SOJ_WEB_PORT,
    timeout: 120_000,
  },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    ...(process.env.SOJ_WEB_ALL_BROWSERS === "1"
      ? [
          { name: "firefox", use: devices["Desktop Firefox"] },
          { name: "webkit", use: devices["Desktop Safari"] },
        ]
      : []),
  ],
});
