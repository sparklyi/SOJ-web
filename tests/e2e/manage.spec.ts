import { expect, test, type Page } from "@playwright/test";
import { injectSession } from "./helpers/session";

async function injectAuthor(page: Page) {
  await injectSession(page, { roles: ["user", "author"], permissions: ["problem.create", "problem.edit_own", "problem.submit_review"] });
}

test("workbench landing filters cards and collapses the navigation entries", async ({ page }) => {
  await injectAuthor(page);
  await page.goto("/");

  const nav = page.getByRole("navigation", { name: "Primary navigation" });
  await expect(nav.getByRole("link", { name: "Workbench" })).toBeVisible();
  // 出题 / 审核 / 重测不再是独立导航项。
  await expect(nav.getByRole("link", { name: "Author" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Review" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Rejudge" })).toHaveCount(0);

  await nav.getByRole("link", { name: "Workbench" }).click();
  await expect(page).toHaveURL(/\/manage$/);
  await expect(page.getByRole("heading", { name: "Workbench" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Authoring/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Review/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Rejudge/ })).toHaveCount(0);
});

test("a reviewer sees the authoring and review cards, not rejudge", async ({ page }) => {
  await injectSession(page, { roles: ["user", "reviewer"], permissions: ["problem.review", "problem.publish"] });
  await page.goto("/manage");

  await expect(page.getByRole("link", { name: /Review/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Authoring/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /Rejudge/ })).toHaveCount(0);
});

test("a plain account gets the 403 wall and no workbench entry", async ({ page }) => {
  await injectSession(page, { roles: ["user"], permissions: [] });
  await page.goto("/manage");

  await expect(page.getByText("403 · Permission required")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary navigation" }).getByRole("link", { name: "Workbench" })).toHaveCount(0);
});

test("a reviewer can compare statements without leaking a comment across problems", async ({ page }) => {
  await injectSession(page, { id: 99, roles: ["reviewer"], permissions: ["problem.review", "problem.publish"] });
  await page.goto("/en/manage/reviews");
  const first = page.getByRole("button", { name: /Weighted Paths/ });
  const second = page.getByRole("button", { name: /Network Flow/ });
  const comment = page.getByRole("textbox", { name: "Comment" });
  await first.click();
  await expect(page.getByRole("heading", { name: "Weighted Paths" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Statement", exact: true })).toContainText("Samples");
  await comment.fill("Clarify the path bounds.");
  await second.click();
  await expect(comment).toHaveValue("");
  await comment.fill("Give capacity limits.");
  await first.click();
  await expect(comment).toHaveValue("Clarify the path bounds.");
  await page.getByRole("button", { name: "Request changes" }).click();
  await expect(page.getByText("Problem sent back to the author.")).toBeVisible();
  await expect(first).toHaveCount(0);
  await expect(comment).toHaveValue("Give capacity limits.");
  await page.getByRole("button", { name: "Approve and publish" }).click();
  await expect(page.getByText("No problems are waiting for review.")).toBeVisible();
});

test("a reviewer cannot approve their own work", async ({ page }) => {
  await injectSession(page, { roles: ["reviewer"], permissions: ["problem.review", "problem.publish"] });
  await page.goto("/en/manage/reviews");
  await expect(page.getByText("You cannot review a problem you own.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve and publish" })).toHaveCount(0);
});

test("rejudge validates the target, creation reason and independent cancellation reason", async ({ page }) => {
  await injectSession(page, { permissions: ["submission.rejudge", "problem.manage_all"] });
  await page.goto("/en/manage/rejudge");
  const id = page.getByRole("textbox", { name: "Problem ID", exact: true });
  const submit = page.getByRole("button", { name: "Create batch" });
  await id.fill("1e2");
  await submit.click();
  await expect(page.getByText("Enter a valid positive whole number for the target ID.")).toBeVisible();
  await id.fill("1");
  await submit.click();
  await expect(page.getByText("A reason is required.")).toBeVisible();
  await page.getByRole("textbox", { name: "Reason", exact: true }).fill("Updated reference data");
  await submit.click();
  await expect(page.getByText("No eligible terminal submissions found.")).toBeVisible();
  await id.fill("4");
  await submit.click();
  await expect(page.getByText("Rejudge batch accepted.")).toBeVisible();
  const cancel = page.getByRole("button", { name: "Cancel queued items" });
  await cancel.click();
  await expect(page.getByText("A reason is required.")).toBeVisible();
  await page.getByRole("textbox", { name: "Reason for canceling" }).fill("Wait for the next data version");
  await cancel.click();
  await expect(page.getByText("Queued items canceled.")).toBeVisible();
  await expect(cancel).toHaveCount(0);
});

test("grant and revoke a specific contest assignment with separate reasons", async ({ page }) => {
  await injectSession(page, { permissions: ["contest.manage_all"] });
  await page.goto("/en/contests/1/roles");
  const grant = page.getByRole("button", { name: "Grant", exact: true });
  const id = page.getByLabel("User ID");
  await id.fill("42");
  await grant.click();
  await expect(page.getByText("A reason is required.")).toBeVisible();
  await page.getByLabel("Reason for this change").fill("Help run this contest");
  await grant.click();
  await expect(page.getByText("Role granted.")).toBeVisible();
  const row = page.getByRole("row").filter({ hasText: "#42" });
  await row.getByRole("button", { name: "Revoke" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("#42");
  const revoke = dialog.getByRole("button", { name: "Revoke", exact: true });
  await revoke.click();
  await expect(dialog.getByText("A reason is required.")).toBeVisible();
  await dialog.getByLabel("Reason for this change").fill("Contest ended");
  await revoke.click();
  await expect(page.getByText("Role revoked.")).toBeVisible();
  await expect(row).toHaveCount(0);
});

test("a workbench queue link opens the selected review directly", async ({ page }) => {
  await injectSession(page, { id: 99, roles: ["reviewer"], permissions: ["problem.review"] });
  await page.goto("/en/manage");
  await page.getByRole("link", { name: /Network Flow/ }).click();
  await expect(page).toHaveURL(/manage\/reviews\?problem=10$/);
  await expect(page.getByRole("heading", { name: "Network Flow" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Approve" })).toHaveCount(0);
});
