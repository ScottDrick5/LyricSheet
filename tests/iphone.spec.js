// iPhone behavior: the lean top bar, long selections with the keyboard up, and scrolling up to put it away.
const { test, expect } = require("@playwright/test");
const { song, startApp, openSong, click, openMore } = require("./helpers");

const visibleBar = (page) => page.evaluate(() => [...document.querySelectorAll("#meta-bar > *")]
  .filter((e) => e.getBoundingClientRect().width && getComputedStyle(e).display !== "none")
  .map((e) => e.getAttribute("data-hud") || e.id).filter(Boolean));

test("a top bar layout saved before the redesign is ignored; Restore Original Top Bar resets a new one", async ({ page }) => {
  const old = ["title", "bpm", "key", "undo", "view", "import", "history", "details", "rhymes"];
  await startApp(page, { songs: [song("a", "W", ["x"], { hud: old })], settings: { hudDefault: old } });
  await openSong(page, "W");
  expect(await visibleBar(page)).toEqual(["hud-hide", "songs-toggle", "undo", "rhymes", "hud-more"]);

  await openMore(page);
  await click(page, "#more-customize");
  for (const t of ["title", "bpm", "key"]) await click(page, `#hudcfg-list [data-tool="${t}"] .switch`);
  await click(page, "#hudcfg-save");
  expect(await visibleBar(page)).toContain("bpm");
  await click(page, "#hudcfg-original");
  expect(await visibleBar(page)).toEqual(["hud-hide", "songs-toggle", "undo", "rhymes", "hud-more"]);
});

// a stand-in for iOS's visual viewport, so the page can be told the keyboard is up
const fakeKeyboard = () => {
  const vv = new EventTarget();
  vv.height = 844; vv.offsetTop = 0; vv.width = 390;
  Object.defineProperty(window, "visualViewport", { value: vv });
  window.__vv = vv;
};
const manyLines = () => Array.from({ length: 70 }, (_, i) => "line number " + i);

test("with the keyboard up, a long selection doesn't pull the sheet back to its start", async ({ page }) => {
  await startApp(page, { songs: [song("a", "Long", manyLines())], settings: { spellCheck: false }, before: fakeKeyboard });
  await openSong(page, "Long");
  await page.evaluate(() => { document.querySelector(".read-editor").focus(); __vv.height = 420; __vv.dispatchEvent(new Event("resize")); });
  await expect(page.locator("body")).toHaveClass(/kb-open/);
  const res = await page.evaluate(() => new Promise((done) => {
    const ed = document.querySelector(".read-editor"), w = document.getElementById("canvas-wrap"), k = [...ed.children];
    w.scrollTop = 900;
    const before = w.scrollTop, r = document.createRange();
    r.setStart(k[6].firstChild, 0); r.setEnd(k[41].firstChild, 4);
    getSelection().removeAllRanges(); getSelection().addRange(r);
    setTimeout(() => done({ before, after: w.scrollTop }), 200);
  }));
  expect(res.after).toBe(res.before);
});

test("scrolling back up puts the keyboard away; scrolling down or selecting doesn't", async ({ page }) => {
  await startApp(page, { songs: [song("a", "Long", manyLines())], settings: { spellCheck: false }, before: fakeKeyboard });
  await openSong(page, "Long");
  const drag = (dy, select) => page.evaluate(([dy, select]) => new Promise((done) => {
    const ed = document.querySelector(".read-editor"), w = document.getElementById("canvas-wrap"), k = [...ed.children];
    ed.focus(); __vv.height = 420; __vv.dispatchEvent(new Event("resize"));
    const r = document.createRange();
    if (select) { r.setStart(k[10].firstChild, 0); r.setEnd(k[30].firstChild, 3); } else { r.setStart(k[41].firstChild, 2); r.collapse(true); }
    getSelection().removeAllRanges(); getSelection().addRange(r);
    setTimeout(() => {
      if (dy < 0) w.scrollTop = 1200;
      w.dispatchEvent(new TouchEvent("touchstart", { bubbles: true }));
      w.scrollTop += dy; w.dispatchEvent(new Event("scroll"));
      setTimeout(() => done(document.activeElement === ed), 100);
    }, 150);
  }), [dy, select]);
  expect(await drag(300, false)).toBe(true);     // down: still typing
  expect(await drag(-200, true)).toBe(true);     // up while selecting: still typing
  expect(await drag(-150, false)).toBe(false);   // up: keyboard put away
});
