// Shared helpers: start the app with given songs and settings, and drive the Write sheet.
const path = require("path");
const { pathToFileURL } = require("url");

const APP_URL = pathToFileURL(path.join(__dirname, "..", "www", "index.html")).href;
const DAY = 86400000;

function song(id, title, lines, extra) {
  const now = Date.now();
  return Object.assign({
    id, title, bpm: "", key: "—", createdAt: now, lastEditedAt: now, editLog: [now], versions: [],
    sections: Array.isArray(lines) && typeof lines[0] === "object" ? lines : [{ id: "s" + id, type: "", note: "", lines }]
  }, extra || {});
}

// Opens the app with this storage (only on the first load, so reloads keep what the test changed)
async function startApp(page, { songs = [], settings = {}, sync = null, before = null } = {}) {
  await page.addInitScript(({ songs, settings, sync }) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.clear();
    localStorage.setItem("lyricapp_settings_v1", JSON.stringify(Object.assign({ fontSize: 17, savedHeaders: [], welcomed: true, rhymeBar: false, tipRhymes: true }, settings)));
    localStorage.setItem("lyricapp_songs_v1", JSON.stringify(songs));
    if (sync) localStorage.setItem("lyricapp_sync_v1", JSON.stringify(sync));
  }, { songs, settings, sync });
  // before: a function run in the page before the app starts, or [function, argument] (the page gets only the
  // function's source, so anything it needs from the test has to come as the argument)
  if (before) await (Array.isArray(before) ? page.addInitScript(before[0], before[1]) : page.addInitScript(before));
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(APP_URL);
  await page.waitForTimeout(500);
  return errors;
}

async function openSong(page, title) {
  await page.evaluate((title) => {
    const item = [...document.querySelectorAll(".song-item")].find((e) => e.querySelector(".name").textContent.startsWith(title));
    item.click();
  }, title);
  await page.waitForTimeout(400);
}

// the Write sheet's lines (the title first); pinned lines start with 📌
function sheetLines(page) {
  return page.evaluate(() => [...document.querySelector("#canvas .read-editor").children]
    .map((d) => (d.classList.contains("rl-pinned") ? "📌" : "") + d.textContent));
}

// select whole lines on the sheet, from the line with text `from` to the line with text `to`
async function selectLines(page, from, to) {
  await page.evaluate(([from, to]) => {
    const ed = document.querySelector("#canvas .read-editor");
    ed.focus();
    const kids = [...ed.children];
    const a = kids.find((d) => d.textContent === from), z = kids.find((d) => d.textContent === (to || from));
    const r = document.createRange();
    r.setStart(a.firstChild, 0);
    r.setEnd(z.firstChild, z.firstChild.length);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, [from, to]);
  await page.waitForTimeout(150);
}

// put the cursor in the line with text `line`, `offset` characters in (-1: at its end)
async function caretIn(page, line, offset) {
  await page.evaluate(([line, offset]) => {
    const ed = document.querySelector("#canvas .read-editor");
    ed.focus();
    const d = [...ed.children].find((x) => x.textContent === line);
    const r = document.createRange();
    if (offset < 0) { r.selectNodeContents(d); r.collapse(false); }
    else {
      // count `offset` characters through the line's text (it may be split into styled pieces)
      const tw = document.createTreeWalker(d, NodeFilter.SHOW_TEXT);
      let n, left = offset;
      while ((n = tw.nextNode()) && left > n.length) left -= n.length;
      r.setStart(n, left); r.collapse(true);
    }
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }, [line, offset]);
}

// the selection toolbar's buttons act on pointerdown
function press(page, selector) {
  return page.evaluate((sel) => document.querySelector(sel).dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })), selector);
}

// 📌 menu item: "pin", "cut" or "memo"
async function keepMenu(page, kind) {
  await press(page, "#keep-pick");
  await page.waitForTimeout(100);
  const labels = await page.$$eval("#fmt-menu button", (bs) => bs.map((b) => b.textContent));
  await press(page, `#fmt-menu [data-keep="${kind}"]`);
  await page.waitForTimeout(300);
  return labels;
}

function click(page, selector) {
  return page.evaluate((sel) => document.querySelector(sel).click(), selector);
}

async function openMore(page) {
  await click(page, "#hud-more");
  await page.waitForTimeout(200);
}

function stored(page) {
  return page.evaluate(() => JSON.parse(localStorage.getItem("lyricapp_songs_v1")));
}

module.exports = { APP_URL, DAY, song, startApp, openSong, sheetLines, selectLines, caretIn, press, keepMenu, click, openMore, stored };
