import { expect, test } from "@playwright/test";
import { injectSession } from "./helpers/session";

test.use({ viewport: { width: 1280, height: 720 }, colorScheme: "light" });

test("a theme choice survives a reload and can follow the system again", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/settings");
  const root = page.locator("html");
  const mode = (name: string) => page.getByRole("radio", { name, exact: true });
  await expect(mode("System")).toBeChecked();
  await expect(root).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(mode("Dark")).toBeChecked();
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(mode("Dark")).toBeChecked();

  await page.keyboard.press("Meta+k");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("combobox").fill("主题");
  await dialog.getByRole("option", { name: "Use system theme" }).click();
  await expect(mode("System")).toBeChecked();
  await expect(root).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.getByText("Light", { exact: true }).click();
  await expect(root).toHaveAttribute("data-theme", "light");
});

test("command search respects guest access, aliases, title and exact problem ID", async ({ page }) => {
  await page.goto("/en");
  await page.getByRole("button", { name: "Open command menu" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("option", { name: "Login" })).toBeVisible();
  await expect(dialog.getByRole("option", { name: /Admin|Workbench|My submissions/ })).toHaveCount(0);
  const input = dialog.getByRole("combobox");
  await input.fill("题库");
  await expect(dialog.getByRole("option", { name: "Problems", exact: true })).toBeVisible();
  await input.fill("Shortest");
  await expect(dialog.getByRole("option", { name: /Shortest Path/ })).toBeVisible();
  await input.fill("#99999");
  await expect(dialog.getByText(/No results/)).toBeVisible();
  await input.fill("#2");
  await expect(dialog.getByRole("option", { name: /Cache Relay/ })).toBeVisible();
  await input.press("Enter");
  await expect(page).toHaveURL(/\/en\/problems\/2$/);
});

test("resizing, opening search, and running from the editor keep the draft", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/playground");
  const editor = page.locator(".cm-content");
  await expect(editor).toContainText("#include");
  await page.getByLabel("Custom input").fill("12 34");
  await editor.click();
  await page.keyboard.type("// draft");
  const before = await editor.innerText();
  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("option", { name: "My submissions" })).toBeVisible();
  await expect(dialog.getByRole("option", { name: "Admin" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(editor).toBeFocused();
  await expect(editor).toHaveText(before, { useInnerText: true });

  const divider = page.getByRole("separator", { name: "Resize workspace panes" });
  const position = () => divider.evaluate((element) => Math.round(element.getBoundingClientRect().x));
  const start = await position();
  await divider.press("ArrowLeft");
  await expect.poll(position).toBeLessThan(start);
  await divider.dblclick();
  await expect.poll(position).toBe(start);
  await editor.press("Control+Enter");
  await expect(page.getByRole("region", { name: "Output" }).getByText("12 34")).toBeVisible();
  expect(await editor.innerText()).toBe(before);
});

test("problem row tags narrow random selection and the example fills custom input", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/problems");
  const graph = page.getByRole("link", { name: "graphs", exact: true });
  await page.getByRole("button", { name: "Hide tags" }).click();
  await expect(graph).toHaveCount(0);
  await page.getByRole("button", { name: "Show tags" }).click();
  await graph.click();
  await expect(page).toHaveURL(/tag_id=1/);
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Random problem" }).click();
  await expect(page).toHaveURL(/\/problems\/1\?tag_id=1$/);
  await expect(page.getByRole("button", { name: "Run test" })).toBeInViewport();
  await expect(page.getByRole("button", { name: "Submit", exact: true })).toBeInViewport();
  await page.getByRole("button", { name: "Use as custom input" }).first().click();
  await expect(page.getByLabel("Custom input")).toHaveValue(/^4 4\n/);
  await expect(page.getByText("Example loaded into custom input")).toBeVisible();
  await page.getByRole("link", { name: "Back to problem set" }).click();
  await expect(page).toHaveURL(/\/problems\?tag_id=1$/);
  await expect(page.locator("tbody tr")).toHaveCount(1);
});

test("signing in from a problem keeps the code and input on the same page", async ({ page }) => {
  await page.goto("/en/problems/1");
  const editor = page.locator(".cm-content");
  await expect(editor).toContainText("#include");
  await editor.click();
  await page.keyboard.type("// guest");
  await page.getByLabel("Custom input").fill("1 2");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill("practice@example.test");
  await dialog.getByLabel("Password", { exact: true }).fill(crypto.randomUUID());
  await dialog.getByRole("button", { name: "Login", exact: true }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/problems\/1$/);
  await expect(editor).toContainText("// guest");
  await expect(page.getByLabel("Custom input")).toHaveValue("1 2");
  await expect(page.getByRole("button", { name: "Run test" })).toBeEnabled();
});

test("contest feedback appears only after a submission", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/contests/1/problems/1");
  await expect(page.getByText("Submit your solution to see the verdict here.")).toBeVisible();
  const details = page.getByRole("link", { name: "View details" });
  await expect(details).toHaveCount(0);
  await page.getByRole("button", { name: "Submit solution" }).click();
  await expect(page.getByText("Accepted", { exact: true })).toBeVisible();
  await expect(details).toHaveAttribute("href", /\/submissions\/\d+$/);
});

