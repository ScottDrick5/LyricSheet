package com.lyricsheet.prototype;

import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // the app's own add-ons, under the same names the page calls on iPhone
        registerPlugin(BackupPlugin.class);
        registerPlugin(AppActionsPlugin.class);
        registerPlugin(UpdatesPlugin.class);
        registerPlugin(MusicControlPlugin.class);
        registerPlugin(FoldPlugin.class);
        // opened by the "New Song" shortcut or a lyricsheet://new link; the page asks once it has loaded
        if (savedInstanceState == null && isNewSong(getIntent())) AppActionsPlugin.newSongPending = true;
        super.onCreate(savedInstanceState);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (isNewSong(intent)) {
            AppActionsPlugin.newSongPending = true;
            getBridge().getWebView().evaluateJavascript("window.lyricLaunch && window.lyricLaunch()", null);
        }
    }

    private static boolean isNewSong(Intent intent) {
        Uri link = intent == null ? null : intent.getData();
        return link != null && "lyricsheet".equals(link.getScheme()) && "new".equals(link.getHost());
    }
}
