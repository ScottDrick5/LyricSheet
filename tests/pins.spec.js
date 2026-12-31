// Pin in Place: a pinned line keeps its words until it's unpinned.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, sheetLines, selectLines, caretIn, keepMenu, click } = require("./helpers");

const LINES = ["Maybe I’m right", "Maybe I’m wrong", "Give me a sign", "Just let me know"];

test("a pinned line can't be typed in, split, merged or cut, and Unpin frees it", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "Welcome Home", [{ id: "s", type: "Verse 1", note: "", lines: LINES }])] });
  await openSong(page, "Welcome Home");
  await selectLines(page, "Give me a sign");
  expect(await keepMenu(page, "pin")).toContain("Pin in Place");
  expect(await sheetLines(page)).toContain("📌Give me a sign");

  const before = await sheetLines(page);
  await caretIn(page, "Give me a sign", 4); await page.keyboard.type("X");
  await caretIn(page, "Just let me know", 0); await page.keyboard.press("Backspace");
  await caretIn(page, "Give me a sign", 4); await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  expect(await sheetLines(page)).toEqual(before);
  expect(await page.evaluate(() => !document.getElementById("pin-toast").hidden)).toBe(true);

  await selectLines(page, "Maybe I’m wrong", "Give me a sign");
  await keepMenu(page, "cut");
  expect(await sheetLines(page)).toEqual(before);

  // Return at the end of a pinned line still adds a line
  await caretIn(page, "Give me a sign", -1);
  await page.keyboard.press("Enter");
  await page.keyboard.type("new line");
  await page.waitForTimeout(200);
  expect(await sheetLines(page)).toContain("new line");

  // pinned in Build too
  await click(page, "#view-edit");
  await page.waitForTimeout(300);
  const ro = await page.$$eval(".line-input", (els) => els.filter((e) => e.readOnly).map((e) => e.value));
  expect(ro).toEqual(["Give me a sign"]);
  await click(page, "#view-read");
  await page.waitForTimeout(300);

  await selectLines(page, "Give me a sign");
  expect(await keepMenu(page, "pin")).toContain("Unpin");
  expect(await sheetLines(page)).not.toContain("📌Give me a sign");
  expect(errors).toEqual([]);
});

test("the pin mark sits left of the rhyme letter, not on it", async ({ page }) => {
  await startApp(page, { songs: [song("a", "W", [{ id: "s", type: "Verse", note: "", lines: ["Maybe I’m right", "Give me a sign", "Maybe I’m wrong", "I pray for a sign"] }], { pins: ["Give me a sign"] })] });
  await openSong(page, "W");
  await page.waitForFunction(() => document.querySelector(".rl-letter"), null, { timeout: 10000 });
  const pos = await page.evaluate(() => {
    const d = document.querySelector(".rl-pinned"), r = d.getBoundingClientRect();
    const pinLeft = r.left + parseFloat(getComputedStyle(d, "::before").left);
    const letter = [...document.querySelectorAll(".rl-letter")].map((e) => e.getBoundingClientRect())
      .find((q) => Math.abs((q.top + q.bottom) / 2 - (r.top + r.bottom) / 2) < 12);
    return { pinLeft, pinRight: pinLeft + 12, letterLeft: letter.left, textLeft: r.left };
  });
  expect(pos.pinLeft).toBeGreaterThanOrEqual(0);
  expect(pos.pinRight).toBeLessThanOrEqual(pos.letterLeft + 1);
});