test("submission filters combine, reset and sort numeric data with missing values last", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/submissions");
  const rows = page.getByRole("table", { name: "Submission queue" }).locator("tbody tr");
  await expect(rows).toHaveCount(10);
  await page.getByRole("button", { name: "Time", exact: true }).click();
  await expect(rows.first()).toContainText("12 ms");
  await expect(rows.last()).toContainText("—");
  await page.getByRole("button", { name: "Time", exact: true }).click();
  await expect(rows.first()).toContainText("1.0 s");
  await expect(rows.last()).toContainText("—");
  await page.getByRole("button", { name: "Accepted on this page 2" }).click();
  await expect(rows).toHaveCount(2);
  const search = page.getByRole("searchbox");
  await search.fill("Shortest");
  await expect(rows).toHaveCount(1);
  await search.fill("#5");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(rows).toHaveCount(10);
  await page.getByRole("combobox", { name: "Verdict" }).click();
  await page.getByRole("option", { name: "Wrong Answer" }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows).toContainText("#5");
});

test("clipboard denial reports an error and leaves the editor intact", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.goto("/en/playground");
  await page.getByRole("button", { name: "Copy code" }).click();
  await expect(page.getByText(/Couldn’t copy/)).toBeVisible();
  await expect(page.locator(".cm-content")).toContainText("#include");
});

test("quick preview browses statements with the arrow keys and restores row focus", async ({ page }) => {
  await page.goto("/en/problems");
  const row = page.getByRole("link", { name: /Shortest Path/ });
  await row.press("Space");
  const preview = page.getByRole("dialog");
  await expect(preview.getByRole("heading", { name: "Shortest Path" })).toBeVisible();
  await expect(preview.getByRole("article")).toContainText("在带权有向图中");
  await page.keyboard.press("ArrowRight");
  await expect(preview.getByRole("heading", { name: "Cache Relay" })).toBeVisible();
  await expect(preview.getByRole("link", { name: "Start solving" })).toHaveAttribute("href", "/en/problems/2");
  await page.keyboard.press("Escape");
  await expect(row).toBeFocused();
  await page.getByRole("button", { name: "Preview Cache Relay" }).click();
  await page.getByRole("link", { name: "Start solving" }).click();
  await expect(page).toHaveURL(/\/problems\/2$/);
  await expect(page.locator(".cm-content")).toContainText("#include");
});

test("hidden tags stay hidden on reload until restored", async ({ page }) => {
  await page.goto("/en/problems");
  await page.getByRole("button", { name: "Hide tags" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "Show tags" })).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Tags" })).toHaveCount(0);
  await page.getByRole("button", { name: "Show tags" }).click();
  await expect(page.getByRole("columnheader", { name: "Tags" })).toBeVisible();
});

