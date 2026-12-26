# hodl-cripto-webapp

Mini App de Telegram (Web App) de [@hodl_cripto_bot](https://t.me/hodl_cripto_bot): un **panel de mercado** estático.

- **Precios**: top 20 por capitalización con precio, 24 h, 7 d, sparkline y buscador (busca en el top 50), con el precio y la variación
  en tiempo real (destello verde/rojo breve al subir o bajar). Tocar una moneda abre su ficha.
- **Favoritas**: estrella en cada moneda (lista y ficha) que la fija arriba en Precios, con filtro «Favoritas». Se guardan solo en el `localStorage` del dispositivo (símbolos, sin cantidades: no es una cartera).
- **Ficha de moneda**: precio, 1h/24h/7d/30d/1a, máximo y mínimo históricos (fecha y distancia), capitalización, FDV, volumen, rango 24 h, suministro circulante/total/máximo, categorías, enlaces (web, explorador, X), gráfico de 7 días y botón al gráfico de velas. Una llamada por moneda, solo al abrirla (cache 5 min).
- **Gráfico**: velas + volumen con TradingView Lightweight Charts™ (15m, 1h, 4h, 1d, 1w), cruceta, zoom y vela en curso en tiempo real
  (al volver tras un rato recupera las velas que faltan).
  Indicadores activables (se recuerdan en el dispositivo): SMA 50, SMA 200, EMA 21 y Bollinger (20, 2) sobre el precio, y paneles RSI 14
  (líneas 30/70) y MACD (12, 26, 9, con histograma) que comparten eje de tiempo y zoom. Se calculan en el navegador con las velas cargadas
  (más velas previas de calentamiento, para que las medias largas salgan completas) y la leyenda da sus valores en la cruceta; en vivo
  solo se recalcula la vela en curso.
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
  Con la vista abierta: comisiones, mempool y bloques cada 30 s, halving y época al llegar un bloque nuevo, y cuentas atrás a 1 s del
  halving y del ajuste de dificultad; réplica de respaldo y una API básica alternativa (sin hashrate ni ajuste).
- **Mapa**: mapa de calor (treemap) del top 50, 24 h o 7 d, con los colores y porcentajes en tiempo real.
- **Resumen**: Miedo y codicia (con enlace al histórico), capitalización total y dominancia BTC/ETH, funding de BTC con cuenta atrás al
  próximo cobro (con enlace a Derivados) y próximo evento macro (con enlace al calendario).
- **Más**: comparador, conversor (cripto ↔ USD/EUR y entre criptos, con los precios de la lista ya cargada; coma o punto decimal), favoritas, derivados, miedo y codicia, calendario macro y red de Bitcoin.

Publicada en **https://wallcroft07.github.io/hodl-cripto-webapp/**.

## Probar

Sin build: HTML, CSS y JS planos. `js/app.js` es el núcleo (formato, navegación, precios, gráfico, mapa, resumen,
favoritas, planificador y cabecera «Actualizado hace…») y expone `window.HC`. Debajo: `js/config.js` (`API_BASE`),
`js/data.js` (capa de datos: todas las peticiones REST), `js/sched.js` (planificador) y `js/live.js` (tiempo real); cada sección extra es un módulo `js/<sección>.js` cargado con `defer` que se
registra con `HC.registerView(...)` (`js/coin.js`: ficha, `js/convert.js`: conversor, `js/compare.js`: comparador,
`js/chartind.js`: indicadores del gráfico, `js/derivs.js`: derivados, `js/fng.js`: miedo y codicia histórico, `js/macro.js`: calendario macro con sus datos en `js/data/macro2027.js`,
`js/network.js`: red de Bitcoin y halving). Los cálculos de los indicadores son puros, en `js/indicators.js`; se prueban con
`node tools/test-indicators.mjs` (valores conocidos de SMA, EMA, Bollinger, RSI y MACD, y el recálculo de la vela en curso).
`node tools/test-data.mjs` prueba la capa de datos con `fetch` simulado (backend que responde, backend caído o lento → fuente
pública, cache y caducidad, copia guardada si falla la red, sin peticiones solapadas, pausa ante un 429) y
`node tools/test-sched.mjs` el planificador con reloj simulado.

```sh
npx http-server -p 8080 .      # o: python -m http.server 8080
```

Abrir `http://localhost:8080/`. Fuera de Telegram funciona igual (tema oscuro, español).
Parámetros útiles: `?lang=en`, `?theme=light`, `?live=poll` (prueba del respaldo sin tiempo real), `?api=https://…` (solo en
`localhost`, fuera de Telegram: prueba de un backend; en el sitio publicado se ignora y con él no se guarda nada en el dispositivo), `?view=prices|chart|heatmap|summary|more|coin|compare|convert|derivs|deriv|fng|macro|network|favs`, `?sym=ETH`
(p. ej. `?view=coin&sym=ETH`, `?view=chart&sym=SOL`, `?view=compare&sym=SOL` = SOL frente a BTC, `?view=derivs&sym=ETH` = gráficos
de derivados de ETH). Con `startapp` de Telegram (solo `[A-Za-z0-9_-]`): `coin-ETH`, `chart_SOL`, `compare-SOL`, `deriv-ETH`, `convert`, `fng`, `macro`, `network`.
Dentro de Telegram toma el idioma del usuario (`language_code` en* → inglés), los colores del tema claro y el botón Atrás.

## Datos

Solo APIs públicas, sin clave y con CORS (sin backend ni tokens). Cada dato se guarda en `localStorage` con su propia caducidad.

Si un dato no llega se muestra la última copia guardada (marcada) o un aviso con botón de reintento; el resto sigue funcionando.

### Actualización automática

Todo se actualiza solo, sin recargar, y solo lo que se está viendo:

- **Tiempo real** (`js/live.js`): un único WebSocket público combinado. Precios de la lista, el mapa, la ficha y el conversor
  (solo las monedas visibles, máx. 80 suscripciones) y la vela en curso del gráfico abierto; repintado agrupado (como mucho
  ~3–4 veces por segundo). Reconexión con espera creciente y aleatoria, latido cada 20 s (sin respuesta en 30 s = reconexión),
  cierre al pasar a segundo plano (pestaña oculta o Mini App minimizada) y reapertura con puesta al día al volver. Si el socket
  no conecta (red o bloqueo regional), el mismo dato se pide por REST cada 7 s, sin que cambie nada en pantalla.
- **Refresco por dato** (`HC.schedule` en `js/app.js`, motor en `js/sched.js`): un solo temporizador a 1 Hz que ejecuta cada
  tarea solo con su vista visible, se para en segundo plano, refresca al momento lo caducado al volver o al cambiar de vista,
  nunca solapa dos peticiones del mismo dato y alarga el intervalo ante un 429. Mercados (cap., 7 d, sparkline) 90 s, global
  120 s, miedo y codicia 10 min, funding y derivados 60 s, red de Bitcoin 30 s (dificultad 5 min, hashrate 10 min), ficha 60 s,
  comparador 60 s (sin mover el zoom).
- **Cuentas atrás** locales a 1 s con la vista visible: calendario macro, próximo cobro del funding, halving y ajuste de dificultad.
- Cabecera de cada vista: punto «En vivo» o «Actualizado hace N s» (es/en). El destello de subida/bajada respeta «reducir movimiento».

### Backend (opcional)

`js/data.js` tiene una tabla por dato `{ key, backendPath, publicFetch, ttl }`. Con `API_BASE` vacía (por defecto, en
`js/config.js`) solo se usan las fuentes públicas. Con una URL `https`, cada dato se pide primero a `API_BASE + backendPath`
(rutas `/api/webapp/…`, que deben devolver el mismo JSON normalizado que `publicFetch`) con un plazo corto de 4 s y, si falla
o la respuesta no es válida, se cae a la fuente pública. El origen solo se apunta internamente.

No es asesoramiento financiero.

## Licencias

- Código propio: [MIT](LICENSE).
- `vendor/lightweight-charts/`: TradingView Lightweight Charts™ v5.4.0, Apache-2.0 (ver su `LICENSE` y `NOTICE`).
  Copyright (c) 2025 TradingView, Inc. — https://www.tradingview.com/ (atribución: el logo enlazado de TradingView en el gráfico, obligatorio por la licencia).
