// Runs the compiled background scripts with a fake browser.
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { same } = require("./load-script");

const FILES = [...fs.readFileSync(path.join(__dirname, "..", "tools", "build_packages.js"), "utf8")
  .match(/background: \{ scripts: \[([^\]]+)\]/)[1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
const CODE = FILES.map((file) => fs.readFileSync(path.join(__dirname, "..", "build", file), "utf8")).join("\n");

const later = () => new Promise((resolve) => setTimeout(resolve, 5));

function event() {
  const listeners = [];
  return { listeners, addListener: (listener) => listeners.push(listener) };
}

// options: state (saved settings), cookies ({ storeId: [cookie] }), trackerList (promise)
function startBackground(options = {}) {
  const local = { ...options.state };
  const session = {};
  const storage = (saved) => ({
    get: async (defaults) => ({ ...defaults, ...saved }),
    set: async (changes) => { await later(); Object.assign(saved, changes); },
    remove: async (key) => { delete saved[key]; }
  });
  const stores = options.cookies || { "0": [] };
  const browser = { local, session, removed: [], queries: [], dynamicRules: [], failNextUpdate: false };

  const chrome = {
    runtime: { id: "ps", getURL: (file) => "chrome-extension://ps/" + file, onMessage: event(), onInstalled: event(), onStartup: event() },
    storage: { local: storage(local), session: storage(session), onChanged: event() },
    permissions: { contains: async () => true, onAdded: event(), onRemoved: event() },
    declarativeNetRequest: {
      getDynamicRules: async () => { const rules = browser.dynamicRules; await later(); return rules; },
      // Like the real one: a repeated id rejects the whole update.
      updateDynamicRules: async ({ removeRuleIds, addRules }) => {
        await later();
        if (browser.failNextUpdate) {
          browser.failNextUpdate = false;
          throw new Error("update failed");
        }
        const kept = browser.dynamicRules.filter((rule) => !removeRuleIds.includes(rule.id));
        if (addRules.some((rule) => kept.some((old) => old.id === rule.id))) {
          throw new Error("duplicate id");
        }
        browser.dynamicRules = [...kept, ...addRules];
      },
      updateEnabledRulesets: async () => {}
    },
    scripting: { getRegisteredContentScripts: async () => [], registerContentScripts: async () => {}, unregisterContentScripts: async () => {} },
    cookies: {
      onChanged: event(),
      getAllCookieStores: async () => Object.keys(stores).map((id) => ({ id })),
      getAll: async (filter) => {
        browser.queries.push(filter);
        // Without partitionKey the browser leaves the partitioned ones out.
        return (stores[filter.storeId || "0"] || [])
          .filter((cookie) => filter.partitionKey || !cookie.partitionKey)
          .map((cookie) => ({ ...cookie, storeId: filter.storeId || "0" }));
      },
      remove: async (details) => { browser.removed.push(details); return details; }
    },
    webNavigation: { onCommitted: event(), onHistoryStateUpdated: event() },
    notifications: { onClicked: event(), create: async () => {}, clear: () => {} },
    tabs: { onRemoved: event() },
    action: {}
  };

  const trackerList = options.trackerList || Promise.resolve([]);
  const context = vm.createContext({
    self: {}, chrome, URL, Intl, setTimeout, clearTimeout, console: { warn() {} },
    fetch: async () => ({ json: () => trackerList })
  });
  vm.runInContext(CODE, context);

  browser.chrome = chrome;
  browser.run = (code) => vm.runInContext(code, context);
  browser.send = (message) => new Promise((resolve) => {
    chrome.runtime.onMessage.listeners[0](message, { id: "ps", url: chrome.runtime.getURL("popup.html") }, resolve);
  });
  return browser;
}

const cookie = (name, domain, topLevelSite) => ({
  name, domain, path: "/", secure: true, ...(topLevelSite && { partitionKey: { topLevelSite } })
});

test("the cleaner reaches every store and partitioned cookies, sparing protected ones", async () => {
  const browser = startBackground({
    state: { autoClean: true, pausedSites: ["pausada.es"] },
    cookies: {
      "0": [
        cookie("_ga", "tienda.es"),
        cookie("_fbp", "tienda.es", "https://tienda.es"),
        cookie("_ga", "pausada.es"),
        cookie("_ga", ".google.com"),
        cookie("_ga", ".paypal.com"),
        cookie("_fbp", "widget.net", "https://pausada.es"),
        cookie("_fbp", "widget.net", "https://paypal.com"),
        cookie("session", "tienda.es")
      ],
      "firefox-container-1": [cookie("_gid", "otra.es")]
    }
  });

  assert.strictEqual(await browser.run("sweepAllCookies()"), 3);
  same(browser.removed.map((details) => [details.name, details.storeId, details.partitionKey?.topLevelSite || ""]), [
    ["_ga", "0", ""],
    ["_fbp", "0", "https://tienda.es"],
    ["_gid", "firefox-container-1", ""]
  ]);
});

test("a sweep right after waking up waits for the tracker list", async () => {
  let load;
  const browser = startBackground({
    state: { autoClean: true },
    cookies: { "0": [cookie("id", "rastreador-lista.net")] },
    trackerList: new Promise((resolve) => { load = resolve; })
  });
  const sweep = browser.run("sweepAllCookies()");
  await later();
  load(["rastreador-lista.net"]);
  assert.strictEqual(await sweep, 1);
});

test("two rule updates at once both work, also after a failed one", async () => {
  const browser = startBackground();
  await browser.run("applyRules()");
  await browser.run("Promise.all([applyRules(), applyRules()])");

  browser.failNextUpdate = true;
  await assert.rejects(browser.run("applyRules()"), /update failed/);
  await browser.run("applyRules()");
  assert.ok(browser.dynamicRules.length > 0);
});

test("pausing two sites at once keeps both", async () => {
  const browser = startBackground();
  await Promise.all(["uno.es", "dos.es"].map((hostname) => browser.send({ type: "togglePauseSite", hostname })));
  same(browser.local.pausedSites, ["uno.es", "dos.es"]);
});

test("only changes of the settings drop the cached state", async () => {
  const browser = startBackground();
  const changed = browser.chrome.storage.onChanged.listeners[0];
  const cached = () => browser.run("cachedState !== null");
  await browser.run("getState()");
  changed({ enabled: {} }, "session");
  changed({ cookiesRemoved: {} }, "local");
  assert.strictEqual(cached(), true);
  changed({ enabled: {} }, "local");
  assert.strictEqual(cached(), false);
});

test("closing a tab forgets its checkout alerts", async () => {
  const browser = startBackground();
  browser.session.alerted = ["7|tienda.es", "77|tienda.es"];
  await browser.chrome.tabs.onRemoved.listeners[0](7);
  same(browser.session.alerted, ["77|tienda.es"]);
});

module.exports = { startBackground, later, cookie };
