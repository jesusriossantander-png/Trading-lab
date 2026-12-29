package dev.pages.tradinglabjesus.widget;

import android.content.Context;
import android.content.Intent;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

/** Las filas de la lista. */
public class Filas extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) { return new Fabrica(getApplicationContext()); }

    static final class Fabrica implements RemoteViewsFactory {
        private final Context c;
        private List<String> lista = new ArrayList<>();
        private JSONObject precios = new JSONObject();

        Fabrica(Context c) { this.c = c; }
        @Override public void onCreate() { }
        @Override public void onDestroy() { }
        @Override public void onDataSetChanged() { Datos d = new Datos(c); lista = d.lista(); precios = d.precios(); }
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
            v.setTextViewText(R.id.letra, Texto.letra(s));
            v.setInt(R.id.tono, "setColorFilter", Texto.tono(s));
            v.setTextViewText(R.id.simbolo, Texto.corto(s));
            v.setTextViewText(R.id.nombre, Texto.nombre(c, s));
            if (x != null) {
                double p = x.optDouble("p"), k = x.optDouble("c", 0);
                v.setTextViewText(R.id.precio, Texto.precio(p));
                v.setTextViewText(R.id.cambio, Texto.cambio(p, k));
                v.setTextColor(R.id.cambio, c.getColor(k >= 0 ? R.color.sube : R.color.baja));
            } else {
                v.setTextViewText(R.id.precio, "—");
                v.setTextViewText(R.id.cambio, Precios.fuente(s).startsWith("T") ? "Precio en la app" : "");
                v.setTextColor(R.id.cambio, c.getColor(R.color.suave));
            }
            v.setOnClickFillInIntent(R.id.fila, new Intent().putExtra("simbolo", s));
            return v;
        }
    }
}
