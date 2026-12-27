import type { Page } from "@playwright/test";

/** Contest pages, submissions, and write actions require a signed-in fixture. */
export async function injectSession(page: Page, options: { id?: number; roles?: string[]; permissions?: string[] } = {}) {
  await page.addInitScript(
    (session) => {
      window.localStorage.setItem("soj.session", JSON.stringify(session));
    },
    {
      accessToken: "e2e-access-token",
      user: {
        id: options.id ?? 7,
        handle: "lin-chen",
        displayName: "Lin Chen",
        roles: options.roles ?? ["user"],
        permissions:
          options.permissions ?? [],
      },
      expiresAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    },
  );
}
