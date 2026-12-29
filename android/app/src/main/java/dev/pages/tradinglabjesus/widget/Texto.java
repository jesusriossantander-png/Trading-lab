package dev.pages.tradinglabjesus.widget;

import android.content.Context;
import java.io.InputStream;
import java.math.BigDecimal;
import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.util.Locale;
import org.json.JSONObject;

/** Cómo se escriben los símbolos y los números: igual que en la lista del celular de la app. */
final class Texto {
    private static final int[] TONOS = {0xFFF7931A, 0xFF627EEA, 0xFF089981, 0xFF9C27B0, 0xFFE91E63, 0xFF00838F, 0xFF5D6D7E, 0xFFC62828, 0xFF3949AB};
    private static final String[] COTIZAN = {"USDT", "USDC", "FDUSD", "TUSD", "BTC", "ETH", "BNB", "EUR", "TRY", "BRL", "ARS"};
    private static JSONObject nombres;

    private static String numero(double v, int min, int max) {
        DecimalFormatSymbols s = new DecimalFormatSymbols(Locale.ROOT);
        s.setDecimalSeparator(',');
        s.setGroupingSeparator('.');
        DecimalFormat f = new DecimalFormat("#,##0", s);
        f.setMinimumFractionDigits(min);
        f.setMaximumFractionDigits(max);
        return f.format(v);
    }
    static String precio(double v) { return numero(v, 0, v >= 100 ? 2 : v >= 1 ? 4 : 8); }

    /** corto: sólo el porcentaje, para cuando el widget es angosto. */
    static String cambio(double ultimo, double pct, boolean corto) {
        double dif = Math.abs(ultimo - ultimo / (1 + pct / 100));
        int dec = Math.min(ultimo >= 100 ? 2 : ultimo >= 1 ? 4 : 8, Math.max(2, new BigDecimal(String.valueOf(ultimo)).stripTrailingZeros().scale()));
        String s = pct >= 0 ? "+" : "−";
        if (corto || ultimo < 0.001) return s + numero(Math.abs(pct), 2, 2) + "%";
        return s + numero(dif, 2, dec) + "  " + s + numero(Math.abs(pct), 2, 2) + "%";
    }

    static String base(String s) {
        if (s.endsWith(".P")) s = s.substring(0, s.length() - 2);
        switch (Precios.fuente(s)) {
            case "HL": case "TV": case "BY": case "KR": case "TD":
                String b = s.substring(3);
                b = b.substring(b.lastIndexOf(':') + 1);
                if (s.startsWith("HL:")) b = b.substring(b.lastIndexOf('.') + 1);
                return s.startsWith("BY:") && b.endsWith("USDT") ? b.substring(0, b.length() - 4) : b;
            default:
                for (String q : COTIZAN) if (s.endsWith(q) && s.length() > q.length()) return s.substring(0, s.length() - q.length());
                return s;
        }
    }
    /** El símbolo sin el prefijo de la fuente, que va abajo. */
    static String corto(String s) { return Precios.fuente(s).isEmpty() ? s : s.substring(s.lastIndexOf(':') + 1); }
    /** El dibujo con el logo de la moneda, o 0 si no está. Los hay sólo de criptomonedas. */
    static int logo(Context c, String s) {
        String f = Precios.fuente(s);
        if (!f.isEmpty()) return 0;
        String b = base(s).toLowerCase(Locale.ROOT).replaceFirst("^1000+(?=[a-z])", "");
        return b.matches("[a-z0-9]+") ? c.getResources().getIdentifier("m_" + b, "drawable", c.getPackageName()) : 0;
    }
    static String letra(String s) { return base(s).substring(0, 1); }
    static int tono(String s) {
        // la app usa números con decimales: se hace la misma cuenta para que cada símbolo tenga el mismo color
        String b = s.endsWith(".P") ? s.substring(0, s.length() - 2) : s, c = b.replaceAll("(USDT|USDC|FDUSD)$", "");
        if (c.isEmpty()) c = b;
        double a = 7;
        for (char x : c.toCharArray()) a = a * 31 + x;
        return TONOS[(int) (a % TONOS.length)];
    }

    static String origen(String s) {
        switch (Precios.fuente(s)) {
            case "HL": return "Hyperliquid";
            case "BY": return "Bybit";
            case "KR": return "Kraken";
            case "TD": return "Twelve Data";
            case "TV": return "TradingView";
            default: return Precios.futuro(s) ? "Binance Futuros" : "Binance";
        }
    }
    static synchronized String nombre(Context c, String s) {
        if (nombres == null) try (InputStream in = c.getResources().openRawResource(R.raw.nombres)) {
            byte[] b = new byte[in.available()];
            int n = in.read(b);
            nombres = new JSONObject(new String(b, 0, n, "UTF-8"));
        } catch (Exception e) { nombres = new JSONObject(); }
        return nombres.optString(base(s), origen(s));
    }
}
