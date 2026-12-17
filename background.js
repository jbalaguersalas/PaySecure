// Chrome/Edge run this as a service worker and load the helpers with importScripts.
// Firefox has no importScripts in background scripts: the manifest already
// lists them in order under "background.scripts".
if (typeof importScripts === "function" && typeof CATEGORIES === "undefined") {
  importScripts("lists.js", "src/validation.js");
}

// Fixed ids for the special rules. Blocking rules get theirs from RULE_INDEX in lists.js.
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

// Domains EasyPrivacy blocks entirely, for the cookie cleaner.
// Domains with only some paths blocked are left out.
fetch(chrome.runtime.getURL("rules/easyprivacy_domains.json"))
  .then((response) => response.json())
  .then((domains) => {
    for (const domain of domains) {
      TRACKER_DOMAINS.add(domain);
    }
  })
  .catch(() => {}); // fall back to our own list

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

async function hasSiteAccess() {
  if (cachedAccess === null) {
    cachedAccess = await chrome.permissions.contains(ALL_SITES);
  }
  return cachedAccess;
}

chrome.storage.onChanged.addListener(() => { cachedState = null; });
// The popup can be closed by the browser's permission prompt (it happens on
// Windows), so the feature the user was turning on is noted in
// "pendingFeature" and finished here.
chrome.permissions.onAdded.addListener(async () => {
  cachedAccess = null;
  const saved = await chrome.storage.session.get({ pendingFeature: null });
  const pending = saved.pendingFeature;
  // Only if requested in the last 2 minutes, so an old cancelled request
  // is not turned on later.
  const recent = pending && Date.now() - pending.at < 2 * 60 * 1000;
  if (recent && ["fingerprint", "autoClean"].includes(pending.feature)) {
    await saveState({ [pending.feature]: true });
    await applyRules();
  }
  await chrome.storage.session.remove("pendingFeature");
  await sweepAllCookies();
  await syncFingerprintScripts();
});

// Permission removed (e.g. from chrome://extensions): turn off what depended on it.
chrome.permissions.onRemoved.addListener(async () => {
  cachedAccess = null;
  if (!(await hasSiteAccess())) {
    await saveState({ autoClean: false, fingerprint: false });
  }
  await applyRules(); // also unregisters the fingerprint scripts
});

function buildRules(state) {
  if (!state.enabled) {
    return [];
  }

  const rules = [];

  for (const [id, entry] of Object.entries(RULE_INDEX)) {
    const condition = entry.domain
      ? { requestDomains: [entry.domain], domainType: "thirdParty", resourceTypes: BLOCKED_RESOURCE_TYPES }
      : { urlFilter: entry.filter, resourceTypes: PATH_RESOURCE_TYPES };
    rules.push({ id: Number(id), priority: 1, action: { type: "block" }, condition: condition });
  }

  // Requests to a payment gateway are never blocked, whoever makes them.
  // Priority 2 beats our own rules and EasyPrivacy (priority 1).
  rules.push({
    id: RULE_IDS.ALLOW_PAYMENT_REQUESTS,
    priority: 2,
    action: { type: "allow" },
    condition: { requestDomains: PAYMENT_DOMAINS }
  });

  // Blocking is only switched off when the tab itself is on the gateway site.
  // It used to include sub_frame too, but then any gateway iframe embedded in
  // another site bypassed all blocking, trackers loaded inside it included.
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

  // The EasyPrivacy ruleset follows the main switch.
  await chrome.declarativeNetRequest.updateEnabledRulesets(
    state.enabled
      ? { enableRulesetIds: [EASYPRIVACY_RULESET] }
      : { disableRulesetIds: [EASYPRIVACY_RULESET] }
  );

  try {
    await chrome.declarativeNetRequest.setExtensionActionOptions({ displayActionCountAsBadgeText: true });
    await chrome.action.setBadgeBackgroundColor({ color: "#0B1F3A" });
    await chrome.action.setBadgeTextColor({ color: "#FFFFFF" });
  } catch (error) {
    // Old Firefox: no badge counter, the popup still shows the count.
  }

  await syncFingerprintScripts();
  return state;
}

