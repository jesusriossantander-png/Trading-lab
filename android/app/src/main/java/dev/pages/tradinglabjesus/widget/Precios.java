package dev.pages.tradinglabjesus.widget;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Último precio y variación de 24 horas, de las mismas fuentes que usa la app (bloque Fuentes de index.html). */
final class Precios {
    private static final int MAX_SUELTOS = 30;   // los que van de a uno: futuros, Bybit y Kraken

    static final class Rechazo extends IOException {
        final int codigo;
        Rechazo(int codigo) { super("HTTP " + codigo); this.codigo = codigo; }
    }
    private interface Tarea { void hacer() throws Exception; }

    static boolean futuro(String s) { return s.endsWith(".P"); }
    static String fuente(String s) { return s.matches("(HL|BY|KR|TD|TV):.*") ? s.substring(0, 2) : ""; }

    static String pedir(String url, String llave, String cuerpo) throws IOException {
        if (!BuildConfig.PRUEBA.isEmpty()) url = BuildConfig.PRUEBA + url.substring("https://".length());
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(6000);
            c.setReadTimeout(8000);
            c.setUseCaches(false);
            if (llave != null) c.setRequestProperty("Authorization", "Bearer " + llave);
            if (cuerpo != null) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json");
                c.getOutputStream().write(cuerpo.getBytes(StandardCharsets.UTF_8));
            }
            if (c.getResponseCode() != 200) throw new Rechazo(c.getResponseCode());
            try (InputStream in = c.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] b = new byte[16384];
                for (int n; (n = in.read(b)) > 0; ) o.write(b, 0, n);
                return new String(o.toByteArray(), StandardCharsets.UTF_8);
            }
        } finally { c.disconnect(); }
    }

    static JSONObject dato(double ultimo, double cambio) throws JSONException {
        return new JSONObject().put("p", ultimo).put("c", cambio);
    }
    private static double cambio(double ultimo, double antes) { return antes > 0 ? (ultimo / antes - 1) * 100 : 0; }

    /** Devuelve sólo los que llegaron. */
    static Map<String, JSONObject> traer(List<String> lista) {
        Map<String, JSONObject> r = new LinkedHashMap<>();
        List<Tarea> tareas = new ArrayList<>();
        List<String> spot = new ArrayList<>();
        Map<String, List<String>> dexs = new LinkedHashMap<>();
        int sueltos = 0;
        for (String s : lista) {
            String f = fuente(s);
            if (f.equals("HL")) {
                String d = moneda(s).split(":")[0];
                if (!dexs.containsKey(d)) dexs.put(d, new ArrayList<>());
                dexs.get(d).add(s);
            } else if (f.isEmpty() && !futuro(s)) spot.add(s);
            else if (!f.equals("TV") && !f.equals("TD") && sueltos++ < MAX_SUELTOS)
                tareas.add(() -> poner(r, s, f.equals("BY") ? bybit(s) : f.equals("KR") ? kraken(s) : binance(s)));
        }
        if (!spot.isEmpty()) tareas.add(() -> contado(spot, r));
        for (Map.Entry<String, List<String>> e : dexs.entrySet()) tareas.add(() -> hyperliquid(e.getKey(), e.getValue(), r));

        ExecutorService ex = Executors.newFixedThreadPool(6);
        for (Tarea t : tareas) ex.execute(() -> { try { t.hacer(); } catch (Exception e) { /* queda el precio anterior */ } });
        ex.shutdown();
        try { if (!ex.awaitTermination(25, TimeUnit.SECONDS)) ex.shutdownNow(); } catch (InterruptedException e) { ex.shutdownNow(); }
        synchronized (r) { return new LinkedHashMap<>(r); }
    }

    private static void poner(Map<String, JSONObject> r, String s, JSONObject d) {
        double p = d.optDouble("p");
        if (Double.isNaN(p) || p <= 0) return;
        synchronized (r) { r.put(s, d); }
    }

    private static String contadoUrl(String q) throws IOException {
        try { return pedir("https://data-api.binance.vision/api/v3/ticker/24hr?" + q, null, null); }
        catch (Rechazo e) { if (e.codigo == 400) throw e; }
        catch (IOException e) { /* se prueba con la otra dirección */ }
        return pedir("https://api.binance.com/api/v3/ticker/24hr?" + q, null, null);
    }
    private static JSONObject deBinance(JSONObject t) throws JSONException { return dato(t.getDouble("lastPrice"), t.getDouble("priceChangePercent")); }

    private static void contado(List<String> l, Map<String, JSONObject> r) throws Exception {
        try {
            JSONArray a = new JSONArray(contadoUrl("symbols=" + URLEncoder.encode(new JSONArray(l).toString(), "UTF-8")));
            for (int i = 0; i < a.length(); i++) poner(r, a.getJSONObject(i).getString("symbol"), deBinance(a.getJSONObject(i)));
        } catch (Rechazo e) {
            if (e.codigo != 400) throw e;
            // un símbolo que no existe hace fallar el pedido entero: se piden de a uno
            for (String s : l) try { poner(r, s, deBinance(new JSONObject(contadoUrl("symbol=" + s)))); } catch (Exception x) { /* ese no está */ }
        }
    }
    private static JSONObject binance(String s) throws Exception {
        return deBinance(new JSONObject(pedir("https://fapi.binance.com/fapi/v1/ticker/24hr?symbol=" + s.substring(0, s.length() - 2), null, null)));
    }
    private static JSONObject bybit(String s) throws Exception {
        JSONObject t = new JSONObject(pedir("https://api.bybit.com/v5/market/tickers?category=linear&symbol=" + s.substring(3), null, null))
            .getJSONObject("result").getJSONArray("list").getJSONObject(0);
        return dato(t.getDouble("lastPrice"), t.getDouble("price24hPcnt") * 100);
    }
    private static JSONObject kraken(String s) throws Exception {
        JSONObject t = new JSONObject(pedir("https://api.kraken.com/0/public/Ticker?pair=" + s.substring(3), null, null)).getJSONObject("result");
        t = t.getJSONObject(t.keys().next());
        double p = t.getJSONArray("c").getDouble(0);
        return dato(p, cambio(p, t.getDouble("o")));
    }
    /** HL:SP500 es "xyz:SP500"; los demás mercados llevan su nombre: HL:PARA.10Y es "para:10Y" */
    static String moneda(String s) {
        String b = s.substring(3);
        int i = b.indexOf('.');
        return i > 0 ? b.substring(0, i).toLowerCase(java.util.Locale.ROOT) + ":" + b.substring(i + 1) : "xyz:" + b;
    }
    private static void hyperliquid(String dex, List<String> l, Map<String, JSONObject> r) throws Exception {
        JSONArray a = new JSONArray(pedir("https://api.hyperliquid.xyz/info", null, new JSONObject().put("type", "metaAndAssetCtxs").put("dex", dex).toString()));
        JSONArray u = a.getJSONObject(0).getJSONArray("universe"), x = a.getJSONArray(1);
        Map<String, JSONObject> m = new LinkedHashMap<>();
        for (int i = 0; i < u.length() && i < x.length(); i++) m.put(u.getJSONObject(i).getString("name"), x.optJSONObject(i));
        for (String s : l) {
            JSONObject c = m.get(moneda(s));
            if (c != null) { double p = c.optDouble("markPx"); poner(r, s, dato(p, cambio(p, c.optDouble("prevDayPx", 0)))); }
        }
    }
}
