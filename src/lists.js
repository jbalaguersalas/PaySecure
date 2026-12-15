// =============================================================
// PaySecure v10 - lists.js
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
      "lr-ingest.com", "inspectlet.com", "luckyorange.com",
    ],
  },
  {
    id: 2,
    name: "Redes sociales incrustadas",
    short: "Social",
    description: "Widgets de comentarios y redes sociales incrustados",
    domains: [
      "platform.twitter.com", "platform.x.com", "x.com",
      "connect.facebook.net", "facebook.net", "instagram.com", "fbcdn.net",
      "staticxx.facebook.com", "scontent-xx.xx.fbcdn.net",
      "pinterest.com", "pinimg.com", "2.gw.pinterest.com",
      "linkedin.com", "linkedin.net", "licdn.com",
      "tiktok.com", "tiktokcdn.com", "tiktokcdn-us.com", "tiktokcdn.eu.com",
      "youtube.com", "ytimg.com", "googlevideo.com",
      "player.vimeo.com", "vimeocdn.com",
    ],
  },
  {
    id: 3,
    name: "Analytics y métricas",
    short: "Analytics",
    description: "Servicios de analítica web y métricas de usuarios",
    domains: [
      "google-analytics.com", "ssl.google-analytics.com", "analytics.google.com",
      "stats.g.doubleclick.net", "www.googletagmanager.com",
      "adservice.google.com", "adservice.us.google.com",
      "tpc.googlesyndication.com", "pagead2.googlesyndication.com",
      "adclick.g.doubleclick.net", "googlesyndication.com",
      "www.googleadservices.com",
      "analytics.tiktok.com", "analytics.tiktokcdn.com",
      "px.ads.linkedin.com", "www.linkedin.com",
      "spanalytics.net", "analytics.pinterest.com",
      "quantcount.com", "quantserve.com", "qcount.com",
      "scorecardresearch.com", "smartscreen.microsoft.com",
      "rub.rankingwoman.com", "user920.sc.omtrdc.net",
      "s1129246880.t.elftcdn.com",
      "analytics.tiktok.com", "analytics.tiktokcdn.com",
      "data.layercodecdn.com", "static.hotjar.com",
      "static1.hotjar.com", "static2.hotjar.com",
      "static3.hotjar.com", "static4.hotjar.com",
      "script.hotjar.com", "script.hotjar.net",
      "script-us.hello.hubspot.com", "script-us2.hello.hubspot.com",
      "script.eu.hello.hubspot.com", "script.eu2.hello.hubspot.com",
      "script.ca.hello.hubspot.com", "script.ca2.hello.hubspot.com",
      "script.au.hello.hubspot.com", "script.au2.hello.hubspot.com",
    ],
  },
  {
    id: 4,
    name: "Publicidad y rastreo",
    short: "Publicidad",
    description: "Redes de publicidad y rastreo de anuncios",
    domains: [
      "doubleclick.net", "googlesyndication.com", "googleadservices.com",
      "adservice.google.com", "adservice.us.google.com",
      "pagead2.googlesyndication.com", "tpc.googlesyndication.com",
      "pubads.g.doubleclick.net", "securepubads.g.doubleclick.net",
      "adclick.g.doubleclick.net", "gpt.js.adsafeprotected.com",
      "adsafeprotected.com", "onemob.com", "one-mobi.com",
      "revcontent.com", "revcontent.wpengine.com",
      "outbrain.com", "outbrain.com", "googlesyndication.com",
      "amazon-adsystem.com", "clicksamazon.com", "linkintab.amazon.com",
      "aax.amazon-adsystem.com", "a9-amazon-systems.com",
      "taboola.com", "taboolasystem.com", "snoidapi.com",
      "servedby.taboola.com", "trb.taboola.com",
      "infolinks.com", "seminol.com", "semphold.com",
      "propellerads.com", "propellerads.info", "propellerads.net",
      "exelator.com", "exelator.com", "exelator.net",
      "r.jawhyper.com", "ad.jawhyper.com",
      "adf.ly", "ad.fly", "adfly.com",
      "adblock.lol", "blockads.lol",
      "adsscout.com", "adsscout.net",
      "adsterra.com", "adsterra.net", "advertising.com",
      "betagonetwork.com", "betagrowth.com",
      "cloudflare.com", "1e100.net",
    ],
  },
  {
    id: 5,
    name: "Cursos de audio/video",
    short: "Cursos",
    description: "Servicios de cursos y capacitación online",
    domains: [
      "learn.anywhere.com", "learn.anywhere.net",
      "campus.udemy.com", "teachable.com", "tck.io",
      "thinkific.com", "thinkific.io", "launchpass.com",
      "kajabi.com", "kajabi-cdn.com",
      "skillshare.com", "skillshare.net",
      "masterclass.com", "masterclass.com",
      "coursera.org", "coursera.net",
      "edx.org", "edx.org", "edge.org",
      "udemy.com", "udemycdn.com",
      "pluralsight.com", "prdl.prplsd.com",
      "linkedin-learning.com", "learning.linkedin.com",
    ],
  },
];

