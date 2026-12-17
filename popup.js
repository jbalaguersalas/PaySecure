// =============================================================
// PaySecure v10 - popup.js
// Controla el panel que aparece al pulsar el icono.
// Solo habla con background.js y con Chrome. Nunca con internet.
// Las listas (CATEGORIES, RULE_INDEX, PAYMENT_DOMAINS,
// TRACKING_COOKIE_PATTERNS, isCheckoutUrl...) vienen de lists.js.
// Los permisos (requestFeature, disableFeature...) de permissions.js.
// La licencia (checkProStatus, LICENSE_CONFIG) de license.js.
// =============================================================

// ---------- Elementos de la interfaz ----------
const root = document.documentElement;
const $ = (id) => document.getElementById(id);

const mainView = $("mainView");
const settingsView = $("settingsView");
const themeToggle = $("themeToggle");
const settingsButton = $("settingsButton");
const backButton = $("backButton");

const heroTitle = $("heroTitle");
const heroSite = $("heroSite");
const heroText = $("heroText");
const connection = $("connection");
const counterBlock = $("counterBlock");
const totalCount = $("totalCount");

const paymentCard = $("paymentCard");
const safeWindowButton = $("safeWindowButton");
const safeCard = $("safeCard");

const fpCard = $("fpCard");
const fpStatus = $("fpStatus");
const fpKinds = $("fpKinds");
const fpEnableButton = $("fpEnableButton");
const fingerprintToggle = $("fingerprintToggle");
const permissionTitle = $("permissionTitle");
const statsCard = $("statsCard");
const blockedList = $("blockedList");
const blockedEmpty = $("blockedEmpty");
const refreshButton = $("refreshButton");

const siteCard = $("siteCard");
const cookieButton = $("cookieButton");
const pauseButton = $("pauseButton");
const pauseLabel = $("pauseLabel");
const scanButton = $("scanButton");
const actionMessage = $("actionMessage");

const permissionCard = $("permissionCard");
const permissionContinue = $("permissionContinue");
const permissionCancel = $("permissionCancel");
const enabledToggle = $("enabledToggle");
const paymentAlertToggle = $("paymentAlertToggle");
const autoCleanToggle = $("autoCleanToggle");
const autoCleanText = $("autoCleanText");
const httpsToggle = $("httpsToggle");
const domainCount = $("domainCount");
const versionText = $("versionText");
const supportButton = $("supportButton");
const proBadge = $("proBadge");
const welcomeLink = $("welcomeLink");

const connectionText = $("connectionText");

// ¿Puede este navegador contar los bloqueos? Chrome y Edge, sí.
// Firefox no ofrece esa función a las extensiones (la protección
// funciona igual, solo que sin contador).
const CAN_COUNT = typeof chrome.declarativeNetRequest.getMatchedRules === "function";

// Chrome solo deja pedir el detalle de bloqueos 20 veces cada 10 minutos.
// El número se actualiza al instante (sin límite) y la lista, con calma.
const LIVE_INTERVAL_MS = 500;
const DETAIL_INTERVAL_MS = 30000;
const FIRST_DETAIL_MS = 3000;

// ---------- Datos mientras el panel está abierto ----------
let state = null;
let siteAccess = false;
let cookiesRemoved = 0;
let safeTab = false;
let fingerprintKinds = [];
let pendingFeature = null; // Función que espera el permiso ("autoClean" o "fingerprint")
let currentTab = null;
let currentHost = null;
let currentIsHttps = false;

let liveTotal = 0;
let detailItems = [];
let knownRuleIds = new Set();
let easyPrivacyIndex = {};
let lastDetailFetch = 0;
let detailTimer = null;
let detailFetches = 0;

// ---------- Utilidades ----------

function send(message) {
  return chrome.runtime.sendMessage(message);
}

function applyStatus(response) {
  if (!response || !response.ok) {
    throw new Error(response ? response.error : "Sin respuesta");
  }
  state = response.state;
  siteAccess = response.siteAccess;
  cookiesRemoved = response.cookiesRemoved;
  if (typeof response.safeTab === "boolean") {
    safeTab = response.safeTab;
  }
  if (Array.isArray(response.fingerprintKinds)) {
    fingerprintKinds = response.fingerprintKinds;
  }
}

