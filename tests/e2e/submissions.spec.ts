import { expect, test } from "@playwright/test";
import { injectSession } from "./helpers/session";

test("submission history and source require login", async ({ page }) => {
  for (const path of ["/submissions", "/submissions/5"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { name: "Sign in to continue", level: 1 })).toBeVisible();
    await expect(page.getByRole("region", { name: "Source code" })).toHaveCount(0);
  }
});

test("submission list renders judge rows and verdict states", async ({ page }) => {
  await injectSession(page);
  await page.goto("/submissions");

  await expect(page.getByRole("heading", { name: "Submissions" })).toBeVisible();
  await expect(page.getByRole("table", { name: "Submission queue" })).toBeVisible();
  await expect(page.getByRole("row").filter({ hasText: "#4" })).toContainText("Accepted");
  await expect(page.getByRole("row").filter({ hasText: "#5" })).toContainText("Wrong Answer");
  await expect(page.getByRole("row").filter({ hasText: "#7" })).toContainText("Compile Error");
  await expect(page.getByRole("row").filter({ hasText: "#8" })).toContainText("System Error");
  await expect(page.getByText("Sundial Weekly Contest").first()).toBeVisible();
  // 耗时/内存走 lib/ui/number 的唯一实现：42 ms 不足一秒原样给毫秒，
  // 8192 KB 折成读者单位 8 MB（此前这里直接拼 `${value} KB`）。
  await expect(page.getByText("42 ms").first()).toBeVisible();
  await expect(page.getByText("8 MB").first()).toBeVisible();
});

test("submission detail renders verdict, test points, source, and contest impact", async ({ page }) => {
  await injectSession(page);
  await page.goto("/submissions/5");

  await expect(page.getByRole("heading", { name: "Submission #5" })).toBeVisible();
  await expect(page.getByText("Wrong Answer").first()).toBeVisible();
  await expect(page.getByText("Mismatch at point 4.")).toBeVisible();
  const points = page.getByRole("region", { name: "Test point matrix" });
  await expect(points).toBeVisible();
  await expect(points.getByText("#1", { exact: true })).toBeVisible();
  await expect(points.getByText("#4", { exact: true })).toBeVisible();
  await expect(points.getByText(/^#\d+$/)).toHaveCount(4);
  await expect(page.getByText("Effective verdict · #105 · Wrong Answer")).toBeVisible();
  await expect(page.getByRole("region", { name: "Source code" })).toBeVisible();
  const impact = page.getByRole("region", { name: "Contest impact" });
  await expect(impact.getByText("Sundial Weekly Contest")).toBeVisible();
  await expect(impact.getByText("Not solved")).toBeVisible();
  await expect(impact.getByText(/Penalty risk|\+20 min/)).toHaveCount(0);
});