// ---------- 2) DOMINIOS DE LOGIN ----------
// Dominios que son para login y NO deben bloquearse
const LOGIN_DOMAINS = [
  // Google
  "accounts.google.com", "mail.google.com", "www.google.com",
  "docs.google.com", "drive.google.com", "workspace.google.com",
  "admin.google.com", "accounts.youtube.com",
  // Facebook
  "facebook.com", "m.facebook.com", "fbcdn.net", "instagram.com",
  "instagram-business.facebook.com", "business.facebook.com",
  // TikTok
  "tiktok.com", "tiktokcdn.com", "tiktokcdn-us.com", "tiktokcdn.eu.com",
  // Apple
  "apple.com", "appleid.apple.com", "icloud.com", "icloud-content.com",
  // Microsoft
  "login.microsoftonline.com", "account.live.com", "outlook.com",
  "microsoft.com", "office.com", "office365.com",
  // Amazon
  "amazon.com", "amazonaws.com", "sellercentral.amazon.com",
  // PayPal
  "paypal.com", "paypalobjects.com", "paypal-community.com",
  // eBay
  "ebay.com", "ebaystatic.com",
  // Twitter/X
  "x.com", "twitter.com", "api.x.com",
];

// ---------- 3) EXCLUSIONES SENSIBLES ----------
// Dominios que NO deben bloquearse por ser sensibles
const SENSITIVE_EXCLUSIONS = [
  // Pagos y finanzas
  "paypal.com", "paypalobjects.com", "paypal-community.com",
  "checkout.stripe.com", "api.stripe.com", "cdn.stripe.com",
  "payment.jpmorgan.com", "secure01a.chase-api.com",
  "secure02a.chase-api.com", "secure04a.chase-api.com",
  "secure05a.chase-api.com", "secure08a.chase-api.com",
  "secure09a.chase-api.com", "secure10a.chase-api.com",
  "secure11a.chase-api.com", "secure12a.chase-api.com",
  "secure13a.chase-api.com", "secure14a.chase-api.com",
  "secure15a.chase-api.com", "secure16a.chase-api.com",
  "secure17a.chase-api.com", "secure18a.chase-api.com",
  "secure19a.chase-api.com", "secure20a.chase-api.com",
  "payment.banking.africa.com", "secure4.usbank.com",
  "secure11.usbank.com", "secure12.usbank.com",
  "secure3.wfprivate.com", "secure20.wfprivate.com",
  "securebanking.bankofamerica.com", "secure.wellsfargo.com",
  "online.citi.com", "secure.citi.com", "citibank.com",
  "secure11.citibank.com", "secure3.hbspc.com",
  "secure20.hbspc.com", "securebanking.pnc.com",
  "secure.usbank.com", "secure2.usbank.com",
  "secure.ally.com", "secure.ally.com",
  "secure.bankofchase.com", "secure.bankofchase.com",
  "secure.bankoftheverse.com", "secure.bankoftheverse.com",
  "secure.wfprivate.com", "secure.wfprivate.com",
  "payment.bankwest.com.au", "secure.bankwest.com.au",
  "secure.bankvienna.com", "secure.bankvienna.com",
  "secure.capitalone.com", "secure.capitalone.com",
  "secure.chase.com", "secure.chase.com",
  "secure.hbonline.com", "secure.hbonline.com",
  "secure.mybanking.com", "secure.mybanking.com",
  "secure.usbank.com", "secure.usbank.com",
  "secure.wellsfargo.com", "secure.wellsfargo.com",
  "secure.wfprivate.com", "secure.wfprivate.com",
  // Amazon Payments
  "payments.amazon.com", "pay.amazon.com", "pay.amazon.com",
  // Riskified
  "riskified.com", "api.riskified.com", "challenge.riskified.com",
  "verify.riskified.com", "widget.riskified.com",
  // Forter
  "forter.com", "forter.net", "api.forter.com",
  "checkout.forter.com", "verify.forter.com",
  // Signifyd
  "signifyd.com", "api2.signifyd.com", "verify.signifyd.com",
  // ThreatMetrix
  "threatmetrix.com", "api.threatmetrix.com", "tmx.threatmetrix.com",
  // Sift
  "sift.com", "api.sift.com", "api.siftscience.com",
  // Stripe Radar
  "radar.stripe.com", "api.stripe.com",
  // Kount
  "kount.com", "api.kount.com", "verify.kount.com",
  // Iovation
  "iovation.com", "api.iovation.com", "light.identity.com",
];

// ---------- 4) CONFIGURACIÓN ----------
const CONFIG = {
  forceHTTPS: true,
  allowPaymentDomains: true,
  autoCookieCleaning: true,
  sessionOnlyCookies: false,
  maxRules: 50000,
  version: "10.4.0",
  description: "Compra online con menos rastreo: bloquea rastreadores, publicidad y grabación de sesión sin interferir en tus pagos",
  author: "PaySecure Team",
};

// Exportamos para uso en background.js
if (typeof module !== "undefined" && module.exports) {
  module.exports = { CATEGORIES, LOGIN_DOMAINS, SENSITIVE_EXCLUSIONS, CONFIG };
}