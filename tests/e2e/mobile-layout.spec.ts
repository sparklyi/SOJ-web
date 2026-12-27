import { expect, test, type Page } from "@playwright/test";
import { injectSession } from "./helpers/session";

test.use({ viewport: { width: 375, height: 812 }, hasTouch: true });

async function expectPageFits(page: Page) {
  const overflow = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(overflow).toBe(0);
}

test("a visitor can navigate from home to a problem and open sign-in on a small screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await page.goto("/en");
  await expect(page.getByRole("link", { name: "Explore problems" })).toBeInViewport();
  await expectPageFits(page);
  await page.getByRole("button", { name: "Menu", exact: true }).tap();
  const menu = page.getByRole("dialog", { name: "Menu" });
  await expect(menu.getByRole("link", { name: "Admin" })).toHaveCount(0);
  await menu.getByRole("link", { name: "Problems" }).tap();
  await expect(menu).toBeHidden();
  await page.getByRole("button", { name: "Preview Cache Relay" }).tap();
  const preview = page.getByRole("dialog");
  await preview.getByRole("button", { name: "Next problem" }).tap();
  await expect(preview.getByRole("heading", { name: "Frozen Matrix" })).toBeVisible();
  await preview.getByRole("link", { name: "Start solving" }).tap();
  await page.getByRole("button", { name: "Source code" }).tap();
  await page.getByRole("link", { name: "Sign in" }).tap();
  await expect(page.getByRole("dialog", { name: "Login" })).toBeInViewport();
  await expectPageFits(page);
});

test("problem examples open the editor and switching panes preserves the draft", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/problems/1");
  const editor = page.locator(".cm-content");
  await expect(editor).toBeHidden();
  await page.getByRole("button", { name: "Use as custom input" }).first().tap();
  await expect(page.getByLabel("Custom input")).toHaveValue(/^4 4\n/);
  await expect(editor).toBeVisible();
  await editor.tap();
  const draft = "// mobile " + "x".repeat(64);
  await page.keyboard.insertText(draft);
  await expect(editor).toContainText(draft);
  await expect.poll(() => page.locator(".cm-scroller").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Statement", exact: true }).tap();
  await expect(editor).toBeHidden();
  await page.getByRole("button", { name: "Source code" }).tap();
  await expect(editor).toContainText(draft);
  await expect(page.getByRole("button", { name: "Submit", exact: true })).toBeInViewport();
  await expectPageFits(page);

  await page.setViewportSize({ width: 1280, height: 820 });
  await expect(page.getByRole("separator", { name: "Resize workspace panes" })).toBeVisible();
  await expect(page.getByRole("article")).toBeVisible();
  await expect(editor).toContainText(draft);
  await expect(page.getByLabel("Custom input")).toHaveValue(/^4 4\n/);
});

test("running in the playground reveals the output and retains the input", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/playground");
  await page.getByRole("button", { name: "Input & output" }).tap();
  await page.getByLabel("Custom input").fill("7 8");
  await page.getByRole("button", { name: "Source code" }).tap();
  await expect(page.getByLabel("Custom input")).toBeHidden();
  await page.getByRole("button", { name: "Run", exact: true }).tap();
  await expect(page.getByRole("region", { name: "Output" }).getByText("7 8")).toBeVisible();
  await expect(page.getByLabel("Custom input")).toHaveValue("7 8");
  await expectPageFits(page);
});

test("contest links and standings fit a 320px viewport", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await injectSession(page);
  await page.goto("/en/contests");
  const featured = page.getByLabel("Featured contest");
  await expect(featured).toBeVisible();
  await expectPageFits(page);
  await featured.getByRole("link", { name: "Open contest" }).tap();
  await expect(page.getByRole("heading", { name: "Schedule" })).toBeVisible();
  await expectPageFits(page);
  await page.getByRole("link", { name: "Scoreboard" }).tap();
  const table = page.getByRole("table", { name: "Scoreboard" });
  await table.getByRole("button", { name: "Follow ravi" }).tap();
  await page.getByRole("button", { name: /Following/ }).tap();
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expectPageFits(page);
});

test("the authoring preview leaves room to enter a title and customize the problem", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await injectSession(page, { roles: ["user", "author"], permissions: ["problem.create", "problem.edit_own"] });
  await page.goto("/en/manage/problems/new");
  await page.getByRole("button", { name: "Custom settings" }).tap();
  const title = page.getByLabel("Title", { exact: true });
  expect((await title.boundingBox())?.width).toBeGreaterThan(200);
  await title.fill("Mobile authoring");
  await expect(page.getByRole("button", { name: "Create and continue" })).toBeEnabled();
  await expectPageFits(page);
});

test("Chinese submissions remain sortable in dark mode and open the selected verdict", async ({ page }) => {
  await injectSession(page);
  await page.goto("/zh-CN/submissions");
  await page.getByRole("button", { name: "切换到深色模式" }).tap();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const table = page.getByRole("table", { name: "提交队列" });
  await table.getByRole("button", { name: "耗时" }).tap();
  await expect(table.locator("tbody tr").first()).toContainText("12 ms");
  await expectPageFits(page);
  await table.getByRole("link", { name: "#5", exact: true }).tap();
  await expect(page.getByRole("heading", { name: "提交 #5" })).toBeVisible();
  await expect(page.getByRole("region", { name: "测试点矩阵" })).toBeVisible();
  await expectPageFits(page);
});

test("the admin directory and role selector work without a desktop sidebar", async ({ page }) => {
  await injectSession(page, { roles: ["user", "admin"], permissions: ["role.permission.manage", "user.manage"] });
  await page.goto("/en/admin");
  await page.getByRole("button", { name: "Expand navigation" }).tap();
  const nav = page.getByRole("navigation", { name: "Administration" });
  await nav.getByRole("link", { name: "Roles" }).tap();
  await expect(nav).toBeHidden();
  const role = page.getByRole("combobox", { name: "Role" });
  await role.tap();
  await page.getByRole("option", { name: "Author", exact: true }).tap();
  await expect(page.getByRole("checkbox", { name: "author problem.create" })).toBeVisible();
  await expect(page.getByRole("checkbox", { name: "user problem.create" })).toHaveCount(0);
  await expectPageFits(page);
});
