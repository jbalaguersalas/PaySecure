const { test } = require("node:test");
const assert = require("node:assert");
const { loadScripts, same } = require("./load-script");

const { excludePatterns, buildFingerprintScripts, FP_SCRIPT_IDS } = loadScripts(["lists.js", "fingerprint-scripts.js"]);

test("excludePatterns covers each domain and its subdomains, once", () => {
  same(excludePatterns(["paypal.com", "bbva.es", "paypal.com"]), [
    "*://paypal.com/*", "*://*.paypal.com/*",
    "*://bbva.es/*", "*://*.bbva.es/*"
  ]);
});

test("the scripts skip payment, antifraud, login and paused sites", () => {
  const [mainWorld] = buildFingerprintScripts(["tienda.es"], true);
  assert.ok(mainWorld.excludeMatches.includes("*://tienda.es/*"));
  assert.ok(mainWorld.excludeMatches.includes("*://*.paypal.com/*"));
});

test("there is one script per world, with their ids", () => {
  const scripts = buildFingerprintScripts([], true);
  same(scripts.map((script) => [script.id, script.world]), [
    [FP_SCRIPT_IDS[0], "MAIN"],
    [FP_SCRIPT_IDS[1], "ISOLATED"]
  ]);
});

test("matchOriginAsFallback is only set when asked (old browsers reject it)", () => {
  assert.ok(buildFingerprintScripts([], true).every((script) => script.matchOriginAsFallback === true));
  assert.ok(buildFingerprintScripts([], false).every((script) => !("matchOriginAsFallback" in script)));
});
