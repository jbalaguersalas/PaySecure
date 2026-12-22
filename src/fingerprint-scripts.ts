// fingerprint.js is only injected when the user turns it on and grants the
// permission, and never on payment, antifraud, login or paused sites.

const FP_SCRIPT_IDS = ["ps-fingerprint", "ps-fingerprint-bridge"];

function excludePatterns(domains: string[]): string[] {
  const patterns: string[] = [];
  for (const domain of new Set(domains)) {
    patterns.push("*://" + domain + "/*", "*://*." + domain + "/*");
  }
  return patterns;
}

// Old browsers reject matchOriginAsFallback (Firefox added it in 128): then ask without it.
function buildFingerprintScripts(
  pausedSites: string[],
  withOriginFallback: boolean
): chrome.scripting.RegisteredContentScript[] {
  const options: Omit<chrome.scripting.RegisteredContentScript, "id" | "js" | "css"> = {
    matches: ["http://*/*", "https://*/*"],
    excludeMatches: excludePatterns([
      ...PAYMENT_DOMAINS, ...ANTIFRAUD_DOMAINS, ...LOGIN_DOMAINS, ...pausedSites
    ]),
    allFrames: true,
    runAt: "document_start",
    persistAcrossSessions: true
  };
  if (withOriginFallback) {
    options.matchOriginAsFallback = true;
  }
  return [
    { ...options, id: FP_SCRIPT_IDS[0], js: ["fingerprint.js"], world: "MAIN" },
    { ...options, id: FP_SCRIPT_IDS[1], js: ["fingerprint-bridge.js"], world: "ISOLATED" }
  ];
}

// The browser loads this as a plain script, and the tests read these from `self`
// (see tests/load-script.js).
Object.assign(self, { FP_SCRIPT_IDS, excludePatterns, buildFingerprintScripts });
