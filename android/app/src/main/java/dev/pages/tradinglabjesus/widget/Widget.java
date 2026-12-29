package dev.pages.tradinglabjesus.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.PowerManager;
import android.view.View;
import android.widget.RemoteViews;
import java.io.IOException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** El widget. Los precios se piden cada minuto, sólo con la pantalla prendida, y al tocar la flecha. */
public class Widget extends AppWidgetProvider {
    static final String TOCADO = "dev.pages.tradinglabjesus.widget.ACTUALIZAR", RELOJ = "dev.pages.tradinglabjesus.widget.RELOJ";
    private static final long CADA = 60_000, CADA_LISTA = 5 * 60_000;
    private static final Object TURNO = new Object();

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (TOCADO.equals(a)) { pintar(c, true); trabajar(c, true); }
        else if (RELOJ.equals(a)) { if (c.getSystemService(PowerManager.class).isInteractive()) trabajar(c, false); }
        else super.onReceive(c, i);
    }
    /** Al ponerlo, al prender el celular, al actualizar esta app y cada media hora. */
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        reloj(c, true);
        pintar(c, false);
        trabajar(c, false);
    }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle o) {
        m.notifyAppWidgetViewDataChanged(id, R.id.lista);   // cambió de tamaño: entra más o menos texto
    }
    @Override public void onDisabled(Context c) { reloj(c, false); }

    private void trabajar(Context c, boolean tocado) {
        PendingResult r = goAsync();
        Context app = c.getApplicationContext();
        new Thread(() -> { try { actualizar(app, tocado); } finally { r.finish(); } }).start();
    }

    // RTC sin WAKEUP: con el celular dormido espera, y corre apenas se prende la pantalla
    private static void reloj(Context c, boolean si) {
        AlarmManager m = c.getSystemService(AlarmManager.class);
        PendingIntent p = PendingIntent.getBroadcast(c, 1, new Intent(c, Widget.class).setAction(RELOJ), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (si) m.setRepeating(AlarmManager.RTC, System.currentTimeMillis() + CADA, CADA, p); else m.cancel(p);
    }

    static int[] ids(Context c) { return AppWidgetManager.getInstance(c).getAppWidgetIds(new ComponentName(c, Widget.class)); }

    static void actualizar(Context c, boolean tocado) {
        synchronized (TURNO) {
            Datos d = new Datos(c);
            if (d.conectado()) {
                leerLista(d, tocado);
                List<String> l = d.lista();
                Map<String, JSONObject> nuevos = Precios.traer(l);
                JSONObject antes = d.precios(), j = new JSONObject();
                boolean pide = false;
                for (String s : l) {
                    JSONObject x = nuevos.containsKey(s) ? nuevos.get(s) : antes.optJSONObject(s);
                    if (!Precios.fuente(s).startsWith("T")) pide = true;
                    try { if (x != null) j.put(s, x); } catch (Exception e) { /* no pasa con textos */ }
                }
                d.precios(j, nuevos.isEmpty() && pide ? 0 : System.currentTimeMillis());
            }
            pintar(c, false);
        }
    }

    private static void leerLista(Datos d, boolean ya) {
        if (d.llave().isEmpty() || (!ya && Math.abs(System.currentTimeMillis() - d.cuandoLista()) < CADA_LISTA)) return;
        String llave = d.llave();
        try {
            JSONArray a = new JSONObject(Precios.pedir(Datos.SITIO + "api/widget", llave, null)).optJSONArray("simbolos");
            if (!llave.equals(d.llave())) return;   // se volvió a conectar mientras tanto
            if (a != null) {
                List<String> l = new ArrayList<>();
                for (int i = 0; i < a.length(); i++) l.add(a.optString(i));
                d.lista(l);
            }
            d.listaLeida();
        } catch (Precios.Rechazo e) { if (e.codigo == 401) d.fuera(); }
        catch (IOException | org.json.JSONException e) { /* sin conexión: sigue la última lista */ }
    }

    static void pintar(Context c, boolean girando) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = ids(c);
        if (ids.length == 0) return;
        for (int id : ids) m.updateAppWidget(id, vista(c, id, girando));
        m.notifyAppWidgetViewDataChanged(ids, R.id.lista);
    }

    static RemoteViews vista(Context c, int id, boolean girando) {
        Datos d = new Datos(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        boolean hay = d.conectado() && !d.lista().isEmpty();
        v.setTextViewText(R.id.vacio, d.conectado() ? "Tu lista está vacía. Agregá símbolos en Trading Lab." : "Tocá acá para conectar tu lista de Trading Lab.");
        v.setViewVisibility(R.id.vacio, hay ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.lista, hay ? View.VISIBLE : View.GONE);
        String h = d.hora() == 0 ? "" : new SimpleDateFormat("HH:mm", Locale.ROOT).format(new Date(d.hora()));
        v.setTextViewText(R.id.hora, !hay ? "" : d.falla() ? ("Sin conexión" + (h.isEmpty() ? "" : " · " + h)) : h);
        v.setTextColor(R.id.hora, c.getColor(d.falla() ? R.color.baja : R.color.suave));
        v.setViewVisibility(R.id.girando, girando ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.flecha, girando ? View.GONE : View.VISIBLE);
        v.setRemoteAdapter(R.id.lista, new Intent(c, Filas.class).setData(Uri.parse("widget:" + id)));

        int fija = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Intent abrir = new Intent(c, Abrir.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(R.id.actualizar, PendingIntent.getBroadcast(c, 2, new Intent(c, Widget.class).setAction(TOCADO).addFlags(Intent.FLAG_RECEIVER_FOREGROUND), fija));
        v.setOnClickPendingIntent(R.id.titulo, PendingIntent.getActivity(c, 3, abrir, fija));
        v.setOnClickPendingIntent(R.id.vacio, PendingIntent.getActivity(c, 4, d.conectado() ? abrir : new Intent(c, Inicio.class), fija));
        // cada fila completa este intent con su símbolo, por eso tiene que poder cambiar. Va a una actividad fija de esta app
        v.setPendingIntentTemplate(R.id.lista, PendingIntent.getActivity(c, 5, new Intent(abrir).setAction("fila"),
            PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)));
        return v;
    }
}
