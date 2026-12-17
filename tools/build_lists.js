#!/usr/bin/env node
/**
 * PaySecure - tools/build_lists.js
 * =================================
 * Descarga la lista pública EasyPrivacy y la convierte al formato de
 * reglas de Chrome (declarativeNetRequest).
 *
 * IMPORTANTE: este script NO forma parte de la extensión. Lo ejecutas
 * tú, en tu ordenador, cuando quieras actualizar las listas:
 *
 *     node tools/build_lists.js
 *     node tools/build_lists.js --force   (acepta cambios grandes de tamaño)
 *
 * Genera tres archivos dentro de la carpeta rules/:
 *   - easyprivacy.json          -> las reglas que usa Chrome
 *   - easyprivacy_index.json    -> nombres legibles para el panel
 *   - easyprivacy_domains.json  -> dominios que son rastreadores ENTEROS
 *                                  (los usa la limpieza de cookies)
 */

const fs = require("fs");
const path = require("path");

const ROOT = __dirname.substring(0, __dirname.lastIndexOf(path.sep));

// Versión de EasyList que descargamos: un commit concreto, no la rama "master",
// para que el resultado sea repetible. Para actualizarla, cambia el commit por
// uno más reciente (https://github.com/easylist/easylist/commits/master) y
// revisa el resultado antes de subirlo.
const EASYLIST_COMMIT = "5db6a37e812c8c514c94c85e4a392a959f85c3e2";
const BASE_URL = "https://raw.githubusercontent.com/easylist/easylist/" + EASYLIST_COMMIT + "/easyprivacy/";

// Un archivo descargado debe tener al menos tantas reglas como esto para fiarnos de él.
const MIN_FILTER_LINES = 10;
// Si el total de reglas cambia más de esto respecto a lo versionado, abortamos (salvo --force).
const MAX_RULES_CHANGE = 0.2;

// Archivos de EasyPrivacy que usamos (los de terceros: los más seguros)
const BLOCK_FILES = [
  "easyprivacy_trackingservers.txt",
  "easyprivacy_trackingservers_thirdparty.txt",
  "easyprivacy_trackingservers_international.txt",
  "easyprivacy_thirdparty.txt",
];
const ALLOW_FILES = ["easyprivacy_allowlist.txt"];

// NUNCA se bloquean, aunque aparezcan en una lista pública
const NEVER_BLOCK = [
  // Antifraude (los bancos y tiendas los usan para aprobar pagos)
  "online-metrix.net", "threatmetrix.com", "forter.com", "riskified.com",
  "signifyd.com", "sift.com", "siftscience.com", "kount.com", "kaxsdc.com",
  "iovation.com", "iesnare.com", "accertify.com", "accdab.net", "nudatasecurity.com",
  "fingerprint.com", "fpjs.io", "fpapi.io", "seon.io", "verisoul.ai",
  // Protección anti-bots
  "perimeterx.net", "px-cdn.net", "px-cloud.net", "datadome.co", "arkoselabs.com",
  "hcaptcha.com", "recaptcha.net", "challenges.cloudflare.com", "kasada.io", "cleantalk.org",
  // Banners de consentimiento de cookies
  "cookielaw.org", "onetrust.com", "cookiebot.com", "usercentrics.eu",
  "didomi.io", "trustarc.com", "consensu.org", "iubenda.com", "cookieyes.com",
];

const RESOURCE_TYPES = {
  script: "script", image: "image", stylesheet: "stylesheet",
  xmlhttprequest: "xmlhttprequest", subdocument: "sub_frame",
  ping: "ping", media: "media", websocket: "websocket",
  font: "font", other: "other", object: "object",
};

const DOMAIN_ONLY = /^\|\|([a-z0-9.-]+)\^$/;
const HOST_IN_FILTER = /^\|\|([a-z0-9.-]+)/;

// Reglas que nunca bloqueamos, aunque no sean un dominio exacto (pagos, antifraude, consentimiento).
// Si una regla simple contiene una de estas palabras, la saltamos: mejor no bloquear que romper una compra.
const SENSITIVE_WORDS = /fraud|device|insight|datadome|captcha|challenge|consent|cookie|onetrust|cmp|checkout|payment|pay|stripe|paypal|adyen|3ds|verify|nobot/i;

async function download(name) {
  const response = await fetch(BASE_URL + name);
  if (!response.ok) {
    throw new Error("No se pudo descargar " + name + " (HTTP " + response.status + ")");
  }
  const lines = (await response.text()).split("\n").map(l => l.trim());
  const filterLines = lines.filter(l => l && !l.startsWith("!"));
  // Una página de error en HTML o un archivo vacío no son una lista de filtros.
  if (filterLines.length < MIN_FILTER_LINES || filterLines.some(l => l.startsWith("<"))) {
    throw new Error(name + " no parece una lista de filtros válida");
  }
  return lines;
}

