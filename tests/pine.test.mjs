// node --test tests/*.test.mjs
// El intérprete de Pine de index.html: mismas cuentas que las fórmulas de la app y mismas operaciones que el backtest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const def = (n) => new RegExp(`^const ${n} = \\{[\\s\\S]*?\\};`, 'm').exec(html)[0];
const nucleo = html.slice(html.indexOf('const TA = (() => {'), html.indexOf('/* pine:inicio */')), pine = /\/\* pine:inicio \*\/([\s\S]*?)\/\* pine:fin \*\//.exec(html)[1], exportar = html.slice(html.indexOf('function toPine('), html.indexOf('</script>', html.indexOf('function pineBTF(')));
const finExportar = exportar.search(/\n\/\* =====|\nconst |\nlet /);
const { TA, Pine, runBacktest, runLeveraged, buildStrategy, toPine, DEF_STRAT, DEF_CFG } = new Function(`${nucleo}\n${pine}\n${exportar.slice(0, finExportar > 0 ? finExportar : undefined)}\n${def('DEF_STRAT')}\n${def('DEF_CFG')}\nreturn { TA, Pine, runBacktest, runLeveraged, buildStrategy, toPine, DEF_STRAT, DEF_CFG };`)();

// velas inventadas, siempre las mismas
function velas(n, semilla = 7) {
  let r = semilla, p = 100; const az = () => (r = r * 16807 % 2147483647) / 2147483647, B = [];
  for (let i = 0; i < n; i++) { const o = p * (1 + (az() - 0.5) * 0.002), c = o * (1 + (az() - 0.5) * 0.03 + Math.sin(i / 40) * 0.003), h = Math.max(o, c) * (1 + az() * 0.008), l = Math.min(o, c) * (1 - az() * 0.008); B.push({ t: 1735689600000 + i * 36e5, o, h, l, c, v: 10 + az() * 90 }); p = c; }
  return B;
}
const cols = (B) => Object.fromEntries('tohlcv'.split('').map(k => [k, B.map(b => b[k])]));
const B = velas(1500), D = cols(B), ind = (code, p) => Pine.indicador('//@version=5\nindicator("t", overlay=true)\n' + code, p || {}, D);
const cerca = (a, b, que) => { assert.equal(a.length, b.length); a.forEach((v, i) => { const w = b[i]; if (v === null || w === null || w === undefined) assert.equal(v ?? null, w ?? null, `${que}: vela ${i}`); else assert.ok(Math.abs(v - w) <= 1e-7 * Math.max(1, Math.abs(w)), `${que}: vela ${i}: ${v} y ${w}`); }); };

