// =============================================================
// PaySecure v10 - license.js
// Preparación para un futuro modelo freemium (versión Pro).
//
// HOY: PaySecure es 100% gratuita. Todas las funciones están
// disponibles y este archivo no se conecta a ningún servidor.
//
// MAÑANA: para conectar un proveedor de pagos (ExtensionPay,
// Lemon Squeezy, Stripe...) solo hay que:
//   1. Cambiar LICENSE_CONFIG.provider.
//   2. Escribir su función en LICENSE_PROVIDERS.
//   3. Añadir a PRO_FEATURES las funciones que quieras reservar.
// background.js y popup.js ya usan checkProStatus() e
// isFeatureAvailable(), así que no hay que tocarlos.
//
// Nota sobre GPLv3: el código es abierto, así que cualquiera puede
// quitar una restricción. Ver la sección "Monetización" del README.
// =============================================================

const LICENSE_CONFIG = {
  // "none" = todo gratis. Futuro: "extensionpay", "lemonsqueezy"...
  provider: "none",

  // Enlace para apoyar el desarrollo (Buy Me a Coffee, Ko-fi, GitHub
  // Sponsors...). Si es null, el botón no se muestra.
  // CÁMBIALO antes de publicar, por ejemplo:
  // "https://buymeacoffee.com/paysecuredev"
  supportUrl: null,

  // Cada cuánto se vuelve a comprobar la licencia (24 horas).
  recheckMs: 24 * 60 * 60 * 1000
};

// Funciones reservadas a Pro. Vacío = todo gratis.
// Ejemplo futuro: ["customLists", "statsHistory"]
const PRO_FEATURES = [];

// Estado de licencia guardado en chrome.storage.local.
const LICENSE_DEFAULTS = {
  isPro: false,
  licenseKey: null,
  licenseProvider: "none",
  licenseCheckedAt: null
};

// Un "adaptador" por proveedor. Todos reciben la clave guardada y
// devuelven { isPro: true/false }.
const LICENSE_PROVIDERS = {
  async none() {
    return { isPro: false };
  }

  // Ejemplo para el futuro (NO activo):
  // async extensionpay(licenseKey) {
  //   const user = await extpay.getUser();   // librería de ExtensionPay
  //   return { isPro: user.paid };
  // }
  //
  // async lemonsqueezy(licenseKey) {
  //   const response = await fetch("https://api.lemonsqueezy.com/v1/licenses/validate", {
  //     method: "POST",
  //     headers: { "Content-Type": "application/x-www-form-urlencoded" },
  //     body: "license_key=" + encodeURIComponent(licenseKey)
  //   });
  //   const data = await response.json();
  //   return { isPro: Boolean(data.valid) };
  // }
};

async function getLicense() {
  return chrome.storage.local.get(LICENSE_DEFAULTS);
}

// Comprueba si el usuario es Pro. Usa lo guardado si es reciente;
// con { force: true } vuelve a preguntar al proveedor.
async function checkProStatus(options = {}) {
  const license = await getLicense();
  const provider = LICENSE_PROVIDERS[LICENSE_CONFIG.provider] || LICENSE_PROVIDERS.none;

  const fresh = license.licenseCheckedAt &&
    Date.now() - license.licenseCheckedAt < LICENSE_CONFIG.recheckMs &&
    license.licenseProvider === LICENSE_CONFIG.provider;
  if (fresh && !options.force) {
    return { isPro: license.isPro, provider: license.licenseProvider, cached: true };
  }

  let isPro = false;
  try {
    const result = await provider(license.licenseKey);
    isPro = Boolean(result && result.isPro);
  } catch (error) {
    // Sin conexión o fallo del proveedor: mantenemos lo último conocido.
    isPro = license.isPro;
  }

  await chrome.storage.local.set({
    isPro: isPro,
    licenseProvider: LICENSE_CONFIG.provider,
    licenseCheckedAt: Date.now()
  });
  return { isPro: isPro, provider: LICENSE_CONFIG.provider, cached: false };
}

// ¿Puede el usuario usar esta función? Las que no están en PRO_FEATURES,
// siempre sí. Úsala antes de activar cualquier función nueva.
async function isFeatureAvailable(feature) {
  if (!PRO_FEATURES.includes(feature)) {
    return true;
  }
  const status = await checkProStatus();
  return status.isPro;
}

// Exportar constantes y funciones globalmente para importScripts()
(function() {
  if (typeof self !== "undefined") {
    self.LICENSE_CONFIG = LICENSE_CONFIG;
    self.PRO_FEATURES = PRO_FEATURES;
    self.LICENSE_DEFAULTS = LICENSE_DEFAULTS;
    self.checkProStatus = checkProStatus;
    self.isFeatureAvailable = isFeatureAvailable;
  }
})();
