// Antifraud systems, cookie consent managers and A/B testing tools are not
// listed: blocking them breaks shops and payments.
const CATEGORIES: Category[] = [
  {
    id: 1,
    name: "Grabación de sesión",
    short: "Grabación",
    description: "Graban tus clics, movimientos y lo que escribes en la página",
    domains: [
      "hotjar.com", "hotjar.io", "fullstory.com", "mouseflow.com", "clarity.ms",
      "smartlook.com", "smartlook.cloud", "logrocket.io", "lr-ingest.io",
      "lr-ingest.com", "inspectlet.com", "luckyorange.com", "luckyorange.net",
      "crazyegg.com", "quantummetric.com", "contentsquare.net", "decibelinsight.net",
      "sessioncam.com", "clicktale.net", "glassboxdigital.io", "i.posthog.com"
    ]
  },
  {
    id: 2,
    name: "Redes sociales",
    short: "Redes",
    description: "Píxeles que avisan a las redes sociales de lo que miras y compras",
    domains: [
      "connect.facebook.net", "analytics.tiktok.com", "ct.pinterest.com",
      "px.ads.linkedin.com", "snap.licdn.com", "tr.snapchat.com", "sc-static.net",
      "analytics.twitter.com", "static.ads-twitter.com", "alb.reddit.com",
      "pixel-config.reddit.com", "pixel.quora.com", "q.quora.com",
      "analytics.pinterest.com", "trk.pinterest.com", "log.pinterest.com",
      "ad.snapchat.com", "analytics.snapchat.com", "tr6.snapchat.com",
      "analytics-ipv6.tiktokw.us"
    ]
  },
  {
    id: 3,
    name: "Publicidad",
    short: "Publicidad",
    description: "Redes que te siguen de web en web para mostrarte anuncios",
    domains: [
      "doubleclick.net", "googleadservices.com", "googlesyndication.com",
      "adservice.google.com", "bat.bing.com", "criteo.com", "criteo.net",
      "taboola.com", "outbrain.com", "adnxs.com", "adsrvr.org", "amazon-adsystem.com",
      "rubiconproject.com", "pubmatic.com", "openx.net", "casalemedia.com",
      "bidswitch.net", "smartadserver.com", "teads.tv", "adform.net", "seadform.net",
      "mathtag.com", "rlcdn.com", "demdex.net", "everesttech.net", "bluekai.com",
      "krxd.net", "exelator.com", "eyeota.net", "agkn.com", "tapad.com",
      "crwdcntrl.net", "sharethrough.com", "3lift.com", "yieldmo.com", "media.net",
      "contextweb.com", "sonobi.com", "indexww.com", "lijit.com", "33across.com",
      "gumgum.com", "zemanta.com", "ads.yahoo.com", "analytics.yahoo.com",
      "rfihub.com", "mookie1.com", "tribalfusion.com", "dotomi.com", "emxdgt.com",
      "smilewanted.com", "adscale.de", "yieldlab.net", "plista.com", "id5-sync.com",
      "liadm.com", "adsafeprotected.com", "moatads.com", "doubleverify.com",
      "serving-sys.com", "flashtalking.com", "innovid.com", "zeotap.com",
      "permutive.com", "smaato.net", "a-mo.net", "advertising.com", "scanverify.com"
    ]
  },
  {
    id: 4,
    name: "Remarketing y afiliación",
    short: "Afiliados",
    description: "Te persiguen con anuncios de lo que viste y registran de dónde vienes",
    domains: [
      "adroll.com", "steelhousemedia.com", "perfectaudience.com", "creativecdn.com",
      "rtbhouse.com", "dwin1.com", "zenaps.com", "tradedoubler.com", "emjcd.com",
      "impactradius-event.com", "tradetracker.net", "admitad.com", "kelkoogroup.net"
    ]
  },
  {
    id: 5,
    name: "Analítica y perfiles",
    short: "Analítica",
    description: "Recogen datos de tu visita para crear un perfil sobre ti",
    domains: [
      "google-analytics.com", "analytics.google.com", "googletagmanager.com",
      "scorecardresearch.com", "quantserve.com", "mixpanel.com", "heapanalytics.com",
      "chartbeat.com", "chartbeat.net", "mc.yandex.ru", "mc.yandex.com",
      "cdn.segment.com", "api.segment.io", "api.amplitude.com", "api2.amplitude.com",
      "cdn.amplitude.com", "i.kissmetrics.com", "omtrdc.net", "2o7.net",
      "statcounter.com", "pendo.io", "hit.gemius.pl", "imrworldwide.com",
      "wt-safetag.com", "mmstat.com", "umeng.com", "umengcloud.com", "cnzz.com",
      "hm.baidu.com", "analytics.segment.com", "collect.verify.lnearn.com"
    ]
  },
  {
    id: 6,
    name: "Email y marketing",
    short: "Email",
    description: "Siguen tu actividad para enviarte emails y SMS personalizados",
    domains: [
      "static-tracking.klaviyo.com", "js.hs-analytics.net", "track.hubspot.com",
      "js.hsadspixel.net", "igodigital.com", "api.bluecore.com", "attn.tv",
      "attentivemobile.com", "listrakbi.com", "omnisnippet1.com", "sibautomation.com",
      "munchkin.marketo.net", "pi.pardot.com", "tag.getdrip.com", "trackcmp.net"
    ]
  },
  {
    id: 7,
    name: "Rastreo camuflado",
    short: "Camuflado",
    description: "Rastreadores servidos desde la propia web para esquivar a los bloqueadores",
    domains: [],
    // Matched by file path, not domain, so Tag Manager, Analytics and the
    // Facebook pixel are caught even when the shop serves them itself.
    urlFilters: [
      { filter: "/gtm.js?id=GTM-", label: "Google Tag Manager (camuflado)" },
      { filter: "/gtag/js?id=G-", label: "Google Analytics (camuflado)" },
      { filter: "/gtag/js?id=AW-", label: "Google Ads (camuflado)" },
      { filter: "/gtag/js?id=DC-", label: "Google DoubleClick (camuflado)" },
      { filter: "/g/collect?v=2", label: "Envío a Google Analytics" },
      { filter: "/j/collect?v=1", label: "Envío a Google Analytics" },
      { filter: "/fbevents.js", label: "Píxel de Facebook (camuflado)" },
      { filter: "||facebook.com/tr?", label: "Envío al píxel de Facebook" },
      { filter: "/pixel/events.js?sdkid=", label: "Píxel de TikTok (camuflado)" }
    ]
  },
  {
    id: 8,
    name: "Lista EasyPrivacy",
    short: "EasyPrivacy",
    description: "Rastreadores de la lista pública EasyPrivacy, mantenida por la comunidad",
    // Rules live in rules/easyprivacy.json (generated by tools/build_lists.js)
    domains: []
  }
];

