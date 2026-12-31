// Browser tests for the app page (www/index.html), run with `npm test`.
// They open the page straight from disk in Chromium at iPhone size; nothing to build or serve.
const { defineConfig } = require("@playwright/test");

module.exports = defineConfig({
  testDir: "tests",
  timeout: 30000,
  fullyParallel: true,
  retries: 0,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: {
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    launchOptions: {
      // a fake microphone for the voice memo tests, and no click needed before audio plays
      args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"]
    }
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }]
});
