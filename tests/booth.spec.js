// Recording mode (words only, large, screen kept on) and fast capture ("New Song" from outside the app).
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, sheetLines, click, openMore, stored } = require("./helpers");

// a stand-in for the iPhone app's native side
const fakeNative = () => {
  window.__calls = [];
  window.__pending = sessionStorage.getItem("pending") === "1";
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {},
    nativePromise(plugin, method, args) {
      window.__calls.push([plugin, method, args]);
      if (method === "takeNewSong") { const p = window.__pending; window.__pending = false; sessionStorage.removeItem("pending"); return Promise.resolve({ pending: p }); }
      return Promise.resolve({});
    } };
};
const awake = (page) => page.evaluate(() => window.__calls.filter((c) => c[1] === "keepAwake").map((c) => c[2].on));

test("Recording mode shows the song large and read-only, keeps the screen on, and remembers the size", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "Welcome Home", [{ id: "s", type: "Verse 1", note: "", lines: ["Give me a sign"] }], { bpm: "90" })], before: fakeNative });
  await openSong(page, "Welcome Home");
  await click(page, ".read-booth");
  await expect(page.locator("#booth")).toBeVisible();
  await expect(page.locator("#booth-title")).toHaveText("Welcome Home");
  await expect(page.locator("#booth-meta")).toHaveText("90 BPM");
  await expect(page.locator("#booth-lines")).toContainText("Give me a sign");
  expect(await page.locator("#booth [contenteditable]").count()).toBe(0);
  expect(await awake(page)).toEqual([true]);
  const size = () => page.evaluate(() => parseFloat(getComputedStyle(document.getElementById("booth-lines")).fontSize));
  expect(await size()).toBe(28);
  await click(page, "#booth-bigger");
  expect(await size()).toBe(32);
  await click(page, "#booth-done");
  await expect(page.locator("#booth")).toBeHidden();
  expect(await awake(page)).toEqual([true, false]);
  await openMore(page);
  await click(page, "#more-booth");
  expect(await size()).toBe(32);
  expect(errors).toEqual([]);
});

test("a New Song request at launch opens a blank sheet once, keeping the other songs", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "Old one", ["x"])], before: [(fn) => { sessionStorage.setItem("pending", "1"); (0, eval)("(" + fn + ")()"); }, fakeNative.toString()] });
  await expect.poll(async () => (await stored(page)).length).toBe(2);
  expect(await sheetLines(page)).toEqual(["", ""]);
  // asked again while already on the empty sheet: no second blank song
  await page.evaluate(() => { window.__pending = true; window.lyricLaunch(); });
  await page.waitForTimeout(400);
  expect((await stored(page)).length).toBe(2);
  expect(errors).toEqual([]);
});