// Compara con las reglas que ya hay en rules/ para detectar descargas raras.
function checkRuleCount(newCount, rulesFile) {
  if (!fs.existsSync(rulesFile)) return;
  const oldCount = JSON.parse(fs.readFileSync(rulesFile, "utf8")).length;
  if (oldCount === 0) return; // no hay nada con qué comparar
  const change = Math.abs(newCount - oldCount) / oldCount;
  if (change > MAX_RULES_CHANGE) {
    throw new Error(
      "El número de reglas pasa de " + oldCount + " a " + newCount + " (" + Math.round(change * 100) + " %). " +
      "Revisa la lista; si es correcto, repite con --force."
    );
  }
}

function isProtected(host, domains, wholeDomain) {
  for (const d of domains) {
    if (host === d || host.endsWith("." + d)) return true;
    if (wholeDomain && d.endsWith("." + host)) return true;
  }
  return false;
}

// Reglas simples sin opciones, por ejemplo "||rastreador.com^" o "||rastreador.com/ruta.js".
function parsePlainLine(line, isAllow) {
  const hostMatch = line.match(HOST_IN_FILTER);
  if (!hostMatch) return null;

  const host = hostMatch[1];
  const condition = line.match(DOMAIN_ONLY)
    ? { requestDomains: [host] }
    : { urlFilter: line };
  if (!isAllow) condition.excludedResourceTypes = ["main_frame"];
  return [isAllow, condition, host];
}

function parseLine(line) {
  line = line.trim();
  if (!line || line.startsWith("!") || line.includes("##") || line.includes("#@#") || line.includes("#?#")) {
    return null;
  }

  const isAllow = line.startsWith("@@");
  const workingLine = isAllow ? line.slice(2) : line;

  // Aplica a las reglas con y sin opciones: nunca bloqueamos pagos, antifraude ni consentimiento
  if (!isAllow && SENSITIVE_WORDS.test(workingLine)) return null;

  if (!workingLine.includes("$")) {
    return parsePlainLine(workingLine, isAllow);
  }

  if (workingLine.includes("$")) {
    const [pattern, options] = workingLine.split("$");
    if (!pattern || !options) return null;

    const condition = {};
    const types = [];
    const excludedTypes = [];

    // Expresiones regulares /.../ no las soporta Chrome
    if (pattern.startsWith("/") && pattern.endsWith("/") && pattern.length > 1) {
      return null;
    }

    for (const option of options.split(",").filter(Boolean)) {
      const negated = option.startsWith("~");
      const name = option.startsWith("~") ? option.slice(1) : option;

      if (["third-party", "3p"].includes(name)) {
        condition.domainType = negated ? "firstParty" : "thirdParty";
      } else if (["first-party", "1p"].includes(name)) {
        condition.domainType = negated ? "thirdParty" : "firstParty";
      } else if (RESOURCE_TYPES[name]) {
        (negated ? excludedTypes : types).push(RESOURCE_TYPES[name]);
      } else if (name.startsWith("domain=")) {
        const include = [];
        const exclude = [];
        for (const d of name.slice(7).split("|")) {
          const target = d.startsWith("~") ? exclude : include;
          const cleaned = d.startsWith("~") ? d.slice(1) : d;
          if (cleaned.includes("*")) continue; // Comodines no los soporta Chrome
          target.push(cleaned);
        }
        if (negated || (!include.length && !exclude.length)) return null;
        if (include.length) condition.initiatorDomains = include;
        if (exclude.length) condition.excludedInitiatorDomains = exclude;
      } else {
        return null; // Opción que no sabemos convertir
      }
    }

    if (types.length) {
      condition.resourceTypes = [...new Set(types)];
    } else if (!isAllow) {
      condition.excludedResourceTypes = ["main_frame"];
    }
    if (excludedTypes.length) {
      condition.excludedResourceTypes = [...new Set([...excludedTypes, "main_frame"])];
    }

    let host = null;
    const domainOnlyMatch = pattern.match(DOMAIN_ONLY);
    if (domainOnlyMatch) {
      host = domainOnlyMatch[1];
      condition.requestDomains = [host];
    } else if (pattern && pattern !== "*") {
      condition.urlFilter = pattern;
      const hostMatch = pattern.match(HOST_IN_FILTER);
      if (hostMatch) host = hostMatch[1];
    }

    if (!condition.requestDomains && !condition.urlFilter && !condition.initiatorDomains) {
      return null; // Demasiado genérica
    }

    return [isAllow, condition, host];
  }

  return null;
}

