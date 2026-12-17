// =============================================================
// PaySecure v9 - lists.js
// Todas las listas de la extensión en un solo sitio.
// Lo usan background.js y popup.js. Para añadir o quitar un
// rastreador, solo tienes que editar este archivo.
// =============================================================

// ---------- 1) LISTA NEGRA por categorías ----------
// Al bloquear estos dominios, sus cookies de rastreo tampoco viajan.
// NO incluimos: sistemas antifraude (Riskified, Forter, Signifyd,
// ThreatMetrix...), gestores de consentimiento de cookies ni
// herramientas de pruebas A/B, porque bloquearlos rompe webs o pagos.
const CATEGORIES = [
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
    // Aquí no miramos el dominio, sino la RUTA del archivo.
    // Así pillamos Google Tag Manager, Google Analytics o el píxel
    // de Facebook aunque la tienda los sirva desde su propio dominio.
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
    // Sus reglas están en rules/easyprivacy.json (las genera tools/build_lists.js)
    domains: []
  }
];

// Nombre del conjunto de reglas de EasyPrivacy (ver manifest.json)
const EASYPRIVACY_RULESET = "easyprivacy";

// ---------- 2) LISTA BLANCA: pagos y verificación bancaria ----------
// Nunca se bloquean las peticiones a estos dominios, y en las páginas que
// están en ellos (main_frame) se apaga el bloqueo. Ver buildRules() en background.js.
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

// ---------- 2b) Servicios de inicio de sesión ----------
// Sus cookies NUNCA se borran: son las que mantienen abiertas tus
// cuentas y las que hacen funcionar "Iniciar sesión con Google/Apple...".
const LOGIN_DOMAINS = [
  "google.com", "google.es", "youtube.com", "gstatic.com", "googleapis.com",
  "facebook.com", "instagram.com", "apple.com", "icloud.com",
  "microsoft.com", "microsoftonline.com", "live.com", "office.com",
  "amazon.com", "amazon.es", "x.com", "twitter.com", "linkedin.com",
  "github.com", "tiktok.com"
];

// ---------- 2c) Webs donde NO se altera la huella digital ----------
// Antifraude y protección anti-bots: los bancos y tiendas usan la huella
// para confirmar que eres tú. Si la alteramos, podrían rechazar el pago.
// (Además, en pagos e inicio de sesión tampoco se aplica: ver background.js)
const ANTIFRAUD_DOMAINS = [
  "online-metrix.net", "threatmetrix.com", "forter.com", "riskified.com",
  "signifyd.com", "sift.com", "siftscience.com", "kount.com", "kaxsdc.com",
  "iovation.com", "iesnare.com", "accertify.com", "fingerprint.com", "fpjs.io",
  "seon.io", "perimeterx.net", "px-cdn.net", "px-cloud.net", "datadome.co",
  "captcha-delivery.com", "arkoselabs.com", "funcaptcha.com", "hcaptcha.com",
  "recaptcha.net", "challenges.cloudflare.com"
];

// Tipos de huella que protegemos (los muestra el panel).
const FINGERPRINT_KINDS = ["Canvas", "WebGL", "Audio", "Procesador", "Memoria", "Idioma", "Pantalla", "Agente de usuario"];

// ---------- 3) Nombres de cookies de rastreo ----------
// Las usa el botón "Borrar cookies de rastreo" y la limpieza automática.
// Son expresiones regulares: "^_ga" significa "empieza por _ga".
// Cada patrón apunta a cookies concretas de rastreo: así no tocamos
// cookies de sesión, carrito o inicio de sesión de las tiendas.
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

function isTrackingCookieName(name) {
  return TRACKING_COOKIE_REGEXES.some((regex) => regex.test(name));
}

// Dominio de una cookie sin el punto inicial y en minúsculas.
function cleanCookieDomain(domain) {
  return domain.replace(/^\./, "").toLowerCase();
}

