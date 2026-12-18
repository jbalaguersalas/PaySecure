const { test } = require("node:test");
const assert = require("node:assert");
const { loadScripts } = require("./load-script");

const { checkoutAlertHost, checkoutAlertKey, notificationIdFor, tabIdFromNotification,
  checkoutNotification } = loadScripts(["lists.js", "src/protection.js", "src/checkout.js"]);

test("checkoutAlertHost gives the shop to warn about", () => {
  const state = { enabled: true, paymentAlert: true, pausedSites: [] };
  assert.strictEqual(checkoutAlertHost("https://www.tienda.es/checkout", state), "tienda.es");
});

test("checkoutAlertHost returns null when there is nothing to warn about", () => {
  const state = { enabled: true, paymentAlert: true, pausedSites: [] };
  assert.strictEqual(checkoutAlertHost("https://tienda.es/productos", state), null);
  assert.strictEqual(checkoutAlertHost("https://tienda.es/checkout", { ...state, enabled: false }), null);
  assert.strictEqual(checkoutAlertHost("https://tienda.es/checkout", { ...state, paymentAlert: false }), null);
  assert.strictEqual(checkoutAlertHost("https://tienda.es/checkout", { ...state, pausedSites: ["tienda.es"] }), null);
});

test("one alert per tab and shop", () => {
  assert.strictEqual(checkoutAlertKey(3, "tienda.es"), "3|tienda.es");
  assert.strictEqual(checkoutAlertKey(4, "tienda.es"), "4|tienda.es");
});

test("the tab id is recovered from the notification id", () => {
  assert.strictEqual(notificationIdFor(3), "pay-3");
  assert.strictEqual(tabIdFromNotification("pay-3"), 3);
  assert.strictEqual(tabIdFromNotification("otro-3"), null);
});

test("the notification has the buttons where they exist (Chrome, Edge)", () => {
  const notification = checkoutNotification("tienda.es", true);
  assert.strictEqual(notification.title, "Estás a punto de pagar en tienda.es");
  assert.strictEqual(notification.iconUrl, "icons/icon128.png");
  assert.strictEqual(notification.buttons.length, 2);
  assert.strictEqual(notification.buttons[0].title, "Abrir ventana segura");
});

test("without buttons the whole notification is the button (Firefox)", () => {
  const notification = checkoutNotification("tienda.es", false);
  assert.strictEqual(notification.buttons, undefined);
  assert.ok(notification.message.startsWith("Pulsa aquí"));
});