test('las fórmulas ta.* dan lo mismo que las de la app', () => {
  const { o, h, l, c, v, t } = D, dm = TA.dmi(h, l, c, 14, 14), mc = TA.macd(c, 12, 26, 9), bb = TA.bb(c, 20, 2), st = TA.supertrend(h, l, c, 3, 10), hlc3 = TA.source(D, 'hlc3');
  const casos = {
    'ta.sma(close, 20)': TA.sma(c, 20), 'ta.ema(close, 21)': TA.ema(c, 21), 'ta.rma(close, 14)': TA.rma(c, 14), 'ta.wma(close, 9)': TA.wma(c, 9), 'ta.hma(close, 16)': TA.hma(c, 16), 'ta.vwma(close, 20)': TA.vwma(c, v, 20), 'ta.alma(close, 9, 0.85, 6)': TA.alma(c, 9, 0.85, 6), 'ta.swma(close)': TA.swma(c), 'ta.linreg(close, 20, 0)': TA.linreg(c, 20),
    'ta.rsi(close, 14)': TA.rsi(c, 14), 'ta.atr(14)': TA.atr(h, l, c, 14), 'ta.stdev(close, 20)': TA.stdev(c, 20), 'ta.cci(hlc3, 20)': TA.cci(hlc3, 20), 'ta.mfi(hlc3, 14)': TA.mfi(hlc3, v, 14), 'ta.cmo(close, 9)': TA.cmo(c, 9), 'ta.wpr(14)': TA.wpr(h, l, c, 14), 'ta.tsi(close, 13, 25)': TA.tsi(c, 13, 25), 'ta.roc(close, 9)': TA.roc(c, 9), 'ta.mom(close, 10)': TA.mom(c, 10),
    'ta.highest(20)': TA.highest(h, 20), 'ta.lowest(low, 20)': TA.lowest(l, 20), 'ta.pivothigh(5, 3)': TA.pivothigh(h, 5, 3), 'ta.pivotlow(low, 4, 4)': TA.pivotlow(l, 4, 4), 'ta.sar(0.02, 0.02, 0.2)': TA.sar(h, l, 0.02, 0.02, 0.2), 'ta.vwap': TA.vwap(h, l, c, v, t), 'ta.obv': TA.obv(c, v), 'ta.percentrank(close, 30)': TA.percentrank(c, 30), 'ta.correlation(close, volume, 20)': TA.corr(c, v, 20), 'math.sum(volume, 10)': TA.sum(v, 10),
    'ta.sma(ta.stoch(close, high, low, 14), 3)': TA.stoch(h, l, c, 14, 3, 3).k, 'ta.change(close)': TA.change(c), 'close[3]': TA.prev(c, 3), '(high + low)[1] / 2': TA.prev(TA.source(D, 'hl2'), 1),
  };
  for (const k in casos) cerca(ind(`plot(${k})`).r.plots[0].data, casos[k], k);
  const P = ind('[p, m, a] = ta.dmi(14, 14)\n[x, y, z] = ta.macd(close, 12, 26, 9)\n[b, u, w] = ta.bb(close, 20, 2)\n[s, d] = ta.supertrend(3, 10)\nplot(p)\nplot(m)\nplot(a)\nplot(x)\nplot(y)\nplot(z)\nplot(b)\nplot(u)\nplot(w)\nplot(s)\nplot(na(s) ? na : d)').r.plots.map(q => q.data);
  [dm.plus, dm.minus, dm.adx, mc.macd, mc.signal, mc.hist, bb.basis, bb.upper, bb.lower, st.line, st.dir].forEach((w, i) => cerca(P[i], w, 'tupla ' + i));
  assert.ok(o.length);
});

test('las estrategias que exporta la app hacen las mismas operaciones al volver a pegarlas', () => {
  const S = [{}, { entry: 'priceCross', slowLen: 30, useRsi: false, useAdx: false }, { entry: 'macdCross', useTrend: true, useAdx: false }, { entry: 'stFlip', useRsi: false, useAdx: false, useTp: false }, { entry: 'emaCross', fastLen: 5, slowLen: 20, useRsi: false, useAdx: false, exitIn: 'pct', slPc: 1.5, tpPc: 3 }, { entry: 'stFlip', stFactor: 1.5, useRsi: false, useAdx: false, exitIn: 'pct', useSl: false, tpPc: 2 }, { entry: 'emaCross', fastLen: 3, slowLen: 9, useRsi: false, useAdx: false, slMult: 1, tpMult: 1 }];
  let total = 0;
  for (const [k, x] of S.entries()) for (const direction of ['both', 'long', 'short']) for (const sem of [7, 99]) {
    const V = velas(1500, sem), s = { ...DEF_STRAT, ...x }, cfg = { ...DEF_CFG, direction }, a = runBacktest(V, buildStrategy(V, s), cfg), code = toPine(s, cfg, 'BTCUSDT'), sig = Pine.estrategia(code, cols(V)), b = runBacktest(V, sig, cfg), que = `caso ${k} ${direction} ${sem}`;
    assert.deepEqual(b.trades.map(q => [q.entryIdx, q.exitIdx, q.side]), a.trades.map(q => [q.entryIdx, q.exitIdx, q.side]), que); assert.ok(Math.abs(a.stats.net - b.stats.net) < 1e-6 * Math.max(1, Math.abs(a.stats.net)), que); total += a.trades.length;
    assert.deepEqual(sig.operaciones.map(q => [q.entry_bar_index, q.exit_bar_index]), b.trades.map(q => [q.entryIdx, q.exitIdx]), que + ': la posición que ve el código es la del backtest');
  }
  assert.ok(total > 300, `pocas operaciones para comparar: ${total}`);
});

test('el Breakout Trend Follower exportado hace las mismas operaciones', () => {
  for (const x of [{}, { btfUseSl: true, btfSlPct: 2 }, { btfUseBE: true, btfUseSl: true }, { btfShortSell: true, btfUseSl: true, btfSlPct: 3 }, { btfUseTp: false, btfExitSell: true }]) {
    const s = { ...DEF_STRAT, entry: 'btfBuy', ...x }, cfg = { ...DEF_CFG }, a = runBacktest(B, buildStrategy(B, s), cfg), b = runBacktest(B, Pine.estrategia(toPine(s, cfg, 'X'), D), cfg);
    assert.deepEqual(b.trades.map(q => [q.entryIdx, q.exitIdx, q.side]), a.trades.map(q => [q.entryIdx, q.exitIdx, q.side]), JSON.stringify(x));
  }
});

