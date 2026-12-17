// =============================================================
// PaySecure v10 - welcome.js
// Página de bienvenida: se abre sola la primera vez que se instala.
// Permite activar la protección de huella y la limpieza automática.
// La gestión del permiso está en permissions.js (compartido).
// =============================================================

const OPTIONS = {
  fingerprint: { toggle: document.getElementById("fingerprintToggle"), status: document.getElementById("fingerprintStatus"), card: document.getElementById("fingerprintCard") },
  autoClean: { toggle: document.getElementById("autoCleanToggle"), status: document.getElementById("autoCleanStatus"), card: document.getElementById("autoCleanCard") }
};

const dialog = document.getElementById("permissionDialog");
const dialogContinue = document.getElementById("dialogContinue");
const dialogCancel = document.getElementById("dialogCancel");
const trackerCount = document.getElementById("trackerCount");

let pendingFeature = null; // Función que espera el permiso

// ---------- Tema (el mismo que eligió el usuario en el panel) ----------
chrome.storage.local.get({ theme: null }).then((saved) => {
  if (saved.theme) {
    document.documentElement.dataset.theme = saved.theme;
  }
});

// ---------- Pintar el estado real ----------
async function render() {
  try {
    const [status, access] = await Promise.all([
      chrome.runtime.sendMessage({ type: "getStatus" }),
      hasSiteAccess()
    ]);
    if (!status || !status.ok) {
      return;
    }
    for (const [feature, ui] of Object.entries(OPTIONS)) {
      // Activada = el ajuste está encendido Y Chrome nos dio el permiso.
      const on = Boolean(status.state[feature]) && access;
      ui.toggle.checked = on;
      ui.toggle.disabled = false;
      ui.card.classList.toggle("is-on", on);
      ui.status.textContent = on ? "Activada" : "Desactivada";
    }
  } catch (error) {
    // Si background.js aún arranca, lo reintentamos en un momento.
    setTimeout(render, 500);
  }
}

// ---------- Interruptores ----------
for (const [feature, ui] of Object.entries(OPTIONS)) {
  ui.toggle.addEventListener("change", async () => {
    const wantOn = ui.toggle.checked;
    ui.toggle.checked = !wantOn; // El estado real lo pinta render()

    if (!wantOn) {
      ui.toggle.disabled = true;
      await disableFeature(feature).catch(() => {});
      await render();
      return;
    }

    if (await hasSiteAccess()) {
      // Ya teníamos el permiso (lo dio para la otra función): activamos directamente.
      ui.toggle.disabled = true;
      await setFeature(feature, true).catch(() => {});
      await render();
      return;
    }

    // Antes de que Chrome pida el permiso, lo explicamos con calma.
    pendingFeature = feature;
    dialog.showModal();
    dialogContinue.focus();
  });
}

// "Continuar": este clic es el que permite a Chrome mostrar su aviso.
dialogContinue.addEventListener("click", () => {
  const feature = pendingFeature;
  pendingFeature = null;
  dialog.close();
  if (!feature) {
    return;
  }
  OPTIONS[feature].toggle.disabled = true;
  requestFeature(feature).then(render); // Sin "await" antes: regla de Chrome
});

dialogCancel.addEventListener("click", () => dialog.close());

// Cerrar el aviso (con "Ahora no" o la tecla Esc) = no activar nada.
dialog.addEventListener("close", () => {
  pendingFeature = null;
  render();
});

// ---------- Mantenerse al día ----------
// Si el permiso o los ajustes cambian desde otro sitio (el panel,
// chrome://extensions...), la página se actualiza sola.
onSiteAccessChange(render);
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && (changes.fingerprint || changes.autoClean)) {
    render();
  }
});

// Número real de rastreadores conocidos.
fetch(chrome.runtime.getURL("rules/easyprivacy_index.json"))
  .then((response) => response.json())
  .then((index) => {
    // Nuestros rastreadores (lists.js) + los de EasyPrivacy, sin repetir.
    const names = new Set([...Object.values(RULE_INDEX).map((e) => e.label), ...Object.values(index)]);
    const total = names.size;
    const rounded = Math.floor(total / 100) * 100;
    trackerCount.textContent = "más de " + formatNumber(rounded);
  })
  .catch(() => {});

render();
