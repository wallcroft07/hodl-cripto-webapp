/* Indicadores técnicos (cálculo puro, sin DOM). Cada función devuelve un array del mismo largo que la
 * entrada con null donde aún no hay datos suficientes (calentamiento). En el navegador: window.HCInd;
 * en Node: module.exports (lo usa tools/test-indicators.mjs). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HCInd = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function nulls(n) { var a = new Array(n); for (var i = 0; i < n; i++) a[i] = null; return a; }

  // Media simple de n periodos
  function sma(v, n) {
    var out = nulls(v.length), s = 0;
    for (var i = 0; i < v.length; i++) {
      s += v[i];
      if (i >= n) s -= v[i - n];
      if (i >= n - 1) out[i] = s / n;
    }
    return out;
  }

  // Media exponencial (α = 2/(n+1)) sembrada con la media simple de los n primeros valores.
  // Admite nulls al principio (p. ej. la línea MACD): empieza en el primer valor válido.
  function ema(v, n) {
    var out = nulls(v.length), k = 2 / (n + 1), start = 0;
    while (start < v.length && v[start] == null) start++;
    if (v.length - start < n) return out;
    var s = 0;
    for (var i = start; i < start + n; i++) s += v[i];
    var prev = s / n;
    out[start + n - 1] = prev;
    for (var j = start + n; j < v.length; j++) { prev = v[j] * k + prev * (1 - k); out[j] = prev; }
    return out;
  }

  // Bandas de Bollinger: media simple ± mult × desviación típica poblacional (como TradingView)
  function bollinger(v, n, mult) {
    var mid = sma(v, n), up = nulls(v.length), lo = nulls(v.length);
    for (var i = n - 1; i < v.length; i++) {
      var m = mid[i], ss = 0;
      for (var j = i - n + 1; j <= i; j++) ss += (v[j] - m) * (v[j] - m);
      var sd = Math.sqrt(ss / n);
      up[i] = m + mult * sd; lo[i] = m - mult * sd;
    }
    return { mid: mid, up: up, lo: lo };
  }

  // RSI de Wilder: medias de subidas y bajadas con suavizado 1/n, sembradas con la media simple
  function rsi(v, n) {
    var out = nulls(v.length);
    if (v.length <= n) return out;
    var g = 0, l = 0;
    for (var i = 1; i <= n; i++) { var d = v[i] - v[i - 1]; if (d > 0) g += d; else l -= d; }
    g /= n; l /= n;
    function val() { return l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l); }
    out[n] = val();
    for (var j = n + 1; j < v.length; j++) {
      var dd = v[j] - v[j - 1];
      g = (g * (n - 1) + (dd > 0 ? dd : 0)) / n;
      l = (l * (n - 1) + (dd < 0 ? -dd : 0)) / n;
      out[j] = val();
    }
    return out;
  }

  // MACD: EMA rápida − EMA lenta, señal = EMA de la línea, histograma = línea − señal
  function macd(v, fast, slow, signal) {
    var ef = ema(v, fast), es = ema(v, slow), line = nulls(v.length);
    for (var i = 0; i < v.length; i++) if (ef[i] != null && es[i] != null) line[i] = ef[i] - es[i];
    var sig = ema(line, signal), hist = nulls(v.length);
    for (var j = 0; j < v.length; j++) if (line[j] != null && sig[j] != null) hist[j] = line[j] - sig[j];
    return { macd: line, signal: sig, hist: hist };
  }

  // Mayor caída del periodo (de un máximo a un mínimo posterior), en % negativo o 0
  function maxDrawdown(v) {
    var peak = -Infinity, dd = 0;
    for (var i = 0; i < v.length; i++) {
      if (v[i] > peak) peak = v[i];
      if (peak > 0) { var x = (v[i] / peak - 1) * 100; if (x < dd) dd = x; }
    }
    return dd;
  }

  // RSI con las medias de subidas/bajadas por índice (para recalcular solo la última vela)
  function rsiState(v, n) {
    var out = nulls(v.length), G = nulls(v.length), L = nulls(v.length);
    if (v.length <= n) return { out: out, g: G, l: L };
    var g = 0, l = 0;
    for (var i = 1; i <= n; i++) { var d = v[i] - v[i - 1]; if (d > 0) g += d; else l -= d; }
    g /= n; l /= n;
    G[n] = g; L[n] = l; out[n] = rsiVal(g, l);
    for (var j = n + 1; j < v.length; j++) {
      var dd = v[j] - v[j - 1];
      g = (g * (n - 1) + (dd > 0 ? dd : 0)) / n;
      l = (l * (n - 1) + (dd < 0 ? -dd : 0)) / n;
      G[j] = g; L[j] = l; out[j] = rsiVal(g, l);
    }
    return { out: out, g: G, l: L };
  }
  function rsiVal(g, l) { return l === 0 ? (g === 0 ? 50 : 100) : 100 - 100 / (1 + g / l); }

  // Juego completo del gráfico: SMA 50/200, EMA 21, Bollinger (20, 2), RSI 14 y MACD (12, 26, 9), con el estado
  // intermedio (_e12, _e26, _rg, _rl) que necesita suiteLast
  function suite(c) {
    var bb = bollinger(c, 20, 2), r = rsiState(c, 14);
    var ef = ema(c, 12), es = ema(c, 26), line = nulls(c.length);
    for (var i = 0; i < c.length; i++) if (ef[i] != null && es[i] != null) line[i] = ef[i] - es[i];
    var sig = ema(line, 9), hist = nulls(c.length);
    for (var j = 0; j < c.length; j++) if (line[j] != null && sig[j] != null) hist[j] = line[j] - sig[j];
    return { sma50: sma(c, 50), sma200: sma(c, 200), ema21: ema(c, 21), bbUp: bb.up, bbMid: bb.mid, bbLo: bb.lo,
      rsi: r.out, macd: line, signal: sig, hist: hist, _e12: ef, _e26: es, _rg: r.g, _rl: r.l };
  }
  // En vivo: solo cambia el cierre de la ÚLTIMA vela (mismo número de velas). Recalcula ese índice con el estado del
  // anterior (O(periodo), no O(velas)); si falta estado (calentamiento), cálculo completo.
  function suiteLast(s, c) {
    var i = c.length - 1;
    if (i < 1 || !s || !s.sma50 || s.sma50.length !== c.length) return suite(c);
    function full() { var f = suite(c); Object.keys(f).forEach(function (k) { s[k] = f[k]; }); return s; }
    function smaAt(n) { if (i < n - 1) return null; var t = 0; for (var k = i - n + 1; k <= i; k++) t += c[k]; return t / n; }
    function step(prev, x, n) { var a = 2 / (n + 1); return x * a + prev * (1 - a); }
    var need = [s.ema21, s._e12, s._e26, s._rg, s._rl, s.signal];
    for (var q = 0; q < need.length; q++) if (need[q][i] != null && need[q][i - 1] == null) return full();
    s.sma50[i] = smaAt(50); s.sma200[i] = smaAt(200);
    if (s.ema21[i - 1] != null) s.ema21[i] = step(s.ema21[i - 1], c[i], 21);
    var m = smaAt(20);
    if (m != null) {
      var ss = 0;
      for (var k = i - 19; k <= i; k++) ss += (c[k] - m) * (c[k] - m);
      var sd = Math.sqrt(ss / 20);
      s.bbMid[i] = m; s.bbUp[i] = m + 2 * sd; s.bbLo[i] = m - 2 * sd;
    }
    if (s._rg[i - 1] != null) {
      var d = c[i] - c[i - 1];
      var g = (s._rg[i - 1] * 13 + (d > 0 ? d : 0)) / 14, l = (s._rl[i - 1] * 13 + (d < 0 ? -d : 0)) / 14;
      s._rg[i] = g; s._rl[i] = l; s.rsi[i] = rsiVal(g, l);
    }
    if (s._e12[i - 1] != null) s._e12[i] = step(s._e12[i - 1], c[i], 12);
    if (s._e26[i - 1] != null) s._e26[i] = step(s._e26[i - 1], c[i], 26);
    if (s._e12[i] != null && s._e26[i] != null) {
      s.macd[i] = s._e12[i] - s._e26[i];
      if (s.signal[i - 1] != null) { s.signal[i] = step(s.signal[i - 1], s.macd[i], 9); s.hist[i] = s.macd[i] - s.signal[i]; }
    }
    return s;
  }

  return { sma: sma, ema: ema, bollinger: bollinger, rsi: rsi, macd: macd, maxDrawdown: maxDrawdown, suite: suite, suiteLast: suiteLast };
});
