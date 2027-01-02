package com.lyricsheet.prototype;

import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Keeping the screen on for Recording mode, and a waiting "New Song" request. */
@CapacitorPlugin(name = "AppActions")
public class AppActionsPlugin extends Plugin {

    static boolean newSongPending = false;

    @PluginMethod
    public void takeNewSong(PluginCall call) {
        JSObject result = new JSObject();
        result.put("pending", newSongPending);
        newSongPending = false;
        call.resolve(result);
    }

    @PluginMethod
    public void keepAwake(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            if (on) getActivity().getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else getActivity().getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }
}