test('la posición simulada coincide con el backtest con salidas parciales, trailing y entradas a un precio', () => {
  const cab = '//@version=5\nstrategy("t", overlay=true)\n', codes = {
    parciales: 'if ta.crossover(ta.ema(close, 5), ta.ema(close, 20))\n    strategy.entry("L", strategy.long)\nif strategy.position_size > 0\n    p = strategy.position_avg_price\n    strategy.exit("A", "L", qty_percent=50, limit=p * 1.02, stop=p * 0.98)\n    strategy.exit("B", "L", qty_percent=50, limit=p * 1.05, stop=p * 0.98)',
    resto: 'if ta.crossover(ta.ema(close, 5), ta.ema(close, 20))\n    strategy.entry("L", strategy.long)\nif strategy.position_size > 0\n    strategy.exit("A", "L", qty_percent=50, limit=strategy.position_avg_price * 1.01)\nif ta.crossunder(ta.ema(close, 5), ta.ema(close, 20))\n    strategy.close("L")',
    trailing: 'if ta.crossover(ta.ema(close, 5), ta.ema(close, 20))\n    strategy.entry("L", strategy.long)\nif ta.crossunder(ta.ema(close, 5), ta.ema(close, 20))\n    strategy.entry("S", strategy.short)\nstrategy.exit("XL", "L", trail_points=100, trail_offset=200, loss=300)\nstrategy.exit("XS", "S", trail_points=100, trail_offset=200, loss=300)',
    canal: 'strategy.entry("L", strategy.long, stop=ta.highest(high, 20) + syminfo.mintick)\nstrategy.entry("S", strategy.short, stop=ta.lowest(low, 20) - syminfo.mintick)',
    ambas: 'strategy.entry("L", strategy.long, limit=ta.lowest(low, 10), when=strategy.position_size == 0)\nstrategy.exit("X", "L", profit=200, loss=150)',
  };
  for (const k in codes) {
    const sig = Pine.estrategia(cab + codes[k], D), r = runBacktest(B, sig, DEF_CFG); assert.ok(r.trades.length > 5, `${k}: ${r.trades.length} operaciones`);
    assert.deepEqual(sig.operaciones.map(q => [q.entry_bar_index, q.exit_bar_index, q.exit_price.toFixed(6)]), r.trades.map(q => [q.entryIdx, q.exitIdx, q.exit.toFixed(6)]), k);
    const g = runLeveraged(B, sig, { startT: 0, tfms: 36e5, nowT: Infinity, capital: 1000, marginMode: 'pct', marginPct: 100, lev: 1, commissionPct: 0.1, direction: 'both', exitOnOpposite: true });
    assert.deepEqual(g.trades.map(q => [q.entryT, q.exitT]), r.trades.map(q => [q.entryTime, q.exitTime]), k + ' en automático');
  }
});

