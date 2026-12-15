// =============================================================
// PaySecure v10 - permissions.js
// Gestión del permiso opcional <all_urls>, compartida por el panel
// (popup.js) y la página de bienvenida (welcome.js).
//
// Dos funciones lo necesitan: la protección de huella digital y la
// limpieza automática de cookies. Comparten UN solo permiso:
//   - Se pide la primera vez que el usuario activa cualquiera de ellas.
//   - Se devuelve cuando el usuario desactiva las dos.
//
// IMPORTANTE (regla de Chrome): chrome.permissions.request() solo
// funciona si se llama justo después de un clic, SIN "await" antes.
// Por eso requestFeature() no espera a nada antes de pedirlo.
// =============================================================

const SITE_ACCESS = { origins: ["<all_urls>"] };
const PERMISSION_FEATURES = ["fingerprint", "autoClean"];

// ¿Tiene ya la extensión el permiso?
function hasSiteAccess() {
  return chrome.permissions.contains(SITE_ACCESS).catch(() => false);
}

// Cambia un ajuste a través de background.js (que aplica los cambios).
async function setFeature(feature, value) {
  const response = await chrome.runtime.sendMessage({ type: "setSetting", key: feature, value: value });
  if (!response || !response.ok) {
    throw new Error(response ? response.error : "Sin respuesta");
  }
  return response;
}

// Activa una función que necesita el permiso. Llamar DIRECTAMENTE desde
// el clic del usuario (por ejemplo, el botón "Continuar" del aviso).
// Devuelve una promesa con true (activada) o false (cancelada).
function requestFeature(feature) {
  if (!PERMISSION_FEATURES.includes(feature)) {
    return Promise.resolve(false);
  }

  // Dejamos anotado qué función quería activar el usuario. Si Chrome
  // cierra el panel al mostrar su aviso (pasa en Windows), background.js
  // la activará igualmente cuando se conceda el permiso.
  // Se guarda con la hora: background.js ignora anotaciones viejas.
  chrome.storage.session.set({ pendingFeature: { feature: feature, at: Date.now() } }).catch(() => {});

  return chrome.permissions.request(SITE_ACCESS)
    .then(async (granted) => {
      if (granted) {
        await setFeature(feature, true);
      }
      await chrome.storage.session.remove("pendingFeature");
      return granted;
    })
    .catch(async () => {
      // Cancelado o fallo de Chrome: lo tratamos como "no".
      await chrome.storage.session.remove("pendingFeature").catch(() => {});
      return false;
    });
}

// Desactiva una función. Si ya no queda ninguna que necesite el permiso,
// se lo devolvemos a Chrome (menos permisos = más confianza).
async function disableFeature(feature) {
  const response = await setFeature(feature, false);
  const state = response.state;
  if (!state.autoClean && !state.fingerprint) {
    await chrome.permissions.remove(SITE_ACCESS).catch(() => {});
  }
  return response;
}

// Avisa cuando el permiso cambia por cualquier motivo (incluido que el
// usuario lo retire desde chrome://extensions). Útil para refrescar la UI.
function onSiteAccessChange(callback) {
  chrome.permissions.onAdded.addListener(() => callback());
  chrome.permissions.onRemoved.addListener(() => callback());
}

// Números con punto de miles siempre ("6.500"; en español Chrome no lo
// pone en números de 4 cifras si no se le pide).
function formatNumber(value) {
  return new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format(value);
}

// Exportar funciones globalmente para importScripts() en popup.js y welcome.js
(function() {
  if (typeof self !== "undefined") {
    self.hasSiteAccess = hasSiteAccess;
    self.setFeature = setFeature;
    self.requestFeature = requestFeature;
    self.disableFeature = disableFeature;
    self.onSiteAccessChange = onSiteAccessChange;
    self.formatNumber = formatNumber;
  }
})();
