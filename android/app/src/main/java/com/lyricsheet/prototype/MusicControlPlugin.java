package com.lyricsheet.prototype;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.media.AudioManager;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.SystemClock;
import android.provider.Settings;
import android.util.Base64;
import android.view.KeyEvent;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.util.List;

/**
 * The music player on the sheet, for whatever is playing on the phone (Spotify, YouTube Music, Samsung
 * Music, a browser…). Same methods as the iPhone add-on of the same name.
 */
@CapacitorPlugin(name = "MusicControl")
public class MusicControlPlugin extends Plugin {

    private boolean allowed() {
        return NotificationManagerCompat.getEnabledListenerPackages(getContext()).contains(getContext().getPackageName());
    }

    // the player that's playing, else the most recent one
    private MediaController player() {
        if (!allowed()) return null;
        MediaSessionManager manager = (MediaSessionManager) getContext().getSystemService(Context.MEDIA_SESSION_SERVICE);
        List<MediaController> list = manager.getActiveSessions(new ComponentName(getContext(), MediaListenerService.class));
        for (MediaController c : list) {
            PlaybackState s = c.getPlaybackState();
            if (s != null && s.getState() == PlaybackState.STATE_PLAYING) return c;
        }
        return list.isEmpty() ? null : list.get(0);
    }

    /** { artwork } → { access, id, title, artist, album, duration, position, playing, artwork } */
    @PluginMethod
    public void getState(PluginCall call) {
        JSObject result = new JSObject();
        result.put("access", allowed() ? "authorized" : "notDetermined");
        result.put("repeat", "off");
        result.put("repeatModes", new JSArray());
        MediaController c = player();
        MediaMetadata m = c == null ? null : c.getMetadata();
        if (m != null) {
            String title = text(m, MediaMetadata.METADATA_KEY_TITLE);
            String artist = text(m, MediaMetadata.METADATA_KEY_ARTIST);
            long duration = Math.max(0, m.getLong(MediaMetadata.METADATA_KEY_DURATION));
            result.put("id", c.getPackageName() + "|" + title + "|" + artist);
            result.put("title", title);
            result.put("artist", artist);
            result.put("album", text(m, MediaMetadata.METADATA_KEY_ALBUM));
            result.put("duration", duration / 1000.0);
            PlaybackState s = c.getPlaybackState();
            boolean playing = s != null && s.getState() == PlaybackState.STATE_PLAYING;
            long position = s == null ? 0 : s.getPosition();
            // the position is as of the player's last report; move it on if it has kept playing
            if (playing && s.getLastPositionUpdateTime() > 0) position += (long) ((SystemClock.elapsedRealtime() - s.getLastPositionUpdateTime()) * s.getPlaybackSpeed());
            result.put("position", Math.max(0, duration > 0 ? Math.min(position, duration) : position) / 1000.0);
            result.put("playing", playing);
            if (call.getBoolean("artwork", false)) {
                Bitmap art = m.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
                if (art == null) art = m.getBitmap(MediaMetadata.METADATA_KEY_ART);
                if (art != null) {
                    ByteArrayOutputStream out = new ByteArrayOutputStream();
                    Bitmap.createScaledBitmap(art, 120, 120, true).compress(Bitmap.CompressFormat.JPEG, 80, out);
                    result.put("artwork", "data:image/jpeg;base64," + Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
                }
            }
        }
        call.resolve(result);
    }

    private static String text(MediaMetadata m, String key) {
        CharSequence v = m.getText(key);
        return v == null ? "" : v.toString();
    }

    @PluginMethod
    public void requestAccess(PluginCall call) {
        getActivity().startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
        call.resolve();
    }

    @PluginMethod
    public void play(PluginCall call) {
        MediaController c = player();
        if (c != null) c.getTransportControls().play();
        else mediaKey(KeyEvent.KEYCODE_MEDIA_PLAY);   // resumes the last player used
        call.resolve();
    }

    @PluginMethod
    public void pause(PluginCall call) {
        MediaController c = player();
        if (c != null) c.getTransportControls().pause();
        call.resolve();
    }

    @PluginMethod
    public void next(PluginCall call) {
        MediaController c = player();
        if (c != null) c.getTransportControls().skipToNext();
        call.resolve();
    }

    @PluginMethod
    public void previous(PluginCall call) {
        MediaController c = player();
        if (c != null) c.getTransportControls().skipToPrevious();
        call.resolve();
    }

    /** { position: seconds } */
    @PluginMethod
    public void seek(PluginCall call) {
        MediaController c = player();
        Double position = call.getDouble("position");
        if (c != null && position != null) c.getTransportControls().seekTo((long) (position * 1000));
        call.resolve();
    }

    private void mediaKey(int code) {
        AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        audio.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, code));
        audio.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, code));
    }
}
