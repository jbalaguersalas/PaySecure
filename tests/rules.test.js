const { test } = require("node:test");
const assert = require("node:assert");
const { loadScripts, same } = require("./load-script");

const { buildRules, buildSafeRules, firstFreeSafeRuleId, RULE_IDS } = loadScripts([
  "lists.js", "rules.js"
]);

const state = { enabled: true, forceHttps: false, pausedSites: [] };
const httpState = { enabled: true, forceHttps: true, pausedSites: [] };
const offState = { enabled: false, forceHttps: true, pausedSites: ["tienda.es"] };

const idsOf = (rules) => rules.map((rule) => rule.id);


test("one blocking rule per tracker, with its priorities and resource types", () => {
  const rules = buildRules(state);
  const domainRule = rules.find((r) => r.id === 3001);
  assert.strictEqual(domainRule.action.type, "block");
  assert.strictEqual(domainRule.priority, 1);
  same(domainRule.condition.requestDomains, ["doubleclick.net"]);
  assert.strictEqual(domainRule.condition.domainType, "thirdParty");
  assert.ok(domainRule.condition.resourceTypes.includes("sub_frame"));
  assert.ok(domainRule.condition.resourceTypes.includes("websocket"));
});

test("rules from camouflaged paths use urlFilter and the shorter resource list", () => {
  const rule = buildRules(state).find((r) => r.id === 7501);
  assert.strictEqual(rule.condition.urlFilter, "/gtm.js?id=GTM-");
  same(rule.condition.resourceTypes, ["script", "image", "xmlhttprequest", "ping", "other"]);
});

test("payment rules beat the blocking ones and the paused sites beat the payments", () => {
  const rules = buildRules(state);
  const paymentRequests = rules.find((r) => r.id === RULE_IDS.ALLOW_PAYMENT_REQUESTS);
  const paymentPages = rules.find((r) => r.id === RULE_IDS.ALLOW_PAYMENT_PAGES);
  assert.strictEqual(paymentRequests.action.type, "allow");
  assert.strictEqual(paymentRequests.priority, 2);
  assert.ok(paymentRequests.condition.requestDomains.length > 10);
  assert.strictEqual(paymentPages.action.type, "allowAllRequests");
  same(paymentPages.condition.resourceTypes, ["main_frame"]);
});

test("each blocking rule id is used only once", () => {
  const ids = idsOf(buildRules(state));
  assert.strictEqual(new Set(ids).size, ids.length);
});

test("forceHttps adds the http->https upgrade rule", () => {
  assert.ok(idsOf(buildRules(state)).includes(RULE_IDS.FORCE_HTTPS) === false);
  const rule = buildRules(httpState).find((r) => r.id === RULE_IDS.FORCE_HTTPS);
  assert.strictEqual(rule.action.type, "upgradeScheme");
  assert.strictEqual(rule.condition.urlFilter, "|http://");
  same(rule.condition.excludedRequestDomains, ["localhost", "local"]);
});

test("the local network is never forced to https, also in the safe window", () => {
  const forced = buildRules(httpState).find((r) => r.id === RULE_IDS.ALLOW_LOCAL_HTTP);
  const [upgrade, , safe] = buildSafeRules(5, 80000);
  assert.strictEqual(forced.action.type, "allow");
  assert.strictEqual(safe.action.type, "allow");
  assert.strictEqual(safe.priority, upgrade.priority);
  same(upgrade.condition.excludedRequestDomains, ["localhost", "local"]);
  assert.ok(upgrade.condition.resourceTypes.includes("main_frame"));
  assert.deepStrictEqual([...safe.condition.resourceTypes], [...upgrade.condition.resourceTypes]);
  for (const rule of [forced, safe]) {
    const local = new RegExp(rule.condition.regexFilter);
    for (const url of ["http://10.0.0.1/", "http://127.0.0.1:8080/x", "http://192.168.1.1/", "http://172.16.0.5/", "http://172.31.9.9/"]) {
      assert.ok(local.test(url), url);
    }
    for (const url of ["http://8.8.8.8/", "http://172.32.0.1/", "http://100.1.1.1/", "http://10.ejemplo.com/",
      "http://192.168.1.1.ejemplo.com/", "http://tienda.es/?ip=http://10.0.0.1/", "https://10.0.0.1/"]) {
      assert.ok(!local.test(url), url);
    }
  }
});

test("paused sites are allowed everywhere, above the payment rules", () => {
  const rule = buildRules({ enabled: true, forceHttps: false, pausedSites: ["tienda.es"] })
    .find((r) => r.id === RULE_IDS.ALLOW_PAUSED_SITES);
  assert.strictEqual(rule.action.type, "allowAllRequests");
  assert.strictEqual(rule.priority, 3);
  same(rule.condition.resourceTypes, ["main_frame"]);
});

test("with the protection off no rule is added", () => {
  same(buildRules(offState), []);
});

test("safe window rules upgrade https and block third-party beacons per tab", () => {
  const rules = buildSafeRules(5, 80000);
  assert.ok(rules.every((rule) => rule.condition.tabIds[0] === 5));
  assert.strictEqual(rules[0].action.type, "upgradeScheme");
  assert.strictEqual(rules[0].priority, 4);
  assert.strictEqual(rules[1].action.type, "block");
  same(rules[1].condition.resourceTypes, ["ping", "websocket"]);
  assert.ok(rules[1].condition.excludedRequestDomains.includes("paypal.com"));
});

test("firstFreeSafeRuleId skips the ids already in use", () => {
  assert.strictEqual(firstFreeSafeRuleId({}), 80000);
  assert.strictEqual(firstFreeSafeRuleId({ 1: [80000, 80001, 80002] }), 80003);
  assert.strictEqual(firstFreeSafeRuleId({ 1: [80000, 80001], 2: [80003, 80004, 80005] }), 80006);
});