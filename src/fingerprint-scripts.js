// fingerprint.js is only injected when the user turns it on and grants the
// permission, and never on payment, antifraud, login or paused sites.

const FP_SCRIPT_IDS = ["ps-fingerprint", "ps-fingerprint-bridge"];

function excludePatterns(domains) {
  const patterns = [];
  for (const domain of new Set(domains)) {
    patterns.push("*://" + domain + "/*", "*://*." + domain + "/*");
  }
  return patterns;
}

// Firefox does not know matchOriginAsFallback: ask for it without.
function buildFingerprintScripts(pausedSites, withOriginFallback) {
  const options = {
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
    Object.assign({ id: FP_SCRIPT_IDS[0], js: ["fingerprint.js"], world: "MAIN" }, options),
    Object.assign({ id: FP_SCRIPT_IDS[1], js: ["fingerprint-bridge.js"], world: "ISOLATED" }, options)
  ];
}

// The browser loads this as a plain script, and the tests read these from `self`
// (see tests/load-script.js).
Object.assign(self, { FP_SCRIPT_IDS, excludePatterns, buildFingerprintScripts });
