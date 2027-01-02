// The cleaner look, and Settings > Classic Look which brings the earlier one back.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, click, openMore } = require("./helpers");

test("clean by default: no boxes, Song Details in More, a gear instead of the Settings button", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "Mine", ["Give me a sign"])] });
  await openSong(page, "Mine");
  expect(await page.locator("#canvas .rt-colors").evaluate((b) => getComputedStyle(b).borderTopColor)).toBe("rgba(0, 0, 0, 0)");
  await openMore(page);
  await expect(page.locator("#more-details")).toBeVisible();
  await expect(page.locator("#more-tools")).toBeHidden();
  await click(page, "#more-details");
  await expect(page.locator("#more-tools #bpm-input")).toBeVisible();
  await click(page, "#more-done");
  await click(page, "#songs-toggle");
  await expect(page.locator("#settings-btn")).toBeHidden();
  await click(page, "#songs-view .gear-btn");
  await expect(page.locator("#classic-switch")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Classic Look brings back the earlier style, and is remembered", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "Mine", ["Give me a sign"])] });
  await openSong(page, "Mine");
  await click(page, "#classic-switch");
  await page.reload();
  await expect(page.locator("#classic-switch")).toHaveAttribute("aria-checked", "true");
  await openSong(page, "Mine");
  expect(await page.locator("#canvas .rt-colors").evaluate((b) => getComputedStyle(b).borderTopColor)).not.toBe("rgba(0, 0, 0, 0)");
  await openMore(page);
  await expect(page.locator("#more-details")).toBeHidden();
  await expect(page.locator("#more-tools #bpm-input")).toBeVisible();
  expect(errors).toEqual([]);
});
