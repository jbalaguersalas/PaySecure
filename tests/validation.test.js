const { test } = require("node:test");
const assert = require("node:assert");
const { loadScript } = require("./load-script");

const { isValidHostname, validateRuntimeMessage, validateState } = loadScript("src/validation.js");

const validState = {
  enabled: true,
  forceHttps: true,
  autoClean: false,
  fingerprint: false,
  paymentAlert: true,
  pausedSites: ["example.com"],
};

test("isValidHostname accepts normal hostnames", () => {
  assert.strictEqual(isValidHostname("example.com"), true);
  assert.strictEqual(isValidHostname("shop.example.co.uk"), true);
});

test("isValidHostname rejects protocols, paths and spaces", () => {
  assert.strictEqual(isValidHostname("https://example.com"), false);
  assert.strictEqual(isValidHostname("example.com/cart"), false);
  assert.strictEqual(isValidHostname("exa mple.com"), false);
  assert.strictEqual(isValidHostname("-example.com"), false);
  assert.strictEqual(isValidHostname(""), false);
});

test("isValidHostname rejects values that are not strings", () => {
  assert.strictEqual(isValidHostname(null), false);
  assert.strictEqual(isValidHostname(42), false);
});

test("validateState accepts a complete state", () => {
  assert.strictEqual(validateState(validState).valid, true);
});

test("validateState reports a wrong type and a bad hostname", () => {
  const result = validateState({ ...validState, enabled: "yes", pausedSites: ["not a host"] });
  assert.strictEqual(result.valid, false);
  assert.strictEqual(result.errors.length, 2);
});

test("validateRuntimeMessage rejects unknown types and non-objects", () => {
  assert.strictEqual(validateRuntimeMessage(null).valid, false);
  assert.strictEqual(validateRuntimeMessage({ type: "deleteEverything" }).valid, false);
});

test("validateRuntimeMessage checks setSetting values", () => {
  assert.strictEqual(validateRuntimeMessage({ type: "setSetting", key: "autoClean", value: true }).valid, true);
  assert.strictEqual(validateRuntimeMessage({ type: "setSetting", key: "autoClean", value: "true" }).valid, false);
});

test("validateRuntimeMessage checks the hostname of togglePauseSite", () => {
  assert.strictEqual(validateRuntimeMessage({ type: "togglePauseSite", hostname: "example.com" }).valid, true);
  assert.strictEqual(validateRuntimeMessage({ type: "togglePauseSite", hostname: "example.com/x" }).valid, false);
});
