// Import from Apple Notes (Mac app, with a stand-in for its Notes access): spacing as in the note.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, sheetLines, click } = require("./helpers");

test("a note's blank lines come in as written; a re-import gives an earlier import its spacing back", async ({ page }) => {
  const br = "<div><br></div>";
  const notes = [
    { id: "n1", name: "Spaced", html: "<div>Spaced</div><div>Verse 1</div><div>line one</div><div>line two</div>" + br + "<div>Chorus 2x</div><div>hook line</div>" + br.repeat(6) + "<div>unused idea</div>" },
    { id: "n2", name: "Doubled", html: "<div>Doubled</div><br><div>line one</div><br><div>line two</div><br>" + "<div><br></div><br>".repeat(4) + "<div>unused idea</div>" }
  ];
  const now = Date.now();
  const errors = await startApp(page, {
    songs: [song("o1", "Spaced", [{ id: "a", type: "Verse 1", note: "", lines: ["line one", "line two"] }, { id: "b", type: "Chorus 2x", note: "", lines: ["hook line", "", "unused idea"] }],
      { folderId: "fm", notesId: "n1", importedEditAt: now - 3 * 86400000, lastEditedAt: now - 1000, status: "released", pins: ["hook line"] })],
    before: [(notes) => {
      localStorage.setItem("lyricapp_folders_v1", JSON.stringify({ folders: [{ id: "fm", name: "Music" }], deleted: {} }));
      const t = Date.now();
      const list = notes.map((n) => Object.assign({ created: t - 9 * 86400000, modified: t - 3 * 86400000, locked: false }, n));
      window.lyricDesktop = { platform: "darwin", onCommand(c) { window.__onCmd = c; }, music: () => Promise.resolve({}), updates: () => Promise.resolve("0"), saveFile: () => Promise.resolve({}),
        notes: (a) => Promise.resolve(a === "folders" ? [{ account: "iCloud", path: "Music", name: "Music", id: "f", count: 2 }] : list) };
    }, notes]
  });
  await page.evaluate(() => window.__onCmd("import-notes"));
  await page.waitForTimeout(300);
  await click(page, "#notes-list label input");
  await click(page, "#notes-go");
  await expect(page.locator("#notes-status")).toHaveText(/1 note imported, 1 re-imported/);
  await click(page, "#notes-cancel");
  await openSong(page, "Spaced");
  expect((await sheetLines(page)).join("|")).toBe("Spaced|[Verse 1]|line one|line two||[Chorus 2x]|hook line|||||||unused idea".replace("hook line", "📌hook line"));
  await openSong(page, "Doubled");
  expect((await sheetLines(page)).join("|")).toBe("Doubled|line one|line two|||||unused idea");
  const s = (await page.evaluate(() => JSON.parse(localStorage.getItem("lyricapp_songs_v1")))).find((x) => x.id === "o1");
  expect(s.status).toBe("released");   // kept through the re-import
  expect(errors).toEqual([]);
});
