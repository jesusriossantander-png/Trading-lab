package dev.pages.tradinglabjesus.widget;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;

/** Abre Trading Lab en el símbolo tocado: en la app instalada si está, y si no en el navegador. */
public class Abrir extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        abrir(this, getIntent().getStringExtra("simbolo"));
        finish();
    }

    static void abrir(Context c, String simbolo) {
        Uri u = Uri.parse(Datos.SITIO);
        if (Datos.valido(simbolo)) u = u.buildUpon().appendQueryParameter("ver", simbolo).build();
        Intent i = new Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        for (ResolveInfo r : c.getPackageManager().queryIntentActivities(i, PackageManager.MATCH_ALL)) {
            // las apps web instaladas desde Chrome, Brave y otros se llaman así
            if (r.activityInfo.packageName.startsWith("org.chromium.webapk.")) {
                try { c.startActivity(new Intent(i).setPackage(r.activityInfo.packageName)); return; } catch (ActivityNotFoundException e) { break; }
            }
        }
        try { c.startActivity(i); } catch (ActivityNotFoundException e) { Toast.makeText(c, "No hay un navegador para abrir Trading Lab", Toast.LENGTH_LONG).show(); }
    }
}
