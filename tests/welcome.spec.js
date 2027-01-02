// The welcome song and the one-time tip.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, caretIn, click, stored } = require("./helpers");

test("a new user gets the short welcome song, with letters and counts only on its lyrics", async ({ page }) => {
  const errors = await startApp(page, { settings: { welcomed: false } });
  await expect(page.locator("#canvas .rl-letter")).toHaveCount(4);
  await expect(page.locator("#canvas .rl-letter")).toHaveText(["A", "A", "B", "B"]);
  await expect(page.locator("#canvas .syl-n")).toHaveCount(4);
  expect(errors).toEqual([]);
});

test("the Rhymes tip shows once, and Got It puts it away for good", async ({ page }) => {
  await startApp(page, { songs: [song("a", "Mine", ["Give me a sign"])], settings: { tipRhymes: false } });
  await openSong(page, "Mine");
  await expect(page.locator("#coach")).toBeHidden();
  await caretIn(page, "Give me a sign");
  await expect(page.locator("#coach")).toBeVisible();
  await click(page, "#coach-ok");
  await expect(page.locator("#coach")).toBeHidden();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("lyricapp_settings_v1")).tipRhymes)).toBe(true);
});

test("Settings opens either welcome song, without adding copies", async ({ page }) => {
  const errors = await startApp(page, { settings: { welcomed: false } });
  const title = page.locator("#canvas .rl-title");
  for (const [button, name] of [["#welcome-old-btn", "Welcome to Lyric Sheet"], ["#welcome-btn", "Welcome"], ["#welcome-old-btn", "Welcome to Lyric Sheet"]]) {
    await click(page, button);
    await expect(title).toHaveText(name);
  }
  expect((await stored(page)).length).toBe(2);
  expect(errors).toEqual([]);
});
