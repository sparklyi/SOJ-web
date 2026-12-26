import { defineConfig, devices } from "@playwright/test";

const fixtures = process.env.SOJ_HTTP_FIXTURES === "1";
const apiPort = Number(process.env.SOJ_HTTP_API_PORT ?? (fixtures ? 3199 : 8080));
if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) throw new Error("Invalid SOJ_HTTP_API_PORT");

const webPort = Number(process.env.SOJ_HTTP_WEB_PORT ?? 3100);
if (!Number.isInteger(webPort) || webPort < 1 || webPort > 65535) throw new Error("Invalid SOJ_HTTP_WEB_PORT");
const baseURL = `http://127.0.0.1:${webPort}`;

export default defineConfig({
  testDir: "./tests/http",
  testIgnore: fixtures ? "**/problem-authoring-http.spec.ts" : undefined,
  fullyParallel: false,
  workers: 1,
  reporter: "list",
  timeout: 60_000,
  use: {
    baseURL,
    // Live login requests contain credentials and must stay out of artifacts.
    trace: "off",
  },
  webServer: {
    command: `NEXT_PUBLIC_SOJ_API_MODE=http SOJ_API_INTERNAL_BASE_URL=http://127.0.0.1:${apiPort} npm run dev -- -H 127.0.0.1 -p ${webPort}`,
    url: `${baseURL}/en/auth/login`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