const EASYPRIVACY_RULESET = "easyprivacy";

// Never blocked, and blocking is switched off on pages hosted on them
// (main_frame only). See buildRules() in background.js.
const PAYMENT_DOMAINS = [
  "stripe.com", "stripe.network", "paypal.com", "paypalobjects.com",
  "braintreegateway.com", "braintree-api.com", "adyen.com", "adyenpayments.com",
  "redsys.es", "ceca.es", "bizum.es", "paycomet.com", "monei.com",
  "checkout.com", "klarna.com", "klarnacdn.net", "mollie.com", "worldpay.com",
  "realexpayments.com", "globalpayments.com", "ogone.com", "worldline.com",
  "cardinalcommerce.com", "arcot.com", "3dsecure.io", "visa.com", "mastercard.com",
  "pay.google.com", "pay.amazon.com", "payments-amazon.com", "squareup.com",
  "sumup.com", "sequra.com", "aplazame.com", "scalapay.com", "afterpay.com",
  "clearpay.co.uk", "affirm.com", "payu.com", "mercadopago.com",
  "authorize.net", "cybersource.com", "2checkout.com",
  "gokwik.co", "shopflo.com"
];

// Their cookies are never deleted: they keep accounts signed in and make
// "Sign in with Google/Apple" work.
const LOGIN_DOMAINS = [
  "google.com", "google.es", "youtube.com", "gstatic.com", "googleapis.com",
  "facebook.com", "instagram.com", "apple.com", "icloud.com",
  "microsoft.com", "microsoftonline.com", "live.com", "office.com",
  "amazon.com", "amazon.es", "x.com", "twitter.com", "linkedin.com",
  "github.com", "tiktok.com"
];

// Banks and shops use the fingerprint to confirm it is you, so it is left
// alone here (and on payment and login pages, see background.js).
const ANTIFRAUD_DOMAINS = [
  "online-metrix.net", "threatmetrix.com", "forter.com", "riskified.com",
  "signifyd.com", "sift.com", "siftscience.com", "kount.com", "kaxsdc.com",
  "iovation.com", "iesnare.com", "accertify.com", "fingerprint.com", "fpjs.io",
  "seon.io", "perimeterx.net", "px-cdn.net", "px-cloud.net", "datadome.co",
  "captcha-delivery.com", "arkoselabs.com", "funcaptcha.com", "hcaptcha.com",
  "recaptcha.net", "challenges.cloudflare.com"
];

const FINGERPRINT_KINDS = ["Canvas", "WebGL", "Audio", "Procesador", "Memoria", "Idioma", "Pantalla", "Agente de usuario"];

