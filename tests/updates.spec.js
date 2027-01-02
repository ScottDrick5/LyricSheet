// Settings > Updates on Android, with a stand-in for the app's native side.
const { test, expect } = require("@playwright/test");
const { song, startApp, click } = require("./helpers");

const fakeAndroid = () => {
  window.__calls = [];
  window.__allowed = false;
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {},
    nativePromise(plugin, method) {
      if (plugin !== "Updates") return Promise.resolve({});
      window.__calls.push(method);
      if (method === "version") return Promise.resolve({ version: "0.3.33" });
      if (method === "check") return Promise.resolve({ current: "0.3.33", latest: "0.3.34", available: true, page: "https://example.com" });
      return Promise.resolve(window.__allowed ? { installing: "0.3.34" } : { needsPermission: true });
    } };
};

test("check, allow installing once, then download and hand over to the installer", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "W", ["x"])], before: fakeAndroid });
  const status = page.locator("#updates-status"), btn = page.locator("#updates-btn");
  expect(await page.evaluate(() => document.getElementById("updates-setting").hidden)).toBe(false);
  await expect(status).toHaveText("Version 0.3.33 Beta");
  await click(page, "#updates-btn");
  await expect(status).toHaveText("Version 0.3.34 Beta is available");
  await click(page, "#updates-btn");
  await expect(status).toHaveText("Allow Lyric Sheet to install updates");
  await expect(btn).toHaveText("Download & Install");
  await page.evaluate(() => { window.__allowed = true; });
  await click(page, "#updates-btn");
  await expect(status).toHaveText("Version 0.3.34 Beta is ready");
  expect(await page.evaluate(() => window.__calls)).toEqual(["version", "check", "install", "install"]);
  expect(errors).toEqual([]);
});
