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
  ALLOW_PAYMENT_PAGES: 90002,
  ALLOW_PAUSED_SITES: 90003,
  ALLOW_PAYMENT_REQUESTS: 90004
};

const BLOCKED_RESOURCE_TYPES = [
  "script", "image", "xmlhttprequest", "sub_frame",
  "ping", "media", "websocket", "other"
];

const PATH_RESOURCE_TYPES = ["script", "image", "xmlhttprequest", "ping", "other"];

const ALL_SITES = { origins: ["<all_urls>"] };

const DEFAULT_STATE = {
  enabled: true,
  forceHttps: false,
  autoClean: false,
  fingerprint: false,
  paymentAlert: true,
  pausedSites: []
};

const TRACKER_DOMAINS = new Set(CATEGORIES.flatMap((category) => category.domains));

// Añadimos los dominios que EasyPrivacy bloquea ENTEROS (para la limpieza
// de cookies). Nunca los que solo tienen una ruta bloqueada.
fetch(chrome.runtime.getURL("rules/easyprivacy_domains.json"))
  .then((response) => response.json())
  .then((domains) => {
    for (const domain of domains) {
      TRACKER_DOMAINS.add(domain);
    }
  })
  .catch(() => {}); // Si falla, seguimos con nuestra lista
const COOKIE_REGEXES = TRACKING_COOKIE_PATTERNS.map((source) => new RegExp(source));

// ---------- Configuración ----------

let cachedState = null;
let cachedAccess = null;

async function getState() {
  if (!cachedState) {
    cachedState = await chrome.storage.local.get(DEFAULT_STATE);
  }
  return cachedState;
}

async function saveState(changes) {
  await chrome.storage.local.set(changes);
  cachedState = null;
  return getState();
}

// ¿Nos ha dado el usuario permiso para gestionar cookies en todas las webs?
async function hasSiteAccess() {
  if (cachedAccess === null) {
    cachedAccess = await chrome.permissions.contains(ALL_SITES);
  }
  return cachedAccess;
}

// Si cambia algo guardado o los permisos, olvidamos la copia en memoria.
chrome.storage.onChanged.addListener(() => { cachedState = null; });
// Permiso concedido. Si el usuario estaba activando una función
// (anotada en "pendingFeature"), la activamos aquí: así funciona
// aunque Chrome haya cerrado el panel al mostrar su aviso.
chrome.permissions.onAdded.addListener(async () => {
  cachedAccess = null;
  const saved = await chrome.storage.session.get({ pendingFeature: null });
  const pending = saved.pendingFeature;
  // Solo si se pidió hace menos de 2 minutos (evita activar algo que el
  // usuario pidió hace tiempo y luego descartó).
  const recent = pending && Date.now() - pending.at < 2 * 60 * 1000;
  if (recent && ["fingerprint", "autoClean"].includes(pending.feature)) {
    await saveState({ [pending.feature]: true });
    await applyRules();
  }
  await chrome.storage.session.remove("pendingFeature");
  await sweepAllCookies();
  await syncFingerprintScripts();
});

// Permiso retirado (por ejemplo, desde chrome://extensions): apagamos
// las funciones que dependían de él para que todo quede coherente.
chrome.permissions.onRemoved.addListener(async () => {
  cachedAccess = null;
  if (!(await hasSiteAccess())) {
    await saveState({ autoClean: false, fingerprint: false });
  }
  await applyRules(); // También quita los scripts de huella
});

// ---------- Reglas de bloqueo ----------

