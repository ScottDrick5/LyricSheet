// Across songs: status tags, phrase lookup and repeated lines.
const { test, expect } = require("@playwright/test");
const { DAY, song, startApp, openSong, selectLines, press, click, openMore, stored } = require("./helpers");

test("status set from ⋯ and from the song menu shows as a tag in the list", async ({ page }) => {
  const errors = await startApp(page, { songs: [song("a", "Welcome Home", ["x"]), song("b", "Other song", ["y"], { lastEditedAt: Date.now() - 5000 })] });
  await openSong(page, "Welcome Home");
  await openMore(page);
  await click(page, '#more-status [data-status="recorded"]');
  await click(page, "#more-done");
  expect((await stored(page)).find((s) => s.id === "a").status).toBe("recorded");
  await click(page, "#songs-toggle");
  await page.waitForTimeout(300);
  await page.evaluate(() => [...document.querySelectorAll(".song-item")].find((e) => e.textContent.includes("Other")).querySelector(".more").click());
  await page.evaluate(() => [...document.querySelectorAll("#sheet-actions button")].find((b) => b.textContent.startsWith("Status")).click());
  await page.evaluate(() => [...document.querySelectorAll("#sheet-actions button")].find((b) => b.textContent.startsWith("Released")).click());
  await page.waitForTimeout(300);
  await expect(page.locator(".song-item .status-tag")).toHaveText(["Recorded", "Released"]);
  expect(errors).toEqual([]);
});

test("a selected phrase lists the other songs it's in and opens one at that line", async ({ page }) => {
  const now = Date.now();
  await startApp(page, { songs: [
    song("a", "Welcome Home", ["Maybe I’m right", "Give me a sign", "Just let me know"]),
    song("b", "Old Road", ["Take me higher", "Give me a sign, Lord", "Just let me know!"], { lastEditedAt: now - 3 * DAY }),
    song("d", "Scraps", ["just LET me know", "give me a signal"], { kind: "note", lastEditedAt: now - 20 * DAY })
  ] });
  await openSong(page, "Welcome Home");
  await selectLines(page, "Give me a sign");
  await press(page, "#find-pick");
  await page.waitForTimeout(300);
  await expect(page.locator("#echo-list .echo-hit")).toHaveCount(1);   // not "signal"
  await expect(page.locator("#echo-list .echo-hit mark")).toHaveText("Give me a sign");
  await click(page, "#echo-list .echo-hit");
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => document.querySelector(".read-editor").children[0].textContent)).toBe("Old Road");

  await click(page, "#songs-toggle");
  await openSong(page, "Welcome Home");
  await openMore(page);
  await expect(page.locator("#more-echoes")).toHaveText("Repeated Lines (1)", { timeout: 3000 });
  await click(page, "#more-echoes");
  await expect(page.locator(".echo-group .e-line")).toHaveText(["Just let me know"]);
  await expect(page.locator(".echo-group .e-song")).toHaveCount(2);
});