test("workspace expansion preserves code and input, and Escape dismisses the top layer first", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/problems/1");
  const editor = page.locator(".cm-content");
  await expect(editor).toContainText("#include");
  await editor.click();
  await page.keyboard.type("// retained");
  await page.getByLabel("Custom input").fill("4 7");
  const size = () => editor.evaluate((element) => element.getBoundingClientRect().width);
  const initial = await size();
  await page.getByRole("button", { name: "Expand workspace" }).click();
  const restore = page.getByRole("button", { name: "Restore workspace" });
  await expect(restore).toBeVisible();
  await expect.poll(size).toBeGreaterThan(initial);
  await editor.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(restore).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(restore).toHaveCount(0);
  await expect(editor).toContainText("// retained");
  await expect(page.getByLabel("Custom input")).toHaveValue("4 7");
});

test("undo reset restores only code and expires on a new edit", async ({ page }) => {
  await page.goto("/en/playground");
  const editor = page.locator(".cm-content");
  const reset = page.getByRole("button", { name: "Reset to default code" });
  const undo = page.getByRole("button", { name: "Undo" });
  await expect(editor).toContainText("#include");
  await editor.click();
  await page.keyboard.type("// keep");
  await reset.click();
  await expect(editor).not.toContainText("// keep");
  await page.getByLabel("Custom input").fill("edited after reset");
  await undo.click();
  await expect(editor).toContainText("// keep");
  await expect(page.getByLabel("Custom input")).toHaveValue("edited after reset");
  await reset.click();
  await editor.click();
  await page.keyboard.type("// fresh");
  await expect(undo).toHaveCount(0);
  await expect(editor).toContainText("// fresh");
});

test("newest run and submission results get focus, can be collapsed and reopened", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/problems/1");
  await page.getByLabel("Custom input").fill("55 88");
  await page.getByRole("button", { name: "Run test" }).click();
  await expect(page.getByRole("tabpanel").getByText("55 88")).toBeVisible();
  await page.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.getByRole("tab", { name: "Submission result" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: "View details" })).toBeInViewport();
  await page.getByRole("button", { name: "Collapse results" }).click();
  await expect(page.locator(".soj-code-panel").getByRole("tabpanel")).toHaveCount(0);
  await page.getByRole("tab", { name: "Run result" }).click();
  await expect(page.getByRole("tabpanel").getByText("55 88")).toBeVisible();
});

test("tag suggestions accept a name or numeric ID and keep keyboard focus in the filter", async ({ page }) => {
  await page.goto("/en/problems");
  const tag = page.getByRole("combobox", { name: "Tag ID", exact: true });
  await tag.fill("grap");
  const match = page.getByRole("option", { name: /graphs/ });
  await expect(match).toBeVisible();
  const anchor = (await tag.boundingBox())!;
  const popup = page.getByRole("listbox", { name: "Tag ID" });
  await expect.poll(async () => {
    const box = await popup.boundingBox();
    return box && box.x + box.width >= anchor.x && box.x <= anchor.x + anchor.width &&
      Math.abs(box.y - anchor.y - anchor.height) <= 12;
  }).toBe(true);
  await tag.press("ArrowDown");
  await expect(tag).toBeFocused();
  await expect(tag).toHaveAttribute("aria-activedescendant", /.+/);
  await tag.press("Enter");
  await expect(page).toHaveURL(/tag_id=1/);
  await expect(tag).toHaveValue("graphs");
  await page.getByRole("button", { name: "Clear tag" }).click();
  await expect(page).toHaveURL(/\/en\/problems$/);
  await tag.fill("unknown-name");
  await tag.press("Enter");
  await expect(page.getByRole("search").getByRole("alert")).toContainText("Choose a suggested tag");
  await tag.fill("dp");
  await page.getByRole("option", { name: /dp/ }).click();
  await expect(page).toHaveURL(/tag_id=3/);
  await tag.fill("1");
  await page.getByRole("button", { name: "Apply filters" }).click();
  await expect(page).toHaveURL(/tag_id=1/);
  await expect(tag).toHaveValue("graphs");
});