async function refreshStatus() {
  applyStatus(await send({ type: "getStatus", tabId: currentTab ? currentTab.id : null }));
  render();
}

function showMessage(text, isError) {
  actionMessage.replaceChildren();
  actionMessage.textContent = text;
  actionMessage.classList.toggle("error", Boolean(isError));
}

function isPausedHere() {
  return currentHost !== null && state.pausedSites.includes(currentHost);
}

function categoryShort(categoryId) {
  const category = CATEGORIES.find((c) => c.id === categoryId);
  return category ? category.short : "";
}

// ---------- Vistas: principal y ajustes ----------

function showView(view) {
  const toSettings = view === "settings";
  mainView.hidden = toSettings;
  settingsView.hidden = !toSettings;
  document.body.dataset.view = view;
  if (!toSettings) {
    permissionCard.hidden = true;
  }
}

settingsButton.addEventListener("click", () => showView(document.body.dataset.view === "settings" ? "main" : "settings"));
backButton.addEventListener("click", () => showView("main"));

// ---------- Modo claro / oscuro ----------

function currentTheme() {
  return root.dataset.theme || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
}

function applyTheme(theme) {
  root.dataset.theme = theme;
  const next = theme === "dark" ? "claro" : "oscuro";
  themeToggle.setAttribute("aria-label", "Cambiar a modo " + next);
  themeToggle.title = "Cambiar a modo " + next;
}

themeToggle.addEventListener("click", async () => {
  const theme = currentTheme() === "dark" ? "light" : "dark";
  applyTheme(theme);
  await chrome.storage.local.set({ theme: theme });
});

// ---------- Pestaña actual ----------

async function loadCurrentTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTab = tabs[0] || null;
  if (!currentTab || !currentTab.url) {
    return;
  }
  try {
    const url = new URL(currentTab.url);
    if (url.protocol === "https:" || url.protocol === "http:") {
      currentHost = url.hostname.replace(/^www\./, "");
      currentIsHttps = url.protocol === "https:";
    }
  } catch (error) {
    currentHost = null; // Páginas internas de Chrome
  }
}

// ---------- Contador en vivo ----------

async function readLiveTotal() {
  const text = await chrome.action.getBadgeText({ tabId: currentTab.id });
  const number = parseInt(text, 10);
  return Number.isNaN(number) ? 0 : number;
}

function renderTotal(animate) {
  totalCount.textContent = formatNumber(liveTotal);
  if (animate) {
    totalCount.classList.remove("bump");
    void totalCount.offsetWidth; // Reinicia la animación
    totalCount.classList.add("bump");
  }
  renderRefreshHint();
}

async function liveTick() {
  try {
    const total = Math.max(await readLiveTotal(), liveTotal);
    if (total !== liveTotal) {
      const grew = total > liveTotal;
      liveTotal = total;
      renderTotal(grew);
      scheduleDetailFetch();
    }
  } catch (error) {
    // La pestaña se ha cerrado o cambiado.
  }
}

// ---------- Lista detallada ----------

function describeRule(rule) {
  if (rule.rulesetId === EASYPRIVACY_RULESET) {
    const label = easyPrivacyIndex[rule.ruleId];
    return label ? { label: label, categoryId: 8 } : null;
  }
  const entry = RULE_INDEX[rule.ruleId];
  return entry ? { label: entry.label, categoryId: entry.categoryId } : null;
}

async function loadEasyPrivacyIndex() {
  try {
    const response = await fetch(chrome.runtime.getURL("rules/easyprivacy_index.json"));
    easyPrivacyIndex = await response.json();
  } catch (error) {
    easyPrivacyIndex = {};
  }
}

function cacheKey() {
  return "details_" + currentTab.id;
}

async function loadCachedDetails() {
  try {
    const saved = await chrome.storage.session.get(cacheKey());
    const cached = saved[cacheKey()];
    if (cached && cached.url === currentTab.url) {
      detailItems = cached.items;
      knownRuleIds = new Set(detailItems.map((item) => item.ruleId));
    }
  } catch (error) {
    // Sin caché: no pasa nada.
  }
}

