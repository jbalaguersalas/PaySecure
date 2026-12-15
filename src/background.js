// =============================================================
// PaySecure v10 - background.js (service worker)
// Funciona "por detrás" aunque el panel esté cerrado.
// No hace NINGUNA petición a internet: entrega reglas de bloqueo
// a Chrome y, si activas la limpieza automática, borra cookies de
// rastreo en cuanto aparecen. Nada sale de tu navegador.
// =============================================================

// Cargamos las listas (lists.js) y la gestión de licencia (license.js).
// - Chrome/Edge: service worker -> los cargamos con importScripts().
// - Firefox: no existe importScripts(); el manifest ya carga los tres
//   archivos en orden ("background.scripts"), así que no hace falta.
if (typeof importScripts === "function" && typeof CATEGORIES === "undefined") {
  importScripts("lists.js", "license.js");
}

// ---------- Constantes ----------

// Identificadores de las reglas especiales.
// Las de bloqueo se numeran en lists.js (RULE_INDEX).
const RULE_IDS = {
  FORCE_HTTPS: 90001,
  ALLOW_PAYMENTS: 90002,
};

// ---------- Estado ----------
let state = {
  enabled: true,
  autoCookieCleaning: true,
  sessionOnlyCookies: false,
  loadedRules: false,
};

// ---------- Inicialización ----------
chrome.runtime.onInstalled.addListener(didInstall);
chrome.runtime.onStartup.addListener(initialize);

async function initialize() {
  if (!state.enabled) return;
  
  // Cargar estado desde storage
  const saved = await chrome.storage.local.get("paysecureState");
  if (saved.paysecureState) {
    state = { ...state, ...saved.paysecureState };
  }
  
  // Aplicar reglas de bloqueo
  if (state.enabled) {
    await applyBlockingRules();
  }
}

async function didInstall(details) {
  // Primer arranque o actualización
  if (details.reason === "install") {
    await chrome.storage.sync.set({ showWelcome: true });
  } else if (details.reason === "update") {
    await initialize();
  }
}

// ---------- Reglas de bloqueo ----------
async function applyBlockingRules() {
  if (!state.enabled) return;
  
  const rules = buildBlockingRules();
  if (rules.length === 0) return;
  
  try {
    await chrome.declarativeNetRequest.updateDynamicRules({
      addRules: rules,
      removeRuleIds: rules.map(r => r.id),
    });
    state.loadedRules = true;
  } catch (error) {
    console.error("Error al aplicar reglas:", error);
  }
}

function buildBlockingRules() {
  const rules = [];
  let ruleId = 1;
  
  // Reglas de bloqueo por categoría
  for (const category of CATEGORIES) {
    for (const domain of category.domains) {
      rules.push({
        id: ruleId++,
        priority: 1,
        action: { type: "block" },
        condition: {
          urlFilter: `||${domain}^`,
          resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame", "media"],
        },
      });
    }
  }
  
  return rules;
}

// ---------- Limpieza de cookies ----------
chrome.cookies.onChanged.addListener(async (info) => {
  if (!state.autoCookieCleaning || !state.enabled) return;
  
  const domain = info.cookie.domain;
  if (isTrackerDomain(domain)) {
    try {
      await chrome.cookies.remove({
        url: `https://${domain}`,
        name: info.cookie.name,
      });
    } catch (e) {
      // Cookie puede no existir
    }
  }
});

function isTrackerDomain(domain) {
  if (!domain) return false;
  
  // Dominios de login - NUNCA bloquear
  for (const loginDomain of LOGIN_DOMAINS) {
    if (domain.includes(loginDomain.replace("www.", ""))) return false;
  }
  
  // Dominios sensibles - NUNCA bloquear
  for (const sensitive of SENSITIVE_EXCLUSIONS) {
    if (domain.includes(sensitive.replace("www.", ""))) return false;
  }
  
  // Verificar si está en las categorías de tracking
  for (const category of CATEGORIES) {
    for (const trackerDomain of category.domains) {
      if (domain.includes(trackerDomain.replace("www.", ""))) return true;
    }
  }
  
  return false;
}

// ---------- Mensajes ----------
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  switch (request.action) {
    case "getStatus":
      sendResponse({ enabled: state.enabled, autoCookieCleaning: state.autoCookieCleaning });
      break;
    case "setStatus":
      state = { ...state, ...request.status };
      chrome.storage.local.set({ paysecureState: state });
      applyBlockingRules();
      sendResponse({ success: true });
      break;
    case "getConfig":
      sendResponse(CONFIG);
      break;
    default:
      sendResponse({ error: "Acción no reconocida" });
  }
  return true;
});

// ---------- Export ----------
if (typeof module !== "undefined" && module.exports) {
  module.exports = { state, isTrackerDomain, applyBlockingRules };
}