async function main() {
  // Leer de lists.js los dominios de pago (protegidos) y los nuestros
  const listsJs = fs.readFileSync(path.join(ROOT, "lists.js"), "utf8");
  const paymentText = listsJs.split("const PAYMENT_DOMAINS")[1].split("];")[0];
  const paymentDomains = [...paymentText.matchAll(/"([a-z0-9.-]+)"/g)].map(m => m[1]);
  const protected = [...NEVER_BLOCK, ...paymentDomains];

  const ownText = listsJs.split("const PAYMENT_DOMAINS")[0];
  // Extraer dominios de las listas propias (grabación de sesión, redes, publicidad, etc.)
  const ownDomainList = [];
  const domainPattern = /"([a-z0-9]+\.?[a-z0-9.-]+\.[a-z]{2,})"/g;
  let match;
  while ((match = domainPattern.exec(ownText)) !== null) {
    ownDomainList.push(match[1]);
  }

  const rules = [];
  const index = {};
  const seen = new Set();
  const wholeDomains = new Set();

  // Dominios que la limpieza de cookies puede borrar, guardados a mano en tools/cookie_domains_extra.json.
  // Saltamos los sensibles y los protegidos (pagos, antifraude y login) para no tocar sesiones ni compras.
  const listOf = (name) => [...listsJs.split("const " + name)[1].split("];")[0].matchAll(/"([a-z0-9.-]+)"/g)].map(m => m[1]);
  const loginAndFraud = [...listOf("LOGIN_DOMAINS"), ...listOf("ANTIFRAUD_DOMAINS")];
  const extraDomains = JSON.parse(fs.readFileSync(path.join(__dirname, "cookie_domains_extra.json"), "utf8"));
  for (const domain of extraDomains) {
    if (SENSITIVE_WORDS.test(domain)) continue;
    if (isProtected(domain, [...protected, ...loginAndFraud], true)) continue;
    wholeDomains.add(domain);
  }

  const stats = { bloqueo: 0, excepciones: 0, protegidas: 0, ya_propias: 0, no_convertibles: 0 };

  function add(isAllow, condition, host) {
    const key = JSON.stringify([isAllow, condition], (k, v) => v);
    if (seen.has(key)) return;
    seen.add(key);

    const ruleId = rules.length + 1;
    rules.push({
      id: ruleId,
      priority: 1,
      action: { type: isAllow ? "allow" : "block" },
      condition,
      rulesetId: "easyprivacy",
    });

    if (!isAllow) {
      index[ruleId] = host || condition.urlFilter?.slice(0, 60) || "";
      if (condition.requestDomains && !condition.initiatorDomains) {
        wholeDomains.add(host);
      }
    }
  }

  for (const name of BLOCK_FILES) {
    const lines = await download(name);
    for (const line of lines) {
      const parsed = parseLine(line);
      if (!parsed) {
        if (line && !line.startsWith("!")) stats.no_convertibles++;
        continue;
      }
      const [isAllow, condition, host] = parsed;
      if (isAllow) continue;
      if (host && isProtected(host, protected, condition.requestDomains)) {
        stats.protegidas++;
        continue;
      }
      if (condition.requestDomains && host && ownDomainList.some(d => host === d || host.endsWith("." + d))) {
        stats.ya_propias++;
        continue;
      }
      add(false, condition, host);
      stats.bloqueo++;
    }
  }

  for (const name of ALLOW_FILES) {
    const lines = await download(name);
    for (const line of lines) {
      const parsed = parseLine(line);
      if (parsed && parsed[0]) {
        add(parsed[0], parsed[1], parsed[2]);
        stats.excepciones++;
      }
    }
  }

  // Hasta aquí no se ha escrito nada: si algo falla, rules/ queda intacto.
  const rulesDir = path.join(ROOT, "rules");
  if (!process.argv.includes("--force")) {
    checkRuleCount(rules.length, path.join(rulesDir, "easyprivacy.json"));
  }
  if (!fs.existsSync(rulesDir)) fs.mkdirSync(rulesDir);

  fs.writeFileSync(path.join(rulesDir, "easyprivacy.json"), JSON.stringify(rules));
  fs.writeFileSync(path.join(rulesDir, "easyprivacy_index.json"), JSON.stringify(index));
  fs.writeFileSync(path.join(rulesDir, "easyprivacy_domains.json"), JSON.stringify([...wholeDomains].sort()));

  console.log("Dominios rastreadores enteros:", wholeDomains.size);
  console.log("Reglas generadas:", rules.length);
  for (const [k, v] of Object.entries(stats)) {
    console.log(`  ${k}: ${v}`);
  }
}

main().catch((error) => {
  console.error("Error:", error.message);
  process.exitCode = 1;
});