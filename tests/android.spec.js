// The Android app's extras, with a stand-in for its native side: music controls and the fold layouts.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, press, click } = require("./helpers");

const fakeAndroid = () => {
  window.__calls = [];
  window.__access = "notDetermined";
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {},
    nativePromise(plugin, method, args) {
      window.__calls.push(plugin + "." + method);
      if (plugin === "Fold") return Promise.resolve({ tabletop: false, hinge: 0 });
      if (plugin !== "MusicControl") return Promise.resolve({});
      if (method === "requestAccess") window.__access = "authorized";
      if (method !== "getState") return Promise.resolve({});
      return Promise.resolve(window.__access === "authorized"
        ? { access: "authorized", id: "x", title: "My Beat", artist: "Producer", duration: 180, position: 5, playing: true, repeat: "off", repeatModes: [] }
        : { access: "notDetermined", repeat: "off", repeatModes: [] });
    } };
};
const SONGS = () => [song("a", "Welcome Home", ["Give me a sign"])];

test("music controls ask for access with an explanation, then control what's playing", async ({ page }) => {
  const errors = await startApp(page, { songs: SONGS(), settings: { musicBar: true }, before: fakeAndroid });
  await openSong(page, "Welcome Home");
  await expect(page.locator("#music-bar .mb-title")).toContainText("Control your music from here", { timeout: 5000 });
  await click(page, ".mb-connect");
  await expect(page.locator("#confirm-msg")).toContainText("never reads your notifications");
  await click(page, "#confirm-ok");
  await expect(page.locator("#music-bar .mb-title")).toContainText("My Beat", { timeout: 5000 });
  await expect(page.locator(".mb-loop")).toBeVisible();
  await expect(page.locator(".mb-repeat")).toBeHidden();
  await press(page, '[data-music="toggle"]');
  await expect.poll(() => page.evaluate(() => window.__calls)).toContain("MusicControl.pause");
  expect(errors).toEqual([]);
});

test.describe("open foldable", () => {
  test.use({ viewport: { width: 750, height: 820 } });

  test("half-folded puts the sheet above the hinge and the player and recording below", async ({ page }) => {
    const errors = await startApp(page, { songs: SONGS(), settings: { musicBar: true }, before: fakeAndroid });
    await openSong(page, "Welcome Home");
    await expect(page.locator("#fold-dock")).toBeHidden();
    await page.evaluate(() => window.lyricPosture({ tabletop: true, hinge: 410 }));
    await expect(page.locator("#fold-dock")).toBeVisible();
    const app = await page.locator("#app").boundingBox(), bar = await page.locator("#music-bar").boundingBox();
    expect(app.y + app.height).toBeLessThanOrEqual(411);
    expect(bar.y).toBeGreaterThanOrEqual(410);
    await click(page, "#fold-booth");
    const booth = await page.locator("#booth").boundingBox();
    expect(booth.y + booth.height).toBeLessThanOrEqual(411);
    await click(page, "#booth-done");
    await page.evaluate(() => window.lyricPosture({ tabletop: false, hinge: 0 }));
    await expect(page.locator("#fold-dock")).toBeHidden();
    expect(errors).toEqual([]);
  });
});
