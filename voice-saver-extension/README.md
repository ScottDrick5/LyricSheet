# AI Voice Saver (Chrome extension)

Saves the spoken audio from **ChatGPT** and **Claude**, labeled with the voice you pick.

## Install
1. In Chrome, open `chrome://extensions`.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose this `voice-saver-extension` folder.
4. Pin the extension (puzzle-piece icon → pin) and **reload** any ChatGPT or Claude tabs you already had open.

Files go to your normal Downloads folder, named like `chatgpt-ember-2026-09-26_14-03-22.aac`.

## ChatGPT
- Every finished reply gets a **player bar** at the end with:
  - **Play/Pause**
  - a **scrub bar** you can drag to jump anywhere in the reply, plus the time
  - a **voice picker**
  - a **Download** button
- The player's voice picker and the popup's voice picker are one setting. Change either and all players
  and the popup switch to that voice. Play and Download always use it, whatever voice ChatGPT itself is
  set to.
- Only one reply plays at a time.
- **Playback starts right away:** ChatGPT makes the audio as it goes, and the player starts as soon as
  the first piece arrives instead of waiting for the whole file. While the rest is still arriving, the
  scrub bar covers what has loaded so far (the time shows as `0:12 / 0:34…`). Once it's all in, it
  covers the whole reply.
- **Resting the pointer on a bar starts loading that reply**, so it's often ready by the time you press
  play or download.
- **Download:** after you've played a reply (or while it's playing), Download reuses the same audio and
  saves at once. If you press Download first, the bar shows how much has loaded, and the file saves
  when ChatGPT has finished making the audio. For a long reply that can still take a while, because
  ChatGPT makes it at its own speed.
- Audio is kept until you change the voice or file type. Changing either stops any download in
  progress.
- Pick the **File type** (AAC or MP3) for downloads in the popup.
- **Save every reply in this chat** in the popup downloads every reply, three at a time, numbered in
  order, reusing any reply already loaded. Chrome may ask once to allow multiple downloads.
- The voice list is loaded from ChatGPT when it can be. **Custom…** in the popup lets you type any other
  voice name, and it then shows up in the players too.
- This only works in saved chats. Temporary chats can't be read aloud.
- The popup shows how many replies on the page have a player bar. The extension finds replies in
  several ways, and gets message IDs from ChatGPT's own record of the chat when the page doesn't show
  them. If it still can't find any replies, ChatGPT has changed its layout again. Click **Copy page
  info** in the popup and send it along. It describes how the page is built, with no chat text, so the
  extension can be updated.

## Claude
- Every finished Claude reply gets the same **player bar** as ChatGPT: play/pause, scrub bar, voice
  picker and download.
- Pressing play presses Claude's own **read aloud** button for that reply behind the scenes. Claude
  streams the audio as it speaks, so the first time you hear Claude read it live while the bar shows
  **● Recording 0:12**. When Claude finishes, the recording is in the bar, ready to replay, scrub and
  download (saved as .wav).
- Press the play button while it's recording to finish early. Claude stops reading and the bar keeps
  what was recorded so far.
- **Voice:** if Claude's read-aloud request includes a voice setting, the extension switches it to the
  voice picked in the extension. If it doesn't, Claude reads in the voice from its own settings. In that
  case pick the same voice in the extension so your files are named after it.
- **If a Claude player doesn't work:** open the popup and look at **Read-aloud diagnostics**. It shows
  whether the read-aloud button was found and what Claude's request looked like, with no personal
  content. **Copy** it and send it along so the extension can be adjusted.
- The extension can catch Claude's audio whether it arrives as a file, as a stream, over a live
  connection or as raw samples. If Claude reads a reply with your browser's built-in speech instead,
  there is no audio file to save, and the player says so.
- **Audio played in this tab** in the popup also keeps a copy of anything Claude reads aloud.

## Settings
At the bottom of the popup, **Show player bar on ChatGPT** and **Show player bar on Claude** turn the
bars off and on for each site without disabling the extension.

## Record this tab (both sites)
This records everything the tab plays and saves it as `.webm` (Opus audio). VLC, Chrome and most
editors can play it. For an MP3 or WAV, convert it with any audio converter (for example
`ffmpeg -i file.webm file.mp3`). While it records, the icon shows a red **REC** badge.

## Notes
- **After updating the extension, reload your ChatGPT and Claude tabs.** Tabs that were already open keep
  running the old version until they're reloaded, and the player will ask you to reload.
- A message like "Couldn't reach ChatGPT" means the request never got through. It's usually a dropped
  connection or an ad or privacy blocker blocking chatgpt.com or claude.ai.
- ChatGPT downloads use the same read-aloud service as ChatGPT's own speaker button, and you have to be
  logged in. If OpenAI changes that service, the per-reply buttons may stop working until the
  extension is updated. Tab recording keeps working either way.
- Nothing is sent anywhere except to ChatGPT/Claude themselves.
