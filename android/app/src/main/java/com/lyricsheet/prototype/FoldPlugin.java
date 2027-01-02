package com.lyricsheet.prototype;

import android.app.Activity;
import android.graphics.Rect;
import android.view.View;
import androidx.core.content.ContextCompat;
import androidx.window.java.layout.WindowInfoTrackerCallbackAdapter;
import androidx.window.layout.DisplayFeature;
import androidx.window.layout.FoldingFeature;
import androidx.window.layout.WindowInfoTracker;
import androidx.window.layout.WindowLayoutInfo;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Tells the page when a foldable is half-folded like a little laptop (hinge across the middle), and
 * where the hinge is, so the lyrics can go above it and the player below.
 */
@CapacitorPlugin(name = "Fold")
public class FoldPlugin extends Plugin {

    private JSObject posture = flat();

    private static JSObject flat() {
        JSObject p = new JSObject();
        p.put("tabletop", false);
        p.put("hinge", 0);
        return p;
    }

    @Override
    public void load() {
        Activity activity = getActivity();
        new WindowInfoTrackerCallbackAdapter(WindowInfoTracker.getOrCreate(activity))
            .addWindowLayoutInfoListener(activity, ContextCompat.getMainExecutor(activity), info -> report(info));
    }

    private void report(WindowLayoutInfo info) {
        JSObject next = flat();
        View web = getBridge().getWebView();
        for (DisplayFeature feature : info.getDisplayFeatures()) {
            if (!(feature instanceof FoldingFeature)) continue;
            FoldingFeature fold = (FoldingFeature) feature;
            if (fold.getState() == FoldingFeature.State.HALF_OPENED && fold.getOrientation() == FoldingFeature.Orientation.HORIZONTAL) {
                Rect bounds = fold.getBounds();
                int[] at = new int[2];
                web.getLocationInWindow(at);
                next.put("tabletop", true);
                next.put("hinge", Math.round((bounds.top - at[1]) / getContext().getResources().getDisplayMetrics().density));
            }
        }
        posture = next;
        getBridge().getWebView().evaluateJavascript("window.lyricPosture && window.lyricPosture(" + next + ")", null);
    }

    /** → { tabletop, hinge } */
    @PluginMethod
    public void get(PluginCall call) {
        call.resolve(posture);
    }
}
