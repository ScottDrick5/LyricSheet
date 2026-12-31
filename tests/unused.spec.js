// Unused Lyrics: cut lines are kept per song, and All Songs shows and searches every song's.
const { test, expect } = require("@playwright/test");
const { DAY, song, startApp, openSong, sheetLines, selectLines, keepMenu, click, openMore, stored } = require("./helpers");

test("Move to Unused Lyrics and Put Back", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "W", ["one line", "two line", "three line"])] });
  await openSong(page, "W");
  await selectLines(page, "two line");
  await keepMenu(page, "cut");
  expect(await sheetLines(page)).not.toContain("two line");
  expect((await stored(page))[0].cuts.map((c) => c.t)).toEqual(["two line"]);
  await page.evaluate(() => document.querySelector(".read-editor").blur());
  await openMore(page);
  await expect(page.locator("#more-unused")).toHaveText("Unused Lyrics (1)");
  await click(page, "#more-unused");
  await expect(page.locator('#unused-tabs [aria-selected="true"]')).toHaveText("This Song (1)");
  await click(page, "#unused-list .u-back");
  await page.waitForTimeout(400);
  expect(await sheetLines(page)).toContain("two line");
  expect((await stored(page))[0].cuts).toBeUndefined();
  expect(errors).toEqual([]);
});

test("All Songs: search by idea and by rhyme, Use Here keeps the original", async ({ page }) => {
  const now = Date.now();
  await startApp(page, { songs: [
    song("a", "Welcome Home", ["Maybe I’m right"], { cuts: [{ t: "Dancing in the rain tonight", at: now - 1000 }] }),
    song("b", "Old Road", ["Take me higher"], { cuts: [{ t: "We loved under city light", at: now - 3 * DAY }, { t: "Rain keeps falling on my door", at: now - 4 * DAY }] }),
    song("c", "Midnight", ["Nothing here"], { cuts: [{ t: "Holding on with all my might\nNever letting go", at: now - 9 * DAY }, { t: "Lonely ride through the night time", at: now - 10 * DAY }] })
  ] });
  await openSong(page, "Welcome Home");
  await openMore(page);
  await click(page, "#more-unused");
  await click(page, '#unused-tabs [data-tab="all"]');
  await expect(page.locator("#unused-list .unused-item")).toHaveCount(5);

  await page.fill("#unused-q", "love");
  await expect(page.locator("#unused-list .unused-item")).toHaveCount(1);
  await expect(page.locator("#unused-list .u-text mark")).toHaveText("loved");

  await click(page, '#unused-mode [data-mode="rhyme"]');
  await page.fill("#unused-q", "night");
  await expect(page.locator("#unused-list .u-text mark")).toHaveText(["tonight", "light", "might", "time"], { timeout: 10000 });
  await expect(page.locator("#unused-list .u-from").last()).toContainText("near rhyme");

  await page.evaluate(() => [...document.querySelectorAll("#unused-list .unused-item")].find((i) => i.textContent.includes("city light")).querySelector(".u-back").click());
  await page.waitForTimeout(400);
  expect(await sheetLines(page)).toContain("We loved under city light");
  expect((await stored(page)).find((s) => s.id === "b").cuts.map((c) => c.t)).toContain("We loved under city light");
});
