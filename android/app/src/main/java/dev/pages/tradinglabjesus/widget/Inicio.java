package dev.pages.tradinglabjesus.widget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONException;

/** Pantalla de la app: conecta la lista y pone el widget. */
public class Inicio extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        setContentView(R.layout.inicio);
        findViewById(R.id.segundo).setOnClickListener(v -> Abrir.abrir(this, null));
        if (b == null) recibir(getIntent());
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); recibir(i); }
    @Override protected void onResume() { super.onResume(); pintar(); }

    // tradinglab://conectar?l=BTCUSDT,ETHUSDT&j=[{"id","n","s"}]&t=w_...   lo arma Trading Lab (bloque WidgetInicio de index.html)
    private void recibir(Intent i) {
        Uri u = i.getData();
        if (u == null || !"tradinglab".equals(u.getScheme()) || (i.getFlags() & Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY) != 0) return;
        String l = u.getQueryParameter("l"), j = u.getQueryParameter("j"), t = u.getQueryParameter("t");
        if (l == null) return;
        List<Datos.Lista> listas = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(j == null ? "[]" : j);
            for (int k = 0; k < a.length(); k++) listas.add(new Datos.Lista(a.getJSONObject(k).getString("id"), a.getJSONObject(k).optString("n"), Datos.textos(a.getJSONObject(k).optJSONArray("s"))));
        } catch (JSONException e) { listas.clear(); }
        if (listas.isEmpty()) listas.add(new Datos.Lista("favs", null, Arrays.asList(l.split(","))));
        new Datos(this).conectar(t != null && t.matches("w_[\\w-]{43}") ? t : "", listas);
        android.content.Context app = getApplicationContext();
        Widget.pintar(app, true);
        new Thread(() -> { Widget.actualizar(app, true); runOnUiThread(this::pintar); }).start();
    }

    private void pintar() {
        Datos d = new Datos(this);
        TextView estado = findViewById(R.id.estado), detalle = findViewById(R.id.detalle), ayuda = findViewById(R.id.ayuda);
        Button b = findViewById(R.id.principal);
        int n = d.listas().size();
        boolean puesto = Widget.ids(this).length > 0;
        if (!d.conectado() || d.estaFuera()) {
            estado.setText(d.conectado() ? "Hay que volver a conectar tus listas" : "Falta conectar tus listas");
            detalle.setText("En Trading Lab, abrí Lista, tocá el ícono del widget y después Conectar mis listas.");
            b.setText("Abrir Trading Lab");
            b.setOnClickListener(v -> Abrir.abrir(this, null));
        } else {
            estado.setText(n == 1 ? "Tu lista está conectada" : "Tus " + n + " listas están conectadas");
            detalle.setText(d.llave().isEmpty()
                ? "Cuando cambies una lista en Trading Lab, volvé a tocar Conectar mis listas. Si entrás con tu usuario, se actualizan solas."
                : "Lo que agregues o quites en Trading Lab aparece solo en el widget.");
            b.setText(puesto ? "Poner otro widget" : "Poner el widget en el inicio");
            b.setOnClickListener(v -> poner());
        }
        findViewById(R.id.segundo).setVisibility(d.conectado() && !d.estaFuera() ? android.view.View.VISIBLE : android.view.View.GONE);
        ayuda.setText("Los precios se actualizan cada minuto con la pantalla prendida, o al tocar la flecha. Tocá un símbolo para abrir su gráfico. Con la rueda elegís la lista, el tema y los logos. Mantené apretado el widget para cambiarle el tamaño.");
    }

    private void poner() {
        AppWidgetManager m = getSystemService(AppWidgetManager.class);
        if (!m.isRequestPinAppWidgetSupported() || !m.requestPinAppWidget(new ComponentName(this, Widget.class), null, null))
            Toast.makeText(this, "Mantené apretado un lugar vacío del inicio, tocá Widgets y buscá Trading Lab Widget", Toast.LENGTH_LONG).show();
    }
}