function buildRules(state) {
  if (!state.enabled) {
    return [];
  }

  const rules = [];

  // Una regla de bloqueo por cada rastreador de lists.js
  for (const [id, entry] of Object.entries(RULE_INDEX)) {
    const condition = entry.domain
      ? { requestDomains: [entry.domain], domainType: "thirdParty", resourceTypes: BLOCKED_RESOURCE_TYPES }
      : { urlFilter: entry.filter, resourceTypes: PATH_RESOURCE_TYPES };
    rules.push({ id: Number(id), priority: 1, action: { type: "block" }, condition: condition });
  }

  // Pagos, parte 1: nunca se bloquea una petición HACIA una pasarela
  // (Stripe, PayPal...), la cargue la web que la cargue. Prioridad 2: gana
  // a las reglas de bloqueo propias y a las de EasyPrivacy (prioridad 1).
  rules.push({
    id: RULE_IDS.ALLOW_PAYMENT_REQUESTS,
    priority: 2,
    action: { type: "allow" },
    condition: { requestDomains: PAYMENT_DOMAINS }
  });

  // Pagos, parte 2: solo cuando la pestaña ESTÁ en la web de la pasarela
  // se apaga el bloqueo en esa página. Antes también se hacía en sub_frame:
  // cualquier marco de esos dominios incrustado en otra web se saltaba todo
  // el bloqueo, incluidos los rastreadores que cargase dentro.
  rules.push({
    id: RULE_IDS.ALLOW_PAYMENT_PAGES,
    priority: 2,
    action: { type: "allowAllRequests" },
    condition: {
      requestDomains: PAYMENT_DOMAINS,
      resourceTypes: ["main_frame"]
    }
  });

  if (state.forceHttps) {
    rules.push({
      id: RULE_IDS.FORCE_HTTPS,
      priority: 1,
      action: { type: "upgradeScheme" },
      condition: {
        urlFilter: "|http://",
        resourceTypes: ["main_frame"],
        excludedRequestDomains: ["localhost", "127.0.0.1"]
      }
    });
  }

  if (state.pausedSites.length > 0) {
    rules.push({
      id: RULE_IDS.ALLOW_PAUSED_SITES,
      priority: 3,
      action: { type: "allowAllRequests" },
      condition: {
        requestDomains: state.pausedSites,
        resourceTypes: ["main_frame", "sub_frame"]
      }
    });
  }

  return rules;
}

async function applyRules() {
  const state = await getState();
  const oldRules = await chrome.declarativeNetRequest.getDynamicRules();

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: oldRules.map((rule) => rule.id),
    addRules: buildRules(state)
  });

  // La lista EasyPrivacy (rules/easyprivacy.json) se enciende y apaga
  // junto con la protección.
  await chrome.declarativeNetRequest.updateEnabledRulesets(
    state.enabled
      ? { enableRulesetIds: [EASYPRIVACY_RULESET] }
      : { disableRulesetIds: [EASYPRIVACY_RULESET] }
  );

  // Contador en el icono (si el navegador no lo soporta, seguimos sin él).
  try {
    await chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: true });
    await chrome.action.setBadgeBackgroundColor({ color: "#0B1F3A" });
    await chrome.action.setBadgeTextColor({ color: "#FFFFFF" });
  } catch (error) {
    // Firefox antiguo: sin contador en el icono, el panel lo sigue mostrando.
  }

  await syncFingerprintScripts();
  return state;
}

// ---------- Limpieza automática de cookies ----------

function cleanDomain(domain) {
  return domain.replace(/^\./, "").toLowerCase();
}

// ¿El dominio coincide con alguno de la lista (o es subdominio)?
function matchesAny(domain, list) {
  return list.some((item) => domain === item || domain.endsWith("." + item) || item.endsWith("." + domain));
}

// Una cookie es de rastreo si la pone un dominio rastreador
// o si su nombre es de un rastreador conocido (_ga, _fbp...).
function isTrackingCookie(cookie) {
  const domain = cleanDomain(cookie.domain);
  // Comprobamos el dominio y todos sus "padres": a.b.tracker.com -> b.tracker.com -> tracker.com
  const parts = domain.split(".");
  let fromTracker = false;
  for (let i = 0; i < parts.length - 1 && !fromTracker; i++) {
    fromTracker = TRACKER_DOMAINS.has(parts.slice(i).join("."));
  }
  return fromTracker || COOKIE_REGEXES.some((regex) => regex.test(cookie.name));
}

