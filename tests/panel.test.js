const { test } = require("node:test");
const assert = require("node:assert");
const { loadScripts, same } = require("./load-script");

const { parseTabUrl, parseBadgeTotal, groupMatchedRules, sumCounts, describeRule,
  categoryShortName, countKnownTrackers, connectionInfo, pendingLabel,
  fingerprintStatusText, autoCleanStatusText, removedCookiesMessage } = loadScripts([
    "lists.js", "permissions.js", "src/panel.js"
  ]);

const easyPrivacyIndex = { 101: "analytics doubleclick net" };

test("parseTabUrl drops www. and detects http", () => {
  same(parseTabUrl("https://www.tienda.es/carrito"), { host: "tienda.es", isHttps: true });
  same(parseTabUrl("http://tienda.es/"), { host: "tienda.es", isHttps: false });
  assert.strictEqual(parseTabUrl("chrome://extensions"), null);
  assert.strictEqual(parseTabUrl("not a url"), null);
});

test("parseBadgeTotal reads the badge text and falls back to 0", () => {
  assert.strictEqual(parseBadgeTotal("12"), 12);
  assert.strictEqual(parseBadgeTotal(""), 0);
  assert.strictEqual(parseBadgeTotal("··"), 0);
});

test("groupMatchedRules counts each tracker and sorts by hits", () => {
  const items = groupMatchedRules([
    { rule: { rulesetId: "easyprivacy", ruleId: 101 } },
    { rule: { rulesetId: "rules", ruleId: 3001 } },
    { rule: { rulesetId: "rules", ruleId: 3001 } },
    { rule: { rulesetId: "rules", ruleId: 90002 } }, // allowed pages: not a tracker
    { rule: { rulesetId: "rules", ruleId: 4242 } } // unknown rule: ignored
  ], easyPrivacyIndex);

  same(items.map((i) => [i.label, i.count]), [
    ["doubleclick.net", 2],
    ["analytics doubleclick net", 1]
  ]);
  assert.strictEqual(items[0].ruleId, "3|doubleclick.net");
});

test("groupMatchedRules keeps EasyPrivacy labels out when missing", () => {
  same(groupMatchedRules([{ rule: { rulesetId: "easyprivacy", ruleId: 999 } }], {}), []);
});

test("sumCounts adds the blocked requests of the list", () => {
  assert.strictEqual(sumCounts([{ count: 2 }, { count: 30 }]), 32);
  assert.strictEqual(sumCounts([]), 0);
});

test("describeRule returns the tracker label and its category", () => {
  same(describeRule({ rulesetId: "rules", ruleId: 3001 }, {}), {
    label: "doubleclick.net", categoryId: 3
  });
  assert.strictEqual(describeRule({ rulesetId: "rules", ruleId: 90001 }, {}), null);
});

test("categoryShortName gives the short name of a category", () => {
  assert.strictEqual(categoryShortName(3), "Publicidad");
  assert.strictEqual(categoryShortName(99), "");
});

test("countKnownTrackers counts ours and EasyPrivacy's without duplicates", () => {
  const index = { 1: "doubleclick.net" }; // already ours
  const total = countKnownTrackers(index);
  assert.ok(total > 100);
  assert.strictEqual(total, countKnownTrackers({}));
  assert.strictEqual(countKnownTrackers({ 1: "nuevo.example" }), total + 1);
});

test("connectionInfo says how the connection is", () => {
  same(connectionInfo(true), { text: "Cifrada", title: "Conexión cifrada (HTTPS)" });
  assert.strictEqual(connectionInfo(false).text, "No cifrada");
});

test("pendingLabel shows how many blocks are missing from the list", () => {
  assert.strictEqual(pendingLabel(12, 5), "+7 más · actualizar");
  assert.strictEqual(pendingLabel(5, 5), "+0 más · actualizar");
});

test("fingerprintStatusText spells out the attempts in singular and plural", () => {
  assert.strictEqual(fingerprintStatusText([]), "Protegida · sin intentos en esta página");
  assert.strictEqual(fingerprintStatusText(["Canvas"]), "1 intento frenado");
  assert.strictEqual(fingerprintStatusText(["Canvas", "WebGL"]), "2 intentos frenados");
});

test("autoCleanStatusText shows the running total when it is on", () => {
  assert.strictEqual(autoCleanStatusText(false, 0), "Borra cookies de rastreo al instante");
  assert.strictEqual(autoCleanStatusText(true, 1), "Activa · 1 cookie eliminada");
  assert.strictEqual(autoCleanStatusText(true, 1500), "Activa · 1.500 cookies eliminadas");
});

test("removedCookiesMessage keeps the texts of the panel", () => {
  assert.strictEqual(removedCookiesMessage(0), "No había cookies de rastreo en esta web.");
  assert.ok(removedCookiesMessage(1).startsWith("1 cookie de rastreo borrada."));
  assert.ok(removedCookiesMessage(3).startsWith("3 cookies de rastreo borradas."));
});