test("a palette action switches themes without losing an active editor", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/zh-CN/problems/1");
  const editor = page.locator(".cm-content").first();
  await editor.click();
  await page.keyboard.insertText("// local draft");
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog");
  await palette.getByRole("combobox").fill("dark");
  // Finishing a problem search must not move the action out from under the pointer.
  const action = palette.getByRole("option", { name: "切换到深色模式", exact: true });
  const box = (await action.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(palette.getByRole("progressbar")).toHaveCount(0);
  await page.mouse.up();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page).toHaveURL(/\/zh-CN\/problems\/1$/);
  await expect(editor).toContainText("local draft");
});

test("the activity chart and the keyboard legend filter the same account history", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/me");
  const chart = page.getByRole("region", { name: "Progress" });
  const recent = page.getByRole("region", { name: "Recent submissions" });
  await expect(recent.getByRole("link")).toHaveCount(5);
  await recent.getByRole("button", { name: "Show more" }).click();
  await expect(recent.getByRole("link")).toHaveCount(10);
  await chart.evaluate((element) => element.scrollIntoView({ block: "center", behavior: "instant" }));
  const ring = (await chart.locator("svg").filter({ has: page.locator("circle[pathLength]") }).boundingBox())!;
  // The accepted segment spans the first fifth clockwise, starting at twelve o'clock.
  await page.mouse.click(ring.x + ring.width * 0.725, ring.y + ring.height * 0.19);
  const accepted = chart.getByRole("button", { name: "Accepted 2", exact: true });
  await expect(accepted).toHaveAttribute("aria-pressed", "true");
  await expect(recent.getByRole("link")).toHaveCount(2);
  await accepted.press("Space");
  await expect(recent.getByRole("link")).toHaveCount(5);
  await chart.getByRole("button", { name: "In progress 2" }).press("Enter");
  await expect(recent.getByRole("link")).toHaveCount(2);
  await expect(recent).toContainText("Queued");
  await expect(recent).toContainText("Running");
});

test("page commands follow navigation and hide unavailable guest actions", async ({ page }) => {
  await page.goto("/en/problems?tag_id=1");
  const palette = page.getByRole("dialog");
  const command = (name: string) => palette.getByRole("option", { name, exact: true });
  await page.getByRole("button", { name: "Open command menu" }).click();
  await command("Hide tags").click();
  await expect(page.getByRole("columnheader", { name: "Tags" })).toHaveCount(0);
  await page.keyboard.press("Control+k");
  await expect(command("Show tags")).toBeVisible();
  await command("Random problem").click();
  await expect(page).toHaveURL(/\/problems\/1\?tag_id=1$/);
  await expect(page.locator(".cm-content")).toContainText("#include");
  await page.keyboard.press("Control+k");
  await expect(command("Copy code")).toBeVisible();
  await expect(command("Show tags")).toHaveCount(0);
  await expect(command("Random problem")).toHaveCount(0);
  await expect(command("Run test")).toHaveCount(0);
});

test("workspace commands run the latest input and never offer a formal submission", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/problems/1");
  const editor = page.locator(".cm-content");
  await expect(editor).toContainText("#include");
  await page.getByLabel("Custom input").fill("77 33");
  const dialog = page.getByRole("dialog");
  await editor.press("Control+k");
  await dialog.getByRole("combobox").fill("全屏");
  await dialog.getByRole("option", { name: "Expand workspace" }).click();
  await expect(page.getByRole("button", { name: "Restore workspace" })).toBeVisible();
  await editor.press("Meta+k");
  await expect(dialog.getByRole("option", { name: "Restore workspace" })).toBeVisible();
  await expect(dialog.getByRole("option", { name: "Submit", exact: true })).toHaveCount(0);
  await dialog.getByRole("combobox").fill("运行测试");
  await dialog.getByRole("option", { name: "Run test" }).press("Enter");
  await expect(page.getByRole("tabpanel").getByText("77 33")).toBeVisible();
  await expect(editor).toBeFocused();
});

