// Spelling marks, fixes, Learn, and apostrophes put back as you type.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, sheetLines, caretIn, press, click } = require("./helpers");

const misses = (page) => page.evaluate(() => { const h = CSS.highlights.get("spell-miss"); return h ? [...h].map((r) => r.toString()) : []; });

test("only real misspellings are underlined; a fix replaces the word and Learn keeps one", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "W", [{ id: "s", type: "Verse 1", note: "", lines: [
    "Maybe I’m rite about yuo", "Sippin slow, tryna find my way", "Dancin with Jessica in the heartbreaker rain",
    "Ooooh I been lovin the nightz", "Teardrops in the wnidow (ad lib)"] }])] });
  await openSong(page, "W");
  await expect.poll(() => misses(page), { timeout: 10000 }).toEqual(["yuo", "nightz", "wnidow"]);

  await page.evaluate(() => {
    const ed = document.querySelector(".read-editor"); ed.focus();
    const r = [...CSS.highlights.get("spell-miss")].find((x) => x.toString() === "yuo");
    const c = document.createRange(); c.setStart(r.startContainer, r.startOffset + 1); c.collapse(true);
    getSelection().removeAllRanges(); getSelection().addRange(c);
  });
  await expect(page.locator("#spell-chip button[data-fix]").first()).toHaveText("you");
  await press(page, "#spell-chip [data-fix]");
  await page.waitForTimeout(300);
  expect((await sheetLines(page))[3]).toBe("Maybe I’m rite about you");

  await page.evaluate(() => {
    const r = [...CSS.highlights.get("spell-miss")].find((x) => x.toString() === "nightz");
    const c = document.createRange(); c.setStart(r.startContainer, r.startOffset + 2); c.collapse(true);
    getSelection().removeAllRanges(); getSelection().addRange(c);
  });
  await press(page, "#spell-chip [data-learn]");
  await expect.poll(() => misses(page)).toEqual(["wnidow"]);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem("lyricapp_settings_v1")).spellWords)).toEqual(["nightz"]);

  await click(page, "#spell-switch");
  await expect.poll(() => misses(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("missing apostrophes are put back as you type, underlined briefly, and Undo restores", async ({ page }) => {
  await startApp(page, { songs: [song("a", "T", ["first line"])] });
  await openSong(page, "T");
  await caretIn(page, "first line", -1);
  await page.keyboard.press("Enter");
  await page.keyboard.type("I dont know, im fine. Dont go");
  expect(await page.evaluate(() => [...(CSS.highlights.get("autofix") || [])].map((r) => r.toString()))).toEqual(["Don’t"]);
  await page.keyboard.type(" well were ill its DIDNT. yall ready");
  expect((await sheetLines(page))[2]).toBe("I don’t know, I’m fine. Don’t go well were ill its DIDN’T. y’all ready");
  await page.waitForTimeout(2600);
  expect(await page.evaluate(() => !!CSS.highlights.get("autofix"))).toBe(false);

  await page.keyboard.press("Enter");
  await page.keyboard.type("I dont");
  await page.waitForTimeout(1200);
  await page.keyboard.type(" ");
  await page.waitForTimeout(1200);
  expect((await sheetLines(page))[3]).toBe("I don’t ");
  await click(page, "#undo-bar button");
  await page.waitForTimeout(400);
  expect((await sheetLines(page))[3]).toBe("I dont");

  await click(page, "#spell-switch");
  await caretIn(page, "I dont", -1);
  await page.keyboard.type(" cant stop");
  expect((await sheetLines(page))[3]).toBe("I dont cant stop");
});
