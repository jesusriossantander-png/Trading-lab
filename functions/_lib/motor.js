// Generado por scripts/motor.mjs a partir de index.html. No lo edites a mano.
/* eslint-disable */
// Armarlo cuesta, así que se crea uno solo y se ajusta con configurar() justo antes de cada cálculo:
// dibujos: (par) => líneas dibujadas en ese par; tz: zona horaria para las fechas; decimales: los del precio
export function crearMotor() {
let dibujos = () => [], tz = 'America/Argentina/Buenos_Aires', PDP = 2;
const configurar = (o) => { dibujos = o.dibujos || (() => []); tz = o.tz || 'America/Argentina/Buenos_Aires'; PDP = o.decimales; };
const store = { get: (k, d) => k.startsWith('draw:') ? dibujos(k.slice(5)) || d : d };
const num = (v, a, b) => v === null || v === undefined || !isFinite(v) ? '—' : v.toLocaleString('es-AR', { minimumFractionDigits: a, maximumFractionDigits: b });
const fp = (v, dp = PDP) => num(v, dp, dp), n2 = (v, d = 2) => num(v, d, d);
const fdate = (t) => new Date(t).toLocaleString('es-AR', { timeZone: tz, day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const priceFormat = (p) => ({ precision: p >= 1000 ? 2 : p >= 10 ? 3 : p >= 1 ? 4 : p >= 0.01 ? 5 : 8 });
const columns = (bars) => ({ t: bars.map(b => b.t), o: bars.map(b => b.o), h: bars.map(b => b.h), l: bars.map(b => b.l), c: bars.map(b => b.c), v: bars.map(b => b.v), b: bars.map(b => b.b ?? null) });
// lo que el catálogo de indicadores nombra de la página: acá sólo se usa el cálculo de las líneas
const IND = {}, S = {}, D = null, GROUPS = [], esc = String, debounce = () => () => {}, INDINFO = new Proxy({}, { get: (_, k) => NEWINFO[k] || [''] });
const runUser = () => { throw new Error('no disponible en el servidor'); }, compileCode = runUser;
const TA = (() => {
  const N = (n) => new Array(n).fill(null);
  const isNum = (v) => v !== null && v !== undefined && !Number.isNaN(v);

  function sma(src, len) {
    const out = N(src.length); let sum = 0, cnt = 0;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      if (!isNum(v)) { sum = 0; cnt = 0; continue; }
      sum += v; cnt++;
      if (cnt > len) { sum -= src[i - len]; cnt = len; }
      if (cnt === len) out[i] = sum / len;
    }
    return out;
  }
  // ema/rma de Pine: se siembran con la SMA de los primeros `len` valores válidos
  function smoothed(src, len, alpha) {
    const out = N(src.length); let prev = null, cnt = 0, sum = 0;
    for (let i = 0; i < src.length; i++) {
      const v = src[i];
      if (!isNum(v)) { out[i] = prev; continue; }
      if (prev === null) {
        sum += v; cnt++;
        if (cnt === len) { prev = sum / len; out[i] = prev; }
      } else { prev = alpha * v + (1 - alpha) * prev; out[i] = prev; }
    }
    return out;
  }
  const ema = (s, l) => smoothed(s, l, 2 / (l + 1));
  const rma = (s, l) => smoothed(s, l, 1 / l);
  function wma(src, len) {
    const out = N(src.length); const den = len * (len + 1) / 2;
    for (let i = len - 1; i < src.length; i++) {
      let s = 0, ok = true;
      for (let j = 0; j < len; j++) { const v = src[i - j]; if (!isNum(v)) { ok = false; break; } s += v * (len - j); }
      if (ok) out[i] = s / den;
    }
    return out;
  }
  function change(src) { const o = N(src.length); for (let i = 1; i < src.length; i++) if (isNum(src[i]) && isNum(src[i - 1])) o[i] = src[i] - src[i - 1]; return o; }
  function rsi(src, len) {
    const ch = change(src);
    const up = rma(ch.map(v => v === null ? null : Math.max(v, 0)), len);
    const dn = rma(ch.map(v => v === null ? null : Math.max(-v, 0)), len);
    return up.map((u, i) => { const d = dn[i]; if (u === null || d === null) return null; return d === 0 ? 100 : u === 0 ? 0 : 100 - 100 / (1 + u / d); });
  }
  function tr(h, l, c, handleNa) {
    return h.map((_, i) => i === 0 ? (handleNa ? h[0] - l[0] : null)
      : Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1])));
  }
  const atr = (h, l, c, len) => rma(tr(h, l, c, true), len);
  function dmi(h, l, c, len, smooth) {
    const n = h.length, pDM = N(n), mDM = N(n);
    for (let i = 1; i < n; i++) {
      const up = h[i] - h[i - 1], down = l[i - 1] - l[i];
      pDM[i] = up > down && up > 0 ? up : 0;
      mDM[i] = down > up && down > 0 ? down : 0;
    }
    const trur = rma(tr(h, l, c, false), len);
    const rp = rma(pDM, len), rm = rma(mDM, len);
    const plus = N(n), minus = N(n); let lp = null, lm = null; // fixnan
    for (let i = 0; i < n; i++) {
      if (trur[i] !== null && rp[i] !== null && trur[i] !== 0) { lp = 100 * rp[i] / trur[i]; lm = 100 * rm[i] / trur[i]; }
      plus[i] = lp; minus[i] = lm;
    }
    const dx = plus.map((p, i) => { if (p === null) return null; const s = p + minus[i]; return Math.abs(p - minus[i]) / (s === 0 ? 1 : s); });
    const adx = rma(dx, smooth).map(v => v === null ? null : 100 * v);
    return { plus, minus, adx };
  }
  function macd(src, f, s, sig) {
    const a = ema(src, f), b = ema(src, s);
    const m = a.map((v, i) => v === null || b[i] === null ? null : v - b[i]);
    const sg = ema(m, sig);
    return { macd: m, signal: sg, hist: m.map((v, i) => v === null || sg[i] === null ? null : v - sg[i]) };
  }
  function stdev(src, len) { // sesgada (poblacional), como ta.stdev de Pine
    const mean = sma(src, len);
    return mean.map((m, i) => { if (m === null) return null; let s = 0; for (let j = 0; j < len; j++) s += (src[i - j] - m) ** 2; return Math.sqrt(s / len); });
  }
  function bb(src, len, mult) {
    const basis = sma(src, len), sd = stdev(src, len);
    return { basis, upper: basis.map((b, i) => b === null ? null : b + mult * sd[i]), lower: basis.map((b, i) => b === null ? null : b - mult * sd[i]) };
  }
  function highest(src, len) { return src.map((_, i) => { if (i < len - 1) return null; let m = -Infinity; for (let j = 0; j < len; j++) m = Math.max(m, src[i - j]); return m; }); }
  function lowest(src, len) { return src.map((_, i) => { if (i < len - 1) return null; let m = Infinity; for (let j = 0; j < len; j++) m = Math.min(m, src[i - j]); return m; }); }
  function stoch(h, l, c, kLen, kSmooth, dLen) {
    const hh = highest(h, kLen), ll = lowest(l, kLen);
    const raw = c.map((v, i) => hh[i] === null ? null : (hh[i] - ll[i] === 0 ? 0 : 100 * (v - ll[i]) / (hh[i] - ll[i])));
    const k = sma(raw, kSmooth); return { k, d: sma(k, dLen) };
  }
  function supertrend(h, l, c, factor, len) {
    const n = c.length, a = atr(h, l, c, len), line = N(n), dir = N(n);
    let pu = 0, pl = 0, pst = null;
    for (let i = 0; i < n; i++) {
      if (a[i] === null) continue;
      const src = (h[i] + l[i]) / 2;
      let up = src + factor * a[i], lo = src - factor * a[i];
      const pc = i > 0 ? c[i - 1] : c[i];
      lo = (lo > pl || pc < pl) ? lo : pl;
      up = (up < pu || pc > pu) ? up : pu;
      let d;
      if (i === 0 || a[i - 1] === null) d = 1;
      else if (pst === pu) d = c[i] > up ? -1 : 1;
      else d = c[i] < lo ? 1 : -1;
      const st = d === -1 ? lo : up;
      line[i] = st; dir[i] = d; pst = st; pu = up; pl = lo;
    }
    return { line, dir };
  }
  function vwap(h, l, c, v, times) { // se reinicia cada día (UTC), como el VWAP de sesión
    const out = N(c.length); let pv = 0, vv = 0, day = null;
    for (let i = 0; i < c.length; i++) {
      const d = Math.floor(times[i] / 86400000);
      if (d !== day) { day = d; pv = 0; vv = 0; }
      const tp = (h[i] + l[i] + c[i]) / 3; pv += tp * v[i]; vv += v[i];
      out[i] = vv ? pv / vv : tp;
    }
    return out;
  }
  // ta.pivothigh / ta.pivotlow: el valor aparece R velas después del extremo
  function pivot(src, L, R, high) {
    const out = N(src.length);
    for (let i = L + R; i < src.length; i++) {
      const p = i - R, v = src[p]; if (!isNum(v)) continue;
      let ok = true;
      for (let k = 1; k <= L && ok; k++) { const w = src[p - k]; if (!isNum(w) || (high ? w > v : w < v)) ok = false; }
      for (let k = 1; k <= R && ok; k++) { const w = src[p + k]; if (!isNum(w) || (high ? w >= v : w <= v)) ok = false; }
      if (ok) out[i] = v;
    }
    return out;
  }
  const pivothigh = (s, L, R) => pivot(s, L, R, true), pivotlow = (s, L, R) => pivot(s, L, R, false);
  const crossover = (a, b, i) => i > 0 && [a[i], b[i], a[i - 1], b[i - 1]].every(isNum) && a[i] > b[i] && a[i - 1] <= b[i - 1];
  const crossunder = (a, b, i) => i > 0 && [a[i], b[i], a[i - 1], b[i - 1]].every(isNum) && a[i] < b[i] && a[i - 1] >= b[i - 1];
  return { pivothigh, pivotlow, sma, ema, rma, wma, rsi, tr, atr, dmi, macd, stdev, bb, highest, lowest, stoch, supertrend, vwap, change, crossover, crossunder, isNum };
})();

/* ===== Más fórmulas: los indicadores incluidos en TradingView, rehechos a partir de sus definiciones públicas ===== */
Object.assign(TA, (() => {
  const { sma, ema, rma, wma, tr, atr, stdev, highest, lowest, change, rsi, isNum, pivothigh, pivotlow } = TA;
  const N = (n) => new Array(n).fill(null);
  const ok = (v) => isNum(v) && Number.isFinite(v);
  // combina series vela por vela; si falta un dato, el resultado queda vacío
  const zip = (f, ...a) => a[0].map((_, i) => { for (const s of a) if (!ok(s[i])) return null; const v = f(...a.map(s => s[i]), i); return ok(v) ? v : null; });
  const prev = (s, k = 1) => s.map((_, i) => i >= k ? s[i - k] : null);
  const cum = (s) => { let a = 0; return s.map(v => (a += ok(v) ? v : 0)); };
  // recalcula cada ventana entera: sin arrastre de redondeo, un tramo sin movimiento suma exactamente cero
  const win = (s, len, f) => s.map((_, i) => { if (i < len - 1) return null; for (let j = 0; j < len; j++) if (!ok(s[i - j])) return null; const v = f(i); return ok(v) ? v : null; });
  const sum = (s, len) => win(s, len, i => { let a = 0; for (let j = 0; j < len; j++) a += s[i - j]; return a; });
  const source = (d, k) => k === 'open' ? d.o : k === 'high' ? d.h : k === 'low' ? d.l : k === 'hl2' ? zip((h, l) => (h + l) / 2, d.h, d.l) : k === 'hlc3' ? zip((h, l, c) => (h + l + c) / 3, d.h, d.l, d.c)
    : k === 'ohlc4' ? zip((o, h, l, c) => (o + h + l + c) / 4, d.o, d.h, d.l, d.c)
    : k === 'hlcc4' ? zip((h, l, c) => (h + l + 2 * c) / 4, d.h, d.l, d.c) : d.c;

  /* medias */
  const smma = rma;
  const dema = (s, n) => { const a = ema(s, n); return zip((x, y) => 2 * x - y, a, ema(a, n)); };
  const tema = (s, n) => { const a = ema(s, n), b = ema(a, n); return zip((x, y, z) => 3 * (x - y) + z, a, b, ema(b, n)); };
  const hma = (s, n) => wma(zip((x, y) => 2 * x - y, wma(s, Math.max(1, Math.floor(n / 2))), wma(s, n)), Math.max(1, Math.floor(Math.sqrt(n))));
  const vwma = (s, v, n) => zip((a, b) => a / b, sum(zip((x, y) => x * y, s, v), n), sum(v, n));
  function weighted(s, w) { const den = w.reduce((a, b) => a + b, 0), n = w.length; return win(s, n, i => { let a = 0; for (let j = 0; j < n; j++) a += s[i - n + 1 + j] * w[j]; return a / den; }); }
  const alma = (s, n, off, sig) => weighted(s, Array.from({ length: n }, (_, i) => Math.exp(-((i - off * (n - 1)) ** 2) / (2 * (n / sig) ** 2))));
  const hamming = (s, n) => weighted(s, Array.from({ length: n }, (_, i) => n === 1 ? 1 : 0.54 - 0.46 * Math.cos(2 * Math.PI * i / (n - 1))));
  const swma = (s) => weighted(s, [1, 2, 2, 1]);
  const linfit = (s, i, n) => { let sx = 0, sy = 0, sxy = 0, sxx = 0; for (let j = 0; j < n; j++) { const y = s[i - n + 1 + j]; sx += j; sy += y; sxy += j * y; sxx += j * j; } const b = n > 1 ? (n * sxy - sx * sy) / (n * sxx - sx * sx) : 0; return { a: (sy - b * sx) / n, b }; };
  const linreg = (s, n, off = 0) => win(s, n, i => { const f = linfit(s, i, n); return f.a + f.b * (n - 1 - off); });
  const slope = (s, n) => win(s, n, i => linfit(s, i, n).b);
  function kama(s, n, fast, slow) {
    const f = 2 / (fast + 1), w = 2 / (slow + 1), o = N(s.length); let p = null;
    for (let i = n; i < s.length; i++) {
      if (!ok(s[i]) || !ok(s[i - n])) continue;
      let v = 0; for (let j = 0; j < n; j++) v += Math.abs(s[i - j] - s[i - j - 1]);
      const er = v ? Math.abs(s[i] - s[i - n]) / v : 0, k = (er * (f - w) + w) ** 2;
      p = p === null ? s[i] : p + k * (s[i] - p); o[i] = p;
    }
    return o;
  }
  function mcginley(s, n) { const e = ema(s, n), o = N(s.length); let p = null; for (let i = 0; i < s.length; i++) { if (!ok(s[i]) || e[i] === null) continue; p = p === null ? e[i] : p + (s[i] - p) / (n * (s[i] / p) ** 4); o[i] = p; } return o; }
  // versiones con el tipo de media a elección
  const macdx = (s, p) => { if ((p.tm || 'EMA') === 'EMA' && (p.ts || 'EMA') === 'EMA') return TA.macd(s, p.f, p.s, p.sig); const m = zip((a, b) => a - b, ma(p.tm || 'EMA', s, p.f), ma(p.tm || 'EMA', s, p.s)), g = ma(p.ts || 'EMA', m, p.sig); return { macd: m, signal: g, hist: zip((a, b) => a - b, m, g) }; };
  const bbx = (s, p, v) => { const b = ma(p.type || 'SMA', s, p.len, v), sd = stdev(s, p.len); return { basis: b, upper: zip((x, y) => x + p.mult * y, b, sd), lower: zip((x, y) => x - p.mult * y, b, sd) }; };
  const atrx = (d, p) => (p.type || 'SMMA') === 'SMMA' ? atr(d.h, d.l, d.c, p.len) : ma(p.type, tr(d.h, d.l, d.c, true), p.len);
  const ma = (type, s, n, v) => type === 'EMA' ? ema(s, n) : type === 'WMA' ? wma(s, n) : type === 'SMMA' ? rma(s, n) : type === 'HMA' ? hma(s, n) : type === 'VWMA' ? vwma(s, v, n) : sma(s, n);

  /* osciladores */
  const mom = (s, n) => zip((a, b) => a - b, s, prev(s, n));
  const roc = (s, n) => zip((a, b) => 100 * (a - b) / b, s, prev(s, n));
  const dev = (s, n) => win(s, n, i => { let m = 0; for (let j = 0; j < n; j++) m += s[i - j]; m /= n; let a = 0; for (let j = 0; j < n; j++) a += Math.abs(s[i - j] - m); return a / n; });
  const cci = (s, n) => zip((x, m, k) => k ? (x - m) / (0.015 * k) : 0, s, sma(s, n), dev(s, n));
  const cmo = (s, n) => { const c = change(s); return zip((u, w) => u + w ? 100 * (u - w) / (u + w) : 0, sum(c.map(v => v === null ? null : Math.max(v, 0)), n), sum(c.map(v => v === null ? null : Math.max(-v, 0)), n)); };
  const percentrank = (s, n) => s.map((v, i) => { if (i < n || !ok(v)) return null; let k = 0; for (let j = 1; j <= n; j++) { if (!ok(s[i - j])) return null; if (s[i - j] <= v) k++; } return 100 * k / n; });
  function crsi(s, a, b, c) { let k = 0; const ud = s.map((v, i) => i === 0 ? 0 : (k = v === s[i - 1] ? 0 : v > s[i - 1] ? (k <= 0 ? 1 : k + 1) : (k >= 0 ? -1 : k - 1))); return zip((x, y, z) => (x + y + z) / 3, rsi(s, a), rsi(ud, b), percentrank(roc(s, 1), c)); }
  const range01 = (s, n) => zip((v, h, l) => h === l ? 0 : 100 * (v - l) / (h - l), s, hi(s, n), lo(s, n));
  const hi = (s, n) => win(s, n, i => { let m = -Infinity; for (let j = 0; j < n; j++) if (s[i - j] > m) m = s[i - j]; return m; });
  const lo = (s, n) => win(s, n, i => { let m = Infinity; for (let j = 0; j < n; j++) if (s[i - j] < m) m = s[i - j]; return m; });
  const stochrsi = (s, k, d, rl, sl) => { const K = sma(range01(rsi(s, rl), sl), k); return { k: K, d: sma(K, d) }; };
  const tsi = (s, sh, lg) => { const m = change(s), a = m.map(v => v === null ? null : Math.abs(v)); return zip((x, y) => y ? x / y : 0, ema(ema(m, lg), sh), ema(ema(a, lg), sh)); };
  const wpr = (h, l, c, n) => zip((a, b, x) => a === b ? 0 : 100 * (x - a) / (a - b), hi(h, n), lo(l, n), c);
  const ao = (h, l) => { const m = zip((a, b) => (a + b) / 2, h, l); return zip((a, b) => a - b, sma(m, 5), sma(m, 34)); };
  function fisher(h, l, n) {
    const m = zip((a, b) => (a + b) / 2, h, l), H = hi(m, n), L = lo(m, n), o = N(m.length); let v = 0, f = 0;
    for (let i = 0; i < m.length; i++) { if (H[i] === null) continue; v = 0.66 * ((H[i] === L[i] ? 0.5 : (m[i] - L[i]) / (H[i] - L[i])) - 0.5) + 0.67 * v; v = v > 0.99 ? 0.999 : v < -0.99 ? -0.999 : v; f = 0.5 * Math.log((1 + v) / (1 - v)) + 0.5 * f; o[i] = f; }
    return { fisher: o, trigger: prev(o) };
  }
  function uo(h, l, c, a, b, e) {
    const bp = N(c.length), t = N(c.length); for (let i = 1; i < c.length; i++) { const k = Math.min(l[i], c[i - 1]); bp[i] = c[i] - k; t[i] = Math.max(h[i], c[i - 1]) - k; }
    const av = (n) => zip((x, y) => y ? x / y : 0, sum(bp, n), sum(t, n)); return zip((x, y, z) => 100 * (4 * x + 2 * y + z) / 7, av(a), av(b), av(e));
  }
  const rvgi = (o, h, l, c, n) => { const r = zip((x, y) => y ? x / y : 0, sum(swma(zip((a, b) => a - b, c, o)), n), sum(swma(zip((a, b) => a - b, h, l)), n)); return { rvgi: r, signal: swma(r) }; };
  const rvi = (s, n, em = 14) => { const sd = stdev(s, n), c = change(s); const u = ema(zip((x, y) => x <= 0 ? 0 : y, c, sd), em), w = ema(zip((x, y) => x > 0 ? 0 : y, c, sd), em); return zip((x, y) => x + y ? 100 * x / (x + y) : 50, u, w); };
  const smi = (h, l, c, n, d, e) => { const H = hi(h, n), L = lo(l, n), ee = (s) => ema(ema(s, d), d); const k = zip((x, y) => y ? 200 * x / y : 0, ee(zip((x, a, b) => x - (a + b) / 2, c, H, L)), ee(zip((a, b) => a - b, H, L))); return { smi: k, signal: ema(k, e) }; };
  function corr(a, b, n) {
    return a.map((_, i) => {
      if (i < n - 1) return null; let ma = 0, mb = 0;
      for (let j = 0; j < n; j++) { if (!ok(a[i - j]) || !ok(b[i - j])) return null; ma += a[i - j]; mb += b[i - j]; }
      ma /= n; mb /= n; let sab = 0, sa = 0, sb = 0; for (let j = 0; j < n; j++) { const x = a[i - j] - ma, y = b[i - j] - mb; sab += x * y; sa += x * x; sb += y * y; }
      return sa && sb ? sab / Math.sqrt(sa * sb) : null;
    });
  }
  const rci = (s, n) => win(s, n, i => { let d2 = 0; for (let j = 0; j < n; j++) { let less = 0, eq = 0; for (let k = 0; k < n; k++) { if (s[i - k] > s[i - j]) less++; else if (s[i - k] === s[i - j]) eq++; } const rank = less + (eq + 1) / 2; d2 += (j + 1 - rank) ** 2; } return 100 * (1 - 6 * d2 / (n * (n * n - 1))); });

  /* volumen */
  const obv = (c, v) => { const d = change(c); return cum(d.map((x, i) => x === null ? 0 : Math.sign(x) * v[i])); };
  const clv = (h, l, c, v) => zip((a, b, x, y) => a === b ? 0 : (2 * x - b - a) / (a - b) * y, h, l, c, v);
  const adl = (h, l, c, v) => cum(clv(h, l, c, v));
  const cmf = (h, l, c, v, n) => zip((a, b) => b ? a / b : 0, sum(clv(h, l, c, v), n), sum(v, n));
  const mfi = (s, v, n) => { const c = change(s), f = (k) => sum(c.map((x, i) => x === null ? null : (k * x > 0 ? s[i] * v[i] : 0)), n); return zip((u, w) => w ? 100 - 100 / (1 + u / w) : u ? 100 : 50, f(1), f(-1)); };
  const pvt = (c, v) => cum(c.map((x, i) => i ? (x - c[i - 1]) / c[i - 1] * v[i] : 0));
  const nvi = (c, v, up = false) => { let a = 1000; return c.map((x, i) => { if (i && (up ? v[i] > v[i - 1] : v[i] < v[i - 1])) a += (x - c[i - 1]) / c[i - 1] * a; return a; }); };

  /* tendencia y volatilidad */
  function sar(h, l, start, inc, max) {
    const n = h.length, o = N(n); if (n < 2) return o;
    let up = h[1] + l[1] >= h[0] + l[0], ep = up ? Math.max(h[0], h[1]) : Math.min(l[0], l[1]), s = up ? l[0] : h[0], af = start; o[1] = s;
    for (let i = 2; i < n; i++) {
      s += af * (ep - s); s = up ? Math.min(s, l[i - 1], l[i - 2]) : Math.max(s, h[i - 1], h[i - 2]);
      if (up ? l[i] < s : h[i] > s) { up = !up; s = up ? Math.min(ep, l[i]) : Math.max(ep, h[i]); ep = up ? h[i] : l[i]; af = start; }
      else if (up ? h[i] > ep : l[i] < ep) { ep = up ? h[i] : l[i]; af = Math.min(max, af + inc); }
      o[i] = s;
    }
    return o;
  }
  function aroon(h, l, n) {
    const f = (s, up) => s.map((_, i) => { if (i < n) return null; let b = 0; for (let j = 1; j <= n; j++) if (up ? s[i - j] > s[i - b] : s[i - j] < s[i - b]) b = j; return 100 * (n - b) / n; });
    return { up: f(h, true), down: f(l, false) };
  }
  const vortex = (h, l, c, n) => { const t = sum(tr(h, l, c, true), n), a = (x, y) => sum(x.map((v, i) => i ? Math.abs(v - y[i - 1]) : null), n); return { plus: zip((x, y) => x / y, a(h, l), t), minus: zip((x, y) => x / y, a(l, h), t) }; };
  const donchian = (h, l, n) => { const u = hi(h, n), w = lo(l, n); return { upper: u, lower: w, basis: zip((a, b) => (a + b) / 2, u, w) }; };
  const keltner = (h, l, c, s, n, mult, useEma, style, an) => { const b = useEma ? ema(s, n) : sma(s, n), r = style === 'TR' ? tr(h, l, c, true) : style === 'Rango' ? rma(zip((a, x) => a - x, h, l), n) : atr(h, l, c, an); return { basis: b, upper: zip((x, y) => x + mult * y, b, r), lower: zip((x, y) => x - mult * y, b, r) }; };
  const ichimoku = (h, l, a, b, c) => { const m = (n) => donchian(h, l, n).basis, t = m(a), k = m(b); return { conv: t, base: k, spanA: zip((x, y) => (x + y) / 2, t, k), spanB: m(c) }; };
  const chop = (h, l, c, n) => zip((s, a, b) => a === b ? null : 100 * Math.log10(s / (a - b)) / Math.log10(n), sum(tr(h, l, c, true), n), hi(h, n), lo(l, n));
  const kroll = (h, l, c, p, x, q) => { const a = atr(h, l, c, p); return { short: hi(zip((u, v) => u - x * v, hi(h, p), a), q), long: lo(zip((u, v) => u + x * v, lo(l, p), a), q) }; };
  function vstop(h, l, c, n, mult) {
    const a = atr(h, l, c, n), t = tr(h, l, c, true), line = N(c.length), dir = N(c.length); let mx = c[0], mn = c[0], up = true, st = null;
    for (let i = 0; i < c.length; i++) {
      const k = a[i] === null ? t[i] : a[i] * mult; mx = Math.max(mx, c[i]); mn = Math.min(mn, c[i]);
      st = st === null ? c[i] : up ? Math.max(st, mx - k) : Math.min(st, mn + k);
      const u = c[i] - st >= 0; if (u !== up) { mx = mn = c[i]; st = u ? mx - k : mn + k; up = u; }
      if (a[i] !== null) { line[i] = st; dir[i] = up ? 1 : -1; }
    }
    return { line, dir };
  }
  function chandelier(h, l, c, n, an, mult) {
    const a = atr(h, l, c, an), L = zip((x, y) => x - mult * y, hi(h, n), a), Sh = zip((x, y) => x + mult * y, lo(l, n), a), dir = N(c.length), lg = N(c.length), sh = N(c.length); let d = 1;
    for (let i = 0; i < c.length; i++) {
      if (L[i] === null) continue; const p = i ? lg[i - 1] : null, q = i ? sh[i - 1] : null;
      lg[i] = p !== null && c[i - 1] > p ? Math.max(L[i], p) : L[i]; sh[i] = q !== null && c[i - 1] < q ? Math.min(Sh[i], q) : Sh[i];
      if (q !== null && c[i] > q) d = 1; else if (p !== null && c[i] < p) d = -1; dir[i] = d;
    }
    return { long: lg, short: sh, dir };
  }
  // zigzag: puntos {i, p, up}. El último tramo está en formación y puede cambiar (live)
  function zigzag(h, l, devPct, depth) {
    const k = Math.max(1, Math.floor(depth / 2)), H = pivothigh(h, k, k), L = pivotlow(l, k, k), P = [];
    const push = (i, p, up) => { const z = P[P.length - 1]; if (!z) P.push({ i, p, up }); else if (z.up === up) { if (up ? p > z.p : p < z.p) { z.i = i; z.p = p; } } else if (Math.abs(p - z.p) / z.p * 100 >= devPct) P.push({ i, p, up }); };
    for (let i = 0; i < h.length; i++) { if (H[i] !== null) push(i - k, H[i], true); if (L[i] !== null) push(i - k, L[i], false); }
    const z = P[P.length - 1];
    if (z && z.i < h.length - 1) { const s = z.up ? l : h; let b = z.i + 1; for (let i = b; i < s.length; i++) if (z.up ? s[i] < s[b] : s[i] > s[b]) b = i; P.push({ i: b, p: s[b], up: !z.up, live: true }); }
    return P;
  }
  return { zip, prev, cum, sum, source, macdx, bbx, atrx, smma, dema, tema, hma, vwma, alma, hamming, swma, linreg, slope, kama, mcginley, ma, mom, roc, dev, cci, cmo, percentrank, crsi, stochrsi, tsi, wpr, ao, fisher, uo, rvgi, rvi, smi, corr, rci,
    obv, adl, cmf, mfi, pvt, nvi, sar, aroon, vortex, donchian, keltner, ichimoku, chop, kroll, vstop, chandelier, zigzag, linfit };
})());


