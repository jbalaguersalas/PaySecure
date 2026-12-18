// Pure helpers for the popup: what to show, without touching the DOM.

// "https://www.tienda.es/x" -> { host: "tienda.es", isHttps: true }.
// null for internal pages and anything that is not http(s).
function parseTabUrl(urlString: string): { host: string; isHttps: boolean } | null {
  try {
    const url = new URL(urlString);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return null;
    }
    return { host: url.hostname.replace(/^www\./, ""), isHttps: url.protocol === "https:" };
  } catch {
    return null;
  }
}

// The badge text is the blocked count ("" or "12"); anything else counts as 0.
function parseBadgeTotal(text: string): number {
  const number = parseInt(text, 10);
  return Number.isNaN(number) ? 0 : number;
}

// The label and category of a matched rule, or null for special rules and exceptions.
function describeRule(
  rule: { rulesetId: string; ruleId: number },
  easyPrivacyIndex: Record<number, string>
): { label: string; categoryId: number } | null {
  if (rule.rulesetId === EASYPRIVACY_RULESET) {
    const label = easyPrivacyIndex[rule.ruleId];
    return label ? { label: label, categoryId: 8 } : null;
  }
  const entry = RULE_INDEX[rule.ruleId];
  return entry ? { label: entry.label, categoryId: entry.categoryId } : null;
}

// Groups getMatchedRules() results by tracker, most blocked first.
function groupMatchedRules(
  matchedInfo: { rule: { rulesetId: string; ruleId: number } }[],
  easyPrivacyIndex: Record<number, string>
): DetailItem[] {
  const groups: Record<string, DetailItem> = {};
  for (const info of matchedInfo) {
    const entry = describeRule(info.rule, easyPrivacyIndex);
    if (!entry) {
      continue;
    }
    const key = entry.categoryId + "|" + entry.label;
    if (!groups[key]) {
      groups[key] = { ruleId: key, label: entry.label, categoryId: entry.categoryId, count: 0 };
    }
    groups[key].count++;
  }
  return Object.values(groups).sort((a, b) => b.count - a.count);
}

function sumCounts(items: { count: number }[]): number {
  return items.reduce((sum, item) => sum + item.count, 0);
}

function categoryShortName(categoryId: number): string {
  const category = CATEGORIES.find((c) => c.id === categoryId);
  return category ? category.short : "";
}

// How many trackers we know by name: ours plus EasyPrivacy's, without duplicates.
function countKnownTrackers(easyPrivacyIndex: Record<number, string>): number {
  const names = new Set([...Object.values(RULE_INDEX).map((e) => e.label), ...Object.values(easyPrivacyIndex)]);
  return names.size;
}

function connectionInfo(isHttps: boolean): { text: string; title: string } {
  return isHttps
    ? { text: "Cifrada", title: "Conexión cifrada (HTTPS)" }
    : { text: "No cifrada", title: "Conexión NO cifrada. No introduzcas aquí datos de pago." };
}

// Text of the button that loads the blocks the list does not show yet.
function pendingLabel(liveTotal: number, listedTotal: number): string {
  return "+" + (liveTotal - listedTotal) + " más · actualizar";
}

function fingerprintStatusText(kinds: string[]): string {
  if (kinds.length === 0) {
    return "Protegida · sin intentos en esta página";
  }
  return kinds.length + (kinds.length === 1 ? " intento frenado" : " intentos frenados");
}

function autoCleanStatusText(isOn: boolean, cookiesRemoved: number): string {
  return isOn
    ? "Activa · " + formatNumber(cookiesRemoved) + (cookiesRemoved === 1 ? " cookie eliminada" : " cookies eliminadas")
    : "Borra cookies de rastreo al instante";
}

function removedCookiesMessage(removed: number): string {
  return removed === 0
    ? "No había cookies de rastreo en esta web."
    : removed + (removed === 1 ? " cookie de rastreo borrada." : " cookies de rastreo borradas.") +
      " Tu carrito y tu sesión siguen intactos.";
}

// The browser loads this as a plain script, and the tests read these from `self`
// (see tests/load-script.js).
Object.assign(self, { parseTabUrl, parseBadgeTotal, groupMatchedRules, sumCounts, describeRule, categoryShortName, countKnownTrackers, connectionInfo, pendingLabel, fingerprintStatusText, autoCleanStatusText, removedCookiesMessage });
