package com.lyricsheet.prototype;

import android.content.ClipData;
import android.content.Intent;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;

/** Settings › Backup and Share: hands the backup file or a song's lyrics to Android's share sheet. */
@CapacitorPlugin(name = "Backup")
public class BackupPlugin extends Plugin {

    /** { text } → { completed } */
    @PluginMethod
    public void shareText(PluginCall call) {
        String text = call.getString("text");
        if (text == null || text.isEmpty()) {
            call.reject("Nothing to share");
            return;
        }
        Intent send = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
        open(send, call);
    }

    /** { name, text } → { completed }: writes the backup to a file and shares it (Drive, My Files, email…) */
    @PluginMethod
    public void share(PluginCall call) {
        String text = call.getString("text");
        if (text == null) {
            call.reject("Nothing to save");
            return;
        }
        String name = call.getString("name", "Lyric Sheet Backup.json").replace('/', '-').replace(':', '-');
        try {
            File folder = new File(getContext().getCacheDir(), "backup");
            if (!folder.exists() && !folder.mkdirs()) throw new Exception("no folder");
            File[] old = folder.listFiles();
            if (old != null) for (File f : old) f.delete();
            File file = new File(folder, name);
            try (Writer out = new OutputStreamWriter(new FileOutputStream(file), StandardCharsets.UTF_8)) {
                out.write(text);
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND).setType("application/json")
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(name, uri));
            open(send, call);
        } catch (Exception e) {
            call.reject("Couldn't create the backup file: " + e.getMessage());
        }
    }

    // Android doesn't report whether the share sheet was used, only that it opened
    private void open(Intent send, PluginCall call) {
        Intent chooser = Intent.createChooser(send, null);
        chooser.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        getActivity().startActivity(chooser);
        JSObject result = new JSObject();
        result.put("completed", true);
        call.resolve(result);
    }
}
