const { test } = require("node:test");
const assert = require("node:assert");
const { loadScript } = require("./load-script");

const { isCheckoutUrl } = loadScript("lists.js");

test("isCheckoutUrl detects checkout paths", () => {
  assert.strictEqual(isCheckoutUrl("https://tienda.es/checkout"), true);
  assert.strictEqual(isCheckoutUrl("https://tienda.es/es/finalizar-compra/"), true);
  assert.strictEqual(isCheckoutUrl("https://tienda.es/cart/checkout?step=2"), true);
});

test("isCheckoutUrl detects checkout subdomains", () => {
  assert.strictEqual(isCheckoutUrl("https://checkout.tienda.es/"), true);
  assert.strictEqual(isCheckoutUrl("https://pay.tienda.es/"), true);
});

test("isCheckoutUrl ignores normal pages", () => {
  assert.strictEqual(isCheckoutUrl("https://tienda.es/productos/zapatillas"), false);
  assert.strictEqual(isCheckoutUrl("https://tienda.es/"), false);
});

test("isCheckoutUrl ignores payment gateways themselves", () => {
  assert.strictEqual(isCheckoutUrl("https://checkout.stripe.com/pay/abc"), false);
  assert.strictEqual(isCheckoutUrl("https://www.paypal.com/checkout"), false);
});

test("isCheckoutUrl ignores non-web URLs and garbage", () => {
  assert.strictEqual(isCheckoutUrl("chrome://settings/payments"), false);
  assert.strictEqual(isCheckoutUrl("not a url"), false);
});