// Una cookie es de rastreo si la pone un dominio rastreador (o un subdominio
// suyo) o si su nombre es de un rastreador conocido (_ga, _fbp...).
function isTrackingCookie(cookie, trackerDomains) {
  // Probamos el dominio y todos sus "padres": a.b.tracker.com -> b.tracker.com -> tracker.com
  const parts = cleanCookieDomain(cookie.domain).split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    if (trackerDomains.has(parts.slice(i).join("."))) {
      return true;
    }
  }
  return isTrackingCookieName(cookie.name);
}

// Datos que necesita chrome.cookies.remove() para borrar exactamente esa cookie.
function cookieRemovalDetails(cookie) {
  const details = {
    url: (cookie.secure ? "https" : "http") + "://" + cleanCookieDomain(cookie.domain) + (cookie.path || "/"),
    name: cookie.name,
    storeId: cookie.storeId
  };
  if (cookie.partitionKey) {
    details.partitionKey = cookie.partitionKey;
  }
  return details;
}

// ---------- 4) Índice de reglas ----------
// Cada rastreador tiene su propia regla con un número único.
// Así, cuando Chrome nos dice "se activó la regla 3002",
// sabemos que fue "googlesyndication.com" (categoría Publicidad).
//   Dominios:  categoría * 1000 + posición        (ej. 3002)
//   Rutas:     categoría * 1000 + 500 + posición  (ej. 7501)
//   Especiales (pagos, HTTPS, pausas): 90001 en adelante
const RULE_INDEX = {};
for (const category of CATEGORIES) {
  category.domains.forEach((domain, i) => {
    RULE_INDEX[category.id * 1000 + i + 1] = { categoryId: category.id, label: domain, domain: domain };
  });
  (category.urlFilters || []).forEach((item, i) => {
    RULE_INDEX[category.id * 1000 + 500 + i + 1] = { categoryId: category.id, label: item.label, filter: item.filter };
  });
}

// ---------- 5) Páginas de pago ----------
// Rutas típicas de la fase de pago (carrito final, checkout, pago...).
// Se usan para avisar y ofrecer la ventana de pago segura.
const CHECKOUT_PATTERNS = [
  /(^|\/)(checkout|checkouts|payment|payments|pago|pagos|pagar|caja|finalizar-?compra|tramitar-?pedido|realizar-?pedido|onepage|secure-checkout)(\/|$|[?.#_])/,
  /\/order\/confirm/,
  /\/buy\/spc/,
  /\/trade\/confirm/,
  /\/cart\/checkout/
];

function isCheckoutUrl(urlString) {
  try {
    const url = new URL(urlString);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return false;
    }
    const host = url.hostname.toLowerCase();
    // Las propias pasarelas (PayPal, Stripe...) no cuentan: son ventanas del banco.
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

// Exportar constantes globalmente para importScripts() en background.js
// Esto es necesario para Firefox que no soporta importScripts() del mismo modo que Chrome
(function() {
  if (typeof self !== "undefined") {
    self.CATEGORIES = CATEGORIES;
    self.PAYMENT_DOMAINS = PAYMENT_DOMAINS;
    self.LOGIN_DOMAINS = LOGIN_DOMAINS;
    self.ANTIFRAUD_DOMAINS = ANTIFRAUD_DOMAINS;
    self.FINGERPRINT_KINDS = FINGERPRINT_KINDS;
    self.TRACKING_COOKIE_PATTERNS = TRACKING_COOKIE_PATTERNS;
    self.isTrackingCookieName = isTrackingCookieName;
    self.isTrackingCookie = isTrackingCookie;
    self.cleanCookieDomain = cleanCookieDomain;
    self.cookieRemovalDetails = cookieRemovalDetails;
    self.EASYPRIVACY_RULESET = EASYPRIVACY_RULESET;
    self.RULE_INDEX = RULE_INDEX;
    self.CHECKOUT_PATTERNS = CHECKOUT_PATTERNS;
    self.isCheckoutUrl = isCheckoutUrl;
  }
})();
