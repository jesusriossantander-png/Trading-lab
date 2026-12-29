package dev.pages.tradinglabjesus.widget;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.CompoundButton;
import android.widget.LinearLayout;
import android.widget.RadioButton;
import android.widget.Switch;
import android.widget.TextView;
import java.util.ArrayList;
import java.util.List;

/** La rueda del widget: qué lista muestra, el tema y los logos. Cada widget tiene los suyos. */
public class Ajustes extends Activity {
    private int id;
    private String lista;
    private int tema;
    private boolean sinLogos;
    private LinearLayout caja;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        id = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        setResult(RESULT_CANCELED, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
        if (id == AppWidgetManager.INVALID_APPWIDGET_ID) { finish(); return; }
        Datos d = new Datos(this);
        lista = b != null ? b.getString("lista") : d.listaDe(id).id;
        tema = b != null ? b.getInt("tema") : d.tema(id);
        sinLogos = b != null ? b.getBoolean("sinLogos") : d.sinLogos(id);
        setContentView(R.layout.ajustes);
        caja = findViewById(R.id.opciones);
        findViewById(R.id.volver).setOnClickListener(v -> finish());
        findViewById(R.id.listo).setOnClickListener(v -> guardar());

        titulo("Lista seg.");
        List<String> nombres = new ArrayList<>(), ids = new ArrayList<>();
        for (Datos.Lista l : d.listas()) { nombres.add(l.nombre); ids.add(l.id); }
        grupo(nombres, ids.indexOf(lista), i -> lista = ids.get(i));
        titulo("Tema");
        grupo(List.of("Sistema", "Claro", "Oscuro"), tema, i -> tema = i);
        titulo("Ajustes");
        Switch s = new Switch(this);
        s.setChecked(sinLogos);
        s.setOnCheckedChangeListener((v, si) -> sinLogos = si);
        fila(s, "Ocultar logotipos");
    }
    @Override protected void onSaveInstanceState(Bundle b) {
        super.onSaveInstanceState(b);
        b.putString("lista", lista);
        b.putInt("tema", tema);
        b.putBoolean("sinLogos", sinLogos);
    }

    private void guardar() {
        new Datos(this).ajustes(id, lista, tema, sinLogos);
        Context app = getApplicationContext();
        Widget.pintar(app, true);
        new Thread(() -> Widget.actualizar(app, true)).start();   // la lista nueva puede tener símbolos sin precio todavía
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
        finish();
    }

    private interface Elegir { void en(int i); }
    private int dp(float v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private void titulo(String t) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(12);
        v.setTextColor(getColor(R.color.suave));
        v.setPadding(dp(16), dp(20), dp(16), dp(10));
        caja.addView(v);
    }
    private void grupo(List<String> textos, int puesto, Elegir f) {
        List<RadioButton> todos = new ArrayList<>();
        for (int i = 0; i < textos.size(); i++) {
            RadioButton r = new RadioButton(this);
            int n = i;
            r.setChecked(i == puesto);
            r.setOnCheckedChangeListener((v, si) -> { if (si) { f.en(n); for (RadioButton o : todos) if (o != v) o.setChecked(false); } });
            r.setButtonTintList(new ColorStateList(new int[][]{{android.R.attr.state_checked}, {}}, new int[]{0xFFFFFFFF, 0xFF8C8C8C}));
            todos.add(r);
            fila(r, textos.get(i));
        }
    }
    // el texto a la izquierda y el botón a la derecha; se toca en toda la fila
    private void fila(CompoundButton b, String texto) {
        LinearLayout l = new LinearLayout(this);
        l.setGravity(Gravity.CENTER_VERTICAL);
        l.setMinimumHeight(dp(55));
        l.setPadding(dp(16), 0, dp(16), 0);
        l.setBackgroundResource(R.drawable.tocar);
        TextView t = new TextView(this);
        t.setText(texto);
        t.setTextSize(16);
        t.setTextColor(getColor(R.color.texto));
        l.addView(t, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        b.setContentDescription(texto);
        l.addView(b);
        l.setOnClickListener(v -> { if (b instanceof RadioButton) b.setChecked(true); else b.toggle(); });
        caja.addView(l);
        View raya = new View(this);
        raya.setBackgroundColor(getColor(R.color.oscuro_linea));
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(1));
        p.setMarginStart(dp(16));
        caja.addView(raya, p);
    }
}
