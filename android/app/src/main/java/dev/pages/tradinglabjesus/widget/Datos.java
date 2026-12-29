package dev.pages.tradinglabjesus.widget;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

/** Lo que el widget recuerda: la lista, los últimos precios y la llave para leer la lista de la nube. */
final class Datos {
    static final String SITIO = "https://trading-lab-jesus.pages.dev/";
    private static final int MAX = 100;
    private final SharedPreferences p;

    Datos(Context c) { p = c.getSharedPreferences("widget", Context.MODE_PRIVATE); }

    /** La lista se arma con símbolos que vienen de un link o de la red: se descarta lo que no lo parezca. */
    static boolean valido(String s) { return s != null && s.matches("[A-Z0-9][A-Z0-9:._!/&-]{0,39}"); }

    boolean conectado() { return p.contains("lista"); }
    String llave() { return p.getString("llave", ""); }

    List<String> lista() {
        String t = p.getString("lista", "");
        return t.isEmpty() ? new ArrayList<>() : new ArrayList<>(Arrays.asList(t.split(",")));
    }

    void lista(Iterable<String> l) {
        List<String> r = new ArrayList<>();
        for (String s : l) if (valido(s) && !r.contains(s) && r.size() < MAX) r.add(s);
        p.edit().putString("lista", String.join(",", r)).apply();
    }

    void conectar(String llave, List<String> l) {
        p.edit().putString("llave", llave).remove("cuandoLista").remove("fuera").apply();
        lista(l);
    }

    long cuandoLista() { return p.getLong("cuandoLista", 0); }
    void listaLeida() { p.edit().putLong("cuandoLista", System.currentTimeMillis()).remove("fuera").apply(); }
    /** La llave dejó de servir: se sigue con la última lista. */
    void fuera() { p.edit().putBoolean("fuera", true).putLong("cuandoLista", System.currentTimeMillis()).apply(); }
    boolean estaFuera() { return p.getBoolean("fuera", false); }

    JSONObject precios() {
        try { return new JSONObject(p.getString("precios", "{}")); } catch (JSONException e) { return new JSONObject(); }
    }
    /** hora 0 = no llegó ningún precio: queda la hora de los que ya estaban */
    void precios(JSONObject j, long hora) {
        SharedPreferences.Editor e = p.edit().putString("precios", j.toString()).putBoolean("falla", hora == 0);
        if (hora > 0) e.putLong("hora", hora);
        e.apply();
    }
    long hora() { return p.getLong("hora", 0); }
    boolean falla() { return p.getBoolean("falla", false); }
}
