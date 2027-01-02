package com.lyricsheet.prototype;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // the app's own add-ons, under the same names the page calls on iPhone
        registerPlugin(BackupPlugin.class);
        registerPlugin(AppActionsPlugin.class);
        registerPlugin(UpdatesPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