// Nunca tocamos cookies de webs pausadas, pasarelas de pago ni
// servicios de inicio de sesión (Google, Apple, Facebook...).
function isProtectedDomain(cookie, state) {
  const domain = cleanDomain(cookie.domain);
  return matchesAny(domain, state.pausedSites) ||
    matchesAny(domain, PAYMENT_DOMAINS) ||
    LOGIN_DOMAINS.some((d) => domain === d || domain.endsWith("." + d));
}

async function removeCookie(cookie) {
  const details = {
    url: "http" + (cookie.secure ? "s" : "") + "://" + cleanDomain(cookie.domain) + (cookie.path || "/"),
    name: cookie.name,
    storeId: cookie.storeId
  };
  if (cookie.partitionKey) {
    details.partitionKey = cookie.partitionKey;
  }
  try {
    const result = await chrome.cookies.remove(details);
    return result !== null;
  } catch (error) {
    return false;
  }
}

async function autoCleanActive() {
  const state = await getState();
  return state.enabled && state.autoClean && (await hasSiteAccess());
}

// Contador de cookies borradas (se guarda cada segundo, no en cada cookie).
let pendingRemoved = 0;
let flushTimer = null;

function countRemoved(amount) {
  pendingRemoved += amount;
  if (flushTimer) {
    return;
  }
  flushTimer = setTimeout(async () => {
    const saved = await chrome.storage.local.get({ cookiesRemoved: 0 });
    await chrome.storage.local.set({ cookiesRemoved: saved.cookiesRemoved + pendingRemoved });
    pendingRemoved = 0;
    flushTimer = null;
  }, 1000);
}

// Se ejecuta cada vez que una web crea o cambia una cookie.
chrome.cookies.onChanged.addListener(async (info) => {
  if (info.removed || !(await autoCleanActive())) {
    return;
  }
  const state = await getState();
  if (isTrackingCookie(info.cookie) && !isProtectedDomain(info.cookie, state)) {
    if (await removeCookie(info.cookie)) {
      countRemoved(1);
    }
  }
});

// Barrido completo: borra las cookies de rastreo que ya existían.
async function sweepAllCookies() {
  if (!(await autoCleanActive())) {
    return 0;
  }
  const state = await getState();
  const cookies = await chrome.cookies.getAll({});
  let removed = 0;
  for (const cookie of cookies) {
    if (isTrackingCookie(cookie) && !isProtectedDomain(cookie, state) && (await removeCookie(cookie))) {
      removed++;
    }
  }
  if (removed > 0) {
    countRemoved(removed);
  }
  return removed;
}

// ---------- Mensajes desde el panel ----------

function isValidHostname(hostname) {
  return typeof hostname === "string" && /^[a-z0-9.-]{1,253}$/i.test(hostname);
}

async function getStatus() {
  const saved = await chrome.storage.local.get({ cookiesRemoved: 0 });
  return {
    ok: true,
    state: await getState(),
    siteAccess: await hasSiteAccess(),
    cookiesRemoved: saved.cookiesRemoved + pendingRemoved
  };
}

// =============================================================
// PROTECCIÓN DE HUELLA DIGITAL
// =============================================================
// fingerprint.js se inyecta en las webs SOLO si el usuario la activa
// y nos da permiso. No se inyecta en pagos, antifraude, inicio de
// sesión ni webs pausadas.

const FP_SCRIPT_IDS = ["ps-fingerprint", "ps-fingerprint-bridge"];

function excludePatterns(domains) {
  const patterns = [];
  for (const domain of new Set(domains)) {
    patterns.push("*://" + domain + "/*", "*://*." + domain + "/*");
  }
  return patterns;
}