function matchesAny(domain, list) {
  return list.some((item) => domain === item || domain.endsWith("." + item) || item.endsWith("." + domain));
}

// Cookies of paused sites, payment gateways and login providers are never touched.
function isProtectedDomain(cookie, state) {
  const domain = cleanCookieDomain(cookie.domain);
  return matchesAny(domain, state.pausedSites) ||
    matchesAny(domain, PAYMENT_DOMAINS) ||
    LOGIN_DOMAINS.some((d) => domain === d || domain.endsWith("." + d));
}

async function removeCookie(cookie) {
  const details = cookieRemovalDetails(cookie);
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

// Saved at most once a second instead of once per cookie.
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

chrome.cookies.onChanged.addListener(async (info) => {
  if (info.removed || !(await autoCleanActive())) {
    return;
  }
  const state = await getState();
  if (isTrackingCookie(info.cookie, TRACKER_DOMAINS) && !isProtectedDomain(info.cookie, state)) {
    if (await removeCookie(info.cookie)) {
      countRemoved(1);
    }
  }
});

async function sweepAllCookies() {
  if (!(await autoCleanActive())) {
    return 0;
  }
  const state = await getState();
  const cookies = await chrome.cookies.getAll({});
  let removed = 0;
  for (const cookie of cookies) {
    if (isTrackingCookie(cookie, TRACKER_DOMAINS) && !isProtectedDomain(cookie, state) && (await removeCookie(cookie))) {
      removed++;
    }
  }
  if (removed > 0) {
    countRemoved(removed);
  }
  return removed;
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

// fingerprint.js is only injected when the user turns it on and grants the
// permission, and never on payment, antifraud, login or paused sites.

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
      // Firefox does not know matchOriginAsFallback: register without it.
      // eslint-disable-next-line no-unused-vars
      const { matchOriginAsFallback, ...withoutFallback } = common;
      await chrome.scripting.registerContentScripts(scripts(withoutFallback));
    }
  } catch (error) {
    console.warn("PaySecure: no se pudo activar la protección de huella.", error);
  }
}

// Fingerprint attempts per tab, written one after another so two
// simultaneous messages cannot overwrite each other.
let fingerprintQueue = Promise.resolve();

// The event name shared by fingerprint.js and the bridge is derived from the date,
// so a page can fire it and fake alerts. That cannot be fully closed (both
// scripts only talk through DOM events, which the page can see), so the damage
// is capped: 50 alerts per tab and page load.
const MAX_FINGERPRINT_MESSAGES = 50;
const fingerprintMessageCount = new Map(); // tabId -> alerts received this load

