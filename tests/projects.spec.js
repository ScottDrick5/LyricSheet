// Projects (an EP or album): an ordered tracklist with each song's status, kept through sync and backup.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, click, openMore } = require("./helpers");

const SONGS = () => [song("a", "First", ["x"], { status: "recorded" }), song("b", "Second", ["y"]), song("c", "Third", ["z"])];
const names = (page) => page.$$eval("#project-list .t-name", (els) => els.map((e) => e.childNodes[0].textContent));
const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("lyricapp_projects_v1") || "null"));

async function showFolders(page) {
  await click(page, "#songs-toggle");
  await click(page, "#folders-back");
  await page.waitForTimeout(300);
}

test("create a project, add songs, reorder, remove, open a track, delete the project", async ({ page }) => {
  const errors = await startApp(page, { songs: SONGS() });
  await openSong(page, "First");
  await showFolders(page);
  await click(page, ".project-new");
  await page.keyboard.type("Debut EP");
  await page.keyboard.press("Enter");
  await expect(page.locator("#project-title")).toHaveText("Debut EP");
  await click(page, "#project-add");
  for (const title of ["First", "Second", "Third"]) {
    await page.evaluate((t) => [...document.querySelectorAll("#project-list .pick")].find((b) => b.textContent.startsWith(t)).click(), title);
  }
  await click(page, "#project-done");
  expect(await names(page)).toEqual(["First", "Second", "Third"]);
  await expect(page.locator("#project-summary")).toHaveText("1 of 3 recorded or released");
  await page.evaluate(() => document.querySelectorAll("#project-list .t-up")[2].click());
  expect(await names(page)).toEqual(["First", "Third", "Second"]);
  await page.evaluate(() => document.querySelectorAll("#project-list .t-remove")[0].click());
  expect(await names(page)).toEqual(["Third", "Second"]);
  expect((await store(page)).projects[0].songIds).toEqual(["c", "b"]);

  await click(page, "#project-list .t-name");
  await expect(page.locator("#project-modal")).not.toHaveClass(/open/);
  expect(await page.evaluate(() => document.querySelector(".read-editor").children[0].textContent)).toBe("Third");

  await showFolders(page);
  await expect(page.locator(".project-row .fcount")).toHaveText("2");
  await click(page, ".project-row");
  await click(page, "#project-delete");
  await click(page, "#confirm-ok");
  await expect(page.locator(".project-row")).toHaveCount(0);
  expect((await store(page)).projects).toEqual([]);
  expect(errors).toEqual([]);
});

test("a project from another device arrives by sync, and this device's is uploaded", async ({ page }) => {
  let sent = null;
  await page.route("https://api.github.com/**", (r) => {
    if (r.request().method() !== "GET") { sent = JSON.parse(r.request().postData()); return r.fulfill({ status: 200, contentType: "application/json", body: "{}" }); }
    const meta = { format: 2, deleted: {}, savedHeaders: [], folders: [], deletedFolders: {},
      projects: [{ id: "pr", name: "Remote Album", songIds: ["b"], createdAt: 1, updatedAt: 2 }], deletedProjects: {} };
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id: "g1", files: { "lyricsheet-meta.json": { content: JSON.stringify(meta) } } }) });
  });
  await startApp(page, { songs: SONGS(), sync: { token: "t", gistId: "g1", deleted: {}, lastSync: 1 },
    before: () => localStorage.getItem("lyricapp_projects_v1") || localStorage.setItem("lyricapp_projects_v1", JSON.stringify({ projects: [{ id: "lo", name: "Local EP", songIds: ["a"], createdAt: 3, updatedAt: 4 }], deleted: {} })) });
  await expect.poll(async () => ((await store(page)) || { projects: [] }).projects.map((p) => p.name)).toEqual(["Remote Album", "Local EP"]);
  await expect.poll(() => sent && JSON.parse(sent.files["lyricsheet-meta.json"].content).projects.map((p) => p.name)).toEqual(["Remote Album", "Local EP"]);
});