async function syncFingerprintScripts() {
  try {
    const state = await getState();
    const wanted = state.enabled && state.fingerprint && (await hasSiteAccess());

    const existing = await chrome.scripting.getRegisteredContentScripts({ ids: FP_SCRIPT_IDS });
    if (existing.length > 0) {
      await chrome.scripting.unregisterContentScripts({ ids: existing.map((s) => s.id) });
    }
    if (!wanted) {
      return;
    }

    const common = {
      matches: ["http://*/*", "https://*/*"],
      excludeMatches: excludePatterns([
        ...PAYMENT_DOMAINS, ...ANTIFRAUD_DOMAINS, ...LOGIN_DOMAINS, ...state.pausedSites
      ]),
      allFrames: true,
      matchOriginAsFallback: true,
      runAt: "document_start",
      persistAcrossSessions: true
    };
    const scripts = (options) => [
      Object.assign({ id: FP_SCRIPT_IDS[0], js: ["fingerprint.js"], world: "MAIN" }, options),
      Object.assign({ id: FP_SCRIPT_IDS[1], js: ["fingerprint-bridge.js"], world: "ISOLATED" }, options)
    ];
    try {
      await chrome.scripting.registerContentScripts(scripts(common));
    } catch {
      // Firefox no conoce "matchOriginAsFallback": lo registramos sin esa opción.
      // eslint-disable-next-line no-unused-vars
      const { matchOriginAsFallback, ...withoutFallback } = common;
      await chrome.scripting.registerContentScripts(scripts(withoutFallback));
    }
  } catch (error) {
    console.warn("PaySecure: no se pudo activar la protección de huella.", error);
  }
}

// Intentos de huella detectados en cada pestaña (para el panel).
// Los guardamos en cola, uno detrás de otro: si llegan dos a la vez,
// así ninguno pisa al otro.
let fingerprintQueue = Promise.resolve();

function recordFingerprint(tabId, kind) {
  fingerprintQueue = fingerprintQueue.then(async () => {
    const key = "fp_" + tabId;
    const saved = await chrome.storage.session.get({ [key]: [] });
    if (!saved[key].includes(kind)) {
      await chrome.storage.session.set({ [key]: [...saved[key], kind] });
    }
  }).catch(() => {});
  return fingerprintQueue;
}

async function getFingerprintKinds(tabId) {
  const key = "fp_" + tabId;
  const saved = await chrome.storage.session.get({ [key]: [] });
  return saved[key];
}

// Al cargar una página nueva, empezamos la cuenta de cero.
chrome.webNavigation.onCommitted.addListener((details) => {
  if (details.frameId === 0) {
    chrome.storage.session.remove("fp_" + details.tabId);
  }
});

async function handleMessage(message) {
  if (message.type === "getStatus") {
    const status = await getStatus();
    if (Number.isInteger(message.tabId)) {
      status.safeTab = await isSafeTab(message.tabId);
      status.fingerprintKinds = await getFingerprintKinds(message.tabId);
    }
    return status;
  }

  if (message.type === "openSafeWindow") {
    if (!Number.isInteger(message.tabId)) {
      return { ok: false, error: "Pestaña no válida" };
    }
    await openSafeWindow(message.tabId);
    return { ok: true };
  }

  if (message.type === "setSetting") {
    const allowedKeys = ["enabled", "forceHttps", "autoClean", "fingerprint", "paymentAlert"];
    if (!allowedKeys.includes(message.key) || typeof message.value !== "boolean") {
      return { ok: false, error: "Ajuste no válido" };
    }
    // Preparado para Pro: hoy todas las funciones están disponibles.
    if (message.value && !(await isFeatureAvailable(message.key))) {
      return { ok: false, error: "Función Pro", pro: true };
    }
    await saveState({ [message.key]: message.value });
    await applyRules();
    if (message.value && (message.key === "autoClean" || message.key === "enabled")) {
      await sweepAllCookies();
    }
    return getStatus();
  }

  if (message.type === "togglePauseSite") {
    if (!isValidHostname(message.hostname)) {
      return { ok: false, error: "Sitio no válido" };
    }
    const current = await getState();
    const hostname = message.hostname.toLowerCase();
    const pausedSites = current.pausedSites.includes(hostname)
      ? current.pausedSites.filter((site) => site !== hostname)
      : [...current.pausedSites, hostname];
    await saveState({ pausedSites: pausedSites });
    await applyRules();
    return getStatus();
  }

  return { ok: false, error: "Mensaje desconocido" };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Avisos de fingerprint-bridge.js (vienen de una web, así que validamos todo).
  if (message && message.type === "fingerprintAttempt") {
    if (sender.tab && FINGERPRINT_KINDS.includes(message.kind)) {
      recordFingerprint(sender.tab.id, message.kind);
    }
    return false;
  }

  // El resto de mensajes solo se aceptan desde páginas de la propia
  // extensión (el panel), nunca desde una web.
  const extensionPage = chrome.runtime.getURL("");
  if (sender.id !== chrome.runtime.id || !sender.url || !sender.url.startsWith(extensionPage)) {
    return false;
  }

  handleMessage(message)
    .then(sendResponse)
    .catch((error) => sendResponse({ ok: false, error: String(error) }));
  return true; // Responderemos más tarde (asíncrono).
});

