import { expect, test } from "@playwright/test";
import { injectSession } from "./helpers/session";

test("arena renders live big-screen contest state", async ({ page }) => {
  await injectSession(page);
  await page.goto("/contests/1/arena");

  await expect(page.getByRole("main")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Live board" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Presentation mode" })).toBeVisible();
  await expect(page.getByText("Freeze countdown", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Accepted events" })).toBeVisible();
});

test("presentation mode retains event filters and leads to the selected contestant", async ({ page }) => {
  await injectSession(page);
  await page.goto("/en/contests/1/arena");
  await page.getByRole("button", { name: "Accepted events" }).click();
  await expect(page.getByText("Wrong Answer")).toHaveCount(0);
  await page.getByRole("button", { name: "Presentation mode" }).click();
  const screen = page.getByRole("dialog", { name: "Sundial Weekly Contest" });
  await expect(screen).toBeVisible();
  await expect(screen.getByRole("button", { name: "Accepted events" })).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Escape");
  await expect(screen).toHaveCount(0);
  await page.getByRole("link", { name: "Compare ravi" }).click();
  await expect(page).toHaveURL(/scoreboard\?player=team-3/);
  await expect(page.getByRole("button", { name: /Choose first participant · ravi/ })).toBeVisible();
});
