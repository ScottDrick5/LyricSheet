package com.lyricsheet.prototype;

import android.view.WindowManager;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Keeping the screen on for Recording mode. (The New Song shortcut isn't on Android yet.) */
@CapacitorPlugin(name = "AppActions")
public class AppActionsPlugin extends Plugin {

    @PluginMethod
    public void takeNewSong(PluginCall call) {
        JSObject result = new JSObject();
        result.put("pending", false);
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