async function fetchDetails() {
  lastDetailFetch = Date.now();
  detailFetches++;
  try {
    const result = await chrome.declarativeNetRequest.getMatchedRules({ tabId: currentTab.id });
    const groups = {};
    for (const info of result.rulesMatchedInfo) {
      const entry = describeRule(info.rule);
      if (!entry) {
        continue; // Reglas especiales o excepciones
      }
      const key = entry.categoryId + "|" + entry.label;
      if (!groups[key]) {
        groups[key] = { ruleId: key, label: entry.label, categoryId: entry.categoryId, count: 0 };
      }
      groups[key].count++;
    }
    detailItems = Object.values(groups).sort((a, b) => b.count - a.count);
    // Si el navegador no pone el número en el icono (Firefox), el total
    // sale del detalle.
    const listed = detailItems.reduce((sum, item) => sum + item.count, 0);
    if (listed > liveTotal) {
      liveTotal = listed;
      renderTotal(true);
    }
    renderDetails();
    knownRuleIds = new Set(detailItems.map((item) => item.ruleId));
    await chrome.storage.session.set({ [cacheKey()]: { url: currentTab.url, items: detailItems } });
  } catch (error) {
    // Límite de Chrome alcanzado: mantenemos la última lista.
  }
}

function scheduleDetailFetch() {
  if (detailTimer) {
    return;
  }
  const interval = detailFetches < 2 ? FIRST_DETAIL_MS : DETAIL_INTERVAL_MS;
  const wait = Math.max(0, interval - (Date.now() - lastDetailFetch));
  detailTimer = setTimeout(async () => {
    detailTimer = null;
    await fetchDetails();
  }, wait);
}

function renderDetails() {
  blockedList.replaceChildren();
  for (const item of detailItems) {
    const li = document.createElement("li");
    if (!knownRuleIds.has(item.ruleId)) {
      li.classList.add("is-new");
    }
    const domain = document.createElement("span");
    domain.className = "blocked-domain";
    domain.textContent = item.label;
    domain.title = item.label;
    const tag = document.createElement("span");
    tag.className = "blocked-tag";
    tag.textContent = categoryShort(item.categoryId);
    const times = document.createElement("span");
    times.className = "blocked-times";
    times.textContent = "×" + item.count;
    li.append(domain, tag, times);
    blockedList.append(li);
  }
  renderRefreshHint();
}

function renderRefreshHint() {
  if (!CAN_COUNT) {
    refreshButton.hidden = true;
    blockedEmpty.hidden = false;
    blockedEmpty.textContent = "Este navegador no permite a las extensiones contar los bloqueos, " +
      "pero la protección funciona igual. Puedes comprobarlo en Herramientas de desarrollador › Red.";
    return;
  }
  const listed = detailItems.reduce((sum, item) => sum + item.count, 0);
  const pending = liveTotal - listed;
  refreshButton.hidden = pending <= 0;
  refreshButton.textContent = "+" + pending + " más · actualizar";
  blockedEmpty.hidden = detailItems.length > 0 || liveTotal > 0;
}

refreshButton.addEventListener("click", () => {
  clearTimeout(detailTimer);
  detailTimer = null;
  fetchDetails();
});

// ---------- Pintar ----------

function renderHero() {
  const onSite = currentHost !== null;
  heroSite.textContent = onSite ? currentHost : "";

  connection.hidden = !onSite;
  if (onSite) {
    connection.classList.toggle("is-insecure", !currentIsHttps);
    connectionText.textContent = currentIsHttps ? "Cifrada" : "No cifrada";
    connection.title = currentIsHttps
      ? "Conexión cifrada (HTTPS)"
      : "Conexión NO cifrada. No introduzcas aquí datos de pago.";
  }

  let text = "";
  if (!state.enabled) {
    document.body.dataset.state = "off";
    heroTitle.textContent = "Desactivado";
    text = "Actívalo en Ajustes antes de introducir tus datos de pago.";
  } else if (isPausedHere()) {
    document.body.dataset.state = "paused";
    heroTitle.textContent = "Pausado en esta web";
    text = "Aquí no se bloquea nada. En el resto de webs sigues protegido.";
  } else {
    document.body.dataset.state = "on";
    heroTitle.textContent = safeTab ? "Pago protegido" : "Protegido";
    if (!onSite) {
      text = "Abre una tienda online para ver la protección en acción.";
    }
  }

  counterBlock.hidden = !(CAN_COUNT && state.enabled && onSite && !isPausedHere());
  if (!CAN_COUNT && state.enabled && onSite && !isPausedHere() && text === "") {
    text = "Rastreadores bloqueados en esta web. Pagos y bancos nunca se bloquean.";
  }
  heroText.hidden = text === "";
  heroText.textContent = text;
}

