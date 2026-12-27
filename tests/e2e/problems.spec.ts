import { expect, test } from "@playwright/test";

test("problem list is public and renders filters and data rows", async ({ page }) => {
  // 题库是公共资产：匿名访客就该看到列表，不再有登录墙。
  await page.goto("/problems");

  await expect(page.getByRole("heading", { name: "Problem set" })).toBeVisible();
  await expect(page.getByLabel("Search problems")).toBeVisible();
  // 难度按钮驱动服务端筛选，标签支持输入与当前页建议。
  await expect(page.getByRole("group", { name: "Difficulty" }).getByRole("button", { name: /Easy/ })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Tag" })).toBeVisible();

  await expect(page.getByRole("link", { name: /Shortest Path/i })).toBeVisible();
  await expect(page.getByRole("table").getByText("graphs")).toBeVisible();
  await expect(page.getByRole("columnheader", { name: "Acceptance" })).toBeVisible();
});

test("problem detail is public and renders statement and submit rail", async ({ page }) => {
  await page.goto("/problems/1");

  await expect(page.getByRole("heading", { name: "Shortest Path" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Statement" })).toBeVisible();
  await expect(page.getByText("在带权有向图中")).toBeVisible();
  await expect(page.getByRole("article").getByRole("heading", { name: "Input" })).toBeVisible();
  await expect(page.getByRole("article").getByRole("heading", { name: "Output" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Examples" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Constraints" })).toBeVisible();
  // 访客可以编辑，在登录前不能测试或提交。
  await expect(page.getByRole("heading", { name: "Code workspace" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Custom input", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reset to default code" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run test" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Submit", exact: true })).toBeDisabled();
});
