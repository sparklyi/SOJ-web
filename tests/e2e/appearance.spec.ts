import { expect, test } from "@playwright/test";
import { injectSession } from "./helpers/session";

test.use({ viewport: { width: 1280, height: 720 }, colorScheme: "light" });

test("staff navigation fits in both themes at laptop size", async ({ page }) => {
  await injectSession(page, { roles: ["admin"], permissions: ["problem.create", "user.manage"] });
  await page.goto("/en");
  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await expect(nav.getByRole("link", { name: "Admin" })).toBeVisible();
  await expect(nav.getByRole("link")).toHaveCount(6);
  await page.evaluate(() => document.fonts.ready);
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: theme });
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(nav.getByRole("link", { name: "Admin" })).toBeInViewport({ ratio: 0.99 });
    await expect(page.getByRole("main").getByRole("link", { name: "Explore problems" })).toBeInViewport();
    expect(await nav.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1280);
  }
});

test("the component gallery returns keyboard focus to the search launcher", async ({ page }) => {
  await page.goto("/en/style-guide");
  const launcher = page.getByRole("main").getByRole("button", { name: /Search by title/ });
  await launcher.click();
  await expect(page.getByRole("dialog").getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(launcher).toBeFocused();
});

test("changing themes keeps the editor mounted and preserves query filters", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/problems/1?tag_id=1");
  const editor = page.locator(".cm-content");
  await expect(editor).toContainText("#include");
  await editor.click();
  await page.keyboard.type("// my draft");
  await page.getByLabel("Custom input").fill("4 5");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page).toHaveURL(/\/problems\/1\?tag_id=1$/);
  await expect(editor).toContainText("// my draft");
  await expect(page.getByLabel("Custom input")).toHaveValue("4 5");
  await expect(page.getByRole("button", { name: "Submit", exact: true })).toBeInViewport();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("the visual guide hydrates, switches appearance, previews results and copies real icon components", async ({ page, context, browserName }) => {
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  } else {
    // Playwright only implements the clipboard grant in Chromium.
    await page.addInitScript(() => {
      let clipboard = "";
      Object.defineProperty(navigator, "clipboard", { value: {
        writeText: async (value: string) => { clipboard = value; },
        readText: async () => clipboard,
      } });
    });
  }
  const issues: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /hydrat|react error/i.test(message.text())) issues.push(message.text().slice(0, 60));
  });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await page.goto("/en/style-guide");
  const main = page.getByRole("main");
  await expect(main.getByRole("radio", { name: "System" })).toBeChecked();
  await main.getByText("Light", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await main.getByRole("button", { name: "Next verdict" }).click();
  await expect(main.getByText("Wrong Answer")).toBeVisible();
  await main.getByRole("searchbox").fill("trophy");
  await main.getByRole("button", { name: "Copy Trophy" }).click();
  await expect(page.getByText("Copied Trophy")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("<Trophy />");
  await main.getByRole("button", { name: "Copy --color-soj-accent" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("var(--color-soj-accent)");
  expect(issues).toEqual([]);
});

test("unknown links and missing problems retain the locale, keyboard navigation and palette", async ({ page, browserName }) => {
  for (const path of ["problems/999999", "unknown/path"]) {
    await page.goto(`/zh-CN/${path}`);
    await expect(page.getByRole("heading", { name: /找不到这个页面/ })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "浏览题目" })).toHaveAttribute("href", "/zh-CN/problems");
    // Enter the site's tab order from the brand. Next's dev overlay can precede a client-rendered 404.
    await page.getByRole("banner").getByRole("link", { name: /Sundial/i }).press(browserName === "webkit" && process.platform === "darwin" ? "Alt+Shift+Tab" : "Shift+Tab");
    await expect(page.getByRole("link", { name: "跳至主要内容" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("combobox")).toBeFocused();
    await page.keyboard.press("Escape");
  }
});

test("the brand illustration follows the theme and the wordmark keeps its typeface", async ({ page }) => {
  await page.goto("/en");
  await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute("href", /icon\.svg/);
  const wordmark = page.getByRole("heading", { name: /Sundial/ }).locator("span").first();
  await expect(wordmark).toHaveCSS("text-transform", "uppercase");
  await expect(wordmark).toHaveCSS("font-weight", "890");
  await expect(wordmark).toHaveCSS("font-family", /brandFont|Unbounded/i);
  for (const theme of ["light", "dark"]) {
    if (theme === "dark") await page.getByRole("button", { name: "Switch to dark mode" }).click();
    const file = theme === "dark" ? "/sundial/dawn.svg#night" : "/sundial/dawn.svg";
    await expect.poll(() => page.locator("main div[aria-hidden]").evaluateAll(
      (nodes, url) => nodes.some((node) => getComputedStyle(node).backgroundImage.endsWith(url + '")')),
      file,
    )).toBe(true);
  }
});