function renderCards() {
  const onSite = currentHost !== null;
  const active = state.enabled && onSite;

  statsCard.hidden = !active || isPausedHere();
  siteCard.hidden = !onSite;
  safeCard.hidden = !(active && safeTab);
  paymentCard.hidden = !(active && !safeTab && !isPausedHere() && isCheckoutUrl(currentTab.url));

  pauseLabel.textContent = isPausedHere() ? "Reanudar" : "Pausar aquí";
  pauseButton.disabled = !state.enabled;
}

// ¿En esta web se pausa la protección de huella? (pagos, antifraude, login)
function fingerprintExemptHere() {
  if (!currentHost) {
    return true;
  }
  const exempt = [...PAYMENT_DOMAINS, ...ANTIFRAUD_DOMAINS, ...LOGIN_DOMAINS];
  return isCheckoutUrl(currentTab.url) || isPausedHere() ||
    exempt.some((d) => currentHost === d || currentHost.endsWith("." + d));
}

function renderFingerprint() {
  const fpOn = state.fingerprint && siteAccess;
  const show = state.enabled && currentHost !== null && paymentCard.hidden && safeCard.hidden;
  fpCard.hidden = !show;
  if (!show) {
    return;
  }
  fpCard.classList.toggle("is-off", !fpOn);
  fpEnableButton.hidden = fpOn;
  fpKinds.replaceChildren();

  if (!fpOn) {
    fpStatus.textContent = "Sin proteger";
    return;
  }
  if (fingerprintExemptHere()) {
    fpStatus.textContent = "En pausa aquí para que tu banco te reconozca";
    return;
  }
  fpStatus.textContent = fingerprintKinds.length === 0
    ? "Protegida · sin intentos en esta página"
    : fingerprintKinds.length + (fingerprintKinds.length === 1 ? " intento frenado" : " intentos frenados");
  for (const kind of fingerprintKinds) {
    const chip = document.createElement("span");
    chip.className = "fp-chip";
    chip.textContent = kind;
    fpKinds.append(chip);
  }
}

function renderSettings() {
  enabledToggle.checked = state.enabled;
  paymentAlertToggle.checked = state.paymentAlert;
  paymentAlertToggle.disabled = !state.enabled;
  httpsToggle.checked = state.forceHttps;
  httpsToggle.disabled = !state.enabled;
  autoCleanToggle.disabled = !state.enabled;
  fingerprintToggle.disabled = !state.enabled;
  fingerprintToggle.checked = state.fingerprint && siteAccess;

  const autoCleanOn = state.autoClean && siteAccess;
  autoCleanToggle.checked = autoCleanOn;
  autoCleanText.textContent = autoCleanOn
    ? "Activa · " + formatNumber(cookiesRemoved) + (cookiesRemoved === 1 ? " cookie eliminada" : " cookies eliminadas")
    : "Borra cookies de rastreo al instante";
}

function render() {
  renderHero();
  renderCards();
  renderFingerprint();
  renderSettings();
}

// ---------- Ventana de pago segura ----------

safeWindowButton.addEventListener("click", async () => {
  safeWindowButton.disabled = true;
  try {
    const response = await send({ type: "openSafeWindow", tabId: currentTab.id });
    if (!response || !response.ok) {
      throw new Error(response ? response.error : "Sin respuesta");
    }
    window.close(); // La pestaña ya está en su ventana segura
  } catch (error) {
    safeWindowButton.disabled = false;
    showMessage("No se pudo abrir la ventana segura. Inténtalo de nuevo.", true);
  }
});

// ---------- Ajustes ----------

async function changeSetting(key, value) {
  applyStatus(await send({ type: "setSetting", key: key, value: value }));
  render();
}

function bindToggle(toggle, key, errorText) {
  toggle.addEventListener("change", async () => {
    try {
      await changeSetting(key, toggle.checked);
    } catch (error) {
      toggle.checked = !toggle.checked;
      showView("main");
      showMessage(errorText, true);
    }
  });
}