test("blocked browser storage leaves guest editors usable and explains why login cannot persist", async ({ page }) => {
  await page.addInitScript(() => {
    for (const store of ["localStorage", "sessionStorage"]) {
      Object.defineProperty(window, store, {
        configurable: true,
        get() {
          throw new DOMException("Storage disabled", "SecurityError");
        },
      });
    }
  });
  for (const path of ["problems/1", "playground"]) {
    await page.goto(`/en/${path}`);
    const editor = page.locator(".cm-content");
    await expect(editor).toContainText("#include");
    await editor.click();
    await page.keyboard.insertText("// session only");
    await page.getByRole("button", { name: "Switch to dark mode" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(editor).toContainText("// session only");
  }
  await page.goto("/en/auth/login");
  await page.getByLabel("Email").fill("practice@example.test");
  await page.getByLabel("Password", { exact: true }).fill(crypto.randomUUID());
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Allow site storage");
  await expect(page).toHaveURL(/\/auth\/login$/);
});

test("a registration that ran out of local storage reports the account was created", async ({ page }) => {
  await page.goto("/en/auth/register");
  await page.getByLabel("Email").fill("student@example.test");
  await page.getByLabel("Username").fill("student");
  await page.getByLabel("Password", { exact: true }).fill(crypto.randomUUID());
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException("Storage full", "QuotaExceededError");
    };
  });
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText("Account created");
  await expect(page.getByRole("link", { name: "Login", exact: true }).first()).toBeVisible();
});

test("the problem inspector follows selection without navigating and retains it in full table mode", async ({ page }) => {
  await page.goto("/en/problems");
  const side = page.getByRole("complementary", { name: "Side preview" });
  await expect(side.getByRole("heading", { name: "Shortest Path" })).toBeVisible();
  await page.getByRole("button", { name: "Inspect #1", exact: true }).press("ArrowDown");
  await expect(side.getByRole("heading", { name: "Cache Relay" })).toBeVisible();
  await page.getByRole("button", { name: "Full table", exact: true }).click();
  await expect(side).toHaveCount(0);
  await page.getByRole("button", { name: "Side preview", exact: true }).click();
  await expect(side.getByRole("link", { name: "Start solving" })).toHaveAttribute("href", "/en/problems/2");
  await side.getByRole("button", { name: "Previous row" }).click();
  await expect(side.getByRole("article")).toContainText("在带权有向图中");
  await expect(page).toHaveURL(/\/problems$/);
});

test("submission inspection keeps the filtered list and selects the failing test case", async ({page}) => {
  await injectSession(page);
  await page.goto("/en/submissions");
  await page.getByRole("searchbox").fill("#5");
  const side = page.getByRole("complementary", {name:"Side preview"});
  await expect(side.getByRole("button", {name:/#4 · Wrong Answer/})).toHaveAttribute("aria-pressed","true");
  await side.getByRole("button", {name:/#1 · Accepted/}).click();
  await expect(side.getByRole("button", {name:/#1 · Accepted/})).toHaveAttribute("aria-pressed","true");
  await expect(side.getByRole("link", {name:"Open details"})).toHaveAttribute("href","/en/submissions/5");
  await expect(page.locator("tbody tr")).toHaveCount(1);
});

test("switching examples in a problem drawer keeps the current problem", async ({page})=>{
  await page.goto("/en/problems");
  await page.getByRole("button",{name:"Preview Shortest Path"}).click();
  const modal=page.getByRole("dialog");
  const first=modal.getByRole("tab",{name:"Example 1"});
  await first.press("ArrowRight");
  await expect(modal.getByRole("tab",{name:"Example 2"})).toHaveAttribute("aria-selected","true");
  await expect(modal.getByRole("heading",{name:"Shortest Path"})).toBeVisible();
});
