// The welcome song, the named switches on the sheet, and the one-time tip.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, caretIn, click, stored } = require("./helpers");

test("a new user gets the short welcome song, with letters and counts only on its lyrics", async ({ page }) => {
  const errors = await startApp(page, { settings: { welcomed: false } });
  await expect(page.locator("#canvas .rl-letter")).toHaveCount(4);
  await expect(page.locator("#canvas .rl-letter")).toHaveText(["A", "A", "B", "B"]);
  await expect(page.locator("#canvas .syl-n")).toHaveCount(4);
  expect(errors).toEqual([]);
});

test("the sheet's switches have names and stay in one row, even on a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await startApp(page, { songs: [song("a", "Mine", ["Give me a sign"])] });
  await openSong(page, "Mine");
  const names = page.locator("#canvas .read-toolbar .tool-name");
  await expect(names).toHaveText(["Label\nRhymes", "Color\nRhymes", "Count\nSyllables", "Recording\nMode", "Share\nSong"]);
  const tops = await page.locator("#canvas .read-toolbar button").evaluateAll((b) => b.map((x) => Math.round(x.getBoundingClientRect().top)));
  expect(new Set(tops).size).toBe(1);
  const fits = await names.evaluateAll((n) => n.every((x) => x.getBoundingClientRect().width <= x.parentElement.getBoundingClientRect().width));
  expect(fits).toBe(true);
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
