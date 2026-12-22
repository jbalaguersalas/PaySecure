// Exact match or subdomain, in either direction.
function matchesAny(domain: string, list: string[]): boolean {
  return list.some((item) => domain === item || domain.endsWith("." + item) || item.endsWith("." + domain));
}

function isPaymentDomain(domain: string): boolean {
  return PAYMENT_DOMAINS.some((p) => domain === p || domain.endsWith("." + p));
}

// The site in the address bar when a partitioned cookie was set, or "".
function partitionHost(cookie: CookieInfo): string {
  try {
    return new URL(cookie.partitionKey!.topLevelSite!).hostname;
  } catch (error) {
    return "";
  }
}

// Cookies of paused sites, payment gateways and login providers are never touched,
// nor those that widgets keep inside a paused site or a gateway.
function isProtectedDomain(cookie: CookieInfo, state: Pick<State, "pausedSites">): boolean {
  const domain = cleanCookieDomain(cookie.domain);
  const topSite = partitionHost(cookie);
  return matchesAny(domain, state.pausedSites) ||
    matchesAny(topSite, state.pausedSites) ||
    isPaymentDomain(topSite) ||
    matchesAny(domain, PAYMENT_DOMAINS) ||
    LOGIN_DOMAINS.some((d) => domain === d || domain.endsWith("." + d));
}

// Fingerprint protection is off on payment, antifraud and login sites,
// on checkout pages and on paused sites.
function isFingerprintExempt(host: string | null, url: string, isPaused: boolean): boolean {
  if (!host) {
    return true;
  }
  const exempt = [...PAYMENT_DOMAINS, ...ANTIFRAUD_DOMAINS, ...LOGIN_DOMAINS];
  return isCheckoutUrl(url) || isPaused ||
    exempt.some((d) => host === d || host.endsWith("." + d));
}

// The browser loads this as a plain script, and the tests read these from `self`
// (see tests/load-script.js).
Object.assign(self, { matchesAny, isPaymentDomain, isProtectedDomain, isFingerprintExempt });