test('variables, funciones, bucles, tipos y métodos', () => {
  const ult = (code, p) => { const d = ind(code, p).r.plots[0].data; return d[d.length - 1]; };
  assert.equal(ult('var n = 0\nn := n + 1\nplot(n)'), 1500);
  assert.equal(ult('var int n = 0\nif close > open\n    n += 1\nelse\n    n += 1\nplot(n[2])'), 1498);
  assert.equal(ult('x = 0.0\nx := nz(x[1]) + 1\nplot(x)'), 1500);
  assert.equal(ult('f(a, b = 2) => a * b\nplot(f(3) + f(1, b = 5))'), 11);
  assert.equal(ult('f(x) =>\n    s = 0.0\n    for i = 0 to 4\n        s += x[i]\n    s / 5\nplot(f(bar_index))'), 1497);
  assert.equal(ult('cuenta(c) =>\n    var k = 0\n    if c\n        k := k + 1\n    k\nplot(cuenta(true) * 10000 + cuenta(bar_index % 2 == 0))'), 15000750);
  assert.equal(ult('m = "b"\nv = switch m\n    "a" => 1\n    "b" => 2\n    => 3\nplot(v)'), 2);
  assert.equal(ult('v = if false\n    1\nelse if true\n    7\nelse\n    9\nplot(v)'), 7);
  assert.equal(ult('a = array.new_float(0)\nfor i = 1 to 5\n    a.push(i)\ns = 0.0\nfor [k, x] in a\n    if x == 4\n        continue\n    s += x * k\nplot(s + a.size() + array.max(a))'), 0 * 1 + 1 * 2 + 2 * 3 + 4 * 5 + 10);
  assert.equal(ult('type Nivel\n    float precio\n    int toques = 3\nmethod suma(Nivel this, int k) => this.toques + k\nvar n = Nivel.new(10.5)\nn.toques := 4\nplot(n.suma(2) + n.precio)'), 16.5);
  assert.equal(ult('i = 0\nwhile i < 10\n    i += 1\n    if i == 6\n        break\nplot(i)'), 6);
  assert.equal(ult('a = 1, b = 2\nplot(a +\n     b\n     + 3)'), 6);
  assert.equal(ult('x = close > 0 ?\n  1 :\n  2\nplot(x)'), 1);
  assert.equal(ult('len = input.int(14, "Largo", minval=1)\nplot(len)', { len: 20 }), 20);
  assert.equal(ult('plot(ta.valuewhen(bar_index == 10, bar_index, 0) + ta.barssince(bar_index == 1490))'), 19);
  assert.equal(ult('plot(str.length(str.tostring(1.23456, "#.##")) + str.tonumber("5"))'), 9);
  assert.equal(ind('plot(1)\nplot(na, "vacía")').r.plots.length, 2);
});

test('código viejo (v2, v3 y v4)', () => {
  const v = (code) => { const { r } = Pine.indicador(code, {}, D), d = r.plots[0].data; return d[d.length - 1]; }, rsi = TA.rsi(D.c, 14).pop();
  assert.ok(Math.abs(v('//@version=4\nstudy("RSI viejo")\nlen = input(14, title="Largo", type=input.integer, minval=1)\nrsi = rsi(close, len)\nplot(rsi, color=color.red, transp=20)\nh = hline(70)\nl = hline(30)\nfill(h, l, color=color.purple, transp=90)') - rsi) < 1e-9);
  assert.equal(v('//@version=2\nstudy("x")\ns = nz(s[1]) + 1\nplot(s, color=red, style=line)'), 1500);
  assert.equal(v('//@version=3\nstudy("x")\ns = 0.0\ns := nz(s[1]) + iff(close > 0, 2, 0)\nplot(s, color=s > 1 ? lime : red, style=histogram)'), 3000);
});

test('temporalidad mayor: sólo velas cerradas, salvo con lookahead_on', () => {
  const dia = (i) => Math.floor(D.t[i] / 864e5), cierre = (i) => { let k = i; while (k >= 0 && (k === D.c.length - 1 || dia(k) === dia(k + 1))) k--; return k; };
  const d = ind('plot(request.security(syminfo.tickerid, "D", close))').r.plots[0].data; for (const i of [40, 47, 48, 500, 1499]) { const k = cierre(i); assert.equal(d[i], k < 0 ? null : D.c[k], `vela ${i}`); }
  const e = ind('f(tf) => request.security(syminfo.tickerid, tf, ta.sma(close, 3)[1], lookahead=barmerge.lookahead_on)\nplot(f("D"))\nplot(f("240"))').r; assert.equal(e.plots.length, 2); assert.deepEqual(e.notas, []);
  const c = []; for (let i = 0; i < D.c.length; i++) if (cierre(i) === i) c.push(D.c[i]); const hoy = dia(1000) - dia(0); assert.ok(Math.abs(e.plots[0].data[1000] - (c[hoy - 1] + c[hoy - 2] + c[hoy - 3]) / 3) < 1e-9);
  assert.equal(ind('plot(request.security(syminfo.tickerid, "D", close, lookahead=barmerge.lookahead_on))').r.notas.length, 1);
});

