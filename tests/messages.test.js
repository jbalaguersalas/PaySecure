const { test } = require("node:test");
const assert = require("node:assert");
const { loadScripts, same } = require("./load-script");

const { isValidSetting, isFromExtensionPage, isValidFingerprintAlert, togglePausedSite } = loadScripts(["lists.js", "src/messages.js"]);

test("only known settings with a boolean value are accepted", () => {
  assert.strictEqual(isValidSetting("enabled", true), true);
  assert.strictEqual(isValidSetting("forceHttps", false), true);
  assert.strictEqual(isValidSetting("pausedSites", ["tienda.es"]), false);
  assert.strictEqual(isValidSetting("theme", "dark"), false);
  assert.strictEqual(isValidSetting("enabled", "true"), false);
});

test("messages are only accepted from our own pages", () => {
  const sender = { id: "abc", url: "chrome-extension://abc/popup.html" };
  assert.strictEqual(isFromExtensionPage(sender, "abc", "chrome-extension://abc/"), true);
  assert.strictEqual(isFromExtensionPage({ url: "chrome-extension://abc/popup.html" }, "abc", "chrome-extension://abc/"), false);
  assert.strictEqual(isFromExtensionPage({ id: "abc", url: "https://tienda.es/" }, "abc", "chrome-extension://abc/"), false);
  assert.strictEqual(isFromExtensionPage({ id: "abc" }, "abc", "chrome-extension://abc/"), false);
});

test("fingerprint alerts are only accepted from a tab with a known kind", () => {
  assert.strictEqual(isValidFingerprintAlert({ kind: "Canvas" }, { tab: { id: 1 } }), true);
  assert.strictEqual(isValidFingerprintAlert({ kind: "Truco" }, { tab: { id: 1 } }), false);
  assert.strictEqual(isValidFingerprintAlert({ kind: "Canvas" }, {}), false);
});

test("pausing a site adds it, and pausing it again removes it", () => {
  same(togglePausedSite([], "Tienda.es"), ["tienda.es"]);
  same(togglePausedSite(["tienda.es"], "tienda.ES"), []);
  same(togglePausedSite(["otra.es"], "tienda.es"), ["otra.es", "tienda.es"]);
});