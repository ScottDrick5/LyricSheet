// The Write sheet keeps what you type: blank lines, header notes like "2x", and the title line.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, sheetLines, caretIn } = require("./helpers");

test("blank lines and a note after a header stay as typed after a reload", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "Higher", [
    { id: "s1", type: "Verse 1", note: "", lines: ["How long", "So long"] },
    { id: "s2", type: "Chorus", note: "", lines: ["Take me higher"] }]) ] });
  await openSong(page, "Higher");
  // " 2x" after [Chorus], and two blank lines plus a line after "So long"
  await caretIn(page, "[Chorus]", -1);
  await page.keyboard.type(" 2x");
  await caretIn(page, "So long", -1);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.keyboard.type("(ad lib)");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(800);
  const typed = await sheetLines(page);
  await page.reload();
  await page.waitForTimeout(500);
  await openSong(page, "Higher");
  const after = await sheetLines(page);
  expect(after).toEqual(typed);
  expect(after).toContain("[Chorus] 2x");
  expect(after.join("|")).toContain("So long||(ad lib)");
  expect(errors).toEqual([]);
});

test("\"Chorus 2x\" on its own line counts as a header", async ({ page }) => {
  await startApp(page, { songs: [song("a", "T", ["first line"])] });
  await openSong(page, "T");
  await caretIn(page, "first line", -1);
  await page.keyboard.press("Enter");
  await page.keyboard.type("Chorus 2x");
  await page.keyboard.press("Enter");
  await page.keyboard.type("hook");
  await page.waitForTimeout(800);
  const types = await page.evaluate(() => JSON.parse(localStorage.getItem("lyricapp_songs_v1"))[0].sections.map((s) => s.type));
  expect(types).toContain("Chorus 2x");
});
