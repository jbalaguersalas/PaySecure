// Fixed ids for the special rules. Blocking rules get theirs from RULE_INDEX in lists.js.
const RULE_IDS = {
  FORCE_HTTPS: 90001,
  ALLOW_PAYMENT_PAGES: 90002,
  ALLOW_PAUSED_SITES: 90003,
  ALLOW_PAYMENT_REQUESTS: 90004,
  ALLOW_LOCAL_HTTP: 90005
};

// Routers and dev servers rarely have HTTPS. "local" covers every *.local name.
const LOCAL_DOMAINS = ["localhost", "local"];
// Private IPv4 ranges. DNR cannot exclude a range, so an "allow" rule beats the upgrade.
const PRIVATE_IP_HTTP = "^http://(10|127|192\\.168|172\\.(1[6-9]|2[0-9]|3[01]))\\.[0-9.]+(:[0-9]+)?/";

const BLOCKED_RESOURCE_TYPES: RequestType[] = [
  "script", "image", "xmlhttprequest", "sub_frame",
  "ping", "media", "websocket", "other"
];

const PATH_RESOURCE_TYPES: RequestType[] = ["script", "image", "xmlhttprequest", "ping", "other"];

// Without a list, the browser leaves out main_frame: links to http:// pages would not be upgraded.
const SAFE_WINDOW_TYPES: RequestType[] = ["main_frame", "stylesheet", "font", "object", ...BLOCKED_RESOURCE_TYPES];

// First rule id for safe windows (three rules per tab).
const SAFE_RULE_BASE = 80000;

function buildRules(state: Pick<State, "enabled" | "forceHttps" | "pausedSites">): chrome.declarativeNetRequest.Rule[] {
  if (!state.enabled) {
    return [];
  }

  const rules: chrome.declarativeNetRequest.Rule[] = [];

  for (const [id, entry] of Object.entries(RULE_INDEX)) {
    const condition = entry.domain
      ? { requestDomains: [entry.domain], domainType: "thirdParty" as const, resourceTypes: BLOCKED_RESOURCE_TYPES }
      : { urlFilter: entry.filter, resourceTypes: PATH_RESOURCE_TYPES };
    rules.push({ id: Number(id), priority: 1, action: { type: "block" }, condition: condition });
  }

  // Requests to a payment gateway are never blocked, whoever makes them.
  // Priority 2 beats our own rules and EasyPrivacy (priority 1).
  rules.push({
    id: RULE_IDS.ALLOW_PAYMENT_REQUESTS,
    priority: 2,
    action: { type: "allow" },
    condition: { requestDomains: PAYMENT_DOMAINS }
  });

  // Blocking is only switched off when the tab itself is on the gateway site.
  // It used to include sub_frame too, but then any gateway iframe embedded in
  // another site bypassed all blocking, trackers loaded inside it included.
  rules.push({
    id: RULE_IDS.ALLOW_PAYMENT_PAGES,
    priority: 2,
    action: { type: "allowAllRequests" },
    condition: {
      requestDomains: PAYMENT_DOMAINS,
      resourceTypes: ["main_frame"]
    }
  });

  if (state.forceHttps) {
    rules.push({
      id: RULE_IDS.FORCE_HTTPS,
      priority: 1,
      action: { type: "upgradeScheme" },
      condition: {
        urlFilter: "|http://",
        resourceTypes: ["main_frame"],
        excludedRequestDomains: LOCAL_DOMAINS
      }
    });
    rules.push({
      id: RULE_IDS.ALLOW_LOCAL_HTTP,
      priority: 1,
      action: { type: "allow" },
      condition: { regexFilter: PRIVATE_IP_HTTP, resourceTypes: ["main_frame"] }
    });
  }

  if (state.pausedSites.length > 0) {
    rules.push({
      id: RULE_IDS.ALLOW_PAUSED_SITES,
      priority: 3,
      action: { type: "allowAllRequests" },
      // main_frame only: a paused site embedded elsewhere must not switch blocking off there.
      condition: {
        requestDomains: state.pausedSites,
        resourceTypes: ["main_frame"]
      }
    });
  }

  return rules;
}

function buildSafeRules(tabId: number, firstId: number): chrome.declarativeNetRequest.Rule[] {
  return [
    {
      // Everything the page loads goes over HTTPS
      id: firstId,
      priority: 4,
      action: { type: "upgradeScheme" },
      condition: {
        urlFilter: "|http://",
        tabIds: [tabId],
        resourceTypes: SAFE_WINDOW_TYPES,
        excludedRequestDomains: LOCAL_DOMAINS
      }
    },
    {
      // No third-party beacons or websockets (used to follow what you do while paying).
      // Payment gateways are excluded.
      id: firstId + 1,
      priority: 1,
      action: { type: "block" },
      condition: {
        tabIds: [tabId],
        domainType: "thirdParty",
        resourceTypes: ["ping", "websocket"],
        excludedRequestDomains: PAYMENT_DOMAINS
      }
    },
    {
      id: firstId + 2,
      priority: 4,
      action: { type: "allow" },
      condition: { regexFilter: PRIVATE_IP_HTTP, tabIds: [tabId], resourceTypes: SAFE_WINDOW_TYPES }
    }
  ];
}

// safeTabs is { tabId: [rule ids] }. Returns the first pair of ids nobody uses.
function firstFreeSafeRuleId(safeTabs: Record<number, number[]>): number {
  const used = new Set(Object.values(safeTabs).flat());
  let firstId = SAFE_RULE_BASE;
  while (used.has(firstId) || used.has(firstId + 1) || used.has(firstId + 2)) {
    firstId += 3;
  }
  return firstId;
}

// The browser loads this as a plain script, and the tests read these from `self`
// (see tests/load-script.js).
Object.assign(self, { RULE_IDS, BLOCKED_RESOURCE_TYPES, PATH_RESOURCE_TYPES, SAFE_RULE_BASE, buildRules, buildSafeRules, firstFreeSafeRuleId });