/* ===== Breakout Trend Follower + OBOS + Divergencias RSI + zonas (port 1:1 del Pine del usuario) ===== */
const BTF_DEF = { confirmClose: false, aboveMA: false, pvtLen: 3, useMA: true, maType: 'SMA', maLen: 50, obosLen: 9, rsiLen: 14, lbL: 5, lbR: 5, rangeUpper: 60, rangeLower: 5,
  emaMov: 12, ratio: 0.2, reduce: true, maxAge: 500, ema1: 21, ema2: 55, ema3: 200 };
function computeBTF(d, prm) {
  const p = { ...BTF_DEF, ...prm }, n = d.c.length, { h, l, c } = d;
  const isN = TA.isNum, L = p.pvtLen;
  // 1) Breakout Trend Follower
  const maF = p.maType === 'EMA' ? TA.ema(c, p.maLen) : TA.sma(c, p.maLen);
  const ph = TA.pivothigh(h, L, L), pl = TA.pivotlow(l, L, L);
  const pvthis = new Array(n).fill(null), pvtlos = new Array(n).fill(null);
  const buyLevel = new Array(n).fill(null), stopLevel = new Array(n).fill(null);
  const hiChange = new Array(n).fill(false), loChange = new Array(n).fill(false);
  const buy = [], sellSignal = [], inPos = [], buyStudy = [], sellStudy = [];
  let lh = null, ll = null, bl = null, sl = null, pos = false;
  for (let i = 0; i < n; i++) {
    if (i > 0 && isN(ph[i - 1])) lh = ph[i - 1];            // pvthi = pvthi_[1], fixnan
    if (i > 0 && isN(pl[i - 1])) ll = pl[i - 1];
    pvthis[i] = lh; pvtlos[i] = ll;
    hiChange[i] = i > 0 && pvthis[i - 1] !== null && lh !== pvthis[i - 1];
    loChange[i] = i > 0 && pvtlos[i - 1] !== null && ll !== pvtlos[i - 1];
    if (isN(ph[i])) bl = h[i - L];                             // valuewhen(not na(pvthi_), high[pvtLen], 0)
    if (isN(pl[i])) sl = l[i - L];
    buyLevel[i] = bl; stopLevel[i] = sl;
    const chk = p.useMA ? maF[i] : 0;
    // regla original: el máximo rompe el nivel y el nivel está sobre la media.
    // opciones: exigir que la vela CIERRE sobre el nivel, y/o que el precio cierre sobre la media del filtro
    buy[i] = bl !== null && (p.confirmClose ? c[i] > bl : h[i] > bl) && isN(chk) && bl > chk && (!p.aboveMA || (isN(maF[i]) && c[i] > maF[i]));
    sellSignal[i] = sl !== null && l[i] < sl;
    if (i > 0) pos = buy[i - 1] ? true : sellSignal[i - 1] ? false : pos;
    inPos[i] = pos;
    buyStudy[i] = buy[i] && !pos; sellStudy[i] = sellSignal[i] && pos;
  }
  // 2) OBOS
  const ys1 = c.map((v, i) => (h[i] + l[i] + v * 2) / 4);
  const rk3 = TA.ema(ys1, p.obosLen), rk4 = TA.stdev(ys1, p.obosLen);
  const rk5 = ys1.map((v, i) => rk3[i] === null || rk4[i] === null || rk4[i] === 0 ? null : (v - rk3[i]) * 100 / rk4[i]);
  const up = TA.ema(TA.ema(rk5, p.obosLen), p.obosLen), down = TA.ema(up, p.obosLen);
  const Oo = up.map((u, i) => u === null || down[i] === null ? null : Math.min(u, down[i]));
  const Cc = up.map((u, i) => u === null || down[i] === null ? null : Math.max(u, down[i]));
  const obosColor = Oo.map((o, i) => o === null ? null : (i > 0 && Oo[i - 1] !== null && Oo[i - 1] < o && Cc[i] < Cc[i - 1]) ? 'blue' : up[i] > down[i] ? 'green' : 'red');
  // 3) Divergencias RSI
  const rsi = TA.rsi(c, p.rsiLen);
  const plF = TA.pivotlow(rsi, p.lbL, p.lbR).map(isN), phF = TA.pivothigh(rsi, p.lbL, p.lbR).map(isN);
  const R = p.lbR, div = { bull: [], hbull: [], bear: [], hbear: [] };
  let lastPl = null, lastPh = null, prevPl = null, prevPh = null; // índices de la vela de confirmación
  for (let i = 0; i < n; i++) {
    const bsPl = lastPl === null ? null : i - lastPl - 1, bsPh = lastPh === null ? null : i - lastPh - 1;
    if (plF[i]) { prevPl = lastPl; lastPl = i; }
    if (phF[i]) { prevPh = lastPh; lastPh = i; }
    const plOk = plF[i] && bsPl !== null && p.rangeLower <= bsPl && bsPl <= p.rangeUpper && prevPl !== null;
    const phOk = phF[i] && bsPh !== null && p.rangeLower <= bsPh && bsPh <= p.rangeUpper && prevPh !== null;
    div.bull[i] = plOk && l[i - R] < l[prevPl - R] && rsi[i - R] > rsi[prevPl - R];
    div.hbull[i] = plOk && l[i - R] > l[prevPl - R] && rsi[i - R] < rsi[prevPl - R];
    div.bear[i] = phOk && h[i - R] > h[prevPh - R] && rsi[i - R] < rsi[prevPh - R];
    div.hbear[i] = phOk && h[i - R] < h[prevPh - R] && rsi[i - R] > rsi[prevPh - R];
  }
  // 4) Señales de inicio de movimiento
  const emaMov = TA.ema(c, p.emaMov), movUp = [], movDn = [];
  let bajMostrada = false, altMostrada = false;
  for (let i = 0; i < n; i++) {
    const e = emaMov[i], r = rsi[i];
    movDn[i] = isN(e) && isN(r) && c[i] < e && r < 50 && !bajMostrada;
    movUp[i] = isN(e) && isN(r) && c[i] > e && r > 50 && !altMostrada;
    if (movDn[i]) bajMostrada = true;
    if (movUp[i]) altMostrada = true;
    if (isN(e) && c[i] > e) bajMostrada = false;
    if (isN(e) && c[i] < e) altMostrada = false;
  }
  // 5) Zonas de desequilibrio (temporalidad del gráfico)
  let zAbajo = [], zArriba = [];
  for (let i = 3; i < n; i++) {
    const h1 = h[i - 1], h3 = h[i - 3], l1 = l[i - 1], l3 = l[i - 3];
    if (h3 < l1) zAbajo.push({ left: i - 2, top: l1, bottom: h3 });
    if (l3 > h1) zArriba.push({ left: i - 2, top: l3, bottom: h1 });
    zArriba = zArriba.filter(z => { const inv = z.top - (z.top - z.bottom) * p.ratio; if (p.reduce && h[i] > z.bottom) z.bottom = h[i]; return !(h[i] >= inv || i - z.left > p.maxAge); });
    zAbajo = zAbajo.filter(z => { const inv = z.bottom + (z.top - z.bottom) * p.ratio; if (p.reduce && l[i] < z.top) z.top = l[i]; return !(l[i] <= inv || i - z.left > p.maxAge); });
  }
  return { p, maF, pvthis, pvtlos, hiChange, loChange, buyLevel, stopLevel, buyStudy, sellStudy, inPos,
    obos: { up, down, Oo, Cc, color: obosColor }, rsi, div, movUp, movDn,
    zones: [...zAbajo.map(z => ({ ...z, side: 'abajo' })), ...zArriba.map(z => ({ ...z, side: 'arriba' }))],
    ema1: TA.ema(c, p.ema1), ema2: TA.ema(c, p.ema2), ema3: TA.ema(c, p.ema3) };
}

function buildStrategy(bars, s) {
  const c = bars.map(b => b.c), h = bars.map(b => b.h), l = bars.map(b => b.l);
  if (s.entry === 'btfBuy') {
    const r = computeBTF({ h, l, c }, { pvtLen: s.btfPvt, useMA: s.btfUseMA, maType: s.btfMaType, maLen: s.btfMaLen, confirmClose: !!s.btfConfirm, aboveMA: !!s.btfAboveMA });
    const shorts = !!s.btfShortSell;   // el Sell del indicador abre un corto (y da vuelta un largo abierto)
    // breakeven: cuando el precio llega a +X % desde la entrada, el stop sube a la entrada (+0,2 % de comisiones)
    const be = s.btfUseBE && s.btfBEPct > 0 ? (i, pos) => {
      let ext = pos.side === 1 ? -Infinity : Infinity;
      for (let k = pos.entryIdx; k <= i; k++) ext = pos.side === 1 ? Math.max(ext, h[k]) : Math.min(ext, l[k]);
      const reached = pos.side === 1 ? ext >= pos.entry * (1 + s.btfBEPct / 100) : ext <= pos.entry * (1 - s.btfBEPct / 100);
      return reached ? { price: pos.entry * (1 + pos.side * 0.002), label: 'Breakeven' } : null;
    } : null;
    return {
      trail: be, soloBE: !!be && !(s.btfUseSl && s.btfSlPct > 0),   // el breakeven solo no limita la pérdida
      longEntry: (i) => r.buyStudy[i], shortEntry: shorts ? (i) => r.sellStudy[i] : () => false,
      longExit: s.btfExitSell && !shorts ? (i) => r.sellStudy[i] : null,
      tpPct: s.btfUseTp ? s.btfTpPct : null, slPct: s.btfUseSl ? s.btfSlPct : null,
      longOnly: !shorts, direction: shorts ? 'both' : 'long', warmup: s.btfUseMA ? s.btfMaLen : s.btfPvt * 2 + 1,
    };
  }
  const enPct = s.exitIn === 'pct';   // stop y objetivo en % de la entrada, o en veces el ATR
  const fast = TA.ema(c, s.fastLen), slow = TA.ema(c, s.slowLen);
  const r = TA.rsi(c, s.rsiLen), a = TA.atr(h, l, c, s.atrLen);
  const dm = TA.dmi(h, l, c, s.adxLen, s.adxLen);
  const md = TA.macd(c, 12, 26, 9), st = TA.supertrend(h, l, c, s.stFactor, s.stLen);
  const longTrig = (i) => {
    switch (s.entry) {
      case 'emaCross': return TA.crossover(fast, slow, i);
      case 'priceCross': return TA.crossover(c, slow, i);
      case 'macdCross': return TA.crossover(md.macd, md.signal, i);
      case 'stFlip': return st.dir[i] === -1 && st.dir[i - 1] === 1;
    }
  };
  const shortTrig = (i) => {
    switch (s.entry) {
      case 'emaCross': return TA.crossunder(fast, slow, i);
      case 'priceCross': return TA.crossunder(c, slow, i);
      case 'macdCross': return TA.crossunder(md.macd, md.signal, i);
      case 'stFlip': return st.dir[i] === 1 && st.dir[i - 1] === -1;
    }
  };
  const filt = (i, side) => {
    if (s.useTrend) { if (slow[i] === null) return false; if (side === 1 ? c[i] <= slow[i] : c[i] >= slow[i]) return false; }
    if (s.useRsi) { const v = r[i]; if (v === null) return false;
      const lo = side === 1 ? s.rsiMin : 100 - s.rsiMax, hi = side === 1 ? s.rsiMax : 100 - s.rsiMin;
      if (v < lo || v > hi) return false; }
    if (s.useAdx) { if (dm.adx[i] === null || dm.adx[i] < s.adxMin) return false;
      if (s.useDi && (side === 1 ? dm.plus[i] <= dm.minus[i] : dm.minus[i] <= dm.plus[i])) return false; }
    return true;
  };
  return {
    longEntry: (i) => !!longTrig(i) && filt(i, 1),
    shortEntry: (i) => !!shortTrig(i) && filt(i, -1),
    stopDist: s.useSl && !enPct && s.slMult > 0 ? (i) => a[i] === null ? null : a[i] * s.slMult : null,
    tpDist: s.useTp && !enPct && s.tpMult > 0 ? (i) => a[i] === null ? null : a[i] * s.tpMult : null,
    slPct: s.useSl && enPct ? s.slPc : null, tpPct: s.useTp && enPct ? s.tpPc : null,
    warmup: Math.max(s.slowLen, s.adxLen * 2, s.rsiLen),
  };
}

const TF_MS = { s: 1e3, m: 6e4, h: 36e5, d: 864e5, w: 6048e5, M: 2592e6 }, TF_LETRA = { h: 'H', d: 'D', w: 'S' };
const TFG = [['Tics', ['1T', '10T', '100T', '1000T']], ['Segundos', ['1s', '5s', '10s', '15s', '30s', '45s']], ['Minutos', ['1m', '2m', '3m', '5m', '10m', '15m', '30m', '45m']],
  ['Horas', ['1h', '2h', '3h', '4h']], ['Días', ['1d', '1w', '1M', '3M', '6M', '12M']], ['Rangos', ['1R', '10R', '100R', '1000R']]];
const tfPartes = (() => { const C = new Map(); return (tf) => { if (!C.has(tf)) { const m = /^([1-9]\d{0,5})([TsmhdwMR])$/.exec(tf || ''); C.set(tf, m && { n: +m[1], u: m[2] }); } return C.get(tf); }; })();
// duración en milisegundos (un mes cuenta como 30 días); los tics y los rangos no tienen
const TFMS = new Proxy({}, { get: (_, tf) => { const p = typeof tf === 'string' && tfPartes(tf); return p && TF_MS[p.u] ? p.n * TF_MS[p.u] : undefined; } });
const tfLbl = (tf) => { const p = tfPartes(tf); return p ? p.n + (TF_LETRA[p.u] || p.u) : String(tf); };
// apertura de la vela que contiene ese momento: las de horas o menos arrancan de nuevo cada día (UTC), las semanas el lunes y los meses el 1
function abreVela(t, tf) {
  const p = tfPartes(tf), ms = TFMS[tf], dia = Math.floor(t / 864e5) * 864e5;
  if (p.u === 'M') { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), Math.floor(d.getUTCMonth() / p.n) * p.n, 1); }
  return p.u === 'w' ? Math.floor((t - 3456e5) / ms) * ms + 3456e5 : p.u === 'd' ? Math.floor(t / ms) * ms : dia + Math.floor((t - dia) / ms) * ms;
}
// cierre de la vela que abre en t
function cierraVela(t, tf) {
  const p = tfPartes(tf), ms = TFMS[tf];
  if (p.u === 'M') { const d = new Date(t); return Date.UTC(d.getUTCFullYear(), Math.min(12, (Math.floor(d.getUTCMonth() / p.n) + 1) * p.n), 1); }
  return p.u === 'd' || p.u === 'w' ? t + ms : Math.min(t + ms, (Math.floor(t / 864e5) + 1) * 864e5);
}
// velas más chicas juntadas en velas de tf
function agrupar(bars, tf) {
  const G = []; let g = null;
  for (const b of bars) {
    const t = abreVela(b.t, tf);
    if (!g || g.t !== t) G.push(g = { ...b, t });
    else if (!g.v && b.v) Object.assign(g, b, { t });   // hasta acá no se había operado: la vela abre en la primera operación
    else if (b.v || !g.v) { g.h = Math.max(g.h, b.h); g.l = Math.min(g.l, b.l); g.c = b.c; g.v += b.v; g.b = g.b === undefined || b.b === undefined ? undefined : g.b + b.b; }
  }
  return G;
}
// la temporalidad más grande de las que da la fuente con la que se puede armar tf, o null
function baseDe(tf, dadas) {
  const p = tfPartes(tf); if (!p || !TF_MS[p.u]) return null;
  if (dadas.includes(tf)) return tf;
  if (p.u === 'M') return dadas.includes('1M') ? '1M' : '1d';
  if (p.u === 'd' || p.u === 'w') return '1d';
  return dadas.filter(x => /[smh]$/.test(x) && TFMS[tf] % TFMS[x] === 0 && 864e5 % TFMS[x] === 0).sort((a, b) => TFMS[b] - TFMS[a])[0] || null;
}
const NEWINFO = {};   // grupo y descripción de los indicadores de abajo
/* ---------- Indicadores incluidos en TradingView (y los más usados de la comunidad) ----------
   calc(d, p, color) devuelve las líneas: { title, data, color, width, hist, colorAt, dots, gaps, vol, dp, fill:{to, up, dn}, tail }
   extra(d, p, color, outs) devuelve lo que no es una línea: { shapes, markers, barColors, levels, table }. Se rehace al cerrar cada vela. */
