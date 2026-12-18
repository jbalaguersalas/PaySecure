const SETTING_KEYS = ["enabled", "forceHttps", "autoClean", "fingerprint", "paymentAlert"];

function isValidSetting(key, value) {
  return SETTING_KEYS.includes(key) && typeof value === "boolean";
}

// Everything except fingerprint alerts is only accepted from the extension's own pages.
function isFromExtensionPage(sender, extensionId, extensionUrl) {
  return sender.id === extensionId && Boolean(sender.url) && sender.url.startsWith(extensionUrl);
}

// Alerts come from fingerprint-bridge.js, so they come from a web page.
function isValidFingerprintAlert(message, sender) {
  return Boolean(sender.tab) && FINGERPRINT_KINDS.includes(message.kind);
}

// Adds the hostname to the paused list, or removes it if it was already there.
// The hostname must be valid (isValidHostname).
function togglePausedSite(pausedSites, hostname) {
  const site = hostname.toLowerCase();
  return pausedSites.includes(site)
    ? pausedSites.filter((paused) => paused !== site)
    : [...pausedSites, site];
}

// The browser loads this as a plain script, and the tests read these from `self`
// (see tests/load-script.js).
Object.assign(self, { SETTING_KEYS, isValidSetting, isFromExtensionPage, isValidFingerprintAlert, togglePausedSite });