function recordFingerprint(tabId, kind) {
  const received = fingerprintMessageCount.get(tabId) || 0;
  if (received >= MAX_FINGERPRINT_MESSAGES) {
    return fingerprintQueue;
  }
  fingerprintMessageCount.set(tabId, received + 1);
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

// A new page starts the count from zero.
chrome.webNavigation.onCommitted.addListener((details) => {
  if (details.frameId === 0) {
    fingerprintMessageCount.delete(details.tabId);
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
  // Alerts from fingerprint-bridge.js come from a web page, so validate everything.
  if (message && message.type === "fingerprintAttempt") {
    if (sender.tab && FINGERPRINT_KINDS.includes(message.kind)) {
      recordFingerprint(sender.tab.id, message.kind);
    }
    return false;
  }

  // Everything else is only accepted from the extension's own pages.
  const extensionPage = chrome.runtime.getURL("");
  if (sender.id !== chrome.runtime.id || !sender.url || !sender.url.startsWith(extensionPage)) {
    return false;
  }

  handleMessage(message)
    .then(sendResponse)
    .catch((error) => sendResponse({ ok: false, error: String(error) }));
  return true; // async response
});

// On a checkout page the user can move that same tab to its own window
// without reloading it (the cart is kept), with extra rules for that tab only.

const SAFE_RULE_BASE = 80000; // first rule id for safe windows

// Safe tabs as { tabId: [rule ids] }. Session storage clears when the browser closes.
async function getSafeTabs() {
  const saved = await chrome.storage.session.get({ safeTabs: {} });
  return saved.safeTabs;
}

async function isSafeTab(tabId) {
  const safeTabs = await getSafeTabs();
  return Boolean(safeTabs[tabId]);
}

function buildSafeRules(tabId, firstId) {
  return [
    {
      // Everything the page loads goes over HTTPS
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
      // No third-party beacons or websockets (used to follow what you do while paying).
      // Payment gateways are excluded.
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

  await chrome.windows.create({ tabId: tabId, focused: true, width: 1100, height: 860 });

  await chrome.action.setBadgeBackgroundColor({ tabId: tabId, color: "#14B886" });
  await chrome.action.setTitle({ tabId: tabId, title: "PaySecure · Ventana de pago segura" });

  // tab.url is only readable when the user granted the site permission.
  if (tab.url && (await autoCleanActive())) {
    const state = await getState();
    const host = new URL(tab.url).hostname.replace(/^www\./, "");
    const cookies = await chrome.cookies.getAll({ domain: host });
    let removed = 0;
    for (const cookie of cookies) {
      if (isTrackingCookie(cookie, TRACKER_DOMAINS) && !isProtectedDomain(cookie, state) && (await removeCookie(cookie))) {
        removed++;
      }
    }
    if (removed > 0) {
      countRemoved(removed);
    }
  }
}

chrome.tabs.onRemoved.addListener(async (tabId) => {
  fingerprintMessageCount.delete(tabId);
  const safeTabs = await getSafeTabs();
  if (safeTabs[tabId]) {
    await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: safeTabs[tabId] });
    delete safeTabs[tabId];
    await chrome.storage.session.set({ safeTabs: safeTabs });
  }
});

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

  // One alert per tab and shop.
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
    await chrome.notifications.create(id, Object.assign({
      buttons: [{ title: "Abrir ventana segura" }, { title: "Ahora no" }]
    }, notification));
  } catch (error) {
    // Firefox has no notification buttons: clicking the notification opens the window.
    notification.message = "Pulsa aquí para terminar la compra en una ventana aparte, con protección reforzada. Tu carrito se mantiene.";
    await chrome.notifications.create(id, notification).catch(() => {});
  }
}

chrome.webNavigation.onCommitted.addListener(checkForCheckout);
chrome.webNavigation.onHistoryStateUpdated.addListener(checkForCheckout); // single-page apps

function tabIdFromNotification(notificationId) {
  return notificationId.startsWith("pay-") ? Number(notificationId.slice(4)) : null;
}

// onButtonClicked does not exist in Firefox
if (chrome.notifications.onButtonClicked) {
  chrome.notifications.onButtonClicked.addListener(async (notificationId, buttonIndex) => {
    const tabId = tabIdFromNotification(notificationId);
    chrome.notifications.clear(notificationId);
    if (tabId !== null && buttonIndex === 0) {
      openSafeWindow(tabId).catch(() => {});
    }
  });
}

chrome.notifications.onClicked.addListener(async (notificationId) => {
  const tabId = tabIdFromNotification(notificationId);
  chrome.notifications.clear(notificationId);
  if (tabId !== null) {
    openSafeWindow(tabId).catch(() => {});
  }
});

chrome.runtime.onInstalled.addListener(async (details) => {
  await applyRules();
  await sweepAllCookies();

  // Welcome page on first install only, not on updates.
  if (details.reason === "install") {
    await chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
  }
});

chrome.runtime.onStartup.addListener(async () => {
  await applyRules();
  await sweepAllCookies();
});