test('dibujos, marcas y avisos llegan al gráfico', () => {
  const { r } = ind('a = plot(ta.sma(close, 5), "Media")\nb = plot(ta.sma(close, 9), "Media")\nfill(a, b, color = close > open ? color.new(color.green, 80) : color.new(color.red, 80))\nup = ta.crossover(close, ta.sma(close, 9))\nplotshape(up, "Compra", shape.labelup, location.belowbar, color.green, text="Compra")\nalertcondition(up, "Cruce")\nbgcolor(up ? color.new(color.blue, 90) : na)\nbarcolor(up ? color.yellow : na)\nif barstate.islast\n    line.new(bar_index - 10, low, bar_index, high, color=color.red, extend=extend.right)\n    label.new(bar_index, high, "Hola")\n    box.new(bar_index - 5, high, bar_index, low, bgcolor=color.new(color.blue, 80))\n    t = table.new(position.top_right, 2, 1)\n    table.cell(t, 0, 0, "RSI")\n    table.cell(t, 1, 0, "50")');
  assert.deepEqual(r.plots.map(p => p.title), ['Media', 'Media 2']); assert.equal(r.plots[0].fill.to, 'Media 2'); assert.ok(r.markers.length && r.markers.every(m => m.position === 'below' && m.shape === 'arrowUp')); assert.equal(r.signals.Cruce.filter(Boolean).length, r.markers.length);
  assert.deepEqual(r.shapes.map(s => s.k).sort(), ['box', 'seg', 'txt']); assert.deepEqual(r.table, [['RSI', '50']]); assert.ok(r.bg.c.some(Boolean) && r.barColors.some(Boolean));
});

test('los errores dicen el renglón y qué pasa', () => {
  const err = (code, line, re) => { try { ind(code); } catch (e) { assert.equal(e.line, line + 2, `${code}: ${e.message}`); assert.match(e.message, re); return; } assert.fail('tenía que fallar: ' + code); };
  err('x = 1\nplot(y)', 2, /No conozco "y"/); err('plot(ta.inventada(close, 3))', 1, /todavía no tiene la función "ta.inventada"/); err('plot(close', 1, /Falta "\)"/); err('x := 2', 1, /todavía no existe/); err('plot(request.security("ETHUSDT", "D", close))', 1, /otro símbolo/); err('a = array.new_float(0)\nplot(a.get(3))', 2, /0 valores/); err('import TradingView/ta/7 as t', 1, /biblioteca/); err('i = 0\nwhile true\n    i += 1\nplot(i)', 3, /Tarda demasiado/); err('plot(close[-1])', 1, /futuro/);
  assert.throws(() => Pine.indicador('//@version=5\nplot(close)', {}, D), /indicator/); assert.throws(() => Pine.indicador('//@version=5\nstrategy("x")', {}, D), /estrategia, no un indicador/);
});

test('un código pegado no puede salirse de Pine', () => {
  for (const c of ['x = window', 'x = close.constructor', 'x = fetch("a")', 'x = globalThis', 'x = "a".constructor("b")', 'x = R', 'x = F', 'x = this', 'a = array.new_float(0)\nx = a.constructor("return 1")', 'type T\n    int a\nt = T.new(1)\nx = t.constructor', 'type T\n    int a\nt = T.new(1)\nx = t.__proto__', 'm = map.new<string, int>()\nx = m.constructor']) assert.throws(() => ind(c + '\nplot(1)'), Pine.PineError, c);
  assert.equal(ind('s = "\\"); throw 1; (\\u2028`${1}"\nplot(1)').r.plots[0].data[0], 1);
});

test('los ajustes de una estrategia se cambian en el propio código', () => {
  const code = '//@version=5\nstrategy("Mía", initial_capital=5000, default_qty_type=strategy.percent_of_equity, default_qty_value=25, commission_value=0.05)\nlen = input.int(14, "Largo"), m = input.float(1.5, title="Mult")\nusar = input.bool(true, "Usar")\nfu = input.source(close, "Fuente")\nmodo = input.string("A", "Modo", options=["A", "B"])\nif ta.crossover(fu, ta.sma(fu, len)) and usar\n    strategy.entry("L", strategy.long)';
  assert.deepEqual(Pine.ajustes(code).map(x => [x.key, x.label, x.cur]), [['len', 'Largo', 14], ['m', 'Mult', 1.5], ['usar', 'Usar', true], ['fu', 'Fuente', 'close'], ['modo', 'Modo', 'A']]);
  const n = Pine.cambiar(code, { len: 200, m: 2.25, usar: false, fu: 'hl2', modo: 'B' }); assert.match(n, /input\.int\(200, "Largo"\), m = input\.float\(2\.25, title/); assert.deepEqual(Pine.ajustes(n).map(x => x.cur), [200, 2.25, false, 'hl2', 'B']);
  assert.deepEqual(Pine.capital(code), { capital: 5000, sizePct: 25, commissionPct: 0.05 }); assert.deepEqual(Pine.info(code), { tipo: 'strat', nombre: 'Mía', ver: 5 });
});
