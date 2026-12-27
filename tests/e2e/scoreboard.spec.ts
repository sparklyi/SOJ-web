import { expect, test } from "@playwright/test";
import { injectSession } from "./helpers/session";

test("contest scoreboard renders dense ranking surface", async ({ page }) => {
  await injectSession(page);
  await page.goto("/contests/1/scoreboard");

  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("heading", { name: /Scoreboard/i })).toBeVisible();
  await expect(page.getByText(/Freeze status/i)).toBeVisible();
  await expect(page.getByText(/Rank movement/i)).toBeVisible();
});

test("watching and filtering retain official ranks and the selected opponents", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/contests/1/scoreboard");
  const table = page.getByRole("table", { name: "Scoreboard" });
  await table.getByRole("button", { name: "Follow ravi" }).click();
  await page.getByRole("button", { name: /Following/ }).click();
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expect(table.locator("tbody tr td").first()).toHaveText("3");
  await table.getByRole("button", { name: "Compare ravi" }).click();
  await expect(page.getByRole("button", { name: /Choose first participant · ravi/ })).toBeVisible();
  await page.getByRole("button", { name: /Choose second participant/ }).click();
  const picker = page.getByRole("dialog", { name: "Choose second participant" });
  await picker.getByRole("combobox").fill("lin-chen");
  await picker.getByRole("combobox").press("Enter");
  await expect(page.getByText("lin-chen has solved 2 more.")).toBeVisible();
  await page.getByRole("button", { name: "Swap participants" }).click();
  await expect(page.getByRole("button", { name: /Choose second participant · ravi/ })).toBeVisible();
  await page.getByRole("button", { name: /All participants/ }).click();
  await page.getByRole("button", { name: "Filter by problem B" }).click();
  await expect(table.locator("tbody tr")).toHaveCount(1);
  await expect(table.getByText("lin-chen")).toBeVisible();
  await page.getByRole("button", { name: "Unsolved", exact: true }).click();
  await expect(table.getByText("mira")).toBeVisible();
  await page.getByRole("button", { name: "Frozen", exact: true }).click();
  await expect(table.getByText("ravi")).toBeVisible();
  await page.getByRole("button", { name: "Expand standings" }).click();
  await expect(page.getByRole("heading", { name: "Head to head" })).toHaveCount(0);
  await page.getByRole("button", { name: "Show comparison" }).click();
  await expect(page.getByRole("button", { name: /Choose second participant · ravi/ })).toBeVisible();
});

test("problem access and summary follow the actual contest phase", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/contests/2/scoreboard");
  await expect(page.getByText("Only public results are shown while the board is frozen.")).toBeVisible();
  await expect(page.getByRole("table").getByRole("link")).toHaveCount(0);
  await page.goto("/en/contests/3/scoreboard");
  await expect(page.getByText("No rank", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Swap participants" })).toHaveCount(0);
  await page.goto("/en/contests/4/scoreboard");
  await expect(page.getByText("Final standings")).toBeVisible();
  await expect(page.getByText("Refreshes every 30 seconds")).toHaveCount(0);
});
