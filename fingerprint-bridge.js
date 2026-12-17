// =============================================================
// PaySecure v9 - fingerprint-bridge.js
// Puente entre fingerprint.js (dentro de la web) y la extensión.
// Cuando la web intenta leer tu huella, fingerprint.js lanza un aviso
// y este archivo se lo pasa a PaySecure para mostrarlo en el panel.
// Solo envía el TIPO de intento (ej. "Canvas"), nunca datos de la web.
// =============================================================
(function () {
  "use strict";

  function hash(text) { // Mismo cálculo que fingerprint.js
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  const DAY = new Date().toISOString().slice(0, 10);
  const EVENT_NAME = "ps-" + hash("PaySecure-event|" + DAY).toString(36);
  const ALLOWED = ["Canvas", "WebGL", "Audio", "Procesador", "Memoria", "Idioma", "Pantalla", "Agente de usuario"];

  // Un aviso por tipo y página: la web no puede inundar a la extensión
  // lanzando el evento en bucle.
  const sent = new Set();

  document.addEventListener(EVENT_NAME, (event) => {
    const kind = String(event.detail);
    if (ALLOWED.includes(kind) && !sent.has(kind)) {
      sent.add(kind);
      chrome.runtime.sendMessage({ type: "fingerprintAttempt", kind: kind }).catch(() => {});
    }
  });
})();
