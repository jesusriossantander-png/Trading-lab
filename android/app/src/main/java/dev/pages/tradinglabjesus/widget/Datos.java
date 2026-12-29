package dev.pages.tradinglabjesus.widget;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.json.JSONArray;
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

    static final class Lista {
        final String id, nombre;
        final List<String> simbolos;
        Lista(String id, String nombre, Iterable<String> l) {
            this.id = id;
            this.nombre = nombre == null || nombre.trim().isEmpty() ? "Lista de seguimiento" : nombre.trim();
            simbolos = new ArrayList<>();
            for (String s : l) if (valido(s) && !simbolos.contains(s) && simbolos.size() < MAX) simbolos.add(s);
        }
    }

    boolean conectado() { return p.contains("listas") || p.contains("lista"); }
    String llave() { return p.getString("llave", ""); }

    /** Nunca vacía: la primera es la principal, con id "favs". */
    List<Lista> listas() {
        List<Lista> r = new ArrayList<>();
        try {
            JSONArray a = new JSONArray(p.getString("listas", "[]"));
            for (int i = 0; i < a.length(); i++) {
                JSONObject x = a.getJSONObject(i);
                r.add(new Lista(x.getString("id"), x.optString("n"), textos(x.optJSONArray("s"))));
            }
        } catch (JSONException e) { r.clear(); }
        // la versión 1.0 guardaba una sola, separada por comas
        if (r.isEmpty()) r.add(new Lista("favs", null, Arrays.asList(p.getString("lista", "").split(","))));
        return r;
    }
    void listas(List<Lista> l) {
        JSONArray a = new JSONArray();
        try { for (Lista x : l) a.put(new JSONObject().put("id", x.id).put("n", x.nombre).put("s", new JSONArray(x.simbolos))); }
        catch (JSONException e) { return; }
        p.edit().putString("listas", a.toString()).apply();
    }
    static List<String> textos(JSONArray a) {
        List<String> r = new ArrayList<>();
        for (int i = 0; a != null && i < a.length(); i++) r.add(a.optString(i));
        return r;
    }
    void conectar(String llave, List<Lista> l) {
        p.edit().putString("llave", llave).remove("cuandoLista").remove("fuera").apply();
        listas(l);
    }

    /* Lo que se eligió para cada widget con la rueda */
    static final int SISTEMA = 0, CLARO = 1, OSCURO = 2;
    Lista listaDe(int widget) {
        List<Lista> l = listas();
        String id = p.getString("w" + widget + ".lista", "favs");
        for (Lista x : l) if (x.id.equals(id)) return x;
        return l.get(0);   // la borraron
    }
    int tema(int widget) { return p.getInt("w" + widget + ".tema", SISTEMA); }
    boolean sinLogos(int widget) { return p.getBoolean("w" + widget + ".sinLogos", false); }
    void ajustes(int widget, String lista, int tema, boolean sinLogos) {
        p.edit().putString("w" + widget + ".lista", lista).putInt("w" + widget + ".tema", tema).putBoolean("w" + widget + ".sinLogos", sinLogos).apply();
    }
    void olvidar(int widget) { p.edit().remove("w" + widget + ".lista").remove("w" + widget + ".tema").remove("w" + widget + ".sinLogos").apply(); }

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
