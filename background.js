// Chrome/Edge run this as a service worker and load the helpers with importScripts.
// Firefox has no importScripts in background scripts: the manifest already
// lists them in order under "background.scripts".
if (typeof importScripts === "function" && typeof CATEGORIES === "undefined") {
  importScripts(
    "lists.js", "src/validation.js", "src/rules.js", "src/protection.js", "src/checkout.js",
    "src/fingerprint-scripts.js", "src/counters.js", "src/messages.js"
  );
}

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

const removedCounter = createRemovedCounter(
  async () => (await chrome.storage.local.get({ cookiesRemoved: 0 })).cookiesRemoved,
  (total) => chrome.storage.local.set({ cookiesRemoved: total }),
  1000
);
const countRemoved = removedCounter.add;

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
    cookiesRemoved: saved.cookiesRemoved + removedCounter.pending()
  };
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

    try {
      await chrome.scripting.registerContentScripts(buildFingerprintScripts(state.pausedSites, true));
    } catch {
      await chrome.scripting.registerContentScripts(buildFingerprintScripts(state.pausedSites, false));
    }
  } catch (error) {
    console.warn("PaySecure: no se pudo activar la protección de huella.", error);
  }
}

const MAX_FINGERPRINT_MESSAGES = 50;
const fingerprintLog = createFingerprintLog(chrome.storage.session, MAX_FINGERPRINT_MESSAGES);

// A new page starts the count from zero.
chrome.webNavigation.onCommitted.addListener((details) => {
  if (details.frameId === 0) {
    fingerprintLog.reset(details.tabId);
  }
});

async function handleMessage(message) {
  if (message.type === "getStatus") {
    const status = await getStatus();
    if (Number.isInteger(message.tabId)) {
      status.safeTab = await isSafeTab(message.tabId);
      status.fingerprintKinds = await fingerprintLog.kinds(message.tabId);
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
    if (!isValidSetting(message.key, message.value)) {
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
    await saveState({ pausedSites: togglePausedSite(current.pausedSites, message.hostname) });
    await applyRules();
    return getStatus();
  }

  return { ok: false, error: "Mensaje desconocido" };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Alerts from fingerprint-bridge.js come from a web page, so validate everything.
  if (message && message.type === "fingerprintAttempt") {
    if (isValidFingerprintAlert(message, sender)) {
      fingerprintLog.record(sender.tab.id, message.kind);
    }
    return false;
  }

  // Everything else is only accepted from the extension's own pages.
  if (!isFromExtensionPage(sender, chrome.runtime.id, chrome.runtime.getURL(""))) {
    return false;
  }

  handleMessage(message)
    .then(sendResponse)
    .catch((error) => sendResponse({ ok: false, error: String(error) }));
  return true; // async response
});

// On a checkout page the user can move that same tab to its own window
// without reloading it (the cart is kept), with extra rules for that tab only.

// Safe tabs as { tabId: [rule ids] }. Session storage clears when the browser closes.
async function getSafeTabs() {
  const saved = await chrome.storage.session.get({ safeTabs: {} });
  return saved.safeTabs;
}

async function isSafeTab(tabId) {
  const safeTabs = await getSafeTabs();
  return Boolean(safeTabs[tabId]);
}

async function openSafeWindow(tabId) {
  const tab = await chrome.tabs.get(tabId);
  const safeTabs = await getSafeTabs();

  if (!safeTabs[tabId]) {
    const rules = buildSafeRules(tabId, firstFreeSafeRuleId(safeTabs));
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
  fingerprintLog.forget(tabId);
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
  const host = checkoutAlertHost(details.url, await getState());
  if (!host || (await isSafeTab(details.tabId))) {
    return;
  }

  const key = checkoutAlertKey(details.tabId, host);
  const saved = await chrome.storage.session.get({ alerted: [] });
  if (saved.alerted.includes(key)) {
    return;
  }
  await chrome.storage.session.set({ alerted: [...saved.alerted, key] });

  const id = notificationIdFor(details.tabId);
  try {
    await chrome.notifications.create(id, checkoutNotification(host, true));
  } catch (error) {
    await chrome.notifications.create(id, checkoutNotification(host, false)).catch(() => {});
  }
}

chrome.webNavigation.onCommitted.addListener(checkForCheckout);
chrome.webNavigation.onHistoryStateUpdated.addListener(checkForCheckout); // single-page apps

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
