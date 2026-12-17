// =============================================================
// PaySecure v10 - validation.js
// Validación del nombre de sitio que llega desde el panel.
// Lo carga background.js (ver importScripts y el manifest de Firefox).
// =============================================================

// Un nombre de sitio válido: etiquetas de letras, números y guiones separadas
// por puntos. Cada etiqueta de 1 a 63 caracteres, sin empezar ni acabar en
// guion, y el total de hasta 253. Rechaza "a..b", "-x", "x-.com" o "a.com/".
const HOSTNAME_REGEX = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i;

function isValidHostname(hostname) {
  return typeof hostname === "string" && hostname.length <= 253 && HOSTNAME_REGEX.test(hostname);
}

// Exportar al global (para background.js y para los tests)
if (typeof self !== "undefined") {
  self.isValidHostname = isValidHostname;
}
