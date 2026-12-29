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
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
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
    @Override public void onDeleted(Context c, int[] ids) { for (int id : ids) new Datos(c).olvidar(id); }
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
                Set<String> l = new LinkedHashSet<>();   // las listas que se están mostrando
                for (int id : ids(c)) l.addAll(d.listaDe(id).simbolos);
                Map<String, JSONObject> nuevos = Precios.traer(new ArrayList<>(l));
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
            JSONArray a = new JSONObject(Precios.pedir(Datos.SITIO + "api/widget", llave, null)).getJSONArray("listas");
            if (!llave.equals(d.llave())) return;   // se volvió a conectar mientras tanto
            List<Datos.Lista> l = new ArrayList<>();
            for (int i = 0; i < a.length(); i++) {
                JSONObject x = a.getJSONObject(i);
                JSONArray s = x.optJSONArray("simbolos");   // null = la de fábrica: sigue la que mandó la app al conectar
                l.add(new Datos.Lista(x.getString("id"), x.optString("nombre"), s == null ? d.listas().get(0).simbolos : Datos.textos(s)));
            }
            if (!l.isEmpty()) d.listas(l);
            d.listaLeida();
        } catch (Precios.Rechazo e) { if (e.codigo == 401) d.fuera(); }
        catch (IOException | org.json.JSONException e) { /* sin conexión: sigue la última lista */ }
    }

    static String hora(long t) { return t == 0 ? "" : new SimpleDateFormat("HH:mm", Locale.ROOT).format(new Date(t)); }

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
        Datos.Lista l = d.listaDe(id);
        boolean hay = d.conectado() && !l.simbolos.isEmpty();
        int tema = d.tema(id);
        v.setTextViewText(R.id.titulo, l.nombre);
        v.setTextViewText(R.id.vacio, d.conectado() ? "Esta lista está vacía. Agregale símbolos en Trading Lab." : "Tocá acá para conectar tus listas de Trading Lab.");
        v.setViewVisibility(R.id.vacio, hay ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.lista, hay ? View.VISIBLE : View.GONE);
        String h = hora(d.hora());
        v.setTextViewText(R.id.hora, !d.conectado() ? "Trading Lab" : d.falla() ? ("Sin conexión" + (h.isEmpty() ? "" : " · " + h)) : h.isEmpty() ? "" : "Última actualización: " + h);
        if (tema != Datos.SISTEMA) {
            boolean o = tema == Datos.OSCURO;
            int texto = c.getColor(o ? R.color.oscuro_texto : R.color.claro_texto), suave = c.getColor(o ? R.color.oscuro_suave : R.color.claro_suave);
            v.setInt(android.R.id.background, "setBackgroundResource", o ? R.drawable.fondo_oscuro : R.drawable.fondo_claro);
            v.setInt(R.id.cabecera, "setBackgroundResource", o ? R.drawable.cabecera_oscuro : R.drawable.cabecera_claro);
            v.setTextColor(R.id.titulo, texto);
            v.setTextColor(R.id.hora, suave);
            v.setTextColor(R.id.vacio, suave);
            v.setInt(R.id.flecha, "setColorFilter", texto);
            v.setInt(R.id.rueda_img, "setColorFilter", texto);
        }
        if (d.falla()) v.setTextColor(R.id.hora, c.getColor(R.color.baja));
        v.setViewVisibility(R.id.girando, girando ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.flecha, girando ? View.GONE : View.VISIBLE);
        v.setRemoteAdapter(R.id.lista, new Intent(c, Filas.class).setData(Uri.parse("widget:" + id)));

        int fija = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        Intent abrir = new Intent(c, Abrir.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        v.setOnClickPendingIntent(R.id.actualizar, PendingIntent.getBroadcast(c, 2, new Intent(c, Widget.class).setAction(TOCADO).addFlags(Intent.FLAG_RECEIVER_FOREGROUND), fija));
        v.setOnClickPendingIntent(R.id.titulos, PendingIntent.getActivity(c, 3, abrir, fija));
        v.setOnClickPendingIntent(R.id.marca, PendingIntent.getActivity(c, 3, abrir, fija));
        v.setOnClickPendingIntent(R.id.ajustes, PendingIntent.getActivity(c, 6, new Intent(c, Ajustes.class).setData(Uri.parse("widget:" + id))
            .putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK), fija));
        v.setOnClickPendingIntent(R.id.vacio, PendingIntent.getActivity(c, 4, d.conectado() ? abrir : new Intent(c, Inicio.class), fija));
        // cada fila completa este intent con su símbolo, por eso tiene que poder cambiar. Va a una actividad fija de esta app
        v.setPendingIntentTemplate(R.id.lista, PendingIntent.getActivity(c, 5, new Intent(abrir).setAction("fila"),
            PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0)));
        return v;
    }
}
