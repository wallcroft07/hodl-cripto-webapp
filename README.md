# hodl-cripto-webapp

Mini App de Telegram (Web App) de [@hodl_cripto_bot](https://t.me/hodl_cripto_bot): un **panel de mercado** estático.

- **Precios**: top 20 por capitalización con precio, 24 h, 7 d, sparkline y buscador (busca en el top 50). Tocar una moneda abre su gráfico.
- **Gráfico**: velas + volumen con TradingView Lightweight Charts™ (15m, 1h, 4h, 1d, 1w), cruceta, zoom y vela en curso actualizada cada 15 s.
- **Mapa**: mapa de calor (treemap) del top 50, 24 h o 7 d.
- **Resumen**: Miedo y codicia, capitalización total y dominancia BTC/ETH, funding de BTC.

Publicada en **https://wallcroft07.github.io/hodl-cripto-webapp/**.

## Probar

Sin build: HTML, CSS y JS planos.

```sh
npx http-server -p 8080 .      # o: python -m http.server 8080
```

Abrir `http://localhost:8080/`. Fuera de Telegram funciona igual (tema oscuro, español).
Parámetros útiles: `?lang=en`, `?theme=light`, `?view=chart|heatmap|summary`, `?sym=ETH`.
Dentro de Telegram toma el idioma del usuario (`language_code` en* → inglés), los colores del tema claro y el botón Atrás.

## Datos

Solo APIs públicas, sin clave y con CORS (sin backend ni tokens). Los precios se guardan en `localStorage` (cache 120 s).

Si un dato no llega se muestra la última copia guardada (marcada) o un aviso con botón de reintento; el resto sigue funcionando.

No es asesoramiento financiero.

## Licencias

- Código propio: [MIT](LICENSE).
- `vendor/lightweight-charts/`: TradingView Lightweight Charts™ v5.4.0, Apache-2.0 (ver su `LICENSE` y `NOTICE`).
  Copyright (c) 2025 TradingView, Inc. — https://www.tradingview.com/ (atribución: el logo enlazado de TradingView en el gráfico, obligatorio por la licencia).
