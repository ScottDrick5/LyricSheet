// Wide screens such as an unfolded phone: fixed buttons stay clear of the status bar.
const { test, expect } = require("@playwright/test");
const { song, startApp } = require("./helpers");

test.use({ viewport: { width: 750, height: 820 } });

test("with the menu closed, the show-menu button sits below the status bar", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top: 40 } });
  await startApp(page, { songs: [song("a", "W", ["x"])], settings: { sidebarHidden: true } });
  const box = await page.locator("#sidebar-show").boundingBox();
  expect(box.y).toBeGreaterThanOrEqual(40);
  await page.locator("#sidebar-show").click();
  await expect(page.locator("#sidebar")).toBeVisible();
});
