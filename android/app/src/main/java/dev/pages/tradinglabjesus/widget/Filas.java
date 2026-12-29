package dev.pages.tradinglabjesus.widget;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

/** Las filas de la lista. */
public class Filas extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) { return new Fabrica(getApplicationContext(), Integer.parseInt(i.getData().getSchemeSpecificPart())); }

    static final class Fabrica implements RemoteViewsFactory {
        private final Context c;
        private final int id;
        private boolean angosto, sinLogos;
        private int tema;
        private String hora = "";
        private List<String> lista = new ArrayList<>();
        private JSONObject precios = new JSONObject();

        Fabrica(Context c, int id) { this.c = c; this.id = id; }
        @Override public void onCreate() { }
        @Override public void onDestroy() { }
        @Override public void onDataSetChanged() { Datos d = new Datos(c); lista = d.listaDe(id).simbolos; tema = d.tema(id); sinLogos = d.sinLogos(id); hora = Widget.hora(d.hora()); precios = d.precios();
            int ancho = AppWidgetManager.getInstance(c).getAppWidgetOptions(id).getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH);
            angosto = ancho > 0 && ancho < 170;
        }
        @Override public int getCount() { return lista.size(); }
        @Override public int getViewTypeCount() { return 1; }
        @Override public long getItemId(int i) { return i < lista.size() ? lista.get(i).hashCode() : i; }
        @Override public boolean hasStableIds() { return true; }
        @Override public RemoteViews getLoadingView() { return new RemoteViews(c.getPackageName(), R.layout.fila); }

        @Override public RemoteViews getViewAt(int i) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.fila);
            if (i >= lista.size()) return v;
            String s = lista.get(i);
            JSONObject x = precios.optJSONObject(s);
            int logo = sinLogos ? 0 : Texto.logo(c, s);
            v.setViewVisibility(R.id.logo, sinLogos ? View.GONE : View.VISIBLE);
            v.setImageViewResource(R.id.tono, logo != 0 ? logo : R.drawable.circulo);
            v.setInt(R.id.tono, "setColorFilter", logo != 0 ? 0 : Texto.tono(s));
            v.setTextViewText(R.id.letra, logo != 0 ? "" : Texto.letra(s));
            int suave = R.color.w_suave;
            if (tema != Datos.SISTEMA) {
                boolean o = tema == Datos.OSCURO;
                suave = o ? R.color.oscuro_suave : R.color.claro_suave;
                int texto = c.getColor(o ? R.color.oscuro_texto : R.color.claro_texto);
                v.setTextColor(R.id.simbolo, texto);
                v.setTextColor(R.id.precio, texto);
                v.setTextColor(R.id.nombre, c.getColor(suave));
                v.setTextColor(R.id.cuando, c.getColor(suave));
                v.setInt(R.id.linea, "setBackgroundResource", o ? R.color.oscuro_linea : R.color.claro_linea);
            }
            v.setTextViewText(R.id.simbolo, Texto.corto(s));
            v.setTextViewText(R.id.nombre, Texto.nombre(c, s));
            if (x != null) {
                double p = x.optDouble("p"), k = x.optDouble("c", 0);
                v.setTextViewText(R.id.precio, Texto.precio(p));
                v.setTextViewText(R.id.cambio, Texto.cambio(p, k, angosto));
                v.setTextViewText(R.id.cuando, angosto || hora.isEmpty() ? "" : "·  " + hora);
                v.setTextColor(R.id.cambio, c.getColor(k >= 0 ? R.color.sube : R.color.baja));
            } else {
                v.setTextViewText(R.id.precio, "—");
                v.setTextViewText(R.id.cambio, Precios.fuente(s).startsWith("T") ? "Precio en la app" : "");
                v.setTextViewText(R.id.cuando, "");
                v.setTextColor(R.id.cambio, c.getColor(suave));
            }
            v.setOnClickFillInIntent(R.id.fila, new Intent().putExtra("simbolo", s));
            return v;
        }
    }
}
