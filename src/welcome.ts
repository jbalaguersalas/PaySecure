function $<T extends HTMLElement = HTMLElement>(id: string): T {
  const element = document.getElementById(id);
  if (!element) {
    throw new Error("Falta #" + id);
  }
  return element as T;
}

const OPTIONS: Record<Feature, { toggle: HTMLInputElement; status: HTMLElement; card: HTMLElement }> = {
  fingerprint: { toggle: $<HTMLInputElement>("fingerprintToggle"), status: $("fingerprintStatus"), card: $("fingerprintCard") },
  autoClean: { toggle: $<HTMLInputElement>("autoCleanToggle"), status: $("autoCleanStatus"), card: $("autoCleanCard") }
};
const FEATURES = Object.keys(OPTIONS) as Feature[];

const dialog = $<HTMLDialogElement>("permissionDialog");
const dialogContinue = $<HTMLButtonElement>("dialogContinue");
const dialogCancel = $<HTMLButtonElement>("dialogCancel");
const trackerCount = $("trackerCount");

let pendingFeature: Feature | null = null; // feature waiting for the permission

// Same theme the user picked in the popup.
chrome.storage.local.get({ theme: null }).then((saved) => {
  if (saved.theme) {
    document.documentElement.dataset.theme = saved.theme as string;
  }
});

async function render() {
  try {
    const [status, access] = await Promise.all([
      chrome.runtime.sendMessage({ type: "getStatus" }) as Promise<Reply | undefined>,
      hasSiteAccess()
    ]);
    if (!status || !status.ok || !("state" in status)) {
      return;
    }
    for (const feature of FEATURES) {
      const ui = OPTIONS[feature];
      // On means the setting is on and the permission was granted.
      const on = Boolean(status.state[feature]) && access;
      ui.toggle.checked = on;
      ui.toggle.disabled = false;
      ui.card.classList.toggle("is-on", on);
      ui.status.textContent = on ? "Activada" : "Desactivada";
    }
  } catch (error) {
    // background.js may still be starting: retry shortly.
    setTimeout(render, 500);
  }
}

for (const feature of FEATURES) {
  const ui = OPTIONS[feature];
  ui.toggle.addEventListener("change", async () => {
    const wantOn = ui.toggle.checked;
    ui.toggle.checked = !wantOn; // render() draws the real state

    if (!wantOn) {
      ui.toggle.disabled = true;
      await disableFeature(feature).catch(() => {});
      await render();
      return;
    }

    if (await hasSiteAccess()) {
      // Permission already granted for the other feature: turn on directly.
      ui.toggle.disabled = true;
      await setFeature(feature, true).catch(() => {});
      await render();
      return;
    }

    // Explain the permission before the browser asks.
    pendingFeature = feature;
    dialog.showModal();
    dialogContinue.focus();
  });
}

// This click has to trigger the browser prompt, so no await before it.
dialogContinue.addEventListener("click", () => {
  const feature = pendingFeature;
  pendingFeature = null;
  dialog.close();
  if (!feature) {
    return;
  }
  OPTIONS[feature].toggle.disabled = true;
  requestFeature(feature).then(render);
});

dialogCancel.addEventListener("click", () => dialog.close());

// Closing the dialog ("Ahora no" or Esc) activates nothing.
dialog.addEventListener("close", () => {
  pendingFeature = null;
  render();
});

// Refresh when the permission or settings change elsewhere.
onSiteAccessChange(render);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.fingerprint || changes.autoClean)) {
    render();
  }
});

fetch(chrome.runtime.getURL("rules/easyprivacy_index.json"))
  .then((response) => response.json())
  .then((index: Record<number, string>) => {
    // Our trackers plus EasyPrivacy's, without duplicates.
    const names = new Set([...Object.values(RULE_INDEX).map((e) => e.label), ...Object.values(index)]);
    const total = names.size;
    const rounded = Math.floor(total / 100) * 100;
    trackerCount.textContent = "más de " + formatNumber(rounded);
  })
  .catch(() => {});

render();
