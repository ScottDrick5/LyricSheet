// Sync with a stand-in GitHub: pins that arrive show at once; the token box and Copy Token; the confirm button.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, sheetLines, click } = require("./helpers");

function bundleOf(id) { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return h % 64; }

test("pins and status synced from another device show without editing the sheet", async ({ page }) => {
  const now = 1790000000000;
  const base = song("a", "Welcome Home", [{ id: "s", type: "Verse 1", note: "", lines: ["Maybe I’m right", "Give me a sign", "Just let me know"] }], { createdAt: now, lastEditedAt: now });
  let remote = false;
  await page.route("https://api.github.com/**", (r) => {
    if (r.request().method() !== "GET") return r.fulfill({ status: 200, contentType: "application/json", body: "{}" });
    const extra = remote ? { pins: ["Give me a sign"], linesSetAt: now + 5000, status: "recorded", statusSetAt: now + 5000 } : {};
    const files = { "lyricsheet-meta.json": { content: JSON.stringify({ format: 2, deleted: {}, savedHeaders: [], folders: [], deletedFolders: {} }) } };
    files["songs-" + String(bundleOf("a")).padStart(2, "0") + ".json"] = { content: JSON.stringify({ format: 2, songs: [Object.assign({}, base, extra)] }) };
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "g1", files }) });
  });
  const errors = await startApp(page, { songs: [base], sync: { token: "t", gistId: "g1", deleted: {}, lastSync: 1 } });
  await openSong(page, "Welcome Home");
  expect(await sheetLines(page)).not.toContain("📌Give me a sign");
  remote = true;
  await click(page, "#sync-now-btn");
  await expect.poll(() => sheetLines(page)).toContain("📌Give me a sign");
  await expect(page.locator(".song-item .status-tag")).toHaveText("Recorded");
  expect(errors).toEqual([]);
});

test("a pasted token loses stray spaces, and Copy Token copies it", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  let auth = null;
  await page.route("https://api.github.com/**", (r) => {
    auth = r.request().headers()["authorization"];
    if (r.request().url().includes("/gists?")) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ id: "g1", description: "Lyric Sheet sync - do not edit" }]) });
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(r.request().method() === "GET" ? { id: "g1", files: {} } : {}) });
  });
  await startApp(page, { songs: [song("a", "T", ["x"])] });
  expect(await page.evaluate(() => document.getElementById("sync-token").type)).toBe("text");
  await page.evaluate(() => { document.getElementById("sync-token").value = " ghp_ABC123\n"; document.getElementById("sync-connect-btn").click(); });
  await expect.poll(() => auth).toBe("Bearer ghp_ABC123");
  await click(page, "#sync-copy-btn");
  await expect(page.locator("#sync-copy-btn")).toHaveText("Copied");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe("ghp_ABC123");
});

test("the Disconnect confirm button is solid gold with readable text", async ({ page }) => {
  await page.route("https://api.github.com/**", (r) => r.fulfill({ status: 401, body: "{}" }));
  await startApp(page, { songs: [song("a", "T", ["x"])], sync: { token: "x", gistId: "g", deleted: {}, lastSync: 1 } });
  await click(page, "#sync-disconnect-btn");
  const style = await page.evaluate(() => { const c = getComputedStyle(document.getElementById("confirm-ok")); return [c.backgroundColor, c.color]; });
  expect(style[0]).not.toMatch(/rgba\(0, 0, 0, 0\)|transparent/);
  expect(style[0]).not.toBe(style[1]);
});
