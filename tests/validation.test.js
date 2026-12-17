const { test } = require("node:test");
const assert = require("node:assert");
const { loadScript } = require("./load-script");

const { isValidHostname } = loadScript("src/validation.js");

test("isValidHostname accepts normal hostnames", () => {
  assert.strictEqual(isValidHostname("example.com"), true);
  assert.strictEqual(isValidHostname("shop.example.co.uk"), true);
  assert.strictEqual(isValidHostname("localhost"), true);
  assert.strictEqual(isValidHostname("xn--bcher-kva.example"), true);
});

test("isValidHostname rejects protocols, paths and spaces", () => {
  assert.strictEqual(isValidHostname("https://example.com"), false);
  assert.strictEqual(isValidHostname("example.com/cart"), false);
  assert.strictEqual(isValidHostname("exa mple.com"), false);
  assert.strictEqual(isValidHostname(""), false);
});

test("isValidHostname rejects empty labels and misplaced hyphens", () => {
  assert.strictEqual(isValidHostname("a..b"), false);
  assert.strictEqual(isValidHostname(".example.com"), false);
  assert.strictEqual(isValidHostname("example.com."), false);
  assert.strictEqual(isValidHostname("-example.com"), false);
  assert.strictEqual(isValidHostname("example-.com"), false);
});

test("isValidHostname rejects labels or names that are too long", () => {
  assert.strictEqual(isValidHostname("a".repeat(64) + ".com"), false);
  assert.strictEqual(isValidHostname("a".repeat(63) + ".com"), true);
  assert.strictEqual(isValidHostname(("a".repeat(50) + ".").repeat(5) + "com"), false);
});

test("isValidHostname rejects values that are not strings", () => {
  assert.strictEqual(isValidHostname(null), false);
  assert.strictEqual(isValidHostname(42), false);
  assert.strictEqual(isValidHostname(undefined), false);
});
