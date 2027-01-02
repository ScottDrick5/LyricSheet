// Settings > Button guide
const { test, expect } = require("@playwright/test");
const { song, startApp, click } = require("./helpers");

test("the button guide lists each button with its icon, and closes", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "Mine", ["Give me a sign"])] });
  await click(page, "#guide-btn");
  await expect(page.locator("#guide-modal")).toBeVisible();
  await expect(page.locator("#guide-list .guide-text b").first()).toHaveText("Label Rhymes");
  await expect(page.locator("#guide-list h3")).not.toContainText(["Music Player"]);   // (no player in a browser)
  const empty = await page.locator("#guide-list .guide-icon").evaluateAll((els) =>
    els.filter((e) => !e.querySelector("svg") && !e.textContent.trim()).map((e) => e.parentElement.textContent));
  expect(empty).toEqual([]);
  await click(page, "#guide-done");
  await expect(page.locator("#guide-modal")).toBeHidden();
  expect(errors).toEqual([]);
});

test("the welcome song offers the guide at the top until it's been opened", async ({ page }) => {
  const errors = await startApp(page, { settings: { welcomed: false } });
  const link = page.locator("#canvas .guide-link");
  await expect(link).toBeVisible();
  const title = await page.locator("#canvas .rl-title").boundingBox();
  expect((await link.boundingBox()).y).toBeLessThan(title.y);
  await click(page, "#canvas .guide-link");
  await expect(page.locator("#guide-modal")).toBeVisible();
  await click(page, "#guide-done");
  await expect(link).toHaveCount(0);   // opened once: the link has done its job
  expect(errors).toEqual([]);
});
