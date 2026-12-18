const { test } = require("node:test");
const assert = require("node:assert");
const { loadScripts } = require("./load-script");

const { isProtectedDomain, isPaymentDomain, isFingerprintExempt, matchesAny } = loadScripts([
  "lists.js", "src/protection.js"
]);

const state = { pausedSites: ["tienda.es"] };

test("matchesAny matches the domain itself and any subdomain", () => {
  assert.strictEqual(matchesAny("paypal.com", ["paypal.com"]), true);
  assert.strictEqual(matchesAny("www.paypal.com", ["paypal.com"]), true);
  assert.strictEqual(matchesAny("paypal.com", ["www.paypal.com"]), true);
  assert.strictEqual(matchesAny("notpaypal.com", ["paypal.com"]), false);
  assert.strictEqual(matchesAny("paypalcom", ["paypal.com"]), false);
});

test("isPaymentDomain matches subdomains of a gateway", () => {
  assert.strictEqual(isPaymentDomain("stripe.com"), true);
  assert.strictEqual(isPaymentDomain("checkout.stripe.com"), true);
  assert.strictEqual(isPaymentDomain("stripe.com.evil.example"), false);
});

test("cookies of paused sites are protected", () => {
  assert.strictEqual(isProtectedDomain({ domain: ".tienda.es" }, state), true);
  assert.strictEqual(isProtectedDomain({ domain: "tienda.es" }, state), true);
  assert.strictEqual(isProtectedDomain({ domain: "tienda.com" }, state), false);
});

test("cookies of payment gateways and login providers are protected", () => {
  assert.strictEqual(isProtectedDomain({ domain: "www.paypal.com" }, { pausedSites: [] }), true);
  assert.strictEqual(isProtectedDomain({ domain: ".google.com" }, { pausedSites: [] }), true);
  assert.strictEqual(isProtectedDomain({ domain: "doubleclick.net" }, { pausedSites: [] }), false);
});

test("fingerprint protection is off on payment, antifraud and login sites", () => {
  assert.strictEqual(isFingerprintExempt("checkout.stripe.com", "https://checkout.stripe.com/pay", false), true);
  assert.strictEqual(isFingerprintExempt("accounts.google.com", "https://accounts.google.com/", false), true);
  assert.strictEqual(isFingerprintExempt("www.hcaptcha.com", "https://www.hcaptcha.com/x", false), true);
});

test("fingerprint protection is off on checkout pages and paused sites", () => {
  assert.strictEqual(isFingerprintExempt("tienda.com", "https://tienda.com/checkout", false), true);
  assert.strictEqual(isFingerprintExempt("tienda.com", "https://tienda.com/", true), true);
});

test("fingerprint protection is off without a host, and on for a normal shop", () => {
  assert.strictEqual(isFingerprintExempt(null, "chrome://settings", false), true);
  assert.strictEqual(isFingerprintExempt("tienda.com", "https://tienda.com/producto", false), false);
});