// Regular expressions on cookie names, used by the clean button and auto clean.
// Kept narrow on purpose so session, cart and login cookies are never matched.
const TRACKING_COOKIE_PATTERNS = [
  "^_ga($|_)", "^_gac_", "^_gid$", "^_gat($|_UA-|_gtag_)", "^_gcl_(au|aw|dc|gb|ag|gs)$",
  "^__utm[abctvxz]$", "^_dc_gtm_",
  "^_fbp$", "^_fbc$", "^_uet(sid|vid|msclkid)$", "^_ttp$", "^_tt_enable_cookie$",
  "^_pin_unauth$", "^_pinterest_ct_ua$",
  "^_hj([A-Z]|id$)", "^_clck$", "^_clsk$", "^_scid(_r)?$", "^_sctr$", "^_rdt_uuid$", "^li_fat_id$",
  "^cto_(bundle|lwid|axid|tld_test)$", "^__kla_id$", "^_mkto_trk$", "^hubspotutk$",
  "^__hs(tc|sc|src)$", "^ajs_(anonymous_id|user_id|group_id)$",
  "^mp_.*_mixpanel$", "^_lr_", "^_ym_", "^__qca$", "^_cs_(c|id|s|mk)$", "^AMCVS?_"
];

const TRACKING_COOKIE_REGEXES = TRACKING_COOKIE_PATTERNS.map((source) => new RegExp(source));

function isTrackingCookieName(name: string): boolean {
  return TRACKING_COOKIE_REGEXES.some((regex) => regex.test(name));
}

function cleanCookieDomain(domain: string): string {
  return domain.replace(/^\./, "").toLowerCase();
}

function isTrackingCookie(cookie: CookieInfo, trackerDomains: Set<string>): boolean {
  // Check the domain and each parent: a.b.tracker.com, b.tracker.com, tracker.com
  const parts = cleanCookieDomain(cookie.domain).split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    if (trackerDomains.has(parts.slice(i).join("."))) {
      return true;
    }
  }
  return isTrackingCookieName(cookie.name);
}

function cookieRemovalDetails(cookie: CookieInfo): chrome.cookies.CookieDetails {
  const details: chrome.cookies.CookieDetails = {
    url: (cookie.secure ? "https" : "http") + "://" + cleanCookieDomain(cookie.domain) + (cookie.path || "/"),
    name: cookie.name,
    storeId: cookie.storeId
  };
  if (cookie.partitionKey) {
    details.partitionKey = cookie.partitionKey;
  }
  return details;
}

// One rule per tracker with a stable id, so a matched rule id maps back to a
// label for the popup list.
//   domains: category * 1000 + position         (e.g. 3002)
//   paths:   category * 1000 + 500 + position   (e.g. 7501)
//   special rules (payments, HTTPS, pauses) start at 90001
const RULE_INDEX: Record<number, TrackerRule> = {};
for (const category of CATEGORIES) {
  category.domains.forEach((domain, i) => {
    RULE_INDEX[category.id * 1000 + i + 1] = { categoryId: category.id, label: domain, domain: domain };
  });
  (category.urlFilters || []).forEach((item, i) => {
    RULE_INDEX[category.id * 1000 + 500 + i + 1] = { categoryId: category.id, label: item.label, filter: item.filter };
  });
}

const CHECKOUT_PATTERNS = [
  /(^|\/)(checkout|checkouts|payment|payments|pago|pagos|pagar|caja|finalizar-?compra|tramitar-?pedido|realizar-?pedido|onepage|secure-checkout)(\/|$|[?.#_])/,
  /\/order\/confirm/,
  /\/buy\/spc/,
  /\/trade\/confirm/,
  /\/cart\/checkout/
];

function isCheckoutUrl(urlString: string): boolean {
  try {
    const url = new URL(urlString);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return false;
    }
    const host = url.hostname.toLowerCase();
    // The gateways themselves do not count as checkout pages.
    if (PAYMENT_DOMAINS.some((p) => host === p || host.endsWith("." + p))) {
      return false;
    }
    if (/^(checkout|pay|secure-?checkout)\./.test(host)) {
      return true;
    }
    const path = (url.pathname + url.search).toLowerCase();
    return CHECKOUT_PATTERNS.some((pattern) => pattern.test(path));
  } catch (error) {
    return false;
  }
}

// The tests read these from `self` (see tests/load-script.js).
if (typeof self !== "undefined") {
  Object.assign(self, {
    CATEGORIES, PAYMENT_DOMAINS, LOGIN_DOMAINS, ANTIFRAUD_DOMAINS, FINGERPRINT_KINDS,
    TRACKING_COOKIE_PATTERNS, isTrackingCookieName, isTrackingCookie, cleanCookieDomain,
    cookieRemovalDetails, EASYPRIVACY_RULESET, RULE_INDEX, CHECKOUT_PATTERNS, isCheckoutUrl
  });
}
