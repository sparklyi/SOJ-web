import { expect, test, type Page } from "@playwright/test";
import { injectSession } from "./helpers/session";

const adminPermissions = [
  "system.manage",
  "audit.read",
  "problem.manage_all",
  "contest.manage_all",
  "user.manage",
  "role.grant",
  "role.revoke",
  "role.permission.manage",
];

async function injectAdmin(page: Page) {
  await injectSession(page, { roles: ["user", "admin"], permissions: adminPermissions });
}

test("admin toggles a language and the audit trail records it", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/admin");

  await expect(page.getByRole("heading", { name: "Administration" })).toBeVisible();
  const tabs = page.getByRole("navigation", { name: "Administration" });

  await tabs.getByRole("link", { name: "Languages" }).click();
  await expect(page.getByRole("heading", { name: "Judge languages" })).toBeVisible();
  await page.getByRole("button", { name: "Disable" }).first().click();
  await expect(page.getByText("Language updated.")).toBeVisible();

  await tabs.getByRole("link", { name: "Audit" }).click();
  await expect(page.getByRole("heading", { name: "Audit trail" })).toBeVisible();
  await expect(page.getByRole("cell", { name: "Language disabled" }).first()).toBeVisible();
});

test("admin archives and restores a problem", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/admin/problems");
  await expect(page.getByRole("heading", { name: "Problem management" })).toBeVisible();

  const firstRow = page.getByRole("table").locator("tbody tr").first();
  await firstRow.getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Problem archived.")).toBeVisible();
  await expect(firstRow.getByRole("button", { name: "Restore" })).toBeVisible();

  await firstRow.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByText("Problem restored.")).toBeVisible();
  await expect(firstRow.getByRole("button", { name: "Archive" })).toBeVisible();
});

test("admin creates and archives a contest", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/admin/contests");
  await expect(page.getByRole("heading", { name: "Contest management" })).toBeVisible();

  await page.getByRole("button", { name: "New contest" }).click();
  await page.getByLabel("Title").fill("E2E Round");
  await page.getByLabel("Starts at").fill("2030-01-01T10:00");
  await page.getByLabel("Ends at").fill("2030-01-01T12:00");
  await page.getByLabel("Freeze at").fill("2030-01-01T11:00");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Contest saved.")).toBeVisible();

  const row = page.getByRole("row").filter({ hasText: "E2E Round" });
  await row.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("dialog", { name: "Archive this contest?" }).getByRole("button", { name: "Archive" }).click();
  await expect(page.getByText("Contest archived.")).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("admin disables and re-enables a user", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/admin/users");
  await expect(page.getByRole("heading", { name: "Administration" })).toBeVisible();

  const row = page.getByRole("row").filter({ hasText: "aya-sato" });
  await row.getByRole("button", { name: "Disable", exact: true }).click();
  await expect(page.getByText("User disabled.")).toBeVisible();

  await row.getByRole("button", { name: "Enable", exact: true }).click();
  await expect(page.getByText("User enabled.")).toBeVisible();
});

test("admin grants a role through the dialog", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/admin/users");

  const row = page.getByRole("row").filter({ hasText: "aya-sato" });
  await row.getByRole("button", { name: "Manage user" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await page.getByLabel("Reason for this change").fill("e2e operator grant");
  await dialog.getByRole("button", { name: "Grant", exact: true }).first().click();
  await expect(dialog.getByText("Role granted.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Revoke", exact: true }).last()).toBeVisible();
});

test("a plain account gets the 403 wall on an admin URL", async ({ page }) => {
  await injectSession(page);
  await page.goto("/admin/problems");

  await expect(page.getByText("403 · Permission required")).toBeVisible();
  await expect(page.getByRole("link", { name: "Admin" })).toHaveCount(0);
});

test("admin edits the role permission matrix from the admin tab", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/admin");

  const tabs = page.getByRole("navigation", { name: "Administration" });
  await tabs.getByRole("link", { name: "Roles" }).click();
  await expect(page.getByRole("heading", { name: "Role permissions" })).toBeVisible();

  // contest.create is a global capability despite the contest prefix, so the
  // global author column may hold it.
  const checkbox = page.getByRole("checkbox", { name: "author contest.create" });
  await expect(checkbox).toBeEnabled();
  await checkbox.check();

  await page.getByRole("button", { name: "Save Author" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Reason").fill("e2e grant contest creation");
  await dialog.getByRole("button", { name: "Apply" }).click();

  await expect(page.getByText("Role permissions updated.")).toBeVisible();
});

test("contest scheduling keeps local time and keyboard reordering preserves problem labels", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/en/admin/contests");
  await page.getByRole("button", { name: "New contest" }).click();
  const form = page.getByRole("dialog").first();
  await form.getByLabel("Title", { exact: true }).fill("Practice session");
  await form.getByLabel("Starts at").fill("2030-01-02T10:00");
  await form.getByRole("button", { name: "Open calendar" }).first().click();
  const calendar = page.getByRole("dialog", { name: "Open calendar" });
  await expect(calendar.getByText("January 2030")).toBeVisible();
  await calendar.getByLabel("Local time").fill("13:45");
  await calendar.getByRole("button", { name: "Apply" }).click();
  await expect(form.getByLabel("Starts at")).toHaveValue("2030-01-02T13:45");
  await form.getByLabel("Ends at").fill("2030-01-02T12:00");
  await expect(form.getByRole("alert")).toBeVisible();
  await form.getByLabel("Ends at").fill("2030-01-02T17:00");
  await form.getByLabel("Freeze at").fill("2030-01-02T16:00");
  const add = form.getByRole("button", { name: "Add problem" });
  await add.click();
  await add.click();
  const problem = form.getByLabel("Problem ID");
  const label = form.getByLabel("Label");
  await problem.nth(0).fill("1");
  await label.nth(0).fill("A");
  await problem.nth(1).fill("2");
  await label.nth(1).fill("B");
  await form.getByRole("button", { name: "Move up" }).last().press("Enter");
  await expect(label.first()).toHaveValue("B");
  await expect(problem.first()).toHaveValue("2");
  await form.getByRole("button", { name: "Save", exact: true }).click();
  const row = page.getByRole("row").filter({ hasText: "Practice session" });
  await row.getByRole("button", { name: "Edit" }).click();
  await expect(form.getByLabel("Starts at")).toHaveValue("2030-01-02T13:45");
  await expect(form.getByLabel("Label").first()).toHaveValue("B");
});

