# Lyric Sheet (placeholder name) — iOS prototype

The whole app is `www/index.html`. The `ios/` folder is the native wrapper that turns it into an iPhone app.

## Option A — build on your Mac
1. Install **Xcode** from the Mac App Store and open it once (accept the license / extra components).
2. In Terminal: `sudo xcode-select -s /Applications/Xcode.app/Contents/Developer`
3. In Terminal, drag in this folder after `cd `, press Enter, then run: `./build-ipa.sh`
4. `LyricSheet.ipa` appears in this folder. Drag it into Sideloadly or AltStore.

## Option B — no Mac: build on GitHub
1. Create a new GitHub repo and upload everything in this folder (including the hidden `.github` folder).
2. Go to the repo's **Actions** tab → **Build unsigned IPA** → **Run workflow**.
3. When it finishes (~5–10 min), open the run and download **LyricSheet-ipa** under Artifacts. Unzip it to get the `.ipa`.

## Updating the app later
Replace `www/index.html` with the new version and build again (or push to GitHub). If you install with the
same bundle ID (`com.lyricsheet.prototype`), your songs carry over.

## Tests
Browser tests in `tests/` open `www/index.html` in Chromium at iPhone size and check the main features
(the sheet, pins, unused lyrics, status, phrase lookup, spelling, sync, voice memos, Notes import…).
They run on GitHub for every push to a branch (the **Tests** check on a pull request). To run them yourself:

    npm ci
    npx playwright install chromium
    npm test

## Android
`android/` holds the Android app (same page, `www/index.html`). GitHub builds `LyricSheet.apk` for each
branch push (**Build Android app**) and adds it to every release. Install the one from a release: download it
on the phone, open it, and allow installs from your browser when Android asks. After that, **Settings → Updates** in the app downloads and installs new releases.

- **Music controls** (Settings → Music controls) work with whatever is playing. Android calls the permission
  "notification access"; the app never reads notifications.
- **Foldables:** half-folded with the hinge across, the lyrics sit above it and the player and recording below.
- Long-press the app icon for **New Song**.

Updates only install over each other when they're signed with the same key, which lives in the repository's
`ANDROID_KEYSTORE` secret (base64 of a keystore; alias and passwords `lyricsheet`). Keep a copy: with a new
key you'd have to remove the app before installing.
