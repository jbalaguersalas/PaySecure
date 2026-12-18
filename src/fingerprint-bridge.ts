// Relays alerts from fingerprint.js (page world) to the extension. It only sends
// the kind of attempt (e.g. "Canvas"), never page data.
(function () {
  "use strict";

  function hash(text: string): number { // same as in fingerprint.js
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

  // One alert per kind and page, so a page cannot flood the extension
  // by firing the event in a loop.
  const sent = new Set<string>();

  document.addEventListener(EVENT_NAME, (event) => {
    const kind = String((event as CustomEvent).detail);
    if (ALLOWED.includes(kind) && !sent.has(kind)) {
      sent.add(kind);
      chrome.runtime.sendMessage({ type: "fingerprintAttempt", kind: kind }).catch(() => {});
    }
  });
})();
