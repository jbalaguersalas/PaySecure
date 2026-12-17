#!/usr/bin/env node
// Downloads the public EasyPrivacy list and converts it to declarativeNetRequest
// rules. Not part of the extension: run it by hand to update the lists.
//   node tools/build_lists.js
//   node tools/build_lists.js --force   (accept a big change in size)
// Writes to rules/: easyprivacy.json (rules), easyprivacy_index.json (labels for
// the popup) and easyprivacy_domains.json (fully blocked domains, for the cookie cleaner).

const fs = require("fs");
const path = require("path");

const ROOT = __dirname.substring(0, __dirname.lastIndexOf(path.sep));

// A fixed EasyList commit instead of master, so the output is reproducible.
// To update, use a newer commit (https://github.com/easylist/easylist/commits/master)
// and review the result before committing it.
const EASYLIST_COMMIT = "5db6a37e812c8c514c94c85e4a392a959f85c3e2";
const BASE_URL = "https://raw.githubusercontent.com/easylist/easylist/" + EASYLIST_COMMIT + "/easyprivacy/";

// A download with fewer rules than this is not trusted.
const MIN_FILTER_LINES = 10;
// Abort if the rule count moves more than this against the committed one (unless --force).
const MAX_RULES_CHANGE = 0.2;

// EasyPrivacy files in use: the third-party ones, the safest
const BLOCK_FILES = [
  "easyprivacy_trackingservers.txt",
  "easyprivacy_trackingservers_thirdparty.txt",
  "easyprivacy_trackingservers_international.txt",
  "easyprivacy_thirdparty.txt",
];
const ALLOW_FILES = ["easyprivacy_allowlist.txt"];

// Never blocked, even if a public list has them
const NEVER_BLOCK = [
  // Antifraud (banks and shops use it to approve payments)
  "online-metrix.net", "threatmetrix.com", "forter.com", "riskified.com",
  "signifyd.com", "sift.com", "siftscience.com", "kount.com", "kaxsdc.com",
  "iovation.com", "iesnare.com", "accertify.com", "accdab.net", "nudatasecurity.com",
  "fingerprint.com", "fpjs.io", "fpapi.io", "seon.io", "verisoul.ai",
  // Anti-bot
  "perimeterx.net", "px-cdn.net", "px-cloud.net", "datadome.co", "arkoselabs.com",
  "hcaptcha.com", "recaptcha.net", "challenges.cloudflare.com", "kasada.io", "cleantalk.org",
  // Cookie consent banners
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

// Rules skipped when they contain one of these words (payments, antifraud, consent):
// better to miss a tracker than break a purchase.
const SENSITIVE_WORDS = /fraud|device|insight|datadome|captcha|challenge|consent|cookie|onetrust|cmp|checkout|payment|pay|stripe|paypal|adyen|3ds|verify|nobot/i;

async function download(name) {
  const response = await fetch(BASE_URL + name);
  if (!response.ok) {
    throw new Error("No se pudo descargar " + name + " (HTTP " + response.status + ")");
  }
  const lines = (await response.text()).split("\n").map(l => l.trim());
  const filterLines = lines.filter(l => l && !l.startsWith("!"));
  // An HTML error page or an empty file is not a filter list.
  if (filterLines.length < MIN_FILTER_LINES || filterLines.some(l => l.startsWith("<"))) {
    throw new Error(name + " no parece una lista de filtros válida");
  }
  return lines;
}

// Compare with rules/ to catch odd downloads.
function checkRuleCount(newCount, rulesFile) {
  if (!fs.existsSync(rulesFile)) return;
  const oldCount = JSON.parse(fs.readFileSync(rulesFile, "utf8")).length;
  if (oldCount === 0) return; // nothing to compare with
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

// Plain rules without options, e.g. "||tracker.com^" or "||tracker.com/path.js".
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

    // Chrome does not support /regex/ rules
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
          if (cleaned.includes("*")) continue; // wildcards not supported
          target.push(cleaned);
        }
        if (negated || (!include.length && !exclude.length)) return null;
        if (include.length) condition.initiatorDomains = include;
        if (exclude.length) condition.excludedInitiatorDomains = exclude;
      } else {
        return null; // option we cannot convert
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
      return null; // too generic
    }

    return [isAllow, condition, host];
  }

  return null;
}

async function main() {
  // Read our domains and the protected payment domains from lists.js
  const listsJs = fs.readFileSync(path.join(ROOT, "lists.js"), "utf8");
  const paymentText = listsJs.split("const PAYMENT_DOMAINS")[1].split("];")[0];
  const paymentDomains = [...paymentText.matchAll(/"([a-z0-9.-]+)"/g)].map(m => m[1]);
  const protected = [...NEVER_BLOCK, ...paymentDomains];

  const ownText = listsJs.split("const PAYMENT_DOMAINS")[0];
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

  // Extra domains for the cookie cleaner, kept by hand in tools/cookie_domains_extra.json.
  // Sensitive and protected ones (payments, antifraud, login) are skipped.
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

  // Nothing is written before this point, so a failure leaves rules/ untouched.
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