const UP = '#089981', DN = '#f23645', BLUE = '#2962ff', ORG = '#ff6d00', GRAY = '#787b86', TRANSP = 'rgba(0,0,0,0)';
const DAY = 864e5;
const barMs = (d) => { let m = Infinity; for (let i = Math.max(1, d.t.length - 50); i < d.t.length; i++) m = Math.min(m, d.t[i] - d.t[i - 1]); return isFinite(m) ? m : 36e5; };
const PERIODS = { '1 hora': t => Math.floor(t / 36e5), '4 horas': t => Math.floor(t / 144e5), '8 horas': t => Math.floor(t / 288e5), 'Día': t => Math.floor(t / DAY), 'Semana': t => Math.floor((t / DAY + 3) / 7),
  'Mes': t => { const x = new Date(t); return x.getUTCFullYear() * 12 + x.getUTCMonth(); }, 'Trimestre': t => { const x = new Date(t); return x.getUTCFullYear() * 4 + Math.floor(x.getUTCMonth() / 3); }, 'Año': t => new Date(t).getUTCFullYear() };
const SRCP = (v = 'close') => ['Fuente', v, { opts: ['close', 'open', 'high', 'low', 'hl2', 'hlc3', 'ohlc4', 'hlcc4'] }];
const MATP = (l, v, opts = ['SMA', 'EMA', 'WMA', 'SMMA', 'HMA', 'VWMA']) => [l, v, { opts, quiet: true }];
// VWAP con el período, la fuente y el desvío ponderado por volumen
const vwapOf = (d, p = {}) => {
  const f = PERIODS[p.per || 'Día'], s = TA.source(d, p.src || 'hlc3'), vwap = [], sd = []; let k = null, a = 0, v = 0, q = 0;
  for (let i = 0; i < d.c.length; i++) { const z = f(d.t[i]); if (z !== k) { k = z; a = v = q = 0; } a += s[i] * d.v[i]; q += s[i] * s[i] * d.v[i]; v += d.v[i]; vwap.push(v ? a / v : s[i]); sd.push(v ? Math.sqrt(Math.max(0, q / v - (a / v) ** 2)) : 0); }
  return { vwap, sd };
};
const autoPeriod = (d) => { const m = barMs(d); return m <= 9e5 ? 'Día' : m < DAY ? 'Semana' : m < 7 * DAY ? 'Mes' : 'Año'; };
// agrupa las velas en períodos más largos: { a, b, o, h, l, c, v } con el índice de la primera y la última vela
function groupBars(d, per) {
  const f = PERIODS[per], G = []; let k = null;
  for (let i = 0; i < d.t.length; i++) {
    const q = f(d.t[i]); let g = G[G.length - 1];
    if (q !== k) { k = q; G.push(g = { a: i, b: i, o: d.o[i], h: d.h[i], l: d.l[i], c: d.c[i], v: 0 }); }
    g.b = i; g.h = Math.max(g.h, d.h[i]); g.l = Math.min(g.l, d.l[i]); g.c = d.c[i]; g.v += d.v[i];
  }
  return G;
}