bindToggle(enabledToggle, "enabled", "No se pudo cambiar la protección.");
bindToggle(paymentAlertToggle, "paymentAlert", "No se pudo cambiar el aviso de pago.");
bindToggle(httpsToggle, "forceHttps", "No se pudo cambiar la conexión segura.");

// Limpieza automática y huella digital comparten el mismo permiso
// (gestionado en permissions.js). Antes de que Chrome lo pida,
// lo explicamos con calma en la tarjeta de permiso.
function askPermissionFor(feature) {
  pendingFeature = feature;
  permissionTitle.textContent = feature === "fingerprint"
    ? "Un paso más para proteger tu huella digital"
    : "Un paso más para la limpieza automática";
  showView("settings");
  permissionCard.hidden = false;
  permissionContinue.focus();
}

async function turnOn(feature) {
  if (await hasSiteAccess()) {
    applyStatus(await setFeature(feature, true)); // Ya teníamos el permiso
    siteAccess = true;
    render();
  } else {
    askPermissionFor(feature);
  }
}

async function turnOff(feature) {
  applyStatus(await disableFeature(feature));
  siteAccess = await hasSiteAccess();
  render();
}

function bindPermissionToggle(toggle, feature) {
  toggle.addEventListener("change", () => {
    const wantOn = toggle.checked;
    toggle.checked = !wantOn; // El estado real lo pinta render()
    (wantOn ? turnOn(feature) : turnOff(feature)).catch(() => render());
  });
}

bindPermissionToggle(autoCleanToggle, "autoClean");
bindPermissionToggle(fingerprintToggle, "fingerprint");
fpEnableButton.addEventListener("click", () => turnOn("fingerprint").catch(() => render()));

permissionCancel.addEventListener("click", () => {
  permissionCard.hidden = true;
  pendingFeature = null;
  render();
});

// "Continuar": este clic es el que permite a Chrome mostrar su aviso.
// requestFeature() pide el permiso sin esperar a nada antes.
permissionContinue.addEventListener("click", () => {
  const feature = pendingFeature;
  pendingFeature = null;
  permissionCard.hidden = true;
  if (!feature) {
    return;
  }
  requestFeature(feature).then(async (granted) => {
    await refreshStatus().catch(() => {});
    siteAccess = await hasSiteAccess();
    render();
    if (granted && feature === "fingerprint" && currentTab && currentHost) {
      chrome.tabs.reload(currentTab.id); // Para proteger ya esta página
    }
  });
});

// Si el permiso cambia desde fuera (chrome://extensions, la página de
// bienvenida...), el panel se actualiza solo.
onSiteAccessChange(async () => {
  siteAccess = await hasSiteAccess();
  await refreshStatus().catch(() => {});
});

// ---------- Apoyar el desarrollo / Pro ----------

async function renderSupport() {
  supportButton.hidden = !LICENSE_CONFIG.supportUrl;
  const status = await checkProStatus().catch(() => ({ isPro: false }));
  proBadge.textContent = status.isPro ? "Pro activo" : "Próximamente";
  proBadge.classList.toggle("is-pro", status.isPro);
}

supportButton.addEventListener("click", () => {
  if (LICENSE_CONFIG.supportUrl) {
    chrome.tabs.create({ url: LICENSE_CONFIG.supportUrl });
  }
});

welcomeLink.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
});

// ---------- Acciones sobre la web actual ----------

pauseButton.addEventListener("click", async () => {
  try {
    applyStatus(await send({ type: "togglePauseSite", hostname: currentHost }));
    render();
    chrome.tabs.reload(currentTab.id);
  } catch (error) {
    showMessage("No se pudo cambiar este sitio. Inténtalo de nuevo.", true);
  }
});

