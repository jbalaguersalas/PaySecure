const SETTING_KEYS: SettingKey[] = ["enabled", "forceHttps", "autoClean", "fingerprint", "paymentAlert"];

function isValidSetting(key: unknown, value: unknown): key is SettingKey {
  return SETTING_KEYS.includes(key as SettingKey) && typeof value === "boolean";
}

// Everything except fingerprint alerts is only accepted from the extension's own pages.
function isFromExtensionPage(sender: MessageSender, extensionId: string, extensionUrl: string): boolean {
  return sender.id === extensionId && Boolean(sender.url) && sender.url!.startsWith(extensionUrl);
}

// Alerts come from fingerprint-bridge.js, so they come from a web page.
function isValidFingerprintAlert(message: { kind?: unknown }, sender: MessageSender): boolean {
  return Boolean(sender.tab) && FINGERPRINT_KINDS.includes(message.kind as string);
}

// Adds the hostname to the paused list, or removes it if it was already there.
// The hostname must be valid (isValidHostname).
function togglePausedSite(pausedSites: string[], hostname: string): string[] {
  const site = hostname.toLowerCase();
  return pausedSites.includes(site)
    ? pausedSites.filter((paused) => paused !== site)
    : [...pausedSites, site];
}

// The browser loads this as a plain script, and the tests read these from `self`
// (see tests/load-script.js).
Object.assign(self, { SETTING_KEYS, isValidSetting, isFromExtensionPage, isValidFingerprintAlert, togglePausedSite });