// =============================================================
// VENTANA DE PAGO SEGURA
// =============================================================
// Cuando el usuario llega a una página de pago, PaySecure puede
// avisarle (opcional). Si acepta, movemos ESA MISMA pestaña a una
// ventana aparte, sin recargarla (no se pierde el carrito), y le
// aplicamos protección reforzada solo a ella.

const SAFE_RULE_BASE = 80000; // Números de las reglas de las ventanas seguras

// Pestañas en modo seguro: { tabId: [ids de sus reglas] }.
// Se guarda en storage.session: se borra solo al cerrar Chrome.
async function getSafeTabs() {
  const saved = await chrome.storage.session.get({ safeTabs: {} });
  return saved.safeTabs;
}

async function isSafeTab(tabId) {
  const safeTabs = await getSafeTabs();
  return Boolean(safeTabs[tabId]);
}

// Protección reforzada para UNA pestaña (reglas de sesión con tabIds).
function buildSafeRules(tabId, firstId) {
  return [
    {
      // 1) Todo lo que cargue la página, siempre cifrado (HTTPS).
      id: firstId,
      priority: 4,
      action: { type: "upgradeScheme" },
      condition: {
        urlFilter: "|http://",
        tabIds: [tabId],
        excludedRequestDomains: ["localhost", "127.0.0.1"]
      }
    },
    {
      // 2) Sin balizas ni conexiones permanentes de terceros
      //    (se usan para seguir lo que haces mientras pagas).
      //    Las pasarelas de pago quedan fuera de esta regla.
      id: firstId + 1,
      priority: 1,
      action: { type: "block" },
      condition: {
        tabIds: [tabId],
        domainType: "thirdParty",
        resourceTypes: ["ping", "websocket"],
        excludedRequestDomains: PAYMENT_DOMAINS
      }
    }
  ];
}

async function openSafeWindow(tabId) {
  const tab = await chrome.tabs.get(tabId);
  const safeTabs = await getSafeTabs();

  if (!safeTabs[tabId]) {
    // Buscamos números de regla libres.
    const used = new Set(Object.values(safeTabs).flat());
    let firstId = SAFE_RULE_BASE;
    while (used.has(firstId) || used.has(firstId + 1)) {
      firstId += 2;
    }
    const rules = buildSafeRules(tabId, firstId);
    await chrome.declarativeNetRequest.updateSessionRules({ addRules: rules });
    safeTabs[tabId] = rules.map((rule) => rule.id);
    await chrome.storage.session.set({ safeTabs: safeTabs });
  }

  // Movemos la pestaña a su propia ventana (sin recargarla).
  await chrome.windows.create({ tabId: tabId, focused: true, width: 1100, height: 860 });

  // Marca visual: contador en verde y título especial.
  await chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: "#14B886" });
  await chrome.action.setTitle({ tabId: tabId, title: "PaySecure · Ventana de pago segura" });

  // Si la limpieza automática tiene permiso, limpiamos las cookies de rastreo de esta tienda.
  // (tab.url solo está disponible si el usuario dio ese permiso)
  if (tab.url && (await autoCleanActive())) {
    const state = await getState();
    const host = new URL(tab.url).hostname.replace(/^www\./, "");
    const cookies = await chrome.cookies.getAll({ domain: host });
    let removed = 0;
    for (const cookie of cookies) {
      if (isTrackingCookie(cookie) && !isProtectedDomain(cookie, state) && (await removeCookie(cookie))) {
        removed++;
      }
    }
    if (removed > 0) {
      countRemoved(removed);
    }
  }
}

