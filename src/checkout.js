// The shop host to warn about, or null when no warning applies
// (not a checkout, alerts off, or the shop is paused).
function checkoutAlertHost(url, state) {
  if (!isCheckoutUrl(url) || !state.enabled || !state.paymentAlert) {
    return null;
  }
  const host = new URL(url).hostname.replace(/^www\./, "");
  return matchesAny(host, state.pausedSites) ? null : host;
}

// One alert per tab and shop.
function checkoutAlertKey(tabId, host) {
  return tabId + "|" + host;
}

function notificationIdFor(tabId) {
  return "pay-" + tabId;
}

function tabIdFromNotification(notificationId) {
  return notificationId.startsWith("pay-") ? Number(notificationId.slice(4)) : null;
}

// Firefox has no notification buttons: there the whole notification is the button.
function checkoutNotification(host, withButtons) {
  const notification = {
    type: "basic",
    iconUrl: "icons/icon128.png",
    title: "Estás a punto de pagar en " + host,
    message: withButtons
      ? "Puedes terminar la compra en una ventana aparte, con protección reforzada. Tu carrito se mantiene."
      : "Pulsa aquí para terminar la compra en una ventana aparte, con protección reforzada. Tu carrito se mantiene.",
    priority: 1
  };
  if (withButtons) {
    notification.buttons = [{ title: "Abrir ventana segura" }, { title: "Ahora no" }];
  }
  return notification;
}

// The browser loads this as a plain script, and the tests read these from `self`
// (see tests/load-script.js).
Object.assign(self, { checkoutAlertHost, checkoutAlertKey, notificationIdFor, tabIdFromNotification, checkoutNotification });