/* Datos que no están en las velas del gráfico: futuros de Binance (interés abierto, posiciones…) y otros pares */
const Ext = (() => {
  const C = {}, REFRESH = 6e4, rebuild = debounce(() => buildIndicators(), 60);
  // períodos en los que Binance da las estadísticas de futuros: el mayor que no se pasa del gráfico
  const PERS = ['5m', '15m', '30m', '1h', '2h', '4h', '6h', '12h', '1d'], per = (tf) => PERS.filter(x => TFMS[x] <= TFMS[tf]).pop() || '5m';
  const KTF = ['1m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '6h', '8h', '12h', '1d', '1w', '1M'];
  const FD = { oi: ['openInterestHist', 'sumOpenInterest'], lsa: ['globalLongShortAccountRatio', 'longShortRatio'], tta: ['topLongShortAccountRatio', 'longShortRatio'], ttp: ['topLongShortPositionRatio', 'longShortRatio'] };
  const KL = { mark: ['markPriceKlines', 'symbol'], index: ['indexPriceKlines', 'pair'], prem: ['premiumIndexKlines', 'symbol'] };
  async function pages(url, lim, max, timeOf) {
    let out = [], end = null;
    for (let k = 0; k < max; k++) {
      let r; try { r = await fetchJSON(url + (end ? '&endTime=' + end : ''), true); } catch (e) { if (out.length) break; throw e; }   // pasado el límite histórico Binance responde error
      if (!r.length) break; out = r.concat(out); end = timeOf(r[0]) - 1; if (r.length < lim) break;
    }
    return out;
  }
  async function load(kind, sym, tf, n) {
    const s = baseSym(sym); if (!TFMS[tf]) tf = '1m';   // en tics y rangos los otros datos van de a un minuto
    if (FD[kind]) { const [path, f] = FD[kind]; return (await pages(`/futures/data/${path}?symbol=${s}&period=${per(tf)}&limit=500`, 500, 6, x => x.timestamp)).map(x => [+x.timestamp, +x[f]]); }
    if (KL[kind]) { const [path, q] = KL[kind]; return (await pages(`/fapi/v1/${path}?${q}=${s}&interval=${baseDe(tf, KTF) || '1m'}&limit=1500`, 1500, Math.min(8, Math.ceil(n * (TFMS[tf] || 6e4) / TFMS[baseDe(tf, KTF) || '1m'] / 1500)), x => x[0])).map(x => [x[0], +x[4]]); }
    if (kind === 'fund') return (await pages(`/fapi/v1/fundingRate?symbol=${s}&limit=1000`, 1000, 3, x => x.fundingTime)).map(x => [+x.fundingTime, 100 * x.fundingRate]);
    if (kind === 'perp') return (await fetchKlines(s + '.P', tf, n)).map(b => [b.t, b.c]);
    if (kind === 'close') return (await fetchKlines(sym, tf, n)).map(b => [b.t, b.c]);
    return fetchKlines(sym, kind === 'month' ? '1M' : '1d', kind === 'month' ? 400 : 366);   // velas enteras
  }
  function get(kind, sym, n = 0) {
    if (S.src === 'csv' && kind !== 'close') return { err: 'no disponible con un CSV' };
    const key = [kind, sym, ['month', 'day'].includes(kind) ? '' : S.tf, Math.ceil(n / 1500)].join('|'), x = C[key] || (C[key] = {}), now = Date.now();
    if (!x.busy && now - (x.at || 0) > REFRESH) {
      x.busy = true; x.at = now;
      load(kind, sym, S.tf, n).then(r => { x.data = r; x.err = r.length ? null : 'sin datos'; rebuild(); },
        (e) => { if (!x.data) x.err = /symbol|pair/i.test(e.message || '') ? (['close', 'month', 'day'].includes(kind) ? 'ese par no existe en Binance' : 'este par no tiene contrato perpetuo') : 'no se pudieron cargar los datos'; renderLegends(null); }).finally(() => { x.busy = false; });
    }
    return x;
  }
  // último dato conocido al cierre de cada vela; vacío antes del primero
  function series(kind, sym, d) {
    const x = get(kind, sym, d.t.length), o = new Array(d.t.length).fill(null); if (!x.data) return o;
    const ms = barMs(d), T = x.data; let k = -1;
    for (let i = 0; i < d.t.length; i++) { while (k + 1 < T.length && T[k + 1][0] < d.t[i] + ms) k++; if (k >= 0) o[i] = T[k][1]; }
    return o;
  }
  const note = (kinds, sym, n) => { for (const k of kinds) { const x = get(k, sym, n); if (x.err) return x.err; if (!x.data) return 'cargando…'; } return ''; };
  return { get, series, note };
})();

(() => {
  const { zip, prev, sma, ema, rma, stdev, atr, tr, sum, isNum, source, highest, lowest } = TA;
  const SRC = SRCP();
  const MAT = (l = 'Tipo de media', v = 'SMA') => [l, v, { opts: ['SMA', 'EMA', 'WMA', 'SMMA', 'HMA', 'VWMA'] }];
  const F = (l, v, step = 0.1, min = step) => [l, v, { step, min }];      // número con decimales
  const G = (l, v) => [l, v, { step: 1, min: 0 }];                        // entero que puede ser cero
  const L = (title, data, color, width = 1, o = {}) => ({ title, data, color, width, ...o });
  const src = (d, p) => source(d, p.src);
  const cols = (d) => [d.h, d.l, d.c];
  const updn = (s, a = UP, b = DN) => (i) => isNum(s[i]) && s[i] >= 0 ? a : b;
  const grow = (s) => (i) => i && s[i] < s[i - 1] ? DN : UP;              // verde si crece, rojo si baja
  const hist4 = (s) => (i) => { const v = s[i], q = s[i - 1] ?? 0; return v >= 0 ? (v >= q ? '#26a69a' : '#b2dfdb') : (v < q ? '#ff5252' : '#ffcdd2'); };
  // desplaza hacia adelante; lo que cae después de la última vela se dibuja aparte (tail)
  const ahead = (title, s, k, color, width = 1, o = {}) => ({ ...L(title, prev(s, k), color, width, o), tail: k > 0 ? s.slice(-k - 1) : null });
  const cross = (d, a, b) => { const M = []; for (let i = 1; i < d.c.length; i++) { if (TA.crossover(a, b, i)) M.push({ i, color: UP, shape: 'arrowUp' }); else if (TA.crossunder(a, b, i)) M.push({ i, above: true, color: DN, shape: 'arrowDown' }); } return M; };
  const flips = (dir, up, dn) => dir.map((v, i) => i && v !== null && dir[i - 1] !== null && v !== dir[i - 1] ? { i, above: v < 0, color: v > 0 ? UP : DN, shape: v > 0 ? 'arrowUp' : 'arrowDown', text: v > 0 ? up : dn } : null).filter(Boolean);
  const split = (s, dir, k) => s.map((v, i) => dir[i] === k ? v : null);

  let grp = '';
  // name: nombre en castellano; en: nombre en TradingView, para encontrarlo en el buscador
  function reg(key, name, short, en, desc, params, o) {
    const calc = o.calc || (() => []);
    IND[key] = { label: name, short, en, params, ...o, reg: true, dib: !o.calc, calc: (d, p, c) => calc(d, fill(params, p), c || BLUE) };
    if (o.extra) IND[key].extra = (d, p, c, outs) => o.extra(d, fill(params, p), c || BLUE, outs) || {};
    if (o.note) IND[key].note = (p) => o.note(fill(params, p));
    NEWINFO[key] = [grp, desc];
  }
  const fill = (params, p) => { const r = {}; for (const k in params) r[k] = p && p[k] !== undefined && p[k] !== null ? p[k] : params[k][1]; return r; };
  const over = (calc, o = {}) => ({ overlay: true, calc, ...o });
  const pane = (calc, levels, o = {}) => ({ calc, levels, ...o });

  /* ===== Medias móviles ===== */
  grp = 'Medias móviles';
  const one = (key, name, short, en, desc, len, f, more = {}) => reg(key, name, short, en, desc, { len: ['Longitud', len], src: SRC, ...more }, over((d, p, c) => [L(short, f(src(d, p), p, d), c, 2)]));
  one('dema', 'Media móvil exponencial doble', 'DEMA', 'Double EMA', 'EMA con menos retraso.', 9, (s, p) => TA.dema(s, p.len));
  one('tema', 'Media móvil exponencial triple', 'TEMA', 'Triple EMA', 'EMA con todavía menos retraso.', 9, (s, p) => TA.tema(s, p.len));
  one('hma', 'Media móvil de Hull', 'HMA', 'Hull Moving Average', 'Suave y con muy poco retraso.', 9, (s, p) => TA.hma(s, p.len));
  one('vwma', 'Media ponderada por volumen', 'VWMA', 'Volume Weighted Moving Average', 'Da más peso a las velas con más volumen.', 20, (s, p, d) => TA.vwma(s, d.v, p.len));
  one('alma', 'Media de Arnaud Legoux', 'ALMA', 'Arnaud Legoux Moving Average', 'Promedio con pesos en forma de campana.', 9, (s, p) => TA.alma(s, p.len, p.off, p.sig), { off: F('Desplazamiento', 0.85, 0.05, 0), sig: F('Sigma', 6, 0.5, 0.5) });
  one('kama', 'Media adaptativa de Kaufman', 'KAMA', 'Kaufman Adaptive Moving Average', 'Rápida en tendencia y lenta en rango.', 10, (s, p) => TA.kama(s, p.len, p.fast, p.slow), { fast: ['Rápida', 2], slow: ['Lenta', 30] });
  one('lsma', 'Media de mínimos cuadrados', 'LSMA', 'Least Squares Moving Average Linear Regression Curve', 'Punto final de la regresión lineal de cada ventana.', 25, (s, p) => TA.linreg(s, p.len, p.off), { off: G('Desplazamiento', 0) });
  one('smma', 'Media móvil suavizada', 'SMMA', 'Smoothed Moving Average RMA', 'La media de Wilder, muy lenta y estable.', 7, (s, p) => TA.smma(s, p.len));
  one('mcg', 'McGinley Dynamic', 'McGinley', 'McGinley Dynamic', 'Se ajusta sola a la velocidad del mercado.', 14, (s, p) => TA.mcginley(s, p.len));
  one('hamm', 'Media de Hamming', 'Hamming', 'Moving Average Hamming', 'Promedio con ventana de Hamming.', 10, (s, p) => TA.hamming(s, p.len));
  reg('ribbon', 'Cinta de medias', 'MA Ribbon', 'Moving Average Ribbon', 'Cuatro medias juntas.', { type: MAT(), a: ['Media 1', 20], b: ['Media 2', 50], c: ['Media 3', 100], e: ['Media 4', 200], src: SRC },
    over((d, p) => [['a', '#f6c309'], ['b', '#fb9800'], ['c', '#fb6500'], ['e', '#f60c0c']].map(([k, col], j) => L('Media ' + (j + 1), TA.ma(p.type, src(d, p), p[k], d.v), col))));
  const GM = [3, 5, 8, 10, 12, 15, 30, 35, 40, 45, 50, 60];
  reg('guppy', 'Medias múltiples de Guppy', 'GMMA', 'Guppy Multiple Moving Average', 'Seis EMA cortas y seis largas.', { ...Object.fromEntries(GM.map((n, j) => ['n' + (j + 1), [(j < 6 ? 'Corta ' : 'Larga ') + (j % 6 + 1), n, { quiet: true }]])), src: SRC }, over((d, p) => GM.map((_, j) => p['n' + (j + 1)]).map((n, j) => L('EMA ' + n, ema(src(d, p), n), j < 6 ? '#00bcd4' : DN, 1, { noLegend: true }))));
  const mc = (key, name, short, en, a, b, ta, tb) => reg(key, name, short, en, 'Flechas cuando la rápida cruza a la lenta.', { a: ['Rápida', a], b: ['Lenta', b], ta: MAT('Tipo de la rápida', ta), tb: MAT('Tipo de la lenta', tb), src: SRC },
    over((d, p) => [L('Rápida', TA.ma(p.ta, src(d, p), p.a, d.v), ORG, 2), L('Lenta', TA.ma(p.tb, src(d, p), p.b, d.v), '#43a047', 2)], { extra: (d, p, c, o) => ({ markers: cross(d, o[0].data, o[1].data) }) }));
  mc('macross', 'Cruce de medias', 'MA Cross', 'MA Cross MovingAvg Cross MovingAvg2Line Cross', 9, 21, 'SMA', 'SMA');
  mc('emacross', 'Cruce de EMA', 'EMA Cross', 'EMA Cross', 9, 26, 'EMA', 'EMA');
  mc('maema', 'Cruce de SMA y EMA', 'MA/EMA Cross', 'MA with EMA Cross', 10, 10, 'SMA', 'EMA');
  reg('machan', 'Canal de medias', 'MA Channel', 'Moving Average Channel', 'Media de los máximos y media de los mínimos.', { a: ['Superior', 20], b: ['Inferior', 20] }, over((d, p, c) => [L('Superior', sma(d.h, p.a), c, 1, { fill: { to: 'Inferior', up: 'rgba(41,98,255,.07)' } }), L('Inferior', sma(d.l, p.b), ORG)]));
  reg('avgp', 'Precio promedio', 'Precio prom.', 'Average Price Typical Price Median Price', 'Precio típico, mediano o promedio de cada vela.', { src: ['Cálculo', 'hlc3', { opts: ['hlc3', 'hl2', 'ohlc4'] }] }, over((d, p, c) => [L('Precio', src(d, p), c)]));
  const running = (d, key, val) => { let k = null, a = 0, n = 0; return d.c.map((_, i) => { const q = key(d.t[i]); if (q !== k) { k = q; a = 0; n = 0; } const [x, w] = val(i); a += x * w; n += w; return n ? a / n : null; }); };
  const PER = (v, more = []) => ({ opts: [...more, ...Object.keys(PERIODS).slice(3)] });
  reg('twap', 'Precio promedio por tiempo', 'TWAP', 'Time Weighted Average Price', 'Promedio desde el inicio del período, sin volumen.', { per: ['Se reinicia cada', 'Día', PER()], src: ['Fuente', 'ohlc4', SRC[2]] }, over((d, p, c) => { const s = src(d, p); return [L('TWAP', running(d, PERIODS[p.per], i => [s[i], 1]), c, 2)]; }));
  const ANCH = ['Automático', 'Máximo más alto', 'Mínimo más bajo', 'Mayor volumen'];
  reg('avwap', 'VWAP anclado automático', 'VWAP AA', 'VWAP Auto Anchored', 'VWAP desde un período o desde el último extremo.', { an: ['Anclado a', 'Automático', PER('', ANCH)], len: ['Velas para buscar el extremo', 200] }, over((d, p, c) => {
    const s = source(d, 'hlc3'), n = d.c.length; let key = PERIODS[p.an === 'Automático' ? autoPeriod(d) : p.an];
    if (!key) { const a = p.an === ANCH[1] ? d.h : p.an === ANCH[2] ? d.l.map(v => -v) : d.v; let b = Math.max(0, n - p.len); for (let i = b; i < n; i++) if (a[i] > a[b]) b = i; const r = running(d, t => t >= d.t[b], i => [s[i], d.v[i]]); return [L('VWAP', r.map((v, i) => i < b ? null : v), c, 2)]; }
    return [L('VWAP', running(d, key, i => [s[i], d.v[i]]), c, 2)];
  }, { cum: true }));
  reg('visavg', 'Precio promedio visible', 'VAP', 'Visible Average Price', 'Promedio de las velas que se ven en pantalla.', { src: ['Fuente', 'hlc3', SRC[2]] }, over(null, { extra: (d, p, c) => ({ shapes: [{ k: 'vis', data: src(d, p), color: c }] }) }));

  /* ===== Tendencia ===== */
  grp = 'Tendencia';
  reg('ichi', 'Nube de Ichimoku', 'Ichimoku', 'Ichimoku Cloud', 'Tendencia, soporte y resistencia en un solo indicador.', { a: ['Línea de conversión', 9], b: ['Línea base', 26], c: ['Span B', 52], k: ['Desplazamiento', 26] }, over((d, p) => {
    const m = TA.ichimoku(d.h, d.l, p.a, p.b, p.c), k = p.k - 1;
    return [L('Conversión', m.conv, BLUE), L('Base', m.base, '#b71c1c'), L('Retrasada', d.c.map((_, i) => i + k < d.c.length ? d.c[i + k] : null), '#43a047', 1, { noAlert: true }),
      ahead('Span A', m.spanA, k, '#a5d6a7', 1, { fill: { to: 'Span B', up: 'rgba(67,160,71,.14)', dn: 'rgba(244,67,54,.14)' } }), ahead('Span B', m.spanB, k, '#ef9a9a')];
  }));
  reg('sar', 'SAR parabólico', 'SAR', 'Parabolic SAR', 'Puntos que siguen al precio y marcan el giro.', { s: F('Inicio', 0.02, 0.01), inc: F('Incremento', 0.02, 0.01), max: F('Máximo', 0.2, 0.05) }, over((d, p, c) => { const s = TA.sar(d.h, d.l, p.s, p.inc, p.max); return [L('SAR', s, c, 1, { dots: true })]; }));
  reg('aroon', 'Aroon', 'Aroon', 'Aroon', 'Cuánto hace del último máximo y del último mínimo.', { len: ['Longitud', 14] }, pane((d, p) => { const a = TA.aroon(d.h, d.l, p.len); return [L('Arriba', a.up, '#fb8c00', 1, { dp: 2 }), L('Abajo', a.down, BLUE, 1, { dp: 2 })]; }, null, { band: [0, 100] }));
  reg('aroonosc', 'Oscilador Aroon', 'Aroon Osc', 'Aroon Oscillator', 'Diferencia entre las dos líneas de Aroon.', { len: ['Longitud', 14] }, pane((d, p, c) => { const a = TA.aroon(d.h, d.l, p.len); return [L('Aroon Osc', zip((x, y) => x - y, a.up, a.down), c, 1, { dp: 2 })]; }, [90, 0, -90]));
  reg('adxs', 'Índice direccional promedio', 'ADX', 'Average Directional Index', 'Sólo la fuerza de la tendencia.', { smooth: ['Suavizado ADX', 14], len: ['Longitud DI', 14] }, pane((d, p, c) => [L('ADX', TA.dmi(...cols(d), p.len, p.smooth).adx, c, 1, { dp: 2 })]));
  reg('vortex', 'Indicador Vortex', 'VI', 'Vortex Indicator', 'Compara el movimiento hacia arriba y hacia abajo.', { len: ['Longitud', 14] }, pane((d, p) => { const v = TA.vortex(...cols(d), p.len); return [L('VI +', v.plus, BLUE, 1, { dp: 4 }), L('VI −', v.minus, '#e91e63', 1, { dp: 4 })]; }));
  const two = (key, name, short, en, desc, params, f) => reg(key, name, short, en, desc, params, over((d, p) => { const s = f(d, p); return [L('Largo', split(s.up || s.line, s.dir, 1), UP, 2, { gaps: true }), L('Corto', split(s.dn || s.line, s.dir, -1), DN, 2, { gaps: true })]; }, { noAlert: true, extra: (d, p) => ({ markers: flips(f(d, p).dir, '', '') }) }));
  two('vstop', 'Stop por volatilidad', 'VStop', 'Volatility Stop', 'Stop que sigue al precio a una distancia de ATR.', { len: ['Longitud', 20], mult: F('Multiplicador', 2) }, (d, p) => TA.vstop(...cols(d), p.len, p.mult));
  two('chandelier', 'Salida Chandelier', 'Chandelier', 'Chandelier Exit', 'Stop colgado del máximo o del mínimo reciente.', { len: ['Longitud', 22], al: ['Longitud ATR', 22], mult: F('Multiplicador', 3) }, (d, p) => { const s = TA.chandelier(...cols(d), p.len, p.al, p.mult); return { up: s.long, dn: s.short, dir: s.dir }; });
  reg('kroll', 'Stop de Chande Kroll', 'CKS', 'Chande Kroll Stop', 'Dos líneas de stop según el ATR.', { p: ['Longitud ATR', 10], x: F('Coeficiente ATR', 1), q: ['Longitud del stop', 9] }, over((d, p) => { const k = TA.kroll(...cols(d), p.p, p.x, p.q); return [L('Stop largo', k.long, BLUE), L('Stop corto', k.short, ORG)]; }));
  reg('allig', 'Alligator de Williams', 'Alligator', 'Williams Alligator', 'Tres medias adelantadas: mandíbula, dientes y labios.', { a: ['Mandíbula', 13], b: ['Dientes', 8], c: ['Labios', 5], ka: G('Adelanto mandíbula', 8), kb: G('Adelanto dientes', 5), kc: G('Adelanto labios', 3) }, over((d, p) => { const s = source(d, 'hl2'); return [ahead('Mandíbula', rma(s, p.a), p.ka, BLUE), ahead('Dientes', rma(s, p.b), p.kb, '#e91e63'), ahead('Labios', rma(s, p.c), p.kc, '#66bb6a')]; }));
  reg('lrslope', 'Pendiente de regresión lineal', 'LR Slope', 'Linear Regression Slope', 'Inclinación de la recta de regresión.', { len: ['Longitud', 14], src: SRC }, pane((d, p, c) => [L('Pendiente', TA.slope(src(d, p), p.len), c)], [0]));
  reg('lrchan', 'Canal de regresión lineal', 'LinReg', 'Linear Regression Channel', 'Recta de tendencia de las últimas velas con sus desvíos.', { len: ['Velas', 100], up: F('Desvío superior', 2), dn: F('Desvío inferior', 2), src: SRC }, over(null, { extra: (d, p) => {
    const s = src(d, p), n = s.length, m = Math.min(p.len, n); if (m < 3) return; const f = TA.linfit(s, n - 1, m); let e = 0; for (let j = 0; j < m; j++) e += (s[n - m + j] - f.a - f.b * j) ** 2; e = Math.sqrt(e / m);
    const y0 = f.a, y1 = f.a + f.b * (m - 1), seg = (k, color, dash) => ({ k: 'seg', x1: n - m, p1: y0 + k, x2: n - 1, p2: y1 + k, color, dash, ext: true });
    const R = TA.corr(s.slice(-m), Array.from({ length: m }, (_, j) => j), m)[m - 1];
    return { shapes: [{ k: 'quad', x1: n - m, x2: n - 1, a: [y0 + p.up * e, y1 + p.up * e], b: [y0, y1], fill: 'rgba(41,98,255,.12)' }, { k: 'quad', x1: n - m, x2: n - 1, a: [y0, y1], b: [y0 - p.dn * e, y1 - p.dn * e], fill: 'rgba(242,54,69,.12)' }, seg(p.up * e, BLUE), seg(0, DN), seg(-p.dn * e, BLUE), { k: 'txt', x: n - m, p: y0 - p.dn * e, text: 'R ' + (R ?? 0).toFixed(3), color: GRAY, below: true }] };
  } }));
  reg('chop', 'Índice de choppiness', 'CHOP', 'Choppiness Index', 'Alto: mercado lateral. Bajo: mercado con tendencia.', { len: ['Longitud', 14] }, pane((d, p, c) => [L('CHOP', TA.chop(...cols(d), p.len), c, 1, { dp: 2 })], [61.8, 50, 38.2]));
  reg('chopz', 'Chop Zone', 'Chop Zone', 'Chop Zone', 'Color según el ángulo de la EMA 34.', {}, pane((d) => {
    const a = source(d, 'hlc3'), H = highest(d.h, 30), Lw = lowest(d.l, 30), e = ema(d.c, 34), CZ = ['#26c6da', '#43a047', '#a5d6a7', '#009688', '#d50000', '#e91e63', '#ff6d00', '#ffb74d', '#fdd835'];
    const g = zip((av, h, l, y, z) => { if (h === l) return 0; const dy = (z - y) / av * (25 / (h - l) * l), k = Math.round(180 * Math.acos(1 / Math.sqrt(1 + dy * dy)) / Math.PI); return dy > 0 ? -k : k; }, a, H, Lw, e, prev(e));
    const col = (v) => v >= 5 ? 0 : v >= 3.57 ? 1 : v >= 2.14 ? 2 : v >= 0.71 ? 3 : v <= -5 ? 4 : v <= -3.57 ? 5 : v <= -2.14 ? 6 : v <= -0.71 ? 7 : 8;
    return [{ title: 'Ángulo', data: g.map(v => v === null ? null : 1), hist: true, colorAt: (i) => CZ[col(g[i] ?? 0)], dp: 0, noAlert: true }];
  }, null, { band: [0, 1] }));
  reg('tsidx', 'Índice de fuerza de tendencia', 'TSI (tendencia)', 'Trend Strength Index', 'Correlación entre el precio y el paso del tiempo.', { len: ['Longitud', 14], src: SRC }, pane((d, p, c) => [L('Fuerza', TA.corr(src(d, p), src(d, p).map((_, i) => i), p.len), c, 1, { dp: 2 })], [0], { band: [-1, 1] }));
  reg('majority', 'Regla de la mayoría', 'Majority', 'Majority Rule', 'Porcentaje de velas que cerraron subiendo.', { len: ['Longitud', 14] }, pane((d, p, c) => [L('% alcistas', sma(d.c.map((v, i) => i ? (v > d.c[i - 1] ? 100 : 0) : null), p.len), c, 1, { dp: 2 })], [50], { band: [0, 100] }));
  reg('median', 'Mediana', 'Mediana', 'Median', 'Mediana del precio con su EMA y bandas de ATR.', { len: ['Longitud', 3], al: ['Longitud ATR', 14], mult: F('Multiplicador ATR', 2), src: ['Fuente', 'hl2', SRC[2]] }, over((d, p, c) => {
    const s = src(d, p), m = s.map((_, i) => { if (i < p.len - 1) return null; const w = s.slice(i - p.len + 1, i + 1).sort((a, b) => a - b), k = w.length >> 1; return w.length % 2 ? w[k] : (w[k - 1] + w[k]) / 2; }), a = atr(...cols(d), p.al);
    return [L('Mediana', m, c, 2, { fill: { to: 'EMA', up: 'rgba(8,153,129,.3)', dn: 'rgba(156,39,176,.3)' } }), L('EMA', ema(m, p.len), GRAY), L('Superior', zip((x, y) => x + p.mult * y, m, a), UP), L('Inferior', zip((x, y) => x - p.mult * y, m, a), DN)];
  }));
  // calificación técnica: 15 medias y 11 osciladores, cada uno vota compra (1), venta (−1) o neutral (0)
  const ratings = (() => { let memo = null; return (d) => {
    const n = d.c.length, id = d.t[0] + '|' + n + '|' + d.c[n - 1] + '|' + d.h[n - 1] + '|' + d.l[n - 1] + '|' + d.v[n - 1]; if (memo && memo.id === id) return memo;
    const c = d.c, H = cols(d), M = []; for (const k of [10, 20, 30, 50, 100, 200]) M.push(sma(c, k), ema(c, k)); M.push(TA.hma(c, 9), TA.vwma(c, d.v, 20));
    const ic = TA.ichimoku(d.h, d.l, 9, 26, 52), sa = prev(ic.spanA, 25), sb = prev(ic.spanB, 25), r = TA.rsi(c, 14), st = TA.stoch(...H, 14, 3, 3), cc = TA.cci(source(d, 'hlc3'), 20), dm = TA.dmi(...H, 14, 14), ao = TA.ao(d.h, d.l), mo = TA.mom(c, 10), mm = TA.macd(c, 12, 26, 9), sr = TA.stochrsi(c, 3, 3, 14, 14), w = TA.wpr(...H, 14), e13 = ema(c, 13), e50 = ema(c, 50), uo = TA.uo(...H, 7, 14, 28);
    const bear = zip((a, b) => a - b, d.l, e13), bull = zip((a, b) => a - b, d.h, e13), v = (b, s) => b ? 1 : s ? -1 : 0, ma = [], os = [], all = [];
    for (let i = 0; i < n; i++) {
      const V = M.filter(m => m[i] !== null).map(m => v(m[i] < c[i], m[i] > c[i]));
      if (sb[i] !== null) V.push(v(sa[i] > sb[i] && ic.base[i] > sa[i] && ic.conv[i] > ic.base[i] && c[i] > ic.conv[i], sa[i] < sb[i] && ic.base[i] < sa[i] && ic.conv[i] < ic.base[i] && c[i] < ic.conv[i]));
      const O = [], j = i - 1, add = (s, f) => { if (i > 1 && s.every(x => isNum(x[i]) && isNum(x[j]))) O.push(f()); }, up = c[i] > e50[i], dn = c[i] < e50[i];
      add([r], () => v(r[i] < 30 && r[i] > r[j], r[i] > 70 && r[i] < r[j])); add([st.k, st.d], () => v(st.k[i] < 20 && st.d[i] < 20 && st.k[i] > st.d[i], st.k[i] > 80 && st.d[i] > 80 && st.k[i] < st.d[i]));
      add([cc], () => v(cc[i] < -100 && cc[i] > cc[j], cc[i] > 100 && cc[i] < cc[j])); add([dm.adx], () => v(dm.adx[i] > 20 && dm.adx[i] > dm.adx[j] && dm.plus[i] > dm.minus[i], dm.adx[i] > 20 && dm.adx[i] < dm.adx[j] && dm.plus[i] < dm.minus[i]));
      add([ao], () => { const q = ao[i - 2]; return v((ao[i] > 0 && ao[j] <= 0) || (ao[i] > 0 && ao[j] > 0 && ao[i] > ao[j] && isNum(q) && q > ao[j]), (ao[i] < 0 && ao[j] >= 0) || (ao[i] < 0 && ao[j] < 0 && ao[i] < ao[j] && isNum(q) && q < ao[j])); });
      add([mo], () => v(mo[i] > mo[j], mo[i] < mo[j])); add([mm.signal], () => v(mm.macd[i] > mm.signal[i], mm.macd[i] < mm.signal[i]));
      add([sr.k, sr.d, e50], () => v(dn && sr.k[i] < 20 && sr.d[i] < 20 && sr.k[i] > sr.d[i], up && sr.k[i] > 80 && sr.d[i] > 80 && sr.k[i] < sr.d[i])); add([w], () => v(w[i] < -80 && w[i] > w[j], w[i] > -20 && w[i] < w[j]));
      add([bear, e50], () => v(up && bear[i] < 0 && bear[i] > bear[j], dn && bull[i] > 0 && bull[i] < bull[j])); add([uo], () => v(uo[i] > 70, uo[i] < 30));
      const avg = (x) => x.length ? x.reduce((a, b) => a + b, 0) / x.length : null; ma.push(avg(V)); os.push(avg(O)); all.push(V.length && O.length ? (ma[i] + os[i]) / 2 : null);
    }
    return (memo = { id, ma, os, all });
  }; })();
  const verdict = (v) => !isNum(v) ? '—' : v < -0.5 ? 'Venta fuerte' : v < -0.1 ? 'Venta' : v <= 0.1 ? 'Neutral' : v <= 0.5 ? 'Compra' : 'Compra fuerte';
  reg('ratings', 'Calificación técnica', 'Rating', 'Technical Ratings', 'Resume 15 medias y 11 osciladores en compra o venta.', { use: ['Calcular con', 'Todo', { opts: ['Todo', 'Medias', 'Osciladores'] }] }, pane((d, p) => { const r = ratings(d), s = p.use === 'Medias' ? r.ma : p.use === 'Osciladores' ? r.os : r.all; return [{ title: 'Rating', data: s, hist: true, dp: 2, colorAt: (i) => s[i] > 0.5 ? '#089981' : s[i] > 0.1 ? '#5fbfae' : s[i] >= -0.1 ? GRAY : s[i] >= -0.5 ? '#f77c80' : DN }]; }, [0.5, 0.1, -0.1, -0.5],
    { band: [-1, 1], extra: (d) => { const r = ratings(d), i = d.c.length - 1; return { table: [['Medias', verdict(r.ma[i])], ['Osciladores', verdict(r.os[i])], ['Total', verdict(r.all[i])]] }; } }));

  /* ===== Osciladores ===== */
  grp = 'Osciladores';
  const osc = (key, name, short, en, desc, params, f, levels, o = {}, lo = {}) => reg(key, name, short, en, desc, params, pane((d, p, c) => [L(short, f(d, p), c, 1, { dp: 2, ...lo })], levels, o));
  reg('ao', 'Oscilador asombroso', 'AO', 'Awesome Oscillator', 'Impulso: media de 5 contra media de 34.', {}, pane((d) => { const s = TA.ao(d.h, d.l); return [{ title: 'AO', data: s, hist: true, colorAt: grow(s) }]; }));
  reg('ac', 'Oscilador de aceleración', 'AC', 'Accelerator Oscillator', 'Cambio de velocidad del oscilador asombroso.', {}, pane((d) => { const a = TA.ao(d.h, d.l), s = zip((x, y) => x - y, a, sma(a, 5)); return [{ title: 'AC', data: s, hist: true, colorAt: grow(s) }]; }));
  osc('bop', 'Balance de poder', 'BOP', 'Balance of Power', 'Quién domina la vela, compradores o vendedores.', {}, (d) => zip((o, h, l, c) => h === l ? 0 : (c - o) / (h - l), d.o, d.h, d.l, d.c), [0]);
  osc('bbp', 'Poder de toros y osos', 'BBP', 'Bull Bear Power Elder Ray', 'Distancia del máximo y el mínimo a la EMA.', { len: ['Longitud', 13] }, (d, p) => zip((h, l, e) => h + l - 2 * e, d.h, d.l, ema(d.c, p.len)), [0], {}, { dp: undefined });
  osc('cci', 'Índice de canal de materias primas', 'CCI', 'Commodity Channel Index', 'Distancia del precio a su media, en desvíos.', { len: ['Longitud', 20], src: ['Fuente', 'hlc3', SRC[2]] }, (d, p) => TA.cci(src(d, p), p.len), [100, 0, -100]);
  reg('wcci', 'CCI de Woodie', 'Woodies CCI', 'Woodies CCI', 'CCI lento con histograma y CCI rápido.', { len: ['CCI', 14], t: ['CCI turbo', 6] }, pane((d, p) => { const s = source(d, 'hlc3'), a = TA.cci(s, p.len), b = TA.cci(s, p.t); let run = 0; const col = a.map((v, i) => { if (v === null) return GRAY; const z = i && a[i - 1] !== null && (v >= 0) !== (a[i - 1] >= 0); run = z ? 1 : run + 1; return run < 5 ? GRAY : run === 5 ? '#ffeb3b' : v >= 0 ? UP : DN; });
    return [{ title: 'Hist.', data: a, hist: true, dp: 2, colorAt: (i) => col[i], noAlert: true }, L('Turbo', b, UP, 1, { dp: 2 }), L('CCI', a, DN, 2, { dp: 2 })]; }, [100, 0, -100]));
  osc('cmo', 'Oscilador de momento de Chande', 'CMO', 'Chande Momentum Oscillator', 'Impulso entre −100 y 100.', { len: ['Longitud', 9], src: SRC }, (d, p) => TA.cmo(src(d, p), p.len), [50, 0, -50]);
  osc('crsi', 'RSI de Connors', 'CRSI', 'Connors RSI', 'RSI corto, racha y tamaño del cambio en uno.', { a: ['RSI', 3], b: ['Racha', 2], c: ['Rango ROC', 100] }, (d, p) => TA.crsi(d.c, p.a, p.b, p.c), [70, 30], { band: [0, 100] });
  osc('coppock', 'Curva de Coppock', 'Coppock', 'Coppock Curve', 'Impulso de largo plazo; un giro desde abajo es alcista.', { w: ['Longitud WMA', 10], a: ['ROC largo', 14], b: ['ROC corto', 11], src: SRC }, (d, p) => TA.wma(zip((x, y) => x + y, TA.roc(src(d, p), p.a), TA.roc(src(d, p), p.b)), p.w), [0]);
  osc('dpo', 'Oscilador de precio sin tendencia', 'DPO', 'Detrended Price Oscillator', 'Quita la tendencia para ver los ciclos.', { len: ['Longitud', 21], src: SRC }, (d, p) => zip((x, m) => x - m, src(d, p), prev(sma(src(d, p), p.len), Math.floor(p.len / 2) + 1)), [0], {}, { dp: undefined });
  reg('fisher', 'Transformada de Fisher', 'Fisher', 'Fisher Transform', 'Marca giros con picos bien definidos.', { len: ['Longitud', 9] }, pane((d, p) => { const f = TA.fisher(d.h, d.l, p.len); return [L('Fisher', f.fisher, BLUE, 1, { dp: 2 }), L('Disparo', f.trigger, ORG, 1, { dp: 2 })]; }, [1.5, 0.75, 0, -0.75, -1.5]));
  reg('kst', 'Know Sure Thing', 'KST', 'Know Sure Thing', 'Cuatro ROC suavizados y combinados.', { r1: ['ROC 1', 10], r2: ['ROC 2', 15], r3: ['ROC 3', 20], r4: ['ROC 4', 30], s1: ['SMA 1', 10], s2: ['SMA 2', 10], s3: ['SMA 3', 10], s4: ['SMA 4', 15], sig: ['Señal', 9] }, pane((d, p) => { const k = zip((a, b, c, e) => a + 2 * b + 3 * c + 4 * e, ...[1, 2, 3, 4].map(j => sma(TA.roc(d.c, p['r' + j]), p['s' + j]))); return [L('KST', k, '#009688', 1, { dp: 2 }), L('Señal', sma(k, p.sig), DN, 1, { dp: 2 })]; }, [0]));
  osc('mom', 'Momento', 'Mom', 'Momentum', 'Cuánto cambió el precio en n velas.', { len: ['Longitud', 10], src: SRC }, (d, p) => TA.mom(src(d, p), p.len), [0], {}, { dp: undefined });
  osc('roc', 'Tasa de cambio', 'ROC', 'Rate of Change', 'Cambio porcentual en n velas.', { len: ['Longitud', 9], src: SRC }, (d, p) => TA.roc(src(d, p), p.len), [0]);
  reg('ppo', 'Oscilador de precio', 'PPO', 'Price Oscillator PPO', 'Distancia en % entre dos medias.', { a: ['Corta', 10], b: ['Larga', 21], type: MAT(), src: SRC }, pane((d, p, c) => [L('PPO', zip((x, y) => 100 * (x - y) / y, TA.ma(p.type, src(d, p), p.a, d.v), TA.ma(p.type, src(d, p), p.b, d.v)), c, 1, { dp: 2 })], [0]));
  osc('rci', 'Índice de correlación de rangos', 'RCI', 'Rank Correlation Index', 'Qué tan ordenada es la suba o la baja.', { len: ['Longitud', 10], src: SRC }, (d, p) => TA.rci(src(d, p), Math.max(2, p.len)), [80, 0, -80], { band: [-100, 100] });
  reg('rcir', 'Cinta RCI', 'RCI Ribbon', 'RCI Ribbon', 'Tres RCI: corto, medio y largo.', { a: ['Corto', 10], b: ['Medio', 30], c: ['Largo', 50], src: SRC }, pane((d, p) => [L('Corto', TA.rci(src(d, p), Math.max(2, p.a)), DN, 1, { dp: 2 }), L('Medio', TA.rci(src(d, p), Math.max(2, p.b)), UP, 1, { dp: 2 }), L('Largo', TA.rci(src(d, p), Math.max(2, p.c)), BLUE, 1, { dp: 2 })], [80, 0, -80], { band: [-100, 100] }));
  reg('rvgi', 'Índice de vigor relativo', 'RVGI', 'Relative Vigor Index', 'Fuerza del cierre respecto del rango.', { len: ['Longitud', 10] }, pane((d, p) => { const r = TA.rvgi(d.o, ...cols(d), p.len); return [L('RVGI', r.rvgi, UP, 1, { dp: 4 }), L('Señal', r.signal, DN, 1, { dp: 4 })]; }, [0]));
  reg('rsidiv', 'Divergencias del RSI', 'RSI Div', 'RSI Divergence Indicator', 'Marca cuando el precio y el RSI no acompañan.', { len: ['Longitud', 14], L: ['Pivot izquierda', 5], R: ['Pivot derecha', 5], max: ['Máximo de velas entre pivots', 60], min: ['Mínimo de velas entre pivots', 5], oc: ['Divergencias ocultas', false], src: SRC }, pane((d, p, c) => {
    const r = TA.rsi(src(d, p), p.len), M = [], scan = (piv, px, bull) => { let q = null; piv.forEach((v, i) => { if (v === null) return; const j = i - p.R; if (q !== null && j - q >= p.min && j - q <= p.max) { const lower = px[j] < px[q], rl = r[j] < r[q]; const reg = bull ? lower && !rl && r[j] !== r[q] : !lower && px[j] !== px[q] && rl, hid = bull ? !lower && px[j] !== px[q] && rl : lower && !rl && r[j] !== r[q]; if (reg || (p.oc && hid)) M.push({ i: j, above: !bull, color: bull ? UP : DN, shape: bull ? 'arrowUp' : 'arrowDown', text: (reg ? '' : 'H ') + (bull ? 'Bull' : 'Bear') }); } q = j; }); };
    scan(TA.pivotlow(r, p.L, p.R), d.l, true); scan(TA.pivothigh(r, p.L, p.R), d.h, false);
    return [L('RSI', r, c, 2, { dp: 2, marks: M })];
  }, [70, 50, 30], { band: [0, 100] }));
  const erg = (d, p) => { const s = TA.tsi(src(d, p), p.b, p.a); return [s, ema(s, p.sig)]; }, EP = { a: ['Larga', 20], b: ['Corta', 5], sig: ['Señal', 5], src: SRC };
  reg('smii', 'SMI ergódico', 'SMII', 'SMI Ergodic Indicator', 'Impulso doblemente suavizado y su señal.', EP, pane((d, p) => { const [a, b] = erg(d, p); return [L('SMI', a, BLUE, 1, { dp: 4 }), L('Señal', b, ORG, 1, { dp: 4 })]; }));
  reg('smio', 'Oscilador SMI ergódico', 'SMIO', 'SMI Ergodic Oscillator', 'Diferencia entre el SMI ergódico y su señal.', EP, pane((d, p) => { const [a, b] = erg(d, p), s = zip((x, y) => x - y, a, b); return [{ title: 'SMIO', data: s, hist: true, dp: 4, colorAt: updn(s) }]; }));
  reg('smi', 'Índice de momento estocástico', 'SMI', 'Stochastic Momentum Index', 'Cierre respecto del centro del rango.', { len: ['%K', 10], d: ['%D', 3], e: ['Señal EMA', 3] }, pane((d, p) => { const s = TA.smi(...cols(d), p.len, p.d, p.e); return [L('SMI', s.smi, BLUE, 1, { dp: 2 }), L('Señal', s.signal, ORG, 1, { dp: 2 })]; }, [40, 0, -40]));
  reg('stochrsi', 'RSI estocástico', 'Stoch RSI', 'Stochastic RSI', 'Estocástico aplicado al RSI.', { k: ['%K', 3], d: ['%D', 3], rl: ['Longitud RSI', 14], sl: ['Longitud estocástico', 14], src: SRC }, pane((d, p) => { const s = TA.stochrsi(src(d, p), p.k, p.d, p.rl, p.sl); return [L('%K', s.k, BLUE, 1, { dp: 2 }), L('%D', s.d, ORG, 1, { dp: 2 })]; }, [80, 50, 20], { band: [0, 100] }));
  osc('trix', 'TRIX', 'TRIX', 'TRIX', 'Cambio de una EMA triple.', { len: ['Longitud', 18], src: SRC }, (d, p) => TA.change(ema(ema(ema(src(d, p).map(v => v > 0 ? Math.log(v) : null), p.len), p.len), p.len)).map(v => v === null ? null : 1e4 * v), [0]);
  reg('tsi', 'Índice de fuerza verdadera', 'TSI', 'True Strength Index Indicator', 'Impulso suavizado dos veces.', { a: ['Larga', 25], b: ['Corta', 13], sig: ['Señal', 13], src: SRC }, pane((d, p) => { const s = TA.tsi(src(d, p), p.b, p.a).map(v => v === null ? null : 100 * v); return [L('TSI', s, BLUE, 1, { dp: 2 }), L('Señal', ema(s, p.sig), '#e91e63', 1, { dp: 2 })]; }, [0]));
  osc('uo', 'Oscilador definitivo', 'UO', 'Ultimate Oscillator', 'Presión compradora en tres plazos.', { a: ['Rápida', 7], b: ['Media', 14], c: ['Lenta', 28] }, (d, p) => TA.uo(...cols(d), p.a, p.b, p.c), [70, 50, 30]);
  osc('wpr', 'Rango porcentual de Williams', '%R', 'Williams %R Percent Range', 'Cierre respecto del máximo reciente.', { len: ['Longitud', 14] }, (d, p) => TA.wpr(...cols(d), p.len), [-20, -50, -80], { band: [-100, 0] });
  reg('cc', 'Coeficiente de correlación', 'CC', 'Correlation Coefficient', 'Qué tan parecido se mueve a otro par.', { sym: ['Comparar con', 'BTCUSDT', { sym: true }], len: ['Longitud', 20] }, pane((d, p, c) => { const o = p.sym === S.symbol ? d.c : Ext.series('close', p.sym, d); return [L('CC', TA.corr(d.c, o, p.len), c, 1, { dp: 2 })]; }, [1, 0, -1], { band: [-1, 1], ext: true, note: (p) => p.sym === S.symbol ? '' : Ext.note(['close'], p.sym, D.t.length) }));

  // activos superpuestos: se agregan desde Comparar, no desde la lista de indicadores
  reg('cmp', 'Comparar activo', 'Comparar', 'Compare', 'Superpone el precio de otro activo.', { sym: ['Activo', 'ETHUSDT', { sym: true }], scale: ['Escala', 'Porcentaje', { opts: ['Porcentaje', 'Escala propia', 'Panel aparte'] }] },
    over((d, p, c) => { const v = p.sym === S.symbol ? d.c : Ext.series('close', p.sym, d), z = v.findLast(isNum); return [L(p.sym, v, c, 2, { pl: true, dp: isNum(z) ? priceFormat(z).precision : 2 })]; }, { ext: true, noOff: true, note: (p) => p.sym === S.symbol ? '' : Ext.note(['close'], p.sym, D.t.length) }));

  /* ===== Volatilidad ===== */
  grp = 'Volatilidad';
  const FILL = 'rgba(33,150,243,.07)';
  const chan = (key, name, short, en, desc, params, f) => reg(key, name, short, en, desc, params, over((d, p, c) => { const b = f(d, p); return [L('Superior', b.upper, c, 1, { fill: { to: 'Inferior', up: FILL, dn: FILL } }), L('Base', b.basis, ORG), L('Inferior', b.lower, c)]; }));
  chan('kc', 'Canales de Keltner', 'KC', 'Keltner Channels', 'Media con bandas de ATR.', { len: ['Longitud', 20], mult: F('Multiplicador', 2), ema: ['Usar media exponencial', true], st: ['Bandas con', 'ATR', { opts: ['ATR', 'TR', 'Rango'] }], al: ['Longitud ATR', 10], src: SRC }, (d, p) => TA.keltner(...cols(d), src(d, p), p.len, p.mult, p.ema, p.st, p.al));
  chan('dc', 'Canales de Donchian', 'DC', 'Donchian Channels Price Channel', 'Máximo y mínimo de las últimas n velas.', { len: ['Longitud', 20] }, (d, p) => TA.donchian(d.h, d.l, p.len));
  chan('env', 'Envolventes', 'ENV', 'Envelope', 'Media con bandas a un porcentaje fijo.', { len: ['Longitud', 20], pct: F('Porcentaje', 10, 0.5), ema: ['Usar media exponencial', false], src: SRC }, (d, p) => { const b = p.ema ? ema(src(d, p), p.len) : sma(src(d, p), p.len), k = p.pct / 100; return { basis: b, upper: zip(x => x * (1 + k), b), lower: zip(x => x * (1 - k), b) }; });
  const linse = (s, n) => zip((sd, r) => n > 2 ? sd * Math.sqrt(Math.max(0, 1 - r * r)) * Math.sqrt(n / (n - 2)) : 0, stdev(s, n), TA.corr(s, s.map((_, i) => i), n));
  chan('seb', 'Bandas de error estándar', 'SE Bands', 'Standard Error Bands', 'Regresión lineal con bandas de error.', { len: ['Longitud', 21], k: F('Errores', 2), sm: ['Suavizado', 3], src: SRC }, (d, p) => { const b = TA.linreg(src(d, p), p.len), e = linse(src(d, p), p.len); return { basis: sma(b, p.sm), upper: sma(zip((x, y) => x + p.k * y, b, e), p.sm), lower: sma(zip((x, y) => x - p.k * y, b, e), p.sm) }; });
  const BP = { len: ['Longitud', 20], mult: F('Desv. estándar', 2), src: SRC };
  osc('bbb', 'Bollinger %B', '%B', 'Bollinger Bands %b', 'Dónde está el precio dentro de las bandas.', BP, (d, p) => { const b = TA.bb(src(d, p), p.len, p.mult); return zip((x, u, l) => u === l ? null : (x - l) / (u - l), src(d, p), b.upper, b.lower); }, [1, 0.5, 0]);
  osc('bbw', 'Ancho de Bollinger', 'BBW', 'Bollinger BandWidth', 'Qué tan abiertas están las bandas.', BP, (d, p) => { const b = TA.bb(src(d, p), p.len, p.mult); return zip((u, l, m) => 100 * (u - l) / m, b.upper, b.lower, b.basis); });
  reg('bbt', 'BBTrend', 'BBTrend', 'BBTrend', 'Fuerza y dirección con dos Bollinger.', { a: ['Bollinger corta', 20], b: ['Bollinger larga', 50], mult: F('Desv. estándar', 2), src: SRC }, pane((d, p) => { const a = TA.bb(src(d, p), p.a, p.mult), b = TA.bb(src(d, p), p.b, p.mult), s = zip((sl, ll, su, lu, m) => 100 * (Math.abs(sl - ll) - Math.abs(su - lu)) / m, a.lower, b.lower, a.upper, b.upper, a.basis); return [{ title: 'BBTrend', data: s, hist: true, dp: 2, colorAt: hist4(s) }]; }));
  reg('bbars', 'Barras de Bollinger', 'B. Bars', 'Bollinger Bars', 'Mechas anchas en azul, cuerpo verde o rojo.', {}, over(null, { extra: (d) => ({ shapes: [{ k: 'bbars', wick: BLUE, up: UP, dn: DN, o: d.o, h: d.h, l: d.l, c: d.c }] }) }));
  const volp = (key, name, short, en, desc, f) => osc(key, name, short, en, desc, { len: ['Longitud', 10] }, (d, p) => { const m = barMs(d), y = Math.sqrt(365 / Math.max(1, Math.round(m / DAY))); return f(d, p, y); });
  volp('hv', 'Volatilidad histórica', 'HV', 'Historical Volatility Close-to-Close', 'Desvío de los retornos, anualizado.', (d, p, y) => stdev(TA.roc(d.c, 1).map((v, i) => v === null ? null : Math.log(d.c[i] / d.c[i - 1])), p.len).map(v => v === null ? null : 100 * v * y));
  volp('hvz', 'Volatilidad sin tendencia', 'HV0', 'Volatility Zero Trend Close-to-Close', 'Como la histórica, suponiendo retorno medio cero.', (d, p, y) => sma(d.c.map((v, i) => i ? Math.log(v / d.c[i - 1]) ** 2 : null), p.len).map(v => v === null ? null : 100 * Math.sqrt(v) * y));
  volp('hvo', 'Volatilidad OHLC', 'HV OHLC', 'Volatility O-H-L-C Garman Klass', 'Usa apertura, máximo, mínimo y cierre.', (d, p, y) => sma(d.c.map((c, i) => 0.5 * Math.log(d.h[i] / d.l[i]) ** 2 - (2 * Math.LN2 - 1) * Math.log(c / d.o[i]) ** 2), p.len).map(v => v === null ? null : 100 * Math.sqrt(Math.max(0, v)) * y));
  osc('sd', 'Desviación estándar', 'StdDev', 'Standard Deviation', 'Dispersión del precio.', { len: ['Longitud', 20], src: SRC }, (d, p) => stdev(src(d, p), p.len), null, {}, { dp: undefined });
  osc('se', 'Error estándar', 'SE', 'Standard Error', 'Distancia típica del precio a su regresión.', { len: ['Longitud', 14], src: SRC }, (d, p) => linse(src(d, p), p.len), null, {}, { dp: undefined });
  osc('chvol', 'Volatilidad de Chaikin', 'ChVol', 'Chaikin Volatility', 'Cambio del rango promedio.', { len: ['Longitud', 10], r: ['ROC', 10] }, (d, p) => TA.roc(ema(zip((h, l) => h - l, d.h, d.l), p.len), p.r), [0]);
  osc('mass', 'Índice de masa', 'Mass', 'Mass Index', 'Avisa giros cuando el rango se expande.', { len: ['Longitud', 10] }, (d, p) => { const e = ema(zip((h, l) => h - l, d.h, d.l), 9); return sum(zip((a, b) => b ? a / b : 0, e, ema(e, 9)), p.len); }, [27, 26.5]);
  reg('rvi', 'Índice de volatilidad relativa', 'RVI', 'Relative Volatility Index', 'Dirección de la volatilidad, de 0 a 100.', { len: ['Longitud', 10], src: SRC }, pane((d, p, c) => [L('RVI', TA.rvi(src(d, p), p.len), c, 1, { dp: 2 })], [80, 50, 20], { band: [0, 100] }));
  osc('ulcer', 'Índice Ulcer', 'Ulcer', 'Ulcer Index', 'Profundidad de las caídas desde el máximo.', { len: ['Longitud', 14], src: SRC }, (d, p) => { const s = src(d, p); return sma(zip((x, h) => (100 * (x - h) / h) ** 2, s, highest(s, p.len)), p.len).map(v => v === null ? null : Math.sqrt(v)); });
  osc('adr', 'Rango diario promedio', 'ADR', 'Average Daily Range', 'Promedio de máximo menos mínimo de cada vela.', { len: ['Longitud', 14] }, (d, p) => sma(zip((h, l) => h - l, d.h, d.l), p.len), null, {}, { dp: undefined });

  /* ===== Volumen ===== */
  grp = 'Volumen';
  const vo = (key, name, short, en, desc, params, f, o = {}, levels = null, lo = {}) => reg(key, name, short, en, desc, params, pane((d, p, c) => [L(short, f(d, p), c, 1, { vol: true, ...lo })], levels, o));
  vo('obv', 'Balance de volumen', 'OBV', 'On Balance Volume', 'Suma el volumen cuando sube y lo resta cuando baja.', {}, (d) => TA.obv(d.c, d.v), { cum: true });
  vo('adl', 'Acumulación / distribución', 'ADL', 'Accumulation Distribution Line', 'Volumen según dónde cierra la vela.', {}, (d) => TA.adl(...cols(d), d.v), { cum: true });
  vo('pvt', 'Tendencia de precio y volumen', 'PVT', 'Price Volume Trend', 'Volumen ponderado por el cambio de precio.', {}, (d) => TA.pvt(d.c, d.v), { cum: true });
  vo('asi', 'Índice acumulativo de oscilación', 'ASI', 'Accumulative Swing Index', 'Suma el swing de cada vela, según Wilder.', { lim: F('Límite', 10, 1) }, (d, p) => TA.cum(d.c.map((c, i) => {
    if (!i) return 0; const c1 = d.c[i - 1], o1 = d.o[i - 1], a = Math.abs(d.h[i] - c1), b = Math.abs(d.l[i] - c1), e = d.h[i] - d.l[i], q = Math.abs(c1 - o1), R = a >= b && a >= e ? a - b / 2 + q / 4 : b >= a && b >= e ? b - a / 2 + q / 4 : e + q / 4; return R ? 50 * (c - c1 + (c - d.o[i]) / 2 + (c1 - o1) / 4) / R * Math.max(a, b) / p.lim : 0; })), { cum: true }, null, { vol: false, dp: 2 });
  vo('cmf', 'Flujo de dinero de Chaikin', 'CMF', 'Chaikin Money Flow', 'Presión de compra o venta de las últimas velas.', { len: ['Longitud', 20] }, (d, p) => TA.cmf(...cols(d), d.v, p.len), {}, [0], { vol: false, dp: 2 });
  vo('cho', 'Oscilador de Chaikin', 'Chaikin Osc', 'Chaikin Oscillator', 'Impulso de la acumulación / distribución.', { a: ['Rápida', 3], b: ['Lenta', 10] }, (d, p) => { const a = TA.adl(...cols(d), d.v); return zip((x, y) => x - y, ema(a, p.a), ema(a, p.b)); }, {}, [0]);
  vo('eom', 'Facilidad de movimiento', 'EOM', 'Ease of Movement', 'Cuánto se mueve el precio por unidad de volumen.', { len: ['Longitud', 14], div: ['Divisor', 10000] }, (d, p) => sma(zip((c, h, l, v) => v ? p.div * c * (h - l) / v : 0, TA.change(source(d, 'hl2')), d.h, d.l, d.v), p.len), {}, [0]);
  vo('efi', 'Índice de fuerza de Elder', 'EFI', "Elder's Force Index Elder Force", 'Cambio de precio multiplicado por volumen.', { len: ['Longitud', 13] }, (d, p) => ema(zip((c, v) => c * v, TA.change(d.c), d.v), p.len), {}, [0]);
  reg('kvo', 'Oscilador de Klinger', 'Klinger', 'Klinger Oscillator', 'Flujo de volumen en dos plazos.', { a: ['Rápida', 34], b: ['Lenta', 55], sig: ['Señal', 13] }, pane((d, p) => { const s = zip((c, v) => c >= 0 ? v : -v, TA.change(source(d, 'hlc3')), d.v), k = zip((x, y) => x - y, ema(s, p.a), ema(s, p.b)); return [L('Klinger', k, BLUE, 1, { vol: true }), L('Señal', ema(k, p.sig), '#43a047', 1, { vol: true })]; }, [0]));
  vo('mfi', 'Índice de flujo de dinero', 'MFI', 'Money Flow Index', 'Un RSI que tiene en cuenta el volumen.', { len: ['Longitud', 14] }, (d, p) => TA.mfi(source(d, 'hlc3'), d.v, p.len), { band: [0, 100] }, [80, 50, 20], { vol: false, dp: 2 });
  const nv = (key, name, short, en, desc, up) => reg(key, name, short, en, desc, { len: ['Señal EMA', 255] }, pane((d, p, c) => { const s = TA.nvi(d.c, d.v, up); return [L(short, s, c, 1, { dp: 2 }), L('EMA', ema(s, p.len), ORG, 1, { dp: 2 })]; }, null, { cum: true }));
  nv('nvi', 'Índice de volumen negativo', 'NVI', 'Negative Volume Index', 'Sólo cambia los días con menos volumen.', false);
  nv('pvi', 'Índice de volumen positivo', 'PVI', 'Positive Volume Index', 'Sólo cambia los días con más volumen.', true);
  vo('vosc', 'Oscilador de volumen', 'Vol Osc', 'Volume Oscillator', 'Distancia en % entre dos medias de volumen.', { a: ['Corta', 5], b: ['Larga', 10] }, (d, p) => zip((x, y) => y ? 100 * (x - y) / y : 0, ema(d.v, p.a), ema(d.v, p.b)), {}, [0], { vol: false, dp: 2 });
  const vh = (key, name, short, en, desc, params, f, o = {}) => reg(key, name, short, en, desc, params, pane((d, p) => { const s = f(d, p); return [{ title: short, data: s, hist: true, vol: true, colorAt: updn(s) }]; }, null, o));
  vh('netv', 'Volumen neto', 'Net Vol', 'Net Volume', 'Volumen con el signo de la vela.', {}, (d) => zip((c, v) => Math.sign(c) * v, TA.change(d.c), d.v));
  const needB = { note: () => D.b[D.b.length - 1] === null ? 'sin volumen comprador en estos datos' : '' };
  vh('vdelta', 'Delta de volumen', 'Delta', 'Volume Delta', 'Compras menos ventas a mercado, dato real de Binance.', {}, (d) => zip((b, v) => 2 * b - v, d.b, d.v), needB);
  reg('cvd', 'Delta de volumen acumulado', 'CVD', 'Cumulative Volume Delta', 'Suma del delta desde el inicio del período.', { per: ['Se reinicia cada', 'Día', PER('', ['Nunca'])] }, pane((d, p, c) => { const f = PERIODS[p.per] || (() => 0); let k = null, a = 0; return [L('CVD', d.c.map((_, i) => { const q = f(d.t[i]); if (q !== k) { k = q; a = 0; } return d.b[i] === null ? null : (a += 2 * d.b[i] - d.v[i]); }), c, 2, { vol: true })]; }, [0], { ...needB, cum: true }));
  reg('udv', 'Volumen comprador y vendedor', 'Up/Down Vol', 'Up/Down Volume', 'Compras arriba, ventas abajo y el neto.', {}, pane((d) => [{ title: 'Compras', data: d.b.slice(), hist: true, vol: true, color: UP }, { title: 'Ventas', data: zip((b, v) => b - v, d.b, d.v), hist: true, vol: true, color: DN }, L('Neto', zip((b, v) => 2 * b - v, d.b, d.v), '#d1d4dc', 1, { vol: true })], null, needB));
  vo('v24', 'Volumen de 24 horas', '24h Vol', '24-hour Volume', 'Volumen de las últimas 24 horas, en la moneda de cotización.', {}, (d) => { const q = source(d, 'hlc3'); let a = 0, j = 0; return d.c.map((_, i) => { a += q[i] * d.v[i]; while (d.t[i] - d.t[j] >= DAY) { a -= q[j] * d.v[j]; j++; } return d.t[i] - d.t[0] < DAY - barMs(d) ? null : a; }); });
  reg('rvat', 'Volumen relativo a la hora', 'RVOL', 'Relative Volume at Time', 'Compara con el volumen habitual a esta misma hora.', { len: ['Días a promediar', 10], cu: ['Acumulado en el día', true] }, pane((d, p) => {
    const at = new Map(), day = new Map(), s = d.v.map((v, i) => { const q = Math.floor(d.t[i] / DAY), h = d.t[i] % DAY; day.set(q, (day.get(q) || 0) + v); const x = p.cu ? day.get(q) : v, w = at.get(h) || []; at.set(h, w); const r = w.length >= p.len ? x / (w.slice(-p.len).reduce((a, b) => a + b, 0) / p.len) : null; w.push(x); return r !== null && isFinite(r) ? r : null; });
    return [{ title: 'RVOL', data: s, hist: true, dp: 2, colorAt: (i) => s[i] >= 1 ? UP : DN }]; }, [1]));
  vo('adrb', 'Relación de velas alcistas y bajistas', 'ADR (barras)', 'Advance/Decline Ratio (Bars)', 'Velas que suben por cada vela que baja.', { len: ['Longitud', 9] }, (d, p) => { const u = sum(d.c.map((c, i) => c > d.o[i] ? 1 : 0), p.len), w = sum(d.c.map((c, i) => c < d.o[i] ? 1 : 0), p.len); return zip((a, b) => a / Math.max(1, b), u, w); }, {}, [1], { vol: false, dp: 2 });

  /* ===== Niveles y patrones ===== */
  grp = 'Niveles y patrones';
  const draw = (extra, o = {}) => over(null, { extra, ...o });
  const FIBC = [[0, GRAY], [0.236, DN], [0.382, '#ff9800'], [0.5, '#4caf50'], [0.618, UP], [0.786, '#00bcd4'], [1, GRAY]], FIBX = [[0, GRAY], [0.618, '#ff9800'], [1, '#4caf50'], [1.272, UP], [1.618, BLUE], [2, '#9c27b0'], [2.618, DN]];
  const legs = (d, p) => { const a = atr(...cols(d), 10), i = d.c.length - 1; return a[i] === null ? [] : TA.zigzag(d.h, d.l, a[i] / d.c[i] * 100 * p.dev, p.depth); };
  const ZP = { dev: F('Desvío (en ATR)', 3, 0.5), depth: ['Profundidad', 10] };
  const lvls = (d, set, x1, base, diff) => set.map(([k, color]) => ({ k: 'seg', x1, x2: d.c.length - 1, p1: base + diff * k, p2: base + diff * k, color, ext: true, label: `${k} (${fp(base + diff * k)})` }));
  reg('autofib', 'Retroceso de Fibonacci automático', 'Auto Fib', 'Auto Fib Retracement', 'Niveles de Fibonacci del último tramo.', ZP, draw((d, p) => { const z = legs(d, p).slice(-2); if (z.length < 2) return; const [a, b] = z; return { shapes: [{ k: 'seg', x1: a.i, p1: a.p, x2: b.i, p2: b.p, color: GRAY, dash: true }, ...lvls(d, FIBC, a.i, b.p, a.p - b.p)] }; }));
  reg('autofibx', 'Extensión de Fibonacci automática', 'Auto Fib Ext', 'Auto Fib Extension', 'Objetivos de Fibonacci desde los últimos tres giros.', ZP, draw((d, p) => { const z = legs(d, p).slice(-3); if (z.length < 3) return; const [a, b, c] = z; return { shapes: [{ k: 'seg', x1: a.i, p1: a.p, x2: b.i, p2: b.p, color: GRAY, dash: true }, { k: 'seg', x1: b.i, p1: b.p, x2: c.i, p2: c.p, color: GRAY, dash: true }, ...lvls(d, FIBX, c.i, c.p, b.p - a.p)] }; }));
  reg('autofork', 'Tridente automático', 'Auto Pitchfork', 'Auto Pitchfork Andrews', 'Tridente de Andrews sobre los últimos tres giros.', { ...ZP, type: ['Tipo', 'Original', { opts: ['Original', 'Schiff', 'Schiff modificado', 'Interior'] }] }, draw((d, p) => {
    const z = legs(d, p).slice(-3); if (z.length < 3) return; const [a, b, c] = z, m = { i: (b.i + c.i) / 2, p: (b.p + c.p) / 2 }; let o = { i: a.i, p: a.p };
    if (p.type === 'Schiff') o = { i: a.i, p: (a.p + b.p) / 2 }; else if (p.type !== 'Original') o = { i: (a.i + b.i) / 2, p: (a.p + b.p) / 2 };
    const t = p.type === 'Interior' ? c : m; if (t.i === o.i) return; const k = (t.p - o.p) / (t.i - o.i), n = d.c.length + 20, ray = (x, y, color, dash) => ({ k: 'seg', x1: x, p1: y, x2: n, p2: y + k * (n - x), color, dash });
    const mid = (x) => t.p + k * (x - t.i);   // altura de la línea central en cada punto
    return { shapes: [{ k: 'seg', x1: b.i, p1: b.p, x2: c.i, p2: c.p, color: GRAY }, ray(o.i, o.p, DN), ...[b, c].flatMap(q => { const e = q.p - mid(q.i); return [ray(q.i, q.p, BLUE), ray(q.i, mid(q.i) + e / 2, UP, true)]; })] };
  }));
  reg('zigzag', 'ZigZag', 'ZigZag', 'ZigZag', 'Une los giros importantes y filtra el ruido.', { dev: F('Desvío del precio (%)', 5, 0.5), depth: ['Profundidad', 10], lab: ['Mostrar precio de cada giro', true] }, draw((d, p, c) => { const z = TA.zigzag(d.h, d.l, p.dev, p.depth); return { shapes: z.flatMap((q, j) => [j ? { k: 'seg', x1: z[j - 1].i, p1: z[j - 1].p, x2: q.i, p2: q.p, color: c, w: 2, dash: q.live } : null, p.lab && !q.live ? { k: 'txt', x: q.i, p: q.p, color: q.up ? UP : DN, below: !q.up, text: fp(q.p) } : null].filter(Boolean)) }; }));
  reg('fractal', 'Fractales de Williams', 'Fractales', 'Williams Fractal', 'Máximos y mínimos rodeados por velas menores.', { n: ['Velas a cada lado', 2] }, draw((d, p) => { const M = []; TA.pivothigh(d.h, p.n, p.n).forEach((v, i) => v !== null && M.push({ i: i - p.n, above: true, color: UP, shape: 'arrowUp', size: 0.6 })); TA.pivotlow(d.l, p.n, p.n).forEach((v, i) => v !== null && M.push({ i: i - p.n, color: DN, shape: 'arrowDown', size: 0.6 })); return { markers: M }; }));
  const PV = {
    'Tradicional': (o, h, l, c) => { const p = (h + l + c) / 3; return { P: p, R1: 2 * p - l, S1: 2 * p - h, R2: p + h - l, S2: p - h + l, R3: 2 * p + h - 2 * l, S3: 2 * p - 2 * h + l }; },
    'Fibonacci': (o, h, l, c) => { const p = (h + l + c) / 3, r = h - l; return { P: p, R1: p + 0.382 * r, S1: p - 0.382 * r, R2: p + 0.618 * r, S2: p - 0.618 * r, R3: p + r, S3: p - r }; },
    'Clásico': (o, h, l, c) => { const p = (h + l + c) / 3, r = h - l; return { P: p, R1: 2 * p - l, S1: 2 * p - h, R2: p + r, S2: p - r, R3: p + 2 * r, S3: p - 2 * r }; },
    'Camarilla': (o, h, l, c) => { const p = (h + l + c) / 3, r = 1.1 * (h - l); return { P: p, R1: c + r / 12, S1: c - r / 12, R2: c + r / 6, S2: c - r / 6, R3: c + r / 4, S3: c - r / 4, R4: c + r / 2, S4: c - r / 2 }; },
    'Woodie': (o, h, l, c, no) => { const p = (h + l + 2 * no) / 4; return { P: p, R1: 2 * p - l, S1: 2 * p - h, R2: p + h - l, S2: p - h + l, R3: h + 2 * (p - l), S3: l - 2 * (h - p) }; },
    'DeMark': (o, h, l, c) => { const x = c === o ? h + l + 2 * c : c > o ? 2 * h + l + c : 2 * l + h + c; return { P: x / 4, R1: x / 2 - l, S1: x / 2 - h }; },
  };
  const pp = (g) => (g.h + g.l + g.c) / 3;

  reg('pivots', 'Puntos pivote', 'Pivots', 'Pivot Points Standard', 'Soportes y resistencias del período anterior.', { type: ['Tipo', 'Tradicional', { opts: Object.keys(PV) }], per: ['Período', 'Automático', PER('', ['Automático'])], n: ['Períodos a mostrar', 5] }, draw((d, p) => {
    const g = groupBars(d, p.per === 'Automático' ? autoPeriod(d) : p.per), sh = [];
    for (let j = Math.max(1, g.length - p.n); j < g.length; j++) { if (j === 1 && !firstWhole(d, g, p)) continue; const q = g[j - 1], v = PV[p.type](q.o, q.h, q.l, q.c, g[j].o), last = j === g.length - 1; for (const k in v) sh.push({ k: 'seg', x1: g[j].a, x2: last ? g[j].b : g[j + 1].a, p1: v[k], p2: v[k], color: k === 'P' ? '#fb8c00' : k[0] === 'R' ? DN : UP, ext: last, label: k, left: true }); }
    return { shapes: sh };
  }));
  // el primer período cargado suele estar cortado: sólo sirve si empieza justo en una vela nueva del período
  function firstWhole(d, g, p) { const per = p.per === 'Automático' || !p.per ? autoPeriod(d) : p.per, f = PERIODS[per]; return f(d.t[0] - 1) !== f(d.t[0]); }
  reg('rbintra', 'Pivotes intradía (Rob Booker)', 'RB Intradía', 'Rob Booker Intraday Pivot Points', 'Pivote de la hora, 4 u 8 horas anteriores.', { per: ['Período', '4 horas', { opts: ['1 hora', '4 horas', '8 horas'] }], n: ['Períodos a mostrar', 40] }, draw((d, p, c) => { const g = groupBars(d, p.per), sh = []; for (let j = Math.max(1, g.length - p.n); j < g.length; j++) { const v = pp(g[j - 1]), miss = d.h.slice(g[j].a, g[j].b + 1).every((h, i) => h < v || d.l[g[j].a + i] > v); sh.push({ k: 'seg', x1: g[j].a, x2: g[j].b + 1, p1: v, p2: v, color: miss ? '#e040fb' : c, w: miss ? 2 : 1 }); } return { shapes: sh }; }));
  reg('rbmiss', 'Pivotes sin tocar (Rob Booker)', 'RB Sin tocar', 'Rob Booker Missed Pivot Points', 'Pivotes que el precio todavía no visitó.', { d: ['Diarios', true], w: ['Semanales', true], m: ['Mensuales', true] }, draw((d, p) => {
    const sh = []; for (const [on, per, tag, color, w] of [[p.d, 'Día', 'D', BLUE, 1], [p.w, 'Semana', 'S', '#fb8c00', 2], [p.m, 'Mes', 'M', '#e040fb', 2]]) { if (!on || barMs(d) >= { 'Día': DAY, 'Semana': 7 * DAY, 'Mes': 28 * DAY }[per]) continue; const g = groupBars(d, per); for (let j = firstWhole(d, g, { per }) ? 1 : 2; j < g.length - 1; j++) { const v = pp(g[j - 1]); let i = g[j].a; while (i < d.c.length && (d.h[i] < v || d.l[i] > v)) i++; if (i >= d.c.length) sh.push({ k: 'seg', x1: g[j].a, x2: d.c.length - 1, p1: v, p2: v, color, w, ext: true, label: 'Pivote ' + tag }); } }
    return { shapes: sh };
  }));
  reg('rbghost', 'Pivotes fantasma (Rob Booker)', 'RB Ghost', 'Rob Booker Ziv Ghost Pivots', 'Dónde quedaría el próximo pivote si el período cerrara ahora.', { h: ['4 horas', false], d: ['Día', true], w: ['Semana', true], m: ['Mes', true] }, draw((d, p) => ({ shapes: [[p.h, '4 horas', '4H'], [p.d, 'Día', 'día'], [p.w, 'Semana', 'semana'], [p.m, 'Mes', 'mes']].filter(x => x[0]).map(([, per, tag], j) => { const g = groupBars(d, per).pop(), v = pp(g); return { k: 'seg', x1: g.a, x2: g.b, p1: v, p2: v, color: ['#00bcd4', BLUE, '#fb8c00', '#e040fb'][j], dash: true, ext: true, label: 'Próx. ' + tag }; }) })));
  // perfil de volumen de un período: precio más operado (POC) y zona donde se operó el 70 %
  function profile(d, a, b) {
    let lo = Infinity, hi = -Infinity; for (let i = a; i <= b; i++) { lo = Math.min(lo, d.l[i]); hi = Math.max(hi, d.h[i]); } const R = 100, st = (hi - lo) / R; if (!st) return null; const v = new Array(R).fill(0);
    for (let i = a; i <= b; i++) { const x = Math.min(R - 1, Math.floor((d.l[i] - lo) / st)), y = Math.min(R - 1, Math.floor((d.h[i] - lo) / st)); for (let k = x; k <= y; k++) v[k] += d.v[i] / (y - x + 1); }
    let m = 0; v.forEach((x, k) => { if (x > v[m]) m = k; }); let x = m, y = m, s = v[m]; const goal = 0.7 * v.reduce((q, w) => q + w, 0);
    while (s < goal && (x > 0 || y < R - 1)) { const dn = x > 0 ? v[x - 1] : -1, up = y < R - 1 ? v[y + 1] : -1; if (up >= dn) s += v[++y]; else s += v[--x]; }
    return { POC: lo + (m + 0.5) * st, VAH: lo + (y + 1) * st, VAL: lo + x * st };
  }
  reg('keylev', 'Niveles clave automáticos', 'Niveles clave', 'Auto Key Levels', 'Apertura, extremos y zona de valor de cada período.', { d: ['Día', true], w: ['Semana', true], m: ['Mes', false], pd: ['Día anterior', true], pw: ['Semana anterior', false], ohlc: ['Apertura, máximo, mínimo y cierre', false], va: ['POC y zona de valor', true] }, draw((d, p) => {
    const sh = []; for (const [cur, old, per, t, color] of [[p.d, p.pd, 'Día', 'd', BLUE], [p.w, p.pw, 'Semana', 's', '#fb8c00'], [p.m, false, 'Mes', 'm', '#e040fb']]) {
      const g = groupBars(d, per); for (const [on, q, tag] of [[cur, g[g.length - 1], t], [old, g[g.length - 2], 'a' + t]]) { if (!on || !q || q.b - q.a < 2) continue; if (q === g[0] && !firstWhole(d, g, { per })) continue; const v = p.va ? { ...profile(d, q.a, q.b) } : {}; if (p.ohlc) Object.assign(v, { A: q.o, M: q.h, m: q.l, C: q.c }); for (const k in v) sh.push({ k: 'seg', x1: q.a, x2: d.c.length - 1, p1: v[k], p2: v[k], color, w: k === 'POC' ? 2 : 1, dash: q !== g[g.length - 1], ext: true, label: tag + k }); } }
    return { shapes: sh };
  }));
  // líneas de tendencia: unen giros del mismo lado que las velas del medio respetaron, hasta que se rompen
  reg('autotl', 'Líneas de tendencia automáticas', 'Auto Trend', 'Auto Trendlines', 'Dibuja soportes y resistencias inclinados.', { size: ['Tamaño', 'Ambas', { opts: ['Ambas', 'Grandes', 'Chicas'] }], brk: ['Velas para confirmar la ruptura', 3], hist: ['Mostrar las ya rotas', false] }, draw((d, p) => {
    const A = atr(...cols(d), 14), n = d.c.length, a0 = A[n - 1], R = []; if (!a0) return;
    for (const [on, k, mult, w] of [[p.size !== 'Chicas', 25, 5, 2], [p.size !== 'Grandes', 5, 2, 1]]) { if (!on) continue; for (const up of [true, false]) {
      const s = up ? d.h : d.l, sg = up ? 1 : -1, P = (up ? TA.pivothigh : TA.pivotlow)(s, k, k).map((v, i) => v === null ? -1 : i - k).filter(i => i >= Math.max(0, n - 5000));
      for (let y = 1; y < P.length; y++) for (let x = Math.max(0, y - 6); x < y; x++) {
        const a = P[x], b = P[y], m = (s[b] - s[a]) / (b - a), at = (i) => s[a] + m * (i - a), tol = (A[b] || a0) / 2; let far = 0, hit = 2, ok = true, prevHit = b;
        for (let i = a + 1; i < b && ok; i++) { const e = sg * (s[i] - at(i)); if (e > tol) ok = false; far = Math.max(far, sg * (at(i) - (up ? d.l[i] : d.h[i]))); if (e > -tol && P.includes(i)) hit++; }
        if (!ok || far < mult * (A[b] || a0)) continue;
        let e = b, out = 0; const max = Math.min(n - 1, b + 2 * (b - a)); for (let i = b + 1; i <= max; i++) { e = i; out = sg * (d.c[i] - at(i)) > 0 ? out + 1 : 0; if (out >= p.brk) break; if (Math.abs(s[i] - at(i)) < tol && i - prevHit > k) { hit++; prevHit = i; } }
        const live = out < p.brk && e === n - 1; if (live || p.hist) R.push({ up, w, a, b, e, m, p1: s[a], live, score: hit * 1e5 + (e - a) });
      }
    } }
    const keep = []; R.sort((x, y) => y.score - x.score).forEach(r => { const cap = r.live ? 6 : 14; if (keep.filter(q => q.live === r.live).length < cap && !keep.some(q => q.up === r.up && Math.min(q.b, r.b) - Math.max(q.a, r.a) > 0.3 * Math.min(q.b - q.a, r.b - r.a))) keep.push(r); });
    return { shapes: keep.map(r => ({ k: 'seg', x1: r.a, p1: r.p1, x2: r.e, p2: r.p1 + r.m * (r.e - r.a), color: r.up ? DN : UP, w: r.w, dash: !r.live, ext: r.live })) };
  }));
  reg('gaps', 'Huecos de precio', 'Gaps', 'Gaps', 'Huecos entre velas que todavía no se cerraron.', { min: F('Tamaño mínimo (%)', 0.1, 0.05, 0), n: ['Máximo a mostrar', 15] }, draw((d, p) => { const sh = [], n = d.c.length; for (let i = 1; i < n; i++) { const up = d.l[i] > d.h[i - 1], dn = d.h[i] < d.l[i - 1]; if (!up && !dn) continue; let a = up ? d.h[i - 1] : d.h[i], b = up ? d.l[i] : d.l[i - 1]; if ((b - a) / a * 100 < p.min) continue; for (let j = i + 1; j < n && b > a; j++) { if (up) b = Math.min(b, d.l[j]); else a = Math.max(a, d.h[j]); } if (b > a) sh.push({ k: 'box', x1: i - 1, x2: n - 1, p1: a, p2: b, fill: up ? 'rgba(8,153,129,.18)' : 'rgba(242,54,69,.18)', ext: true }); } return { shapes: sh.slice(-p.n) }; }));
  reg('mtp', 'Velas de período mayor', 'MTPC', 'Multi-Time Period Charts', 'Dibuja las velas del período mayor detrás del gráfico.', { per: ['Período', 'Automático', PER('', ['Automático', '1 hora', '4 horas'])] }, draw((d, p) => ({ shapes: groupBars(d, p.per === 'Automático' ? autoPeriod(d) : p.per).flatMap(g => { const c = g.c >= g.o; return [{ k: 'box', x1: g.a - 0.5, x2: g.b + 0.5, p1: g.l, p2: g.h, border: c ? 'rgba(8,153,129,.6)' : 'rgba(242,54,69,.6)' }, { k: 'box', x1: g.a - 0.5, x2: g.b + 0.5, p1: Math.min(g.o, g.c), p2: Math.max(g.o, g.c), fill: c ? 'rgba(8,153,129,.1)' : 'rgba(242,54,69,.1)' }]; }) })));
  const tzOff = (() => { const memo = {}, F = {}; return (tz, t) => { const k = tz + Math.floor(t / DAY); if (k in memo) return memo[k]; const f = F[tz] || (F[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })), noon = Math.floor(t / DAY) * DAY + DAY / 2, q = Object.fromEntries(f.formatToParts(noon).map(x => [x.type, +x.value])); return (memo[k] = Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute) - noon); }; })();
  reg('sessions', 'Sesiones de trading', 'Sesiones', 'Trading Sessions', 'Recuadros de Tokio, Londres y Nueva York.', { a: ['Tokio', true], b: ['Londres', true], c: ['Nueva York', true] }, draw((d, p) => {
    if (barMs(d) > 36e5) return; const sh = [];
    for (const [on, tz, from, to, name, col] of [[p.a, 'Asia/Tokyo', 9, 15, 'Tokio', '41,98,255'], [p.b, 'Europe/London', 8.5, 16.5, 'Londres', '255,152,0'], [p.c, 'America/New_York', 9.5, 16, 'Nueva York', '8,153,129']]) { if (!on) continue; let g = null; const end = () => { if (g) sh.push({ k: 'box', x1: g.a - 0.5, x2: g.b + 0.5, p1: g.l, p2: g.h, fill: `rgba(${col},.1)`, text: name, color: `rgb(${col})` }); g = null; };
      for (let i = 0; i < d.t.length; i++) { const t = d.t[i] + tzOff(tz, d.t[i]), day = Math.floor(t / DAY), h = (t % DAY) / 36e5, wd = (day + 4) % 7; if (h + barMs(d) / 36e5 <= from || h >= to || wd === 0 || wd === 6) { end(); continue; } if (g && g.day !== day) end(); if (!g) g = { a: i, b: i, day, h: d.h[i], l: d.l[i] }; g.b = i; g.h = Math.max(g.h, d.h[i]); g.l = Math.min(g.l, d.l[i]); } end(); }
    return { shapes: sh };
  }, { note: () => barMs(D) > 36e5 ? 'usalo en 1H o menos' : '' }));
  reg('w52', 'Máximo y mínimo de 52 semanas', '52 sem.', '52 Week High/Low', 'Los extremos del último año.', {}, draw((d) => { const x = Ext.get('day', S.symbol); if (!x.data) return; const from = d.t[d.t.length - 1] - 365 * DAY, B = x.data.filter(b => b.t >= from); return { levels: [{ price: Math.max(...B.map(b => b.h), ...d.h.slice(-1)), color: UP, title: 'Máx. 52 sem.' }, { price: Math.min(...B.map(b => b.l), ...d.l.slice(-1)), color: DN, title: 'Mín. 52 sem.' }] }; }, { ext: true, note: () => Ext.note(['day'], S.symbol, 0) }));
  reg('season', 'Estacionalidad', 'Estacional', 'Seasonality', 'Cuánto subió o bajó en promedio cada mes del año.', { from: ['Desde el año', 2010] }, draw((d, p) => { const x = Ext.get('month', S.symbol); if (!x.data) return; const M = Array.from({ length: 12 }, () => []); x.data.forEach((b, i) => { const t = new Date(b.t); if (i && i < x.data.length - 1 && t.getUTCFullYear() >= p.from) M[t.getUTCMonth()].push((b.c / x.data[i - 1].c - 1) * 100); }); return { table: M.map((v, k) => [['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'][k], v.length ? `${(v.reduce((a, b) => a + b, 0) / v.length).toFixed(1).replace('.', ',')} % · ${v.filter(q => q > 0).length}/${v.length}` : '—']) }; }, { ext: true, note: () => Ext.note(['month'], S.symbol, 0) }));
  /* patrones de velas */
  const PATTERNS = (d) => {
    const { o, h, l, c } = d, B = o.map((v, i) => Math.abs(c[i] - v)), avg = ema(B, 14), m50 = sma(c, 50), top = o.map((v, i) => Math.max(v, c[i])), bot = o.map((v, i) => Math.min(v, c[i])), us = h.map((v, i) => v - top[i]), ls = bot.map((v, i) => v - l[i]), R = h.map((v, i) => v - l[i]);
    const W = o.map((v, i) => c[i] > v), K = o.map((v, i) => c[i] < v), big = B.map((v, i) => avg[i] !== null && v > avg[i]), sm = B.map((v, i) => avg[i] !== null && v < avg[i]), mid = top.map((v, i) => (v + bot[i]) / 2), hl = h.map((v, i) => (v + l[i]) / 2), doji = B.map((v, i) => R[i] > 0 && v <= 0.05 * R[i]);
    const eq = (a, b, i) => Math.abs(a - b) <= avg[i] * 0.05;
    // [nombre, 1 alcista / −1 bajista / 0 indecisión, tendencia previa (1 sube, −1 baja, 0 cualquiera), velas, condición]
    return { m50, list: [
      ['Martillo', 1, -1, 1, i => sm[i] && B[i] > 0 && bot[i] > hl[i] && ls[i] >= 2 * B[i] && us[i] <= 0.05 * B[i]], ['Hombre colgado', -1, 1, 1, i => sm[i] && B[i] > 0 && bot[i] > hl[i] && ls[i] >= 2 * B[i] && us[i] <= 0.05 * B[i]],
      ['Martillo invertido', 1, -1, 1, i => sm[i] && B[i] > 0 && top[i] < hl[i] && us[i] >= 2 * B[i] && ls[i] <= 0.05 * B[i]], ['Estrella fugaz', -1, 1, 1, i => sm[i] && B[i] > 0 && top[i] < hl[i] && us[i] >= 2 * B[i] && ls[i] <= 0.05 * B[i]],
      ['Envolvente alcista', 1, -1, 2, i => W[i] && big[i] && K[i - 1] && sm[i - 1] && c[i] >= o[i - 1] && o[i] <= c[i - 1] && (c[i] > o[i - 1] || o[i] < c[i - 1])], ['Envolvente bajista', -1, 1, 2, i => K[i] && big[i] && W[i - 1] && sm[i - 1] && c[i] <= o[i - 1] && o[i] >= c[i - 1] && (c[i] < o[i - 1] || o[i] > c[i - 1])],
      ['Harami alcista', 1, -1, 2, i => big[i - 1] && K[i - 1] && W[i] && sm[i] && h[i] <= top[i - 1] && l[i] >= bot[i - 1]], ['Harami bajista', -1, 1, 2, i => big[i - 1] && W[i - 1] && K[i] && sm[i] && h[i] <= top[i - 1] && l[i] >= bot[i - 1]],
      ['Harami cruz alcista', 1, -1, 2, i => big[i - 1] && K[i - 1] && doji[i] && h[i] <= top[i - 1] && l[i] >= bot[i - 1]], ['Harami cruz bajista', -1, 1, 2, i => big[i - 1] && W[i - 1] && doji[i] && h[i] <= top[i - 1] && l[i] >= bot[i - 1]],
      ['Línea penetrante', 1, -1, 2, i => big[i - 1] && K[i - 1] && W[i] && o[i] <= l[i - 1] && c[i] > mid[i - 1] && c[i] < o[i - 1]], ['Nube oscura', -1, 1, 2, i => big[i - 1] && W[i - 1] && K[i] && o[i] >= h[i - 1] && c[i] < mid[i - 1] && c[i] > o[i - 1]],
      ['Estrella del amanecer', 1, -1, 3, i => big[i - 2] && sm[i - 1] && big[i] && K[i - 2] && top[i - 1] < bot[i - 2] && W[i] && top[i] >= mid[i - 2] && top[i] < top[i - 2] && top[i - 1] < bot[i]], ['Estrella del atardecer', -1, 1, 3, i => big[i - 2] && sm[i - 1] && big[i] && W[i - 2] && bot[i - 1] > top[i - 2] && K[i] && bot[i] <= mid[i - 2] && bot[i] > bot[i - 2] && bot[i - 1] > top[i]],
      ['Doji del amanecer', 1, -1, 3, i => big[i - 2] && doji[i - 1] && big[i] && K[i - 2] && top[i - 1] < bot[i - 2] && W[i] && top[i] >= mid[i - 2] && top[i - 1] < bot[i]], ['Doji del atardecer', -1, 1, 3, i => big[i - 2] && doji[i - 1] && big[i] && W[i - 2] && bot[i - 1] > top[i - 2] && K[i] && bot[i] <= mid[i - 2] && bot[i - 1] > top[i]],
      ['Bebé abandonado alcista', 1, -1, 3, i => K[i - 2] && doji[i - 1] && l[i - 2] > h[i - 1] && W[i] && h[i - 1] < l[i]], ['Bebé abandonado bajista', -1, 1, 3, i => W[i - 2] && doji[i - 1] && h[i - 2] < l[i - 1] && K[i] && l[i - 1] > h[i]],
      ['Tres soldados blancos', 1, 0, 3, i => [0, 1, 2].every(k => big[i - k] && W[i - k] && us[i - k] < 0.05 * R[i - k]) && c[i] > c[i - 1] && c[i - 1] > c[i - 2] && o[i] < c[i - 1] && o[i] > o[i - 1] && o[i - 1] < c[i - 2] && o[i - 1] > o[i - 2]], ['Tres cuervos negros', -1, 0, 3, i => [0, 1, 2].every(k => big[i - k] && K[i - k] && ls[i - k] < 0.05 * R[i - k]) && c[i] < c[i - 1] && c[i - 1] < c[i - 2] && o[i] > c[i - 1] && o[i] < o[i - 1] && o[i - 1] > c[i - 2] && o[i - 1] < o[i - 2]],
      ['Tres métodos alcistas', 1, 1, 5, i => big[i - 4] && W[i - 4] && [1, 2, 3].every(k => sm[i - k] && K[i - k] && o[i - k] < h[i - 4] && c[i - k] > l[i - 4]) && big[i] && W[i] && c[i] > c[i - 4]], ['Tres métodos bajistas', -1, -1, 5, i => big[i - 4] && K[i - 4] && [1, 2, 3].every(k => sm[i - k] && W[i - k] && o[i - k] > l[i - 4] && c[i - k] < h[i - 4]) && big[i] && K[i] && c[i] < c[i - 4]],
      ['Pateada alcista', 1, 0, 2, i => big[i - 1] && big[i] && K[i - 1] && W[i] && h[i - 1] < l[i]], ['Pateada bajista', -1, 0, 2, i => big[i - 1] && big[i] && W[i - 1] && K[i] && l[i - 1] > h[i]],
      ['Marubozu alcista', 1, 0, 1, i => big[i] && W[i] && us[i] <= 0.05 * B[i] && ls[i] <= 0.05 * B[i]], ['Marubozu bajista', -1, 0, 1, i => big[i] && K[i] && us[i] <= 0.05 * B[i] && ls[i] <= 0.05 * B[i]],
      ['Pinzas de piso', 1, -1, 2, i => eq(l[i], l[i - 1], i) && K[i - 1] && W[i] && big[i - 1]], ['Pinzas de techo', -1, 1, 2, i => eq(h[i], h[i - 1], i) && W[i - 1] && K[i] && big[i - 1]],
      ['Ventana alcista', 1, 1, 2, i => l[i] > h[i - 1]], ['Ventana bajista', -1, -1, 2, i => h[i] < l[i - 1]], ['Doji estrella alcista', 1, -1, 2, i => big[i - 1] && K[i - 1] && doji[i] && top[i] < bot[i - 1]], ['Doji estrella bajista', -1, 1, 2, i => big[i - 1] && W[i - 1] && doji[i] && bot[i] > top[i - 1]],
      ['Doji libélula', 1, 0, 1, i => doji[i] && us[i] <= B[i] && ls[i] > 0], ['Doji lápida', -1, 0, 1, i => doji[i] && ls[i] <= B[i] && us[i] > 0], ['Sombra inferior larga', 1, 0, 1, i => R[i] > 0 && ls[i] > 0.75 * R[i] && !doji[i]], ['Sombra superior larga', -1, 0, 1, i => R[i] > 0 && us[i] > 0.75 * R[i] && !doji[i]],
      ['Doji', 0, 0, 1, i => doji[i]], ['Peonza', 0, 0, 1, i => R[i] > 0 && ls[i] >= 0.34 * R[i] && us[i] >= 0.34 * R[i] && !doji[i]],
    ] };
  };
  const PNAMES = ['Todos', 'Martillo', 'Hombre colgado', 'Martillo invertido', 'Estrella fugaz', 'Envolvente', 'Harami', 'Harami cruz', 'Línea penetrante', 'Nube oscura', 'Estrella del amanecer', 'Estrella del atardecer', 'Doji del amanecer', 'Doji del atardecer', 'Bebé abandonado', 'Tres soldados blancos', 'Tres cuervos negros', 'Tres métodos', 'Pateada', 'Marubozu', 'Pinzas', 'Ventana', 'Doji estrella', 'Doji libélula', 'Doji lápida', 'Sombra inferior larga', 'Sombra superior larga', 'Doji', 'Peonza'];
  const PSUF = /( alcistas?| bajistas?| de piso| de techo)$/;
  reg('candles', 'Patrones de velas', 'Patrones', 'All Candlestick Patterns Engulfing Hammer Doji Morning Star Evening Star Harami Marubozu', 'Martillos, envolventes, estrellas y 30 formaciones más.', { which: ['Patrón', 'Todos', { opts: PNAMES }], up: ['Alcistas', true], dn: ['Bajistas', true], nt: ['De indecisión (Doji, Peonza)', false], tr: ['Exigir tendencia previa', true] }, draw((d, p) => {
    const { m50, list } = PATTERNS(d), M = [], one = p.which !== 'Todos', L = one ? list.filter(x => x[0].replace(PSUF, '') === p.which) : list;
    for (let i = 55; i < d.c.length; i++) for (const [name, dir, trend, bars, f] of L) {
      if (dir > 0 ? !p.up : dir < 0 ? !p.dn : !p.nt && !one) continue; if (p.tr && trend) { const j = i - bars + 1; if (trend > 0 ? !(d.c[j] > m50[j]) : !(d.c[j] < m50[j])) continue; }
      if (f(i)) { M.push({ i, above: dir < 0, color: dir > 0 ? UP : dir < 0 ? DN : GRAY, shape: dir > 0 ? 'arrowUp' : dir < 0 ? 'arrowDown' : 'circle', text: name.replace(/ (alcista|bajista)s?$/, ''), size: 0.5 }); break; }
    }
    return { markers: M };
  }));

  /* ===== Señales ===== */
  grp = 'Señales';
  reg('knox', 'Divergencia Knoxville (Rob Booker)', 'Knoxville', 'Rob Booker Knoxville Divergence', 'Precio y momento se separan con el RSI en un extremo.', { max: ['Velas hacia atrás', 30], rl: ['Longitud RSI', 21], ml: ['Longitud del momento', 20], ob: ['RSI sobrecompra', 70], os: ['RSI sobreventa', 30] }, draw((d, p) => {
    const m = TA.mom(d.c, p.ml), r = TA.rsi(d.c, p.rl), sh = []; let lu = -99, ld = -99;
    for (let i = p.max + 1; i < d.c.length; i++) for (const up of [true, false]) { const s = up ? d.h : d.l, sg = up ? 1 : -1; if ((up ? s[i] < s[i - 1] : s[i] > s[i - 1]) || m[i] === null) continue; if (i - (up ? lu : ld) < 3) continue; let ext = false, best = true;
      for (let k = 1; k <= p.max; k++) { const j = i - k; if (sg * (s[j] - s[i]) > 0) best = false; if (!best) break; if (r[j] !== null && (up ? r[j] > p.ob : r[j] < p.os)) ext = true; if (k >= 4 && ext && m[j] !== null && sg * (d.c[i] - d.c[j]) > 0 && sg * (m[i] - m[j]) < 0) { const q = sh[sh.length - 1], g = { k: 'seg', x1: j, p1: s[j], x2: i, p2: s[i], color: up ? DN : UP, w: 2 }; if (q && q.color === g.color && i - q.x2 < p.max / 2) sh.pop(); sh.push(g); if (up) lu = i; else ld = i; break; } } }
    return { shapes: sh };
  }));
  reg('rbadx', 'Ruptura con ADX (Rob Booker)', 'RB ADX', 'Rob Booker ADX Breakout', 'Ruptura de una caja mientras el ADX está bajo.', { len: ['Longitud ADX', 14], lv: ['ADX máximo', 18], n: ['Velas de la caja', 20] }, over((d, p) => [L('Techo', prev(highest(d.h, p.n)), UP), L('Piso', prev(lowest(d.l, p.n)), DN)], { extra: (d, p, c, o) => { const a = TA.dmi(...cols(d), p.len, p.len).adx, M = []; for (let i = 1; i < d.c.length; i++) { if (a[i - 1] === null || o[0].data[i] === null || a[i - 1] > p.lv) continue; if (d.c[i] > o[0].data[i]) M.push({ i, color: UP, shape: 'arrowUp', text: 'Compra' }); else if (d.c[i] < o[1].data[i]) M.push({ i, above: true, color: DN, shape: 'arrowDown', text: 'Venta' }); } return { markers: M }; } }));
  reg('rbrev', 'Reversión (Rob Booker)', 'RB Reversal', 'Rob Booker Reversal', 'MACD cruza cero con el estocástico en un extremo.', { f: ['Rápida', 12], s: ['Lenta', 26], k: ['Estocástico', 70], sl: ['Suavizado', 10], hi: ['Nivel superior', 70], lo: ['Nivel inferior', 30] }, draw((d, p) => { const m = TA.macd(d.c, p.f, p.s, 9).macd, k = TA.stoch(...cols(d), p.k, p.sl, 1).k, M = []; for (let i = 1; i < m.length; i++) { if (m[i - 1] === null || k[i] === null) continue; if (m[i - 1] <= 0 && m[i] > 0 && k[i] < p.lo) M.push({ i, color: UP, shape: 'arrowUp' }); if (m[i - 1] >= 0 && m[i] < 0 && k[i] > p.hi) M.push({ i, above: true, color: DN, shape: 'arrowDown' }); } return { markers: M }; }));

  /* ===== Futuros de Binance ===== */
  grp = 'Futuros';
  const fut = (key, name, short, en, desc, kinds, f, lo, levels = null) => reg(key, name, short, en, desc, {}, pane((d, p, c) => [L(short, f(d, (k) => Ext.series(k, baseSym(S.symbol), d)), c, 2, lo)], levels, { ext: true, note: () => Ext.note(kinds, baseSym(S.symbol), D.t.length) }));
  fut('oi', 'Interés abierto', 'OI', 'Open Interest', 'Contratos abiertos del perpetuo. Binance da los últimos 30 días.', ['oi'], (d, g) => g('oi'), { vol: true });
  fut('fund', 'Tasa de financiamiento', 'Funding', 'Funding Rate', 'Lo que pagan los largos a los cortos, en %.', ['fund'], (d, g) => g('fund'), { dp: 4 }, [0]);
  fut('lsa', 'Relación largos / cortos', 'L/S', 'Long / Short Ratio Accounts', 'Cuentas en largo por cada cuenta en corto.', ['lsa'], (d, g) => g('lsa'), { dp: 3 }, [1]);
  fut('tta', 'Largos / cortos de grandes traders (cuentas)', 'Top L/S cuentas', 'Top trader long/short accounts ratio', 'Sólo las cuentas más grandes.', ['tta'], (d, g) => g('tta'), { dp: 3 }, [1]);
  fut('ttp', 'Largos / cortos de grandes traders (posiciones)', 'Top L/S posic.', 'Top trader long/short positions ratio', 'Tamaño de las posiciones de las cuentas grandes.', ['ttp'], (d, g) => g('ttp'), { dp: 3 }, [1]);
  fut('mark', 'Precio de marca', 'Mark', 'Mark Price', 'El precio que usa Binance para liquidar.', ['mark'], (d, g) => g('mark'), {});
  fut('index', 'Precio índice', 'Index', 'Index Price', 'Promedio del precio en varios mercados.', ['index'], (d, g) => g('index'), {});
  fut('prem', 'Prima', 'Premium', 'Premium Index', 'Diferencia del perpetuo con el índice, en %.', ['prem'], (d, g) => g('prem').map(v => v === null ? null : 100 * v), { dp: 4 }, [0]);
  fut('basis', 'Base', 'Basis', 'Basis', 'Precio del futuro menos el precio índice.', ['perp', 'index'], (d, g) => zip((a, b) => a - b, g('perp'), g('index')), {}, [0]);

  /* ===== Comunidad: ideas publicadas por otros autores, programadas de nuevo ===== */
  grp = 'Comunidad';
  reg('sqz', 'Squeeze Momentum', 'SQZ', 'Squeeze Momentum LazyBear TTM', 'Compresión de volatilidad e impulso. Idea de LazyBear.', { bl: ['Longitud BB', 20], bm: F('Mult. BB', 2), kl: ['Longitud KC', 20], km: F('Mult. KC', 1.5) }, pane((d, p) => {
    const b = TA.bb(d.c, p.bl, p.bm), m = sma(d.c, p.kl), r = sma(tr(...cols(d), true), p.kl), on = d.c.map((_, i) => b.upper[i] !== null && r[i] !== null && b.lower[i] > m[i] - p.km * r[i] && b.upper[i] < m[i] + p.km * r[i]);
    const v = TA.linreg(zip((c, x, y, q) => c - ((x + y) / 2 + q) / 2, d.c, highest(d.h, p.kl), lowest(d.l, p.kl), m), p.kl);
    return [{ title: 'Impulso', data: v, hist: true, colorAt: (i) => { const q = v[i - 1] ?? 0; return v[i] > 0 ? (v[i] > q ? '#00e676' : '#087f23') : (v[i] < q ? '#ff1744' : '#7f0000'); } }, { title: 'Compresión', data: v.map(x => x === null ? null : 0), dots: true, colorAt: (i) => on[i] ? '#ffb74d' : '#78909c', color: GRAY, noLegend: true }];
  }));
  reg('wt', 'WaveTrend', 'WT', 'WaveTrend Oscillator LazyBear Market Cipher', 'Ondas de sobrecompra y sobreventa. Idea de LazyBear.', { a: ['Canal', 10], b: ['Promedio', 21] }, pane((d, p) => { const s = source(d, 'hlc3'), e = ema(s, p.a), v = ema(zip((x, y) => Math.abs(x - y), s, e), p.a), w = ema(zip((x, y, z) => z ? (x - y) / (0.015 * z) : 0, s, e, v), p.b), g = sma(w, 4); const M = []; for (let i = 1; i < w.length; i++) { if (TA.crossover(w, g, i) && w[i] < -53) M.push({ i, color: UP, shape: 'circle', size: 0.6 }); if (TA.crossunder(w, g, i) && w[i] > 53) M.push({ i, above: true, color: DN, shape: 'circle', size: 0.6 }); }
    return [{ title: 'Dif.', data: zip((x, y) => x - y, w, g), hist: true, dp: 2, color: 'rgba(41,98,255,.35)' }, L('WT1', w, UP, 2, { dp: 2, marks: M }), L('WT2', g, DN, 1, { dp: 2 })]; }, [60, 53, 0, -53, -60]));
  reg('utbot', 'UT Bot', 'UT Bot', 'UT Bot Alerts QuantNomad', 'Stop de ATR con señales de compra y venta. Idea de Yo_adriiiiaan y HPotter.', { k: F('Sensibilidad', 1, 0.5), len: ['Longitud ATR', 10] }, over((d, p) => { const a = atr(...cols(d), p.len), s = new Array(d.c.length).fill(null); let q = null; d.c.forEach((c, i) => { if (a[i] === null) return; const n = p.k * a[i], y = d.c[i - 1]; q = q === null ? c - n : c > q && y > q ? Math.max(q, c - n) : c < q && y < q ? Math.min(q, c + n) : c > q ? c - n : c + n; s[i] = q; }); return [L('Stop', s, BLUE, 2, { colorAt: (i) => d.c[i] >= (s[i] ?? 0) ? UP : DN })]; }, { extra: (d, p, c, o) => ({ markers: cross(d, d.c, o[0].data).map(m => ({ ...m, text: m.above ? 'Venta' : 'Compra' })) }) }));
  reg('vixfix', 'Williams Vix Fix', 'WVF', 'CM Williams Vix Fix ChrisMoody', 'Mide el miedo para encontrar pisos. Idea de Larry Williams y ChrisMoody.', { pd: ['Período', 22], bl: ['Longitud BB', 20], mult: F('Desvíos', 2), lb: ['Velas del percentil', 50], ph: F('Percentil alto', 0.85, 0.05) }, pane((d, p) => { const w = zip((h, l) => 100 * (h - l) / h, highest(d.c, p.pd), d.l), b = TA.bb(w, p.bl, p.mult).upper, r = TA.zip(x => x, w).map((_, i) => { if (i < p.lb - 1 || w[i - p.lb + 1] === null) return null; let m = 0; for (let j = 0; j < p.lb; j++) m = Math.max(m, w[i - j]); return m * p.ph; }); return [{ title: 'WVF', data: w, hist: true, dp: 2, colorAt: (i) => (b[i] !== null && w[i] >= b[i]) || (r[i] !== null && w[i] >= r[i]) ? '#00e676' : GRAY }]; }));
  reg('qqe', 'QQE', 'QQE', 'QQE Quantitative Qualitative Estimation Mod', 'RSI suavizado con un stop que lo sigue.', { len: ['Longitud RSI', 14], sf: ['Suavizado', 5], k: F('Factor', 4.238), src: SRC }, pane((d, p) => { const r = ema(TA.rsi(src(d, p), p.len), p.sf), n = 2 * p.len - 1, dar = ema(ema(TA.change(r).map(v => v === null ? null : Math.abs(v)), n), n), t = new Array(r.length).fill(null); let lb = 0, sb = 0, dir = 1;
    for (let i = 1; i < r.length; i++) { if (dar[i] === null) continue; const x = dar[i] * p.k, first = dar[i - 1] === null, L0 = lb, S0 = sb; lb = !first && r[i - 1] > L0 && r[i] > L0 ? Math.max(L0, r[i] - x) : r[i] - x; sb = !first && r[i - 1] < S0 && r[i] < S0 ? Math.min(S0, r[i] + x) : r[i] + x; if (!first) dir = r[i] > S0 ? 1 : r[i] < L0 ? -1 : dir; t[i] = dir > 0 ? lb : sb; } return [L('RSI suave', r, BLUE, 2, { dp: 2 }), L('Stop', t, ORG, 1, { dp: 2 })]; }, [70, 50, 30], { band: [0, 100] }));
  reg('ssl', 'Canal SSL', 'SSL', 'SSL Channel ErwinBeckers', 'Medias de máximos y mínimos que se cruzan al girar. Idea de ErwinBeckers.', { len: ['Longitud', 10] }, over((d, p) => { const h = sma(d.h, p.len), l = sma(d.l, p.len); let q = 0; const g = d.c.map((c, i) => h[i] === null ? 0 : (q = c > h[i] ? 1 : c < l[i] ? -1 : q)); return [L('Arriba', h.map((v, i) => g[i] < 0 ? l[i] : v), UP, 2, { fill: { to: 'Abajo', up: 'rgba(8,153,129,.1)', dn: 'rgba(242,54,69,.1)' } }), L('Abajo', h.map((v, i) => g[i] < 0 ? v : l[i]), DN, 2)]; }));
  reg('stc', 'Ciclo de tendencia de Schaff', 'STC', 'Schaff Trend Cycle', 'Un MACD convertido en estocástico, más rápido.', { len: ['Ciclo', 10], f: ['Rápida', 23], s: ['Lenta', 50], k: F('Factor', 0.5, 0.05), src: SRC }, pane((d, p, c) => { const step = (s) => { const h = TA.zip(x => x, s), o = new Array(s.length).fill(null); let q = null, w = 0; for (let i = 0; i < s.length; i++) { if (i < p.len - 1 || h[i - p.len + 1] === null) continue; let a = Infinity, b = -Infinity; for (let j = 0; j < p.len; j++) { a = Math.min(a, h[i - j]); b = Math.max(b, h[i - j]); } w = b > a ? 100 * (h[i] - a) / (b - a) : w; q = q === null ? w : q + p.k * (w - q); o[i] = q; } return o; }; const m = zip((a, b) => a - b, ema(src(d, p), p.f), ema(src(d, p), p.s)), s = step(step(m)); return [L('STC', s, c, 2, { dp: 2, colorAt: (i) => i && s[i] < s[i - 1] ? DN : UP })]; }, [75, 25], { band: [0, 100] }));
  reg('nwe', 'Envolvente de Nadaraya-Watson', 'NW Env', 'Nadaraya-Watson Envelope', 'Curva suave con bandas. Esta versión no se redibuja.', { h: F('Ancho', 8, 0.5), mult: F('Multiplicador', 3), src: SRC }, over((d, p) => { const s = src(d, p), n = Math.min(499, Math.ceil(p.h * 6)), w = Array.from({ length: n }, (_, j) => Math.exp(-(j * j) / (2 * p.h * p.h))), t = w.reduce((a, b) => a + b, 0), m = s.map((_, i) => { if (i < n - 1) return null; let a = 0; for (let j = 0; j < n; j++) a += s[i - j] * w[j]; return a / t; }), e = sma(zip((c, x) => Math.abs(c - x), s, m), 100); return [L('Superior', zip((x, y) => x + p.mult * y, m, e), UP, 1, { fill: { to: 'Inferior', up: FILL } }), L('Centro', m, GRAY), L('Inferior', zip((x, y) => x - p.mult * y, m, e), DN)]; }));
  reg('halft', 'HalfTrend', 'HalfTrend', 'HalfTrend everget', 'Línea de tendencia escalonada. Idea de everget.', { amp: ['Amplitud', 2] }, over((d, p) => { const n = d.c.length, H = highest(d.h, p.amp), Lw = lowest(d.l, p.amp), hm = sma(d.h, p.amp), lm = sma(d.l, p.amp), o = new Array(n).fill(null), g = new Array(n).fill(1); let tr = 0, nx = 0, mxl = d.l[0], mnh = d.h[0], up = 0, dn = 0;
    for (let i = 1; i < n; i++) { if (hm[i] === null) continue; const pt = tr; if (nx === 1) { mxl = Math.max(Lw[i], mxl); if (hm[i] < mxl && d.c[i] < d.l[i - 1]) { tr = 1; nx = 0; mnh = H[i]; } } else { mnh = Math.min(H[i], mnh); if (lm[i] > mnh && d.c[i] > d.h[i - 1]) { tr = 0; nx = 1; mxl = Lw[i]; } } if (tr === 0) { up = pt !== 0 ? dn : up ? Math.max(mxl, up) : mxl; o[i] = up; } else { dn = pt !== 1 ? up : dn ? Math.min(mnh, dn) : mnh; o[i] = dn; } g[i] = tr === 0 ? 1 : -1; } return [L('HalfTrend', o, BLUE, 2, { colorAt: (i) => g[i] > 0 ? BLUE : DN, dir: g })]; }, { extra: (d, p, c, o) => ({ markers: flips(o[0].dir, 'Compra', 'Venta') }) }));
  reg('rfilt', 'Filtro de rango', 'Range Filter', 'Range Filter DonovanWall Buy Sell', 'Ignora los movimientos chicos. Idea de DonovanWall.', { len: ['Período', 100], mult: F('Multiplicador', 3), src: SRC }, over((d, p) => { const r = ema(ema(TA.change(src(d, p)).map(v => v === null ? null : Math.abs(v)), p.len), 2 * p.len - 1), o = new Array(d.c.length).fill(null), g = new Array(d.c.length).fill(null); let q = null, s = 0; src(d, p).forEach((c, i) => { if (r[i] === null) return; const k = r[i] * p.mult, z = q; q = q === null ? c : c > q ? Math.max(q, c - k) : Math.min(q, c + k); if (z !== null && q !== z) s = q > z ? 1 : -1; o[i] = q; g[i] = s || null; }); return [L('Filtro', o, BLUE, 2, { colorAt: (i) => g[i] > 0 ? UP : g[i] < 0 ? DN : GRAY, dir: g })]; }, { extra: (d, p, c, o) => ({ markers: flips(o[0].dir, 'Compra', 'Venta') }) }));
  reg('fvg', 'Huecos de valor (FVG)', 'FVG', 'Fair Value Gap Imbalance Smart Money', 'Zonas de desequilibrio de tres velas sin rellenar.', { min: F('Tamaño mínimo (%)', 0.05, 0.05, 0), n: ['Máximo a mostrar', 20] }, draw((d, p) => { const sh = [], n = d.c.length; for (let i = 2; i < n; i++) { const up = d.l[i] > d.h[i - 2] && d.c[i - 1] > d.h[i - 2], dn = d.h[i] < d.l[i - 2] && d.c[i - 1] < d.l[i - 2]; if (!up && !dn) continue; const a = up ? d.h[i - 2] : d.h[i], b = up ? d.l[i] : d.l[i - 2]; if ((b - a) / a * 100 < p.min) continue; let open = true; for (let j = i + 1; j < n && open; j++) if (up ? d.l[j] <= a : d.h[j] >= b) open = false; if (open) sh.push({ k: 'box', x1: i - 1, x2: n - 1, p1: a, p2: b, fill: up ? 'rgba(8,153,129,.2)' : 'rgba(242,54,69,.2)', ext: true }); } return { shapes: sh.slice(-p.n) }; }));
  reg('struct', 'Estructura de mercado', 'BOS / CHoCH', 'Market Structure BOS CHoCH Smart Money Concepts', 'Marca rupturas de estructura y cambios de carácter.', { n: ['Velas a cada lado del giro', 5] }, draw((d, p) => { const H = TA.pivothigh(d.h, p.n, p.n), Lw = TA.pivotlow(d.l, p.n, p.n), sh = []; let a = null, b = null, dir = 0; for (let i = 0; i < d.c.length; i++) { if (H[i] !== null) a = { i: i - p.n, p: H[i] }; if (Lw[i] !== null) b = { i: i - p.n, p: Lw[i] }; const hit = a && d.c[i] > a.p ? 1 : b && d.c[i] < b.p ? -1 : 0; if (!hit) continue; const q = hit > 0 ? a : b; sh.push({ k: 'seg', x1: q.i, x2: i, p1: q.p, p2: q.p, color: hit > 0 ? UP : DN, dash: dir !== 0 && dir !== hit, label: dir !== 0 && dir !== hit ? 'CHoCH' : 'BOS', mid: true, below: hit < 0 }); dir = hit; if (hit > 0) a = null; else b = null; } return { shapes: sh.slice(-60) }; }));
})();
const paramText = (p, sep = ' ') => Object.values(p).filter(v => typeof v !== 'boolean').join(sep);
  // fuentes que se pueden comparar (mismas fórmulas que Pine)
  const MACDP = { f: ['Rápida', 12], s: ['Lenta', 26], sig: ['Señal', 9], src: SRCP(), tm: MATP('Media del oscilador', 'EMA', ['EMA', 'SMA']), ts: MATP('Media de la señal', 'EMA', ['EMA', 'SMA']) }, BBP = { len: ['Longitud', 20], mult: ['Desv.', 2], src: SRCP(), type: MATP('Media de la base', 'SMA') };
  const SER = {
    price: { l: 'Precio', p: {}, f: (d) => d.c },
    ema: { l: 'EMA', p: { len: ['Longitud', 21], src: SRCP() }, f: (d, p) => TA.ema(TA.source(d, p.src), p.len) },
    sma: { l: 'SMA', p: { len: ['Longitud', 50], src: SRCP() }, f: (d, p) => TA.sma(TA.source(d, p.src), p.len) },
    wma: { l: 'WMA', p: { len: ['Longitud', 20], src: SRCP() }, f: (d, p) => TA.wma(TA.source(d, p.src), p.len) },
    rsi: { l: 'RSI', p: { len: ['Longitud', 14], src: SRCP() }, f: (d, p) => TA.rsi(TA.source(d, p.src), p.len) },
    macd: { l: 'MACD (línea)', p: MACDP, f: (d, p) => TA.macdx(TA.source(d, p.src), p).macd },
    macdsig: { l: 'MACD (señal)', p: MACDP, f: (d, p) => TA.macdx(TA.source(d, p.src), p).signal },
    macdhist: { l: 'MACD (histograma)', p: MACDP, f: (d, p) => TA.macdx(TA.source(d, p.src), p).hist },
    adx: { l: 'ADX', p: { len: ['Longitud DI', 14], sm: ['Suavizado', 14] }, f: (d, p) => TA.dmi(d.h, d.l, d.c, p.len, p.sm).adx },
    dip: { l: '+DI', p: { len: ['Longitud DI', 14], sm: ['Suavizado', 14] }, f: (d, p) => TA.dmi(d.h, d.l, d.c, p.len, p.sm).plus },
    dim: { l: '−DI', p: { len: ['Longitud DI', 14], sm: ['Suavizado', 14] }, f: (d, p) => TA.dmi(d.h, d.l, d.c, p.len, p.sm).minus },
    atr: { l: 'ATR', p: { len: ['Longitud', 14], type: MATP('Suavizado', 'SMMA', ['SMMA', 'SMA', 'EMA', 'WMA']) }, f: (d, p) => TA.atrx(d, p) },
    stk: { l: 'Estocástico %K', p: { k: ['%K', 14], ks: ['Suavizado', 1], d: ['%D', 3] }, f: (d, p) => TA.stoch(d.h, d.l, d.c, p.k, p.ks, p.d).k },
    std: { l: 'Estocástico %D', p: { k: ['%K', 14], ks: ['Suavizado', 1], d: ['%D', 3] }, f: (d, p) => TA.stoch(d.h, d.l, d.c, p.k, p.ks, p.d).d },
    bbu: { l: 'Bollinger superior', p: BBP, f: (d, p) => TA.bbx(TA.source(d, p.src), p, d.v).upper },
    bbm: { l: 'Bollinger base', p: BBP, f: (d, p) => TA.bbx(TA.source(d, p.src), p, d.v).basis },
    bbl: { l: 'Bollinger inferior', p: BBP, f: (d, p) => TA.bbx(TA.source(d, p.src), p, d.v).lower },
    st: { l: 'SuperTrend', p: { factor: ['Factor', 3], len: ['ATR', 10] }, f: (d, p) => TA.supertrend(d.h, d.l, d.c, p.factor, p.len).line },
    vwap: { l: 'VWAP', p: { per: ['Se reinicia cada', 'Día', { opts: Object.keys(PERIODS).slice(3) }], src: SRCP('hlc3') }, f: (d, p) => vwapOf(d, p).vwap },
    vol: { l: 'Volumen', p: {}, f: (d) => d.v },
    obosf: { l: 'OBOS rápida', p: { len: ['Período', 9] }, f: (d, p) => computeBTF(d, { obosLen: p.len }).obos.up },
    obosl: { l: 'OBOS lenta', p: { len: ['Período', 9] }, f: (d, p) => computeBTF(d, { obosLen: p.len }).obos.down },
  };
  // los demás indicadores: cada línea se puede usar en una alerta, salvo las que dependen de cuánta historia hay cargada o de datos externos
  const probe = columns(Array.from({ length: 60 }, (_, i) => ({ t: i * 36e5, o: 100 + i % 7, h: 103 + i % 7, l: 98 + i % 5, c: 101 + i % 6, v: 10 + i % 3, b: 5 })));
  for (const [k, def] of Object.entries(IND)) {
    if (!def.reg || def.cum || def.ext || def.noAlert) continue;
    const outs = def.calc(probe, {}, '#2962ff').map((o, i) => ({ o, i })).filter(x => !x.o.noLegend && !x.o.noAlert);
    outs.forEach(({ o, i }) => { SER[`i:${k}:${i}`] = { l: def.label + (outs.length > 1 ? ': ' + o.title : ''), g: INDINFO[k][0], p: def.params, f: (d, p) => def.calc(d, p, '#2962ff')[i].data }; });
  }
  const serOpts = (sel) => { const opt = ([k, v]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${esc(v.l)}</option>`, E = Object.entries(SER);
    return `<optgroup label="Precio e indicadores">${E.filter(x => !x[1].g).map(opt).join('')}</optgroup>` + GROUPS.map(g => { const R = E.filter(x => x[1].g === g); return R.length ? `<optgroup label="${g}">${R.map(opt).join('')}</optgroup>` : ''; }).join(''); };
  // señales del indicador y de la estrategia (como alertcondition de Pine)
  const SIG = {
    btfBuy: 'Buy del Breakout Trend Follower', btfSell: 'Sell del Breakout Trend Follower',
    divBull: 'Divergencia RSI alcista', divBear: 'Divergencia RSI bajista', hdivBull: 'Divergencia RSI alcista oculta', hdivBear: 'Divergencia RSI bajista oculta',
    movUp: 'Inicio de movimiento alcista', movDn: 'Inicio de movimiento bajista',
    stratLong: 'Entrada en largo de la estrategia', stratShort: 'Entrada en corto de la estrategia',
  };
  const OPS = [['cross', 'Cruza'], ['crossUp', 'Cruza hacia arriba'], ['crossDown', 'Cruza hacia abajo'], ['gt', 'Mayor que'], ['lt', 'Menor que'],
    ['enter', 'Entra en el canal'], ['exit', 'Sale del canal'], ['inside', 'Dentro del canal'], ['outside', 'Fuera del canal'],
    ['movUp', 'Sube'], ['movDown', 'Baja'], ['movUpPct', 'Sube %'], ['movDownPct', 'Baja %']];
  const TRIG = [['once', 'Solo una vez'], ['bar', 'Una vez por barra'], ['close', 'Una vez al cierre de la barra'], ['minute', 'Una vez por minuto']];
  const SOUNDS = [['campana', 'Campana'], ['alarma', 'Alarma'], ['suave', 'Suave'], ['', 'Sin sonido']];
  const isCh = (op) => ['enter', 'exit', 'inside', 'outside'].includes(op), isMov = (op) => op.startsWith('mov');
  // el vigilante del servidor no puede ejecutar código propio ni ver los futuros de Binance (acciones y commodities)
  const conocida = (k) => k.startsWith('sig:') || !!SER[k];
  const enServidor = (a) => !!(a.n && a.n.push) && !a.src.startsWith('usig:') && conocida(a.src) && !(a.rtype === 'series' && !conocida(a.rser)) && !(a.src.startsWith('sig:strat') && a.strat && a.strat.mode === 'code') && !/\.P$|:/.test(a.sym) && TFMS[a.tf] >= 6e4;
  const armada = (a) => a.armed || a.created || 0;     // cambia al crear, editar o reactivar: separa una vuelta de la alerta de la siguiente
  // el mismo aviso lleva la misma etiqueta venga de la app o del servidor, así Android no lo muestra dos veces
  const etiqueta = (a, bt, now) => `a:${a.id}:${a.trig === 'once' ? armada(a) : a.trig === 'minute' ? Math.floor(now / 6e4) : bt}`;
  function drawVal(a, t) {
    const dr = store.get('draw:' + a.sym, []).find(x => x.id === a.draw); if (!dr) return null;
    if (dr.type === 'hline') return dr.pts[0].p;
    if (dr.type === 'trend') { const [p0, p1] = dr.pts; if (p1.t === p0.t) return null; return p0.p + (p1.p - p0.p) * (t - p0.t) / (p1.t - p0.t); }
    return null;
  }
  function ctxFor(bars) { const B = bars.length > 1500 ? bars.slice(-1500) : bars; return { B, d: columns(B), cache: {} }; }
  function series(ctx, key, p) { const k = key + JSON.stringify(p || {}); return ctx.cache[k] || (ctx.cache[k] = SER[key].f(ctx.d, p || {})); }
  function evalAt(a, ctx, i) {
    if (i < 1) return null;
    const { d, B } = ctx;
    if (a.src.startsWith('usig:') && a.user) {
      if (!ctx.user) { try { ctx.user = runUser({ code: a.user.code }, a.user.p, ctx.d).r; } catch { ctx.user = {}; } }
      const arr = (ctx.user.signals || {})[a.user.key];
      return arr && arr[i] ? { v: ctx.d.c[i] } : false;
    }
    if (a.src.startsWith('sig:')) {
      const s = a.src.slice(4);
      if (s.startsWith('strat')) {
        if (!ctx.sig) { try { ctx.sig = a.strat.mode === 'code' ? compileCode(a.strat.code, B) : buildStrategy(B, a.strat.strat); } catch { ctx.sig = null; } }
        if (!ctx.sig) return null;
        try { return s === 'stratLong' ? !!ctx.sig.longEntry(i) : !!ctx.sig.shortEntry(i); } catch { return null; }
      }
      const r = ctx.btf || (ctx.btf = computeBTF(d, a.btf || {}));
      const R = r.p.lbR;
      return ({ btfBuy: r.buyStudy[i], btfSell: r.sellStudy[i], divBull: r.div.bull[i], divBear: r.div.bear[i], hdivBull: r.div.hbull[i], hdivBear: r.div.hbear[i], movUp: r.movUp[i], movDn: r.movDn[i] })[s] ? { v: d.c[i], note: s.includes('div') ? ` (pivot de hace ${R} velas)` : '' } : false;
    }
    const Ls = series(ctx, a.src, a.sp), a1 = Ls[i];
    // en la vela en que se creó o se movió la alerta, el cruce se mide desde el precio de ese momento y no desde la vela anterior
    const a0 = a.src === 'price' && a.rtype !== 'series' && TA.isNum(a.p0) && armada(a) > d.t[i] ? a.p0 : Ls[i - 1];
    if (!TA.isNum(a1) || !TA.isNum(a0)) return null;
    const res = (ok) => ok ? { v: a1 } : false;
    if (isMov(a.op)) {
      const n = Math.max(1, a.bars || 1), ref = Ls[i - n]; if (!TA.isNum(ref)) return null;
      const ch = a1 - ref, pc = (a1 / ref - 1) * 100;
      return res(a.op === 'movUp' ? ch >= a.amt : a.op === 'movDown' ? -ch >= a.amt : a.op === 'movUpPct' ? pc >= a.amt : -pc >= a.amt);
    }
    if (isCh(a.op)) {
      const lo = Math.min(a.lo, a.hi), hi = Math.max(a.lo, a.hi), in1 = a1 >= lo && a1 <= hi, in0 = a0 >= lo && a0 <= hi;
      return res(a.op === 'enter' ? in1 && !in0 : a.op === 'exit' ? !in1 && in0 : a.op === 'inside' ? in1 : !in1);
    }
    let b1, b0;
    if (a.rtype === 'series') { const Rs = series(ctx, a.rser, a.rsp); b1 = Rs[i]; b0 = Rs[i - 1]; }
    else if (a.rtype === 'draw') { b1 = drawVal(a, d.t[i]); b0 = drawVal(a, d.t[i - 1]); }
    else { b1 = b0 = a.rv; }
    if (!TA.isNum(b1) || !TA.isNum(b0)) return null;
    const up = a1 > b1 && a0 <= b0, dn = a1 < b1 && a0 >= b0;
    return res(a.op === 'cross' ? up || dn : a.op === 'crossUp' ? up : a.op === 'crossDown' ? dn : a.op === 'gt' ? a1 > b1 : a1 < b1);
  }
  function summary(a) {
    const sp = (key, p) => SER[key].l + (p && paramText(p) ? `(${paramText(p, ', ')})` : '');
    if (a.src.startsWith('usig:')) return a.user ? `${a.user.name}: ${a.user.key}` : 'Señal de indicador propio';
    if (a.src.startsWith('sig:')) return SIG[a.src.slice(4)];
    const op = OPS.find(o => o[0] === a.op)?.[1].toLowerCase();
    let r;
    if (isMov(a.op)) r = `${n2(a.amt, a.op.endsWith('Pct') ? 2 : PDP)}${a.op.endsWith('Pct') ? '%' : ''} en ${a.bars} vela${a.bars > 1 ? 's' : ''}`;
    else if (isCh(a.op)) r = `${fp(Math.min(a.lo, a.hi))} – ${fp(Math.max(a.lo, a.hi))}`;
    else if (a.rtype === 'series') r = sp(a.rser, a.rsp);
    else if (a.rtype === 'draw') { const dr = store.get('draw:' + a.sym, []).find(x => x.id === a.draw); r = dr ? (dr.type === 'hline' ? `línea horizontal ${fp(dr.pts[0].p)}` : 'línea de tendencia') : 'línea borrada'; }
    else r = a.src === 'price' ? fp(a.rv) : n2(a.rv);
    return `${sp(a.src, a.sp)} ${op} ${r}`;
  }
  function fill(a, msg, bar, v) {
    const dp = bar ? priceFormat(bar.c).precision : 2, f = (x) => x === undefined || x === null ? '' : (+x).toLocaleString('es-AR', { maximumFractionDigits: dp });
    return msg.replace(/{{\s*(\w+)\s*}}/g, (m, k) => ({ ticker: a.sym, exchange: { HL: 'Hyperliquid', BY: 'Bybit', KR: 'Kraken', TD: 'Twelve Data' }[a.sym.split(':')[0]] || 'Binance', interval: tfLbl(a.tf), close: f(bar?.c), open: f(bar?.o), high: f(bar?.h), low: f(bar?.l),
      volume: bar ? (+bar.v).toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '', time: bar ? fdate(bar.t) : '', timenow: fdate(Date.now()), plot: v !== undefined ? f(v) : '', name: a.name || summary(a), condicion: summary(a) })[k.toLowerCase()] ?? m);
  }
  const defMsg = (a) => `${summary(a)}. Precio {{close}}`;
return { configurar, TFMS, tfLbl, abreVela, cierraVela, agrupar, baseDe, priceFormat, ctxFor, evalAt, summary, fill, defMsg, enServidor, armada, etiqueta, isCh, isMov };
}
