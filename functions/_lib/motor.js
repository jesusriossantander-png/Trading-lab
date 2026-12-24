// Generado por scripts/motor.mjs a partir de index.html. No lo edites a mano.
/* eslint-disable */
// dibujos: (par) => líneas dibujadas en ese par; tz: zona horaria para las fechas; PDP: decimales del precio
export function crearMotor({ dibujos = () => [], tz = 'America/Argentina/Buenos_Aires', decimales = 2 } = {}) {
const store = { get: (k, d) => k.startsWith('draw:') ? dibujos(k.slice(5)) || d : d };
const PDP = decimales;
const TFMS = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '4h': 144e5, '1d': 864e5, '1w': 6048e5 };
const TFS = [['1m', '1m'], ['5m', '5m'], ['15m', '15m'], ['30m', '30m'], ['1h', '1H'], ['4h', '4H'], ['1d', '1D'], ['1w', '1S']];
const tfLbl = (tf) => (TFS.find(x => x[0] === tf) || [])[1] || tf;
const num = (v, a, b) => v === null || v === undefined || !isFinite(v) ? '—' : v.toLocaleString('es-AR', { minimumFractionDigits: a, maximumFractionDigits: b });
const fp = (v, dp = PDP) => num(v, dp, dp), n2 = (v, d = 2) => num(v, d, d);
const fdate = (t) => new Date(t).toLocaleString('es-AR', { timeZone: tz, day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const priceFormat = (p) => ({ precision: p >= 1000 ? 2 : p >= 10 ? 3 : p >= 1 ? 4 : p >= 0.01 ? 5 : 8 });
const columns = (bars) => ({ t: bars.map(b => b.t), o: bars.map(b => b.o), h: bars.map(b => b.h), l: bars.map(b => b.l), c: bars.map(b => b.c), v: bars.map(b => b.v) });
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
      trail: be,
      longEntry: (i) => r.buyStudy[i], shortEntry: shorts ? (i) => r.sellStudy[i] : () => false,
      longExit: s.btfExitSell && !shorts ? (i) => r.sellStudy[i] : null,
      tpPct: s.btfUseTp ? s.btfTpPct : null, slPct: s.btfUseSl ? s.btfSlPct : null,
      longOnly: !shorts, direction: shorts ? 'both' : 'long', warmup: s.btfUseMA ? s.btfMaLen : s.btfPvt * 2 + 1,
    };
  }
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
    stopDist: s.useSl ? (i) => a[i] === null ? null : a[i] * s.slMult : null,
    tpDist: s.useTp ? (i) => a[i] === null ? null : a[i] * s.tpMult : null,
    warmup: Math.max(s.slowLen, s.adxLen * 2, s.rsiLen),
  };
}

  // fuentes que se pueden comparar (mismas fórmulas que Pine)
  const SER = {
    price: { l: 'Precio', p: {}, f: (d) => d.c },
    ema: { l: 'EMA', p: { len: ['Longitud', 21] }, f: (d, p) => TA.ema(d.c, p.len) },
    sma: { l: 'SMA', p: { len: ['Longitud', 50] }, f: (d, p) => TA.sma(d.c, p.len) },
    rsi: { l: 'RSI', p: { len: ['Longitud', 14] }, f: (d, p) => TA.rsi(d.c, p.len) },
    macd: { l: 'MACD (línea)', p: { f: ['Rápida', 12], s: ['Lenta', 26], sig: ['Señal', 9] }, f: (d, p) => TA.macd(d.c, p.f, p.s, p.sig).macd },
    macdsig: { l: 'MACD (señal)', p: { f: ['Rápida', 12], s: ['Lenta', 26], sig: ['Señal', 9] }, f: (d, p) => TA.macd(d.c, p.f, p.s, p.sig).signal },
    macdhist: { l: 'MACD (histograma)', p: { f: ['Rápida', 12], s: ['Lenta', 26], sig: ['Señal', 9] }, f: (d, p) => TA.macd(d.c, p.f, p.s, p.sig).hist },
    adx: { l: 'ADX', p: { len: ['Longitud DI', 14], sm: ['Suavizado', 14] }, f: (d, p) => TA.dmi(d.h, d.l, d.c, p.len, p.sm).adx },
    dip: { l: '+DI', p: { len: ['Longitud DI', 14], sm: ['Suavizado', 14] }, f: (d, p) => TA.dmi(d.h, d.l, d.c, p.len, p.sm).plus },
    dim: { l: '−DI', p: { len: ['Longitud DI', 14], sm: ['Suavizado', 14] }, f: (d, p) => TA.dmi(d.h, d.l, d.c, p.len, p.sm).minus },
    atr: { l: 'ATR', p: { len: ['Longitud', 14] }, f: (d, p) => TA.atr(d.h, d.l, d.c, p.len) },
    stk: { l: 'Estocástico %K', p: { k: ['%K', 14], ks: ['Suavizado', 1], d: ['%D', 3] }, f: (d, p) => TA.stoch(d.h, d.l, d.c, p.k, p.ks, p.d).k },
    std: { l: 'Estocástico %D', p: { k: ['%K', 14], ks: ['Suavizado', 1], d: ['%D', 3] }, f: (d, p) => TA.stoch(d.h, d.l, d.c, p.k, p.ks, p.d).d },
    bbu: { l: 'Bollinger superior', p: { len: ['Longitud', 20], mult: ['Desv.', 2] }, f: (d, p) => TA.bb(d.c, p.len, p.mult).upper },
    bbm: { l: 'Bollinger base', p: { len: ['Longitud', 20], mult: ['Desv.', 2] }, f: (d, p) => TA.bb(d.c, p.len, p.mult).basis },
    bbl: { l: 'Bollinger inferior', p: { len: ['Longitud', 20], mult: ['Desv.', 2] }, f: (d, p) => TA.bb(d.c, p.len, p.mult).lower },
    st: { l: 'SuperTrend', p: { factor: ['Factor', 3], len: ['ATR', 10] }, f: (d, p) => TA.supertrend(d.h, d.l, d.c, p.factor, p.len).line },
    vwap: { l: 'VWAP', p: {}, f: (d) => TA.vwap(d.h, d.l, d.c, d.v, d.t) },
    vol: { l: 'Volumen', p: {}, f: (d) => d.v },
    obosf: { l: 'OBOS rápida', p: { len: ['Período', 9] }, f: (d, p) => computeBTF(d, { obosLen: p.len }).obos.up },
    obosl: { l: 'OBOS lenta', p: { len: ['Período', 9] }, f: (d, p) => computeBTF(d, { obosLen: p.len }).obos.down },
  };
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
  // ("i:" son las fuentes tomadas del catálogo de indicadores, que el servidor no tiene)
  const enServidor = (a) => !!(a.n && a.n.push) && !/^i:/.test(a.src) && !(a.rtype === 'series' && /^i:/.test(a.rser)) && !a.src.startsWith('usig:') && !(a.src.startsWith('sig:strat') && a.strat && a.strat.mode === 'code') && !/\.P$/.test(a.sym);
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
    const Ls = series(ctx, a.src, a.sp), a1 = Ls[i], a0 = Ls[i - 1];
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
    const sp = (key, p) => SER[key].l + (p && Object.keys(p).length ? `(${Object.values(p).join(', ')})` : '');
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
    return msg.replace(/{{\s*(\w+)\s*}}/g, (m, k) => ({ ticker: a.sym, exchange: 'Binance', interval: tfLbl(a.tf), close: f(bar?.c), open: f(bar?.o), high: f(bar?.h), low: f(bar?.l),
      volume: bar ? (+bar.v).toLocaleString('es-AR', { maximumFractionDigits: 2 }) : '', time: bar ? fdate(bar.t) : '', timenow: fdate(Date.now()), plot: v !== undefined ? f(v) : '', name: a.name || summary(a), condicion: summary(a) })[k.toLowerCase()] ?? m);
  }
  const defMsg = (a) => `${summary(a)}. Precio {{close}}`;
return { TFMS, tfLbl, priceFormat, ctxFor, evalAt, summary, fill, defMsg, enServidor, armada, etiqueta, isCh, isMov };
}
