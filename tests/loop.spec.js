// Beat loop: repeat one part of what's playing (a stand-in for the Music app, whose clock really runs).
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, press } = require("./helpers");

const fakeMusic = () => {
  const m = window.__music = { id: "t1", base: 30, at: Date.now(), seeks: [] };
  const pos = () => m.base + (Date.now() - m.at) / 1000;
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: {},
    nativePromise(plugin, method, args) {
      if (plugin !== "MusicControl") return Promise.resolve({});
      if (method === "seek") { m.seeks.push(args.position); m.base = args.position; m.at = Date.now(); return Promise.resolve({}); }
      return Promise.resolve({ access: "authorized", id: m.id, title: "Beat", artist: "Me", duration: 200, position: pos(), playing: true });
    } };
};

test("A–B marks a start and an end, jumps back at the end, and stops when tapped again or the song changes", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "W", ["x"])], settings: { musicBar: true }, before: fakeMusic });
  await openSong(page, "W");
  const btn = page.locator(".mb-loop"), info = page.locator("#music-bar .mb-artist");
  await expect(btn).toBeVisible();
  await page.waitForTimeout(1700);   // let the player's first state arrive
  await press(page, ".mb-loop");
  await expect(btn).toHaveClass(/arming/);
  await expect(info).toContainText("From 0:");
  await page.waitForTimeout(2500);
  await press(page, ".mb-loop");
  await expect(btn).toHaveClass(/on/);
  await expect(info).toHaveText(/↻ 0:\d\d–0:\d\d/);
  await page.waitForTimeout(5500);
  const seeks = await page.evaluate(() => window.__music.seeks);
  expect(seeks.length).toBeGreaterThanOrEqual(2);          // the jump when the end was set, then at least one repeat
  expect(new Set(seeks.map((s) => s.toFixed(1))).size).toBe(1);   // always back to the start
  await press(page, ".mb-loop");
  await expect(btn).not.toHaveClass(/on|arming/);

  await press(page, ".mb-loop");
  await page.evaluate(() => { window.__music.id = "t2"; });
  await expect(btn).not.toHaveClass(/arming/, { timeout: 4000 });
  expect(errors).toEqual([]);
});
