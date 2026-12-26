import { createServer } from "node:http";
import { expect, test, type Page } from "@playwright/test";

// Logout navigates to the home page, whose counters are rendered on the server.
const site = createServer((request, response) => {
  if (request.url !== "/api/v1/stats/site") return response.writeHead(404).end();
  response.setHeader("Content-Type", "application/json");
  response.end(JSON.stringify({ data: { problems: 9, submissions: 17, languages: 7 }, error: null }));
});
test.beforeAll(async () => {
  await new Promise<void>((resolve, reject) => {
    site.once("error", reject);
    site.listen(Number(process.env.SOJ_HTTP_API_PORT ?? 3199), "127.0.0.1", resolve);
  });
});
test.afterAll(async () => {
  await new Promise<void>((resolve) => site.close(() => resolve()));
});

const user = { id: 7, username: "test-author", roles: ["author"], permissions: ["problem.create", "problem.edit_own"], status: "active" };

async function seedLogin(page: Page, expiresAt: string) {
  await page.addInitScript(({ user, expiresAt }) => {
    if (window.sessionStorage.getItem("fixture-loaded")) return;
    window.sessionStorage.setItem("fixture-loaded", "true");
    window.localStorage.setItem("soj.session", JSON.stringify({
      accessToken: "fixture-access",
      user: { id: user.id, handle: user.username, displayName: user.username, roles: user.roles, permissions: user.permissions },
      expiresAt,
    }));
  }, { user, expiresAt });
}

test("cold expiry discards the JWT and explains how to sign back in without a network request", async ({ page }) => {
  await seedLogin(page, "2020-01-01T00:00:00Z");
  const calls: string[] = [];
  await page.route("**/api/v1/**", async (route) => {
    calls.push(new URL(route.request().url()).pathname);
    await route.abort();
  });
  await page.goto("/en/settings");
  await expect(page.getByText("Your login has expired")).toBeVisible();
  await expect(page.getByRole("link", { name: "Login", exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("soj.session"))).toBeNull();
  expect(calls).toEqual([]);
});

test("a 401 preserves edits through same-account sign-in, never replays a write and logout is local", async ({ page }) => {
  await seedLogin(page, "2099-01-01T00:00:00Z");
  let writes = 0;
  let logins = 0;
  const unexpected: string[] = [];
  await page.route("**/api/v1/**", async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path.endsWith("/auth/login")) {
      expect(request.headers().authorization).toBeUndefined();
      logins++;
      const account = logins === 1 ? { ...user, id: 8, username: "other-author" } : user;
      return route.fulfill({ json: { data: { user: account, access_token: "fixture-new", expires_in: 900 }, error: null } });
    }
    if (path.endsWith("/me")) {
      expect(request.headers().authorization).toBe(logins ? "Bearer fixture-new" : "Bearer fixture-access");
      return route.fulfill({ json: { data: user, error: null } });
    }
    if (path.endsWith("/problems") && request.method() === "POST") {
      writes++;
      expect(request.postDataJSON()).toEqual({ title: "My unsaved title" });
      return route.fulfill({ status: 401, json: { data: null, error: { code: "auth.unauthorized", message: "Unauthorized." } } });
    }
    unexpected.push(path);
    return route.abort();
  });

  await page.goto("/en/manage/problems/new");
  await page.getByLabel("Title", { exact: true }).fill("My unsaved title");
  await page.getByRole("button", { name: "Create and continue" }).click();
  const dialog = page.getByRole("dialog", { name: "Your login has expired" });
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("Email").fill("other-author@example.test");
  await dialog.getByLabel("Password").fill(crypto.randomUUID());
  await dialog.getByRole("button", { name: "Login" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Use the original account to resume this page.");
  expect(await page.evaluate(() => localStorage.getItem("soj.session"))).toBeNull();
  await dialog.getByLabel("Email").fill("test-author@example.test");
  await dialog.getByRole("button", { name: "Login" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue("My unsaved title");
  expect(writes).toBe(1);
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("soj.session")!)).sort())).toEqual(["accessToken", "expiresAt", "user"]);
  await page.reload();
  await page.getByRole("button", { name: "Open account menu for test-author" }).click();
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL(/\/en\/?$/);
  await expect(page.getByRole("link", { name: "Login", exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("soj.session"))).toBeNull();
  expect(logins).toBe(2);
  expect(unexpected).toEqual([]);
});