// Al cerrar la pestaña, quitamos su protección reforzada.
chrome.tabs.onRemoved.addListener(async (tabId) => {
  const safeTabs = await getSafeTabs();
  if (safeTabs[tabId]) {
    await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: safeTabs[tabId] });
    delete safeTabs[tabId];
    await chrome.storage.session.set({ safeTabs: safeTabs });
  }
});

// ---------- Aviso al llegar a una página de pago ----------

async function checkForCheckout(details) {
  if (details.frameId !== 0 || !isCheckoutUrl(details.url)) {
    return;
  }
  const state = await getState();
  if (!state.enabled || !state.paymentAlert || (await isSafeTab(details.tabId))) {
    return;
  }
  const host = new URL(details.url).hostname.replace(/^www\./, "");
  if (matchesAny(host, state.pausedSites)) {
    return;
  }

  // Solo avisamos una vez por pestaña y tienda (sin agobiar).
  const key = details.tabId + "|" + host;
  const saved = await chrome.storage.session.get({ alerted: [] });
  if (saved.alerted.includes(key)) {
    return;
  }
  await chrome.storage.session.set({ alerted: [...saved.alerted, key] });

  const notification = {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: "Estás a punto de pagar en " + host,
    message: "Puedes terminar la compra en una ventana aparte, con protección reforzada. Tu carrito se mantiene.",
    priority: 1
  };
  const id = "pay-" + details.tabId;
  try {
    // Chrome y Edge: con botones.
    await chrome.notifications.create(id, Object.assign({
      buttons: [{ title: "Abrir ventana segura" }, { title: "Ahora no" }]
    }, notification));
  } catch (error) {
    // Firefox no admite botones: al pulsar el aviso se abre la ventana segura.
    notification.message = "Pulsa aquí para terminar la compra en una ventana aparte, con protección reforzada. Tu carrito se mantiene.";
    await chrome.notifications.create(id, notification).catch(() => {});
  }
}

chrome.webNavigation.onCommitted.addListener(checkForCheckout);
chrome.webNavigation.onHistoryStateUpdated.addListener(checkForCheckout); // Webs de una sola página

function tabIdFromNotification(notificationId) {
  return notificationId.startsWith("pay-") ? Number(notificationId.slice(4)) : null;
}

// (onButtonClicked no existe en Firefox: lo comprobamos antes de usarlo)
if (chrome.notifications.onButtonClicked) {
  chrome.notifications.onButtonClicked.addListener(async (notificationId, buttonIndex) => {
    const tabId = tabIdFromNotification(notificationId);
    chrome.notifications.clear(notificationId);
    if (tabId !== null && buttonIndex === 0) {
      openSafeWindow(tabId).catch(() => {});
    }
  });
}

// Pulsar en el cuerpo del aviso también abre la ventana segura.
chrome.notifications.onClicked.addListener(async (notificationId) => {
  const tabId = tabIdFromNotification(notificationId);
  chrome.notifications.clear(notificationId);
  if (tabId !== null) {
    openSafeWindow(tabId).catch(() => {});
  }
});

// ---------- Arranque ----------

chrome.runtime.onInstalled.addListener(async (details) => {
  await applyRules();
  await sweepAllCookies();
  await checkProStatus().catch(() => {});

  // Primera instalación: abrimos la página de bienvenida.
  // (En las actualizaciones no, para no molestar.)
  if (details.reason === "install") {
    await chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
  }
});

chrome.runtime.onStartup.addListener(async () => {
  await applyRules();
  await sweepAllCookies();
  await checkProStatus().catch(() => {});
});
