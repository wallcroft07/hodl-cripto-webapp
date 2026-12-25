# hodl-cripto-webapp

Mini App de Telegram (Web App) de [@hodl_cripto_bot](https://t.me/hodl_cripto_bot): un **panel de mercado** estático.

- **Precios**: top 20 por capitalización con precio, 24 h, 7 d, sparkline y buscador (busca en el top 50). Tocar una moneda abre su ficha.
- **Favoritas**: estrella en cada moneda (lista y ficha) que la fija arriba en Precios, con filtro «Favoritas». Se guardan solo en el `localStorage` del dispositivo (símbolos, sin cantidades: no es una cartera).
- **Ficha de moneda**: precio, 1h/24h/7d/30d/1a, máximo y mínimo históricos (fecha y distancia), capitalización, FDV, volumen, rango 24 h, suministro circulante/total/máximo, categorías, enlaces (web, explorador, X), gráfico de 7 días y botón al gráfico de velas. Una llamada por moneda, solo al abrirla (cache 5 min).
- **Gráfico**: velas + volumen con TradingView Lightweight Charts™ (15m, 1h, 4h, 1d, 1w), cruceta, zoom y vela en curso actualizada cada 15 s.
  Indicadores activables (se recuerdan en el dispositivo): SMA 50, SMA 200, EMA 21 y Bollinger (20, 2) sobre el precio, y paneles RSI 14
  (líneas 30/70) y MACD (12, 26, 9, con histograma) que comparten eje de tiempo y zoom. Se calculan en el navegador con las velas cargadas
  (más velas previas de calentamiento, para que las medias largas salgan completas) y la leyenda da sus valores en la cruceta.
- **Comparador**: de 2 a 5 monedas en base 100 (7d con velas de 4 h; 30d, 90d y 1a diarias), con buscador, leyenda de mejor a peor
  con la variación y la mayor caída del periodo. Desde Más o el botón «Comparar» de la ficha.
- **Derivados**: tabla de los perpetuos USDT de 15 monedas principales con funding (tipo del próximo cobro y anualizado
  según su intervalo), interés abierto en USD y su variación en 24 h, y ratio largos/cortos de cuentas; ordenable por
  columna (se recuerda). Tocar una moneda abre sus gráficos de 30 días en paneles con el mismo eje de tiempo: funding de
  cada cobro, interés abierto (diario o 4 h) y largos/cortos. Peticiones por moneda en lotes de 5, cache 3–5 min, con
  una fuente alternativa si la principal no responde (bloqueo regional).
- **Miedo y codicia histórico**: gráfico de 1 año o 90 días con las cinco zonas coloreadas (toca o arrastra para ver
  cada día; flechas con teclado), valor de hoy, media de 30 días, media, máximo y mínimo del periodo, hace 1 año y días
  en cada zona. Una llamada, cache 1 h. Enlazado desde la tarjeta de Resumen.
- **Calendario macro**: próximos eventos de EE. UU. de 2027 (decisiones de tipos del FOMC, marcando las que llevan
  proyecciones económicas; IPC, empleo, PCE y PIB) con fecha y hora en la zona del dispositivo y cuenta atrás, agrupados por
  semanas, «hoy»/«mañana», filtro por tipo (se recuerda) y eventos pasados atenuados y plegados. Datos estáticos con las
  fechas oficiales publicadas (`js/data/macro2027.js`), sin red. Tarjeta «Próximo evento macro» en Resumen.
- **Red de Bitcoin**: altura, bloques que faltan para el halving de 2028 (bloque 1.050.000) con fecha estimada según el
  ritmo real de los últimos 2016 bloques (o 10 min), progreso de la época, comisiones rápida/media/lenta en sat/vB con el
  coste aproximado en USD de una transacción de 140 vB, mempool, últimos bloques, hashrate y próximo ajuste de dificultad.
  Se actualiza sola cada minuto con la vista abierta; réplica de respaldo y una API básica alternativa (sin hashrate ni ajuste).
- **Mapa**: mapa de calor (treemap) del top 50, 24 h o 7 d.
- **Resumen**: Miedo y codicia (con enlace al histórico), capitalización total y dominancia BTC/ETH, funding de BTC (con enlace a Derivados) y próximo evento macro (con enlace al calendario).
- **Más**: comparador, conversor (cripto ↔ USD/EUR y entre criptos, con los precios de la lista ya cargada; coma o punto decimal), favoritas, derivados, miedo y codicia, calendario macro y red de Bitcoin.

Publicada en **https://wallcroft07.github.io/hodl-cripto-webapp/**.

## Probar

Sin build: HTML, CSS y JS planos. `js/app.js` es el núcleo (formato, red, cache, navegación, precios, gráfico, mapa,
resumen y favoritas) y expone `window.HC`; cada sección extra es un módulo `js/<sección>.js` cargado con `defer` que se
registra con `HC.registerView(...)` (`js/coin.js`: ficha, `js/convert.js`: conversor, `js/compare.js`: comparador,
`js/chartind.js`: indicadores del gráfico, `js/derivs.js`: derivados, `js/fng.js`: miedo y codicia histórico, `js/macro.js`: calendario macro con sus datos en `js/data/macro2027.js`,
`js/network.js`: red de Bitcoin y halving). Los cálculos de los indicadores son puros, en `js/indicators.js`; se prueban con
`node tools/test-indicators.mjs` (valores conocidos de SMA, EMA, Bollinger, RSI y MACD).

```sh
npx http-server -p 8080 .      # o: python -m http.server 8080
```

Abrir `http://localhost:8080/`. Fuera de Telegram funciona igual (tema oscuro, español).
Parámetros útiles: `?lang=en`, `?theme=light`, `?view=prices|chart|heatmap|summary|more|coin|compare|convert|derivs|deriv|fng|macro|network|favs`, `?sym=ETH`
(p. ej. `?view=coin&sym=ETH`, `?view=chart&sym=SOL`, `?view=compare&sym=SOL` = SOL frente a BTC, `?view=derivs&sym=ETH` = gráficos
de derivados de ETH). Con `startapp` de Telegram (solo `[A-Za-z0-9_-]`): `coin-ETH`, `chart_SOL`, `compare-SOL`, `deriv-ETH`, `convert`, `fng`, `macro`, `network`.
Dentro de Telegram toma el idioma del usuario (`language_code` en* → inglés), los colores del tema claro y el botón Atrás.

## Datos

Solo APIs públicas, sin clave y con CORS (sin backend ni tokens). Los precios se guardan en `localStorage` (cache 120 s).

Si un dato no llega se muestra la última copia guardada (marcada) o un aviso con botón de reintento; el resto sigue funcionando.

No es asesoramiento financiero.

## Licencias

- Código propio: [MIT](LICENSE).
- `vendor/lightweight-charts/`: TradingView Lightweight Charts™ v5.4.0, Apache-2.0 (ver su `LICENSE` y `NOTICE`).
  Copyright (c) 2025 TradingView, Inc. — https://www.tradingview.com/ (atribución: el logo enlazado de TradingView en el gráfico, obligatorio por la licencia).
