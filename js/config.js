/* Configuración de despliegue. API_BASE vacía = solo fuentes públicas (comportamiento por defecto).
 * Con una URL https (sin barra final), js/data.js pide primero API_BASE + ruta de cada dato con un plazo corto
 * y, si falla, cae a la fuente pública. Para pruebas en local (localhost, fuera de Telegram): ?api=https://… en la URL
 * (en el sitio publicado se ignora). */
window.HC_CONFIG = {
  API_BASE: ''
};