test("permissions can be found, reviewed, and reverted without saving", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/en/admin/roles");
  const search = page.getByRole("searchbox");
  await search.fill("contest.create");
  const author = page.getByRole("checkbox", { name: "author contest.create" });
  await expect(author).not.toBeChecked();
  await author.check();
  await page.getByRole("button", { name: "Save Author" }).click();
  const reason = page.getByRole("dialog");
  await expect(reason.getByText("+ contest.create", { exact: true })).toBeVisible();
  await reason.getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: "Revert Author" }).click();
  await expect(author).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Save Author" })).toBeDisabled();
  await page.getByRole("button", { name: "Contest", exact: true }).click();
  await expect(author).toHaveCount(0);
  await page.getByRole("button", { name: "All scopes" }).click();
  await expect(author).toBeVisible();
});

test("dragging the contest problem handle moves the whole row", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/en/admin/contests");
  await page.getByRole("button", { name: "New contest" }).click();
  const form = page.getByRole("dialog").first();
  const add = form.getByRole("button", { name: "Add problem" });
  await add.click();
  await add.click();
  const labels = form.getByLabel("Label");
  await labels.first().fill("A");
  await labels.last().fill("B");
  await form.getByLabel("Problem ID").first().fill("12");
  await form.getByLabel("Problem ID").last().fill("34");
  const handles = form.getByRole("button", { name: /Reorder problem/ });
  await handles.last().scrollIntoViewIfNeeded();
  const start = (await handles.first().boundingBox())!;
  const end = (await handles.last().boundingBox())!;
  const x = start.x + start.width / 2;
  await page.mouse.move(x, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(x, start.y + start.height, { steps: 6 });
  await expect(form.locator('[data-dragging="true"]').first()).toBeAttached();
  await page.mouse.move(x, end.y + end.height / 2, { steps: 18 });
  await page.mouse.up();
  await expect(labels.first()).toHaveValue("B");
  await expect(form.getByLabel("Problem ID").first()).toHaveValue("34");
  await expect(labels.last()).toHaveValue("A");
});

test("the console keeps its layout and follows object history without leaking filters", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/en/admin");
  const nav = page.getByRole("navigation", { name: "Administration" });
  await page.getByRole("button", { name: "Collapse navigation" }).click();
  await page.getByRole("link", { name: "View object history" }).click();
  await expect(page).toHaveURL(/audit\?objectType=role&objectId=2/);
  await expect(page.getByRole("button", { name: "Expand navigation" })).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.getByLabel("Object ID")).toHaveValue("2");
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(page.locator("tbody tr")).toHaveCount(4);
  await page.goBack();
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Compact rows" }).click();
  await nav.getByRole("link", { name: "Problems" }).click();
  await expect(page.getByRole("button", { name: "Compact rows" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "graphs #1" }).first().click();
  await expect(page.getByLabel("Tag ID")).toHaveValue("1");
  await expect(page.getByText("Cache Relay")).toHaveCount(0);
});

test("reviewing changed permissions isolates edited cells and restores the matrix on revert", async ({ page }) => {
  await injectAdmin(page);
  await page.goto("/en/admin/roles");
  const permission = page.getByRole("checkbox", { name: "author contest.create" });
  await permission.check();
  await page.getByRole("button", { name: "Changes only" }).click();
  await expect(page.getByRole("checkbox")).toHaveCount(1);
  await expect(permission).toBeChecked();
  await page.getByRole("button", { name: "Revert Author" }).click();
  await expect(page.getByRole("button", { name: "Changes only" })).toHaveCount(0);
  await expect(permission).not.toBeChecked();
  await expect(page.getByRole("checkbox", { name: "author problem.create" })).toBeVisible();
});

test("a creator sees the new contest action without access to administrative data", async ({ page }) => {
  await injectSession(page, { permissions: ["contest.create"] });
  await page.goto("/en/admin");
  const nav = page.getByRole("navigation", { name: "Administration" });
  await expect(nav.getByRole("link")).toHaveCount(2);
  await expect(page.getByText("Recent changes")).toHaveCount(0);
  await expect(page.getByText("Judge runtimes")).toHaveCount(0);
  await nav.getByRole("link", { name: "New contest" }).click();
  await expect(page.getByLabel("Title")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
});
