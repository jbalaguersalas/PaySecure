const { test } = require("node:test");
const assert = require("node:assert");
const { loadScripts, same } = require("./load-script");

const { buildRules, buildSafeRules, firstFreeSafeRuleId, RULE_IDS } = loadScripts([
  "lists.js", "src/rules.js"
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
  same(rule.condition.excludedRequestDomains, ["localhost", "127.0.0.1"]);
});

test("paused sites are allowed everywhere, above the payment rules", () => {
  const rule = buildRules({ enabled: true, forceHttps: false, pausedSites: ["tienda.es"] })
    .find((r) => r.id === RULE_IDS.ALLOW_PAUSED_SITES);
  assert.strictEqual(rule.action.type, "allowAllRequests");
  assert.strictEqual(rule.priority, 3);
  same(rule.condition.resourceTypes, ["main_frame", "sub_frame"]);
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
  assert.strictEqual(firstFreeSafeRuleId({ 1: [80000, 80001] }), 80002);
  assert.strictEqual(firstFreeSafeRuleId({ 1: [80000], 2: [80002, 80003] }), 80004);
});