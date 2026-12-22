// Chrome/Edge run this as a service worker and load the helpers with importScripts.
// Firefox has no importScripts in background scripts: the manifest already
// lists them in order under "background.scripts".
if (typeof importScripts === "function" && typeof CATEGORIES === "undefined") {
  importScripts(
    "lists.js", "validation.js", "rules.js", "protection.js", "checkout.js",
    "fingerprint-scripts.js", "counters.js", "messages.js"
  );
}

const ALL_SITES: chrome.permissions.Permissions = { origins: ["<all_urls>"] };

const DEFAULT_STATE: State = {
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
// The cleaner waits for it: the browser may wake this script just to sweep.
const trackerListLoaded = fetch(chrome.runtime.getURL("rules/easyprivacy_domains.json"))
  .then((response) => response.json())
  .then((domains) => {
    for (const domain of domains) {
      TRACKER_DOMAINS.add(domain);
    }
  })
  .catch(() => {}); // fall back to our own list

let cachedState: State | null = null;
let cachedAccess: boolean | null = null;

async function getState(): Promise<State> {
  if (!cachedState) {
    cachedState = (await chrome.storage.local.get(DEFAULT_STATE)) as State;
  }
  return cachedState;
}

async function saveState(changes: Partial<State>): Promise<State> {
  await chrome.storage.local.set(changes);
  cachedState = null;
  return getState();
}

async function hasSiteAccess(): Promise<boolean> {
  if (cachedAccess === null) {
    cachedAccess = await chrome.permissions.contains(ALL_SITES);
  }
  return cachedAccess;
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && Object.keys(changes).some((key) => key in DEFAULT_STATE)) {
    cachedState = null;
  }
});

// Runs tasks one after another, and keeps going after one fails. A queued task
// must not queue another one: it would wait for itself.
let lastTask: Promise<unknown> = Promise.resolve();
function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const result = lastTask.then(task);
  lastTask = result.catch(() => {});
  return result;
}
// The popup can be closed by the browser's permission prompt (it happens on
// Windows), so the feature the user was turning on is noted in
// "pendingFeature" and finished here.
chrome.permissions.onAdded.addListener(async () => {
  cachedAccess = null;
  const saved = await chrome.storage.session.get({ pendingFeature: null });
  const pending = saved.pendingFeature as { feature: Feature; at: number } | null;
  // Only if requested in the last 2 minutes, so an old cancelled request
  // is not turned on later.
  const recent = pending && Date.now() - pending.at < 2 * 60 * 1000;
  if (recent && ["fingerprint", "autoClean"].includes(pending.feature)) {
    await saveState({ [pending.feature]: true });
    await applyRules();
  }
  await chrome.storage.session.remove("pendingFeature");
  await sweepAllCookies();
  await enqueue(syncFingerprintScripts);
});

// Permission removed (e.g. from chrome://extensions): turn off what depended on it.
chrome.permissions.onRemoved.addListener(async () => {
  cachedAccess = null;
  if (!(await hasSiteAccess())) {
    await saveState({ autoClean: false, fingerprint: false });
  }
  await applyRules(); // also unregisters the fingerprint scripts
});

// Queued: two at once would read the same old rules and repeat their ids.
function applyRules(): Promise<State> {
  return enqueue(replaceRules);
}