// Se ejecuta DENTRO de la web. Solo borra cookies con nombre de rastreador.
// Esta función se copia a la web y no puede usar lists.js: recibe como argumento
// TRACKING_COOKIE_PATTERNS, los mismos patrones que usa isTrackingCookieName().
function deleteTrackingCookies(patternSources) {
  const patterns = patternSources.map((source) => new RegExp(source));
  const readNames = () => document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter(Boolean);
  const targets = [...new Set(readNames().filter((name) => patterns.some((p) => p.test(name))))];

  const parts = location.hostname.split(".");
  const domains = [""];
  for (let i = 0; i < parts.length - 1; i++) {
    const domain = parts.slice(i).join(".");
    domains.push(domain, "." + domain);
  }
  const paths = ["/"];
  let path = "";
  for (const segment of location.pathname.split("/").filter(Boolean)) {
    path += "/" + segment;
    paths.push(path);
  }
  for (const name of targets) {
    for (const domain of domains) {
      for (const p of paths) {
        document.cookie = name + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=" + p +
          (domain ? "; domain=" + domain : "");
      }
    }
  }
  const remaining = readNames();
  return targets.filter((name) => !remaining.includes(name)).length;
}

cookieButton.addEventListener("click", async () => {
  cookieButton.disabled = true;
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      func: deleteTrackingCookies,
      args: [TRACKING_COOKIE_PATTERNS]
    });
    const removed = result.result;
    showMessage(removed === 0
      ? "No había cookies de rastreo en esta web."
      : removed + (removed === 1 ? " cookie de rastreo borrada." : " cookies de rastreo borradas.") +
        " Tu carrito y tu sesión siguen intactos.");
  } catch (error) {
    showMessage("El navegador no permite modificar esta página.", true);
  } finally {
    cookieButton.disabled = false;
  }
});

// Se ejecuta DENTRO de la web. Lee solo las direcciones de los archivos cargados.
function listExternalServices() {
  const host = location.hostname;
  const base = host.split(".").slice(-2).join(".");
  const found = {};
  for (const entry of performance.getEntriesByType("resource")) {
    try {
      const domain = new URL(entry.name).hostname;
      if (domain !== host && domain !== base && !domain.endsWith("." + base)) {
        found[domain] = (found[domain] || 0) + 1;
      }
    } catch (error) {
      // Dirección no válida.
    }
  }
  return Object.entries(found).sort((a, b) => b[1] - a[1]).map((pair) => pair[0]);
}

function isPaymentDomain(domain) {
  return PAYMENT_DOMAINS.some((p) => domain === p || domain.endsWith("." + p));
}

scanButton.addEventListener("click", async () => {
  try {
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: currentTab.id },
      func: listExternalServices
    });
    const domains = result.result;
    if (domains.length === 0) {
      showMessage("Esta web no ha cargado servicios externos permitidos.");
      return;
    }
    actionMessage.classList.remove("error");
    actionMessage.replaceChildren();
    const intro = document.createElement("span");
    intro.textContent = domains.length + " servicios externos permitidos en esta web:";
    const list = document.createElement("ul");
    list.className = "scan-list";
    for (const domain of domains) {
      const li = document.createElement("li");
      li.textContent = isPaymentDomain(domain) ? domain + " (pago)" : domain;
      list.append(li);
    }
    actionMessage.append(intro, list);
  } catch (error) {
    showMessage("El navegador no permite analizar esta página.", true);
  }
});

// ---------- Inicio ----------

async function init() {
  try {
    const saved = await chrome.storage.local.get({ theme: null });
    applyTheme(saved.theme || currentTheme());
    versionText.textContent = chrome.runtime.getManifest().version;
    renderSupport();

    await loadCurrentTab();
    await refreshStatus();

    await loadEasyPrivacyIndex();
    const names = new Set([...Object.values(RULE_INDEX).map((e) => e.label), ...Object.values(easyPrivacyIndex)]);
    domainCount.textContent = formatNumber(names.size);

    if (!CAN_COUNT) {
      renderRefreshHint();
    } else if (currentHost !== null && state.enabled) {
      liveTotal = await readLiveTotal();
      await loadCachedDetails();
      renderDetails();
      renderTotal(false);
      await fetchDetails();
      setInterval(liveTick, LIVE_INTERVAL_MS);
      setInterval(() => refreshStatus().catch(() => {}), 2000); // Huella digital en vivo
    }
  } catch (error) {
    heroTitle.textContent = "Error";
    heroText.hidden = false;
    heroText.textContent = "No se pudo leer el estado. Recarga la extensión en chrome://extensions.";
    console.error(error);
  }
}

init();
