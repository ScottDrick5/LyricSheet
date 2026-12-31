// Voice memos (with Chromium's fake microphone): record for a line, the marker, play, keep, delete.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, caretIn, click, openMore } = require("./helpers");

test("record a memo for a line, play it from its marker, and delete it", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "Welcome Home", [{ id: "s", type: "Verse", note: "", lines: ["Maybe I’m right", "Give me a sign", "Just let me know"] }])] });
  await openSong(page, "Welcome Home");
  await caretIn(page, "Give me a sign", 3);
  await page.evaluate(() => document.querySelector(".read-editor").blur());
  await openMore(page);
  await click(page, "#more-memos");
  await expect(page.locator("#memo-new")).toHaveText("Record a Memo for “Give me a sign”");
  await click(page, "#memo-new");
  await click(page, "#memo-rec-btn");
  await page.waitForTimeout(1500);
  await click(page, "#memo-rec-btn");
  await expect(page.locator("#memo-save")).toBeEnabled();
  await click(page, "#memo-save");
  await expect(page.locator(".memo-item .m-line")).toHaveText(["Give me a sign"]);
  await click(page, "#memo-done");

  const markerBesideLine = () => page.evaluate(() => {
    const m = document.querySelector(".memo-marker");
    if (!m) return false;
    const d = [...document.querySelector(".read-editor").children].find((x) => x.textContent === "Give me a sign");
    const r = document.createRange(); r.selectNodeContents(d);
    const t = r.getBoundingClientRect(), b = m.getBoundingClientRect();
    return b.left > t.right && b.left - t.right < 20 && Math.abs((b.top + b.bottom) / 2 - (t.top + t.bottom) / 2) < 4;
  });
  await expect.poll(markerBesideLine).toBe(true);
  await click(page, ".memo-marker");
  await expect(page.locator(".memo-marker")).toHaveClass(/playing/);
  await click(page, ".memo-marker");
  await expect(page.locator(".memo-marker")).not.toHaveClass(/playing/);

  await page.reload();
  await page.waitForTimeout(500);
  await openSong(page, "Welcome Home");
  await expect.poll(markerBesideLine).toBe(true);

  await openMore(page);
  await expect(page.locator("#more-memos")).toHaveText("Voice Memos (1)");
  await click(page, "#more-memos");
  await click(page, ".memo-item .m-del");
  await click(page, "#confirm-ok");
  await expect(page.locator(".memo-item")).toHaveCount(0);
  await expect(page.locator(".memo-marker")).toHaveCount(0);
  expect(errors).toEqual([]);
});