async function replaceRules(): Promise<State> {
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

async function removeCookie(cookie: CookieInfo): Promise<boolean> {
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
  async () => ((await chrome.storage.local.get({ cookiesRemoved: 0 })).cookiesRemoved as number),
  (total) => chrome.storage.local.set({ cookiesRemoved: total }),
  1000
);
const countRemoved = removedCounter.add;

chrome.cookies.onChanged.addListener(async (info) => {
  if (info.removed || !(await autoCleanActive())) {
    return;
  }
  const state = await getState();
  await trackerListLoaded;
  if (isTrackingCookie(info.cookie, TRACKER_DOMAINS) && !isProtectedDomain(info.cookie, state)) {
    if (await removeCookie(info.cookie)) {
      countRemoved(1);
    }
  }
});

// Every cookie store (containers, private windows), partitioned cookies included.
async function getAllCookies(filter: chrome.cookies.GetAllDetails = {}): Promise<chrome.cookies.Cookie[]> {
  const stores = await chrome.cookies.getAllCookieStores();
  const lists = await Promise.all(stores.map((store) =>
    chrome.cookies.getAll({ ...filter, storeId: store.id, partitionKey: {} })));
  return lists.flat();
}

async function sweepAllCookies(): Promise<number> {
  if (!(await autoCleanActive())) {
    return 0;
  }
  const state = await getState();
  await trackerListLoaded;
  const cookies = await getAllCookies();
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

async function getStatus(): Promise<StatusReply> {
  const saved = await chrome.storage.local.get({ cookiesRemoved: 0 });
  return {
    ok: true,
    state: await getState(),
    siteAccess: await hasSiteAccess(),
    cookiesRemoved: (saved.cookiesRemoved as number) + removedCounter.pending()
  };
}

async function syncFingerprintScripts(): Promise<void> {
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

// What the popup and the welcome page send. Checked again at runtime below.
interface IncomingMessage {
  type?: string;
  tabId?: number;
  key?: string;
  value?: unknown;
  hostname?: string;
  kind?: string;
}

async function handleMessage(message: IncomingMessage): Promise<Reply> {
  if (message.type === "getStatus") {
    const status = await getStatus();
    if (message.tabId !== undefined && Number.isInteger(message.tabId)) {
      status.safeTab = await isSafeTab(message.tabId);
      status.fingerprintKinds = await fingerprintLog.kinds(message.tabId);
    }
    return status;
  }

  if (message.type === "openSafeWindow") {
    if (message.tabId === undefined || !Number.isInteger(message.tabId)) {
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
    const hostname = message.hostname;
    await enqueue(async () => {
      const current = await getState();
      await saveState({ pausedSites: togglePausedSite(current.pausedSites, hostname) });
    });
    await applyRules();
    return getStatus();
  }

  return { ok: false, error: "Mensaje desconocido" };
}

chrome.runtime.onMessage.addListener((message: IncomingMessage | undefined, sender, sendResponse) => {
  // Alerts from fingerprint-bridge.js come from a web page, so validate everything.
  if (message && message.type === "fingerprintAttempt") {
    if (isValidFingerprintAlert(message, sender) && sender.tab?.id !== undefined && message.kind) {
      fingerprintLog.record(sender.tab.id, message.kind);
    }
    return false;
  }

  // Everything else is only accepted from the extension's own pages.
  if (!isFromExtensionPage(sender, chrome.runtime.id, chrome.runtime.getURL(""))) {
    return false;
  }

  handleMessage(message || {})
    .then(sendResponse)
    .catch((error) => sendResponse({ ok: false, error: String(error) }));
  return true; // async response
});

// On a checkout page the user can move that same tab to its own window
// without reloading it (the cart is kept), with extra rules for that tab only.

// Safe tabs as { tabId: [rule ids] }. Session storage clears when the browser closes.
async function getSafeTabs(): Promise<Record<number, number[]>> {
  const saved = await chrome.storage.session.get({ safeTabs: {} });
  return saved.safeTabs as Record<number, number[]>;
}

async function isSafeTab(tabId: number): Promise<boolean> {
  const safeTabs = await getSafeTabs();
  return Boolean(safeTabs[tabId]);
}

async function openSafeWindow(tabId: number): Promise<void> {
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
    await trackerListLoaded;
    const cookies = await getAllCookies({ domain: host });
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
  await enqueue(async () => {
    const saved = await chrome.storage.session.get({ alerted: [] });
    const alerted = (saved.alerted as string[]).filter((key) => !key.startsWith(tabId + "|"));
    await chrome.storage.session.set({ alerted: alerted });
  });
  const safeTabs = await getSafeTabs();
  if (safeTabs[tabId]) {
    await chrome.declarativeNetRequest.updateSessionRules({ removeRuleIds: safeTabs[tabId] });
    delete safeTabs[tabId];
    await chrome.storage.session.set({ safeTabs: safeTabs });
  }
});

async function checkForCheckout(details: { frameId: number; url: string; tabId: number }): Promise<void> {
  if (details.frameId !== 0 || !isCheckoutUrl(details.url)) {
    return;
  }
  const host = checkoutAlertHost(details.url, await getState());
  if (!host || (await isSafeTab(details.tabId))) {
    return;
  }

  const key = checkoutAlertKey(details.tabId, host);
  const isNew = await enqueue(async () => {
    const saved = await chrome.storage.session.get({ alerted: [] });
    const alerted = saved.alerted as string[];
    if (alerted.includes(key)) {
      return false;
    }
    await chrome.storage.session.set({ alerted: [...alerted, key] });
    return true;
  });
  if (!isNew) {
    return;
  }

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
