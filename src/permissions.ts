const SITE_ACCESS = { origins: ["<all_urls>"] };
const PERMISSION_FEATURES: Feature[] = ["fingerprint", "autoClean"];

function hasSiteAccess(): Promise<boolean> {
  return chrome.permissions.contains(SITE_ACCESS).catch(() => false);
}

async function setFeature(feature: Feature, value: boolean): Promise<StatusReply> {
  const response = await chrome.runtime.sendMessage({ type: "setSetting", key: feature, value: value });
  if (!response || !response.ok) {
    throw new Error(response ? response.error : "Sin respuesta");
  }
  return response;
}

// Fingerprint protection and auto clean share the optional <all_urls>
// permission: asked when the first is turned on, returned when both are off.
// chrome.permissions.request() only works right after a click, so call this
// straight from the click handler, with no await before it.
function requestFeature(feature: Feature): Promise<boolean> {
  if (!PERMISSION_FEATURES.includes(feature)) {
    return Promise.resolve(false);
  }

  // Note the feature in case the prompt closes the popup (Windows): background.js
  // finishes the job when the permission is granted. The timestamp lets it
  // ignore old notes.
  chrome.storage.session.set({ pendingFeature: { feature: feature, at: Date.now() } }).catch(() => {});

  return chrome.permissions.request(SITE_ACCESS)
    .then(async (granted) => {
      if (granted) {
        await setFeature(feature, true);
      }
      await chrome.storage.session.remove("pendingFeature");
      return granted;
    })
    .catch(async () => {
      // cancelled or failed: same as "no"
      await chrome.storage.session.remove("pendingFeature").catch(() => {});
      return false;
    });
}

// Give the permission back when no feature needs it any more.
async function disableFeature(feature: Feature) {
  const response = await setFeature(feature, false);
  const state = response.state;
  if (!state.autoClean && !state.fingerprint) {
    await chrome.permissions.remove(SITE_ACCESS).catch(() => {});
  }
  return response;
}

function onSiteAccessChange(callback: () => void): void {
  chrome.permissions.onAdded.addListener(() => callback());
  chrome.permissions.onRemoved.addListener(() => callback());
}

// Always use the thousands separator ("6.500"); es-ES skips it for 4 digits by default.
function formatNumber(value: number): string {
  return new Intl.NumberFormat("es-ES", { useGrouping: "always" }).format(value);
}

// popup.ts and welcome.ts use these as globals, and the tests read them from `self`
// (see tests/load-script.js).
Object.assign(self, { hasSiteAccess, requestFeature, disableFeature, onSiteAccessChange, formatNumber });
