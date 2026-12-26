// The player bar (play/pause, scrub bar, voice picker, download) shared by ChatGPT and Claude.
// Each site's script says how to get a reply's audio; this file does the rest.

const AVS_ICONS = {
  play: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M7 4h3.5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm6.5 0H17a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z"/></svg>',
  download: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M12 3a1 1 0 0 1 1 1v9.59l3.3-3.3a1 1 0 1 1 1.4 1.42l-5 5a1 1 0 0 1-1.4 0l-5-5a1 1 0 1 1 1.4-1.42l3.3 3.3V4a1 1 0 0 1 1-1Zm-8 15a1 1 0 0 1 1 1v1h14v-1a1 1 0 1 1 2 0v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-2a1 1 0 0 1 1-1Z"/></svg>'
};

const avsPlayers = new Set();
let avsPlaying = null;

function avsFmtTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const s = Math.floor(sec);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Decoded audio as a WAV file, so the scrub bar knows the exact length and can jump anywhere.
function avsToWav(buffer) {
  const ch = buffer.numberOfChannels, rate = buffer.sampleRate, len = buffer.length;
  const out = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const str = (o, t) => { for (let i = 0; i < t.length; i++) out.setUint8(o + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); out.setUint32(4, 36 + len * ch * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
  out.setUint32(24, rate, true); out.setUint32(28, rate * ch * 2, true); out.setUint16(32, ch * 2, true);
  out.setUint16(34, 16, true); str(36, 'data'); out.setUint32(40, len * ch * 2, true);
  const data = [];
  for (let c = 0; c < ch; c++) data.push(buffer.getChannelData(c));
  let o = 44;
  for (let i = 0; i < len; i++) {
    for (let c = 0; c < ch; c++) {
      const v = Math.max(-1, Math.min(1, data[c][i]));
      out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true);
      o += 2;
    }
  }
  return new Blob([out], { type: 'audio/wav' });
}

// The type to stream a reply as: its content type if the browser can stream that, otherwise one
// guessed from the first bytes (ADTS AAC, MP3).
function avsStreamType(type, u8) {
  const t = (type || '').split(';')[0].trim();
  if (t && window.MediaSource && MediaSource.isTypeSupported(t)) return t;
  if (u8 && u8.length > 3) {
    if (u8[0] === 0xff && (u8[1] & 0xf6) === 0xf0) return 'audio/aac';
    if ((u8[0] === 0x49 && u8[1] === 0x44 && u8[2] === 0x33) || (u8[0] === 0xff && (u8[1] & 0xe0) === 0xe0)) return 'audio/mpeg';
  }
  return null;
}

async function avsPlayableUrl(blob) {
  try {
    const ctx = new OfflineAudioContext(1, 1, 44100);
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    return URL.createObjectURL(avsToWav(decoded));
  } catch {
    return URL.createObjectURL(blob); // let the browser try the original file
  }
}

function avsCreatePlayer(opts) {
  const el = document.createElement('div');
  el.className = 'avs-player';
  el.innerHTML =
    `<button type="button" class="avs-play" title="Play">${AVS_ICONS.play}</button>` +
    '<input type="range" class="avs-seek" min="0" max="0" step="0.01" value="0" disabled aria-label="Scrub">' +
    '<span class="avs-time">0:00</span>' +
    '<select class="avs-voice" title="Voice"></select>' +
    `<button type="button" class="avs-dl" title="Download">${AVS_ICONS.download}</button>`;

  const p = {
    site: opts.site, el,
    playBtn: el.querySelector('.avs-play'),
    seek: el.querySelector('.avs-seek'),
    time: el.querySelector('.avs-time'),
    voice: el.querySelector('.avs-voice'),
    dlBtn: el.querySelector('.avs-dl'),
    audio: new Audio(),
    key: null, // "voice|format" the loaded audio was made with
    clip: null, // { blob, voice, format }
    url: null,
    loading: null,
    gen: 0, // bumped on reset so a slow load for an old voice is ignored
    abort: null, // stops the download in progress
    stream: null, // { ms, sb, queue, done, failed, url } while audio is streamed into the player
    dragging: false
  };

  // Keep ChatGPT from treating clicks here as clicks on the message.
  for (const t of ['click', 'mousedown', 'pointerdown', 'keydown']) el.addEventListener(t, (e) => e.stopPropagation());

  // While streaming, the length so far (what has arrived) is shown with "…".
  const loadedEnd = () => {
    const b = p.audio.buffered;
    return b && b.length ? b.end(b.length - 1) : 0;
  };
  const showTime = () => {
    const d = p.audio.duration;
    if (isFinite(d)) p.time.textContent = `${avsFmtTime(p.audio.currentTime)} / ${avsFmtTime(d)}`;
    else if (p.stream) p.time.textContent = `${avsFmtTime(p.audio.currentTime)} / ${avsFmtTime(loadedEnd())}…`;
    else p.time.textContent = avsFmtTime(p.audio.currentTime);
  };
  // The scrub bar covers the whole reply once it's loaded, and what has arrived until then.
  const updateSeek = () => {
    const d = p.audio.duration;
    const max = isFinite(d) ? d : loadedEnd();
    p.seek.max = max;
    p.seek.disabled = !(max > 0);
  };
  const setPlaying = (on) => {
    p.playBtn.innerHTML = on ? AVS_ICONS.pause : AVS_ICONS.play;
    p.playBtn.title = on ? 'Pause' : 'Play';
    el.classList.toggle('avs-on', on);
  };

  for (const t of ['loadedmetadata', 'durationchange', 'progress']) {
    p.audio.addEventListener(t, () => {
      updateSeek();
      if (!p.audio.paused || p.clip) showTime();
    });
  }
  p.audio.addEventListener('timeupdate', () => {
    if (!p.dragging) p.seek.value = p.audio.currentTime;
    showTime();
  });
  p.audio.addEventListener('play', () => {
    if (avsPlaying && avsPlaying !== p) avsPlaying.audio.pause();
    avsPlaying = p;
    setPlaying(true);
  });
  p.audio.addEventListener('pause', () => setPlaying(false));
  p.audio.addEventListener('ended', () => setPlaying(false));

  p.seek.addEventListener('input', () => {
    p.dragging = true;
    const d = p.audio.duration;
    p.time.textContent = `${avsFmtTime(+p.seek.value)} / ${avsFmtTime(isFinite(d) ? d : loadedEnd())}`;
  });
  p.seek.addEventListener('change', () => {
    p.audio.currentTime = +p.seek.value;
    p.dragging = false;
  });

  // ---- Streaming: play audio while it is still arriving ----
  // The site's script hands over each piece as it arrives; the player feeds them to the audio
  // element through MediaSource, so playback can start after the first piece instead of the last.

  const pump = () => {
    const st = p.stream;
    if (!st || !st.sb || st.sb.updating || st.failed) return;
    try {
      if (st.queue.length) {
        const parts = st.queue.splice(0);
        const total = parts.reduce((n, u) => n + u.byteLength, 0);
        const buf = new Uint8Array(total);
        let o = 0;
        for (const u of parts) { buf.set(u, o); o += u.byteLength; }
        st.sb.appendBuffer(buf);
      } else if (st.done && st.ms.readyState === 'open') {
        st.ms.endOfStream();
      }
    } catch {
      st.failed = true; // the finished file is used instead once it's complete
    }
  };

  const startStream = (type) => {
    const ms = new MediaSource();
    const st = { ms, sb: null, queue: [], done: false, failed: false, url: URL.createObjectURL(ms) };
    p.stream = st;
    ms.addEventListener('sourceopen', () => {
      if (p.stream !== st) return;
      try {
        st.sb = ms.addSourceBuffer(type);
        try { st.sb.mode = 'sequence'; } catch {}
        st.sb.addEventListener('updateend', pump);
        st.sb.addEventListener('error', () => { st.failed = true; });
        pump();
      } catch {
        st.failed = true;
      }
    }, { once: true });
    p.audio.src = st.url;
  };

  const stopStream = () => {
    const st = p.stream;
    if (!st) return;
    p.stream = null;
    URL.revokeObjectURL(st.url);
  };

  // Resolves once there is something to play (the first streamed piece, or the finished file).
  p.whenPlayable = () => new Promise((resolve) => {
    if (p.audio.readyState >= 3) return resolve();
    p.audio.addEventListener('canplay', resolve, { once: true });
  });

  // Gets the audio for the voice picked right now (reuses it if nothing changed).
  p.load = async () => {
    const choice = await opts.choice();
    const key = choice.key;
    if (p.key === key && p.clip) return p.clip;
    if (p.loading && p.loading.key === key) return p.loading.promise;
    const gen = p.gen;
    const ctrl = new AbortController();
    p.abort = ctrl;
    let received = 0;
    let streaming = false;
    const chunk = (u8, type) => {
      if (p.gen !== gen) return;
      received += u8.byteLength;
      if (received === u8.byteLength) { // the first piece: decide whether it can be streamed
        const t = avsStreamType(type, u8);
        if (t) { startStream(t); streaming = true; }
      }
      if (streaming && p.stream) { p.stream.queue.push(u8); pump(); }
      if (p.audio.paused && !p.dragging) p.time.textContent = `Loading ${Math.round(received / 1000)} KB…`;
    };
    const promise = (async () => {
      const clip = await opts.fetch(choice, {
        status: (text) => { p.time.textContent = text; },
        chunk,
        signal: ctrl.signal
      });
      if (p.gen !== gen) return clip; // voice changed while loading
      const st = p.stream;
      if (streaming && st && !st.failed) {
        // Already playing from the stream: just mark the end so the full length is known.
        st.done = true;
        pump();
      } else {
        // Not streamed (or streaming failed): play the finished file, from where playback was.
        const at = p.audio.currentTime;
        const wasPlaying = !p.audio.paused;
        const url = await avsPlayableUrl(clip.blob);
        if (p.gen !== gen) { URL.revokeObjectURL(url); return clip; }
        stopStream();
        if (p.url) URL.revokeObjectURL(p.url);
        p.url = url;
        p.audio.src = url;
        if (at) p.audio.currentTime = at;
        if (wasPlaying) p.audio.play().catch(() => {});
      }
      p.key = key;
      p.clip = clip;
      showTime();
      return clip;
    })();
    p.loading = { key, promise };
    el.classList.add('avs-loading');
    try {
      return await promise;
    } finally {
      if (p.loading && p.loading.promise === promise) {
        p.loading = null;
        el.classList.remove('avs-loading');
        if (!p.clip) p.time.textContent = '0:00'; // clear "Recording…" after a failure
      }
    }
  };

  // Forget loaded audio (after a voice or file-type change).
  p.reset = () => {
    p.gen++;
    if (p.abort) p.abort.abort();
    p.abort = null;
    stopStream();
    p.loading = null;
    el.classList.remove('avs-loading');
    p.audio.pause();
    p.audio.removeAttribute('src');
    p.audio.load();
    if (p.url) URL.revokeObjectURL(p.url);
    p.key = p.clip = p.url = null;
    p.seek.value = 0;
    p.seek.max = 0;
    p.seek.disabled = true;
    p.time.textContent = '0:00';
    setPlaying(false);
  };

  p.playBtn.addEventListener('click', async () => {
    if (!p.audio.paused) return p.audio.pause();
    if (!avsExtensionAlive()) return avsToast(AVS_RELOAD_MSG, true);
    // Pressed again while Claude is still being recorded: finish with what we have.
    if (p.loading && opts.finish) return opts.finish();
    try {
      const fresh = !p.clip;
      const loading = p.load();
      // Start as soon as there's something to play; the rest keeps arriving while it plays.
      const first = await Promise.race([loading.then((clip) => ({ clip })), p.whenPlayable().then(() => ({}))]);
      if (first.clip && fresh && first.clip.heard) {
        return avsToast('Recorded. Press play to hear it again, scrub, or download.');
      }
      if (!first.clip) loading.catch((err) => avsToast(err.message || String(err), true));
      await p.audio.play();
    } catch (err) {
      if (err && err.name === 'NotAllowedError') avsToast('Ready — press play again.');
      else if (!(err && err.name === 'AbortError')) avsToast(err.message || String(err), true);
    }
  });

  // Resting the pointer on the bar starts loading, so audio is often ready when play is pressed.
  if (opts.prefetch) {
    let hover = null;
    el.addEventListener('pointerenter', () => {
      hover = setTimeout(() => {
        if (!p.clip && !p.loading && avsExtensionAlive()) p.load().catch(() => {});
      }, 400);
    });
    el.addEventListener('pointerleave', () => clearTimeout(hover));
  }

  p.dlBtn.addEventListener('click', async () => {
    if (el.classList.contains('avs-loading') && opts.finish) return avsToast('Still recording. Press the play button to finish early.');
    if (!avsExtensionAlive()) return avsToast(AVS_RELOAD_MSG, true);
    try {
      const { blob, voice, ext } = await p.load();
      avsDownloadBlob(blob, avsFilename(p.site, voice, ext));
      avsToast('Voice saved to your Downloads folder');
    } catch (err) {
      avsToast(err.message || String(err), true);
    }
  });

  // Picking a voice here changes the extension's voice, same as the popup.
  p.voice.addEventListener('change', () => {
    if (!avsExtensionAlive()) return avsToast(AVS_RELOAD_MSG, true);
    chrome.storage.sync.set({ [p.site + 'Voice']: p.voice.value });
  });

  p.fillVoices = () => opts.fillVoices(p.voice);
  p.fillVoices();
  avsPlayers.add(p);
  return p;
}


// Voice list for the player's picker: same options as the popup (the list, a saved voice that
// isn't listed, and the custom name).
async function avsFillVoiceOptions(select, site, list) {
  const s = await avsSettings();
  const saved = s[site + 'Voice'];
  const custom = (s[site + 'CustomVoice'] || '').trim();
  select.innerHTML = '';
  for (const v of list) select.add(new Option(v.name, v.id));
  if (saved && saved !== 'custom' && !list.some((v) => v.id === saved)) select.add(new Option(saved, saved));
  if (saved === 'custom' || custom) select.add(new Option(custom || 'Custom', 'custom'));
  select.value = saved;
}

// ---------- Show or hide the bars (Settings in the popup) ----------

function avsApplyVisibility(show) {
  document.documentElement.classList.toggle('avs-hide-player', !show);
  if (!show) for (const p of avsPlayers) p.audio.pause();
}

avsSettings().then((s) => avsApplyVisibility(s[AVS_SITE === 'claude' ? 'showPlayerClaude' : 'showPlayerChatgpt']));

// Keep every player's voice in step with the popup; a new voice or file type means new audio.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'sync') return;
  const showKey = AVS_SITE === 'claude' ? 'showPlayerClaude' : 'showPlayerChatgpt';
  if (changes[showKey]) avsApplyVisibility(changes[showKey].newValue !== false);
  const voiceKeys = [AVS_SITE + 'Voice', AVS_SITE + 'CustomVoice', AVS_SITE + 'Format'];
  if (!voiceKeys.some((k) => changes[k])) return;
  for (const p of avsPlayers) {
    p.fillVoices();
    if (p.key || p.loading) p.reset();
  }
});
