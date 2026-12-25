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

  return { sma: sma, ema: ema, bollinger: bollinger, rsi: rsi, macd: macd, maxDrawdown: maxDrawdown };
});
