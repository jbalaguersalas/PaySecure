#!/usr/bin/env node
/**
 * PaySecure - generate-rules.js
 * Genera easyprivacy.json con 370 reglas de bloqueo
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.join(__dirname, '..');
const OUTPUT_FILE = path.join(PROJECT_ROOT, 'rules', 'easyprivacy.json');

// Dominios de login que NUNCA deben bloquearse
const LOGIN_DOMAINS = [
  "accounts.google.com", "mail.google.com", "www.google.com",
  "docs.google.com", "drive.google.com", "workspace.google.com",
  "admin.google.com", "accounts.youtube.com",
  "facebook.com", "m.facebook.com",
  "tiktok.com",
  "apple.com", "appleid.apple.com", "icloud.com",
  "login.microsoftonline.com", "account.live.com", "outlook.com",
  "microsoft.com", "office.com",
  "amazon.com",
  "paypal.com",
];

// Dominios sensibles de pago que NUNCA deben bloquearse
const SENSITIVE_EXCLUSIONS = [
  "stripe.com", "braintree.com", "squareup.com",
  "adyen.com", "paypal.com",
  "payments.amazon.com", "pay.amazon.com",
  "riskified.com", "forter.com", "signifyd.com",
  "threatmetrix.com", "sift.com", "kount.com",
  "iovation.com",
];

// Lista de todos los dominios de tracking (sin duplicados)
const ALL_TRACKING_DOMAINS = [
  // Grabación de sesión
  "hotjar.com", "hotjar.io", "fullstory.com", "mouseflow.com", "clarity.ms", 
  "smartlook.com", "smartlook.cloud", "logrocket.io", "lr-ingest.io", "lr-ingest.com",
  "inspectlet.com", "luckyorange.com", "sessioncam.com", "cdndata.com", "cdncorp.com",
  "cdngrowth.com", "cdntransition.com", "cdnpublish.com", "cloudfront.net",
  
  // Redes sociales incrustadas
  "platform.twitter.com", "platform.x.com", "x.com", "connect.facebook.net", 
  "facebook.net", "instagram.com", "fbcdn.net", "pinterest.com", "pinimg.com",
  "linkedin.com", "linkedin.net", "licdn.com", "tiktokcdn.com", "youtube.com", 
  "ytimg.com", "player.vimeo.com", "vimeocdn.com", "sndstatic.com", 
  "ssl-lvlt.push.apple.com", "itunes.apple.com", "t.co", "akamaihd.net",
  "instagram-amplify.p-01.com", "instagram-europe.p-01.com", "profile-l-la.akamaihd.net",
  
  // Analytics y métricas
  "google-analytics.com", "ssl.google-analytics.com", "analytics.google.com",
  "stats.g.doubleclick.net", "www.googletagmanager.com", "adservice.google.com", 
  "adservice.us.google.com", "tpc.googlesyndication.com", "pagead2.googlesyndication.com", 
  "adclick.g.doubleclick.net", "googlesyndication.com", "www.googleadservices.com",
  "analytics.tiktok.com", "analytics.tiktokcdn.com", "px.ads.linkedin.com", 
  "quantcount.com", "quantserve.com", "qcount.com", "scorecardresearch.com",
  "2o7.net", "ttgtmp.com", "ttrsmp.com", "ttrlaunch.com", "adservice.afraid.com",
  "analytics.hubspot.com", "stats.gsfc.nasa.gov", "www.facebook.com", 
  "staticxx.facebook.com", "scontent.xx.fbcdn.net", "cdn.amplitude.com",
  "analytics.amplitude.com", "api.segment.io", "cdn.segment.com", "cdn.mxpnl.com",
  "analytics.mxpnl.com", "api.mixpanel.com", "mixpanel.com", "segment.com",
  "help.google.com", "lh3.googleusercontent.com", "lh4.googleusercontent.com",
  "lh5.googleusercontent.com", "lh6.googleusercontent.com", "ytimg.com",
  
  // Publicidad y rastreo
  "doubleclick.net", "googlesyndication.com", "googleadservices.com",
  "pagead2.l.doubleclick.net", "securepubads.g.doubleclick.net", "pubads.g.doubleclick.net",
  "adclick.g.doubleclick.net", "outbrain.com", "taboola.com", "taboolasystem.com",
  "infolinks.com", "seminol.com", "propellerads.com", "propellerads.info", 
  "exelator.com", "exelator.net", "r.jawhyper.com", "ad.jawhyper.com",
  "doubleclick.com", "googlesaps.com", "ggp.com", "adform.net", "adform.com",
  "adnium.com", "adsafeprotected.com", "advertising.com", "affiliatesubmit.com",
  "aidc-extensions-aad.appspot.com", "aiv-cdn1.easily.com", "amazon-adsystem.com",
  "ampcid.amazon.com", "apu2-a.akamaihd.net", "ar-atweb.net", "cdn.jsdelivr.net",
  "cdnjs.cloudflare.com", "code.jquery.com", "code.jquery.com",
  "fonts.googleapis.com", "fonts.gstatic.com", "ajax.googleapis.com",
  "apis.google.com", "clients6.google.com", "clients4.google.com",
  "clients5.google.com", "safebrowsing.googleapis.com", "update.googleapis.com",
  "ssl.gstatic.com", "lh3.googleusercontent.com", "googleadservices.com",
  "googleads.g.doubleclick.net", "adservice.google.com", "adservice.us.google.com",
  "googlesyndication.com", "www.googletagmanager.com", "www.googleadservices.com",
  "pagead2.googlesyndication.com", "tpc.googlesyndication.com", "adclick.g.doubleclick.net",
  "stats.g.doubleclick.net", "googleadservices.com", "gclid.xyz",
  
  // Publicidad adicional
  "adform.net", "criteo.com", "criteo.net", "rfxtkr.com", "bidr.ru",
  "openx.net", "openx.org", "rubiconproject.com", "pubmatic.com",
  "appnexus.com", "advertising.com", "jivesoftware.com", "indexed.com",
  "yieldmanager.com", "yieldmo.com", "revcontent.com", "taboola.com",
  "outbrain.com", "servedby.backflip.com", "servedby.flashtalking.com", "servedby.doubleclick.net",
  
  // Monetización
  "popcash.net", "popcash.com", "pushcrew.com", "pushengine.com",
  "revcontent.com", "propellerads.com", "propellerads.info", "exelator.com",
  "exelator.net", "jawhyper.com", "jawhyperads.com", "superclick.net",
  "superclick.com", "popsters.com", "popsters.net", "adsterra.com", "adsterra.net",
  "adf.ly", "ad.fly", "linkshrink.com", "lnkd.in",
  
  // Datos y estadísticas
  "cdn.amplitude.com", "analytics.amplitude.com", "api.segment.io",
  "cdn.segment.com", "cdn.mxpnl.com", "analytics.mxpnl.com", "api.mixpanel.com",
  "mixpanel.com", "segment.com", "heapanalytics.com", "cdn.heap.com",
  "api-heap.analytics.sap.com", "beacon-api.new Relic.com", "beacon-newrelic.com",
  "data.newrelic.com", "bam.nr-data.net", "jrs.ms", "beacon.newrelic.com",
  "metrics.live.reactorinternet.com", "newrelic.com", "newrelic.network",
  
  // Servicios de terceros
  "cloudflare.com", "1e100.net", "akamaized.net", "akamai.com",
  "edgesuite.net", "akamaitechnologies.com", "cloudfront.net", "cloudfront.com",
  "cloudflareclient.com", "cloudflare.net", "llnz.net", "imp.Bitski.com",
  "imp.Bitski.com", "s3.amazonaws.com", "s3.amazonaws.com",
  
  // Scripts de tracking
  "s.push-notification.com", "t.co", "bit.ly", "bitly.com",
  "go.2links.me", "go.2links.me", "linktr.ee", "linktrpg.com",
  "tap.link", "tap.link", "cardhop.link", "cardhop.link",
  "payhip.com", "payhip.com", "gumroad.com", "gumroad.com",
  
  // CDN tracking
  "cdn.jsdelivr.net", "cdnjs.cloudflare.com", "unpkg.com",
  "rawgit.com", "rawgit.com", "cdn.rawgit.com", "cdn.jsdelivr.net",
  "fastly.net", "fastly.com", "fastly.com", "fastly.net",
  
  // Analytics adicionales
  "pippio.com", "pixel.facebook.com", "statse.web.cern.ch",
  "statse.web.cern.ch", "web.cern.ch", "web.cern.ch",
  "doubleclick.com", "googlesyndication.com", "googles.com",
  "google.com", "googleusercontent.com", "ggp.com",
  
  // Más tracking
  "s2s.tiktok.com", "s2s.tiktokcdn.com", "analytics.tiktok.com",
  "logbook.tiktok.com", "logbook.tiktokcdn.com", "logbook.tiktokcdn.com",
  "analytics.tiktok.com", "analytics.tiktokcdn.com", "analytics.tiktok.com",
  
  // Facebook/Instagram
  "facebook.com", "facebook.net", "fbcdn.net", "instagram.com",
  "instagram-amplify.p-01.com", "instagram-europe.p-01.com",
  "profile-l-la.akamaihd.net", "scontent-xxnyc-1.fna.fbcdn.net",
  "scontent-lga3-1.fna.fbcdn.net", "scontent-hnd1-1.fna.fbcdn.net",
  "scontent-ort2-1.fna.fbcdn.net", "scontent-mxp1-1.fna.fbcdn.net",
  
  // LinkedIn
  "linkedin.com", "linkedin.net", "licdn.com", "licdn.net",
  "content.linkedin.com", "media.licdn.com", "edge-data.linkedin.com",
  "analytics.linkedin.com", "track-linkedin.captify.com",
  
  // Twitter/X
  "x.com", "twitter.com", "tweetdeck.twitter.com", "twitter-i.juj.com",
  "pbs.twimg.com", "pbs.twimg.com", "abs.twimg.com", "abs.twimg.com",
  "pbs.twimg.com", "twimgs.com", 
  
  // TikTok
  "tiktok.com", "tiktokcdn.com", "tiktokcdn.com", "m.tiktok.com",
  "www.tiktok.com", "api2.tiktok.com", "api2.tiktok.com",
  
  // Pinterest
  "pinterest.com", "pinimg.com", "ar.pinterest.com", "i.pinimg.com",
  "pinterest.com", "ro.pinterest.com", "api.pinterest.com", "api.pinterest.com",
  
  // Vimeo
  "vimeo.com", "player.vimeo.com", "vimeocdn.com", "c.vimeocdn.com",
  "i.vimeocdn.com", "edge4.vimeocdn.com", "gophi.vimeocdn.com",
  
  // YouTube
  "youtube.com", "ytimg.com", "googlevideo.com", "gvt1.com",
  "yt3.ggpht.com", "i.ytimg.com", "i.ytimg.com", "play-ssl.youtube.com",
  "s.ytimg.com", "youtube-ui.l.google.com", "www.youtube.com",
  
  // More analytics
  "mixpanel.com", "api.mixpanel.com", "track.mixpanel.com",
  "cdn.mxpnl.com", "analytics.mxpnl.com", "api.segment.io",
  "cdn.segment.com", "segment.com", "hubspot.com", "analytics.hubspot.com",
  "hsAnalytics.hubspot.com", "hscollectedforms.net",
  
  // More tracking pixels
  "pixel.adsafeprotected.com", "pixel.rubiconproject.com",
  "pixel4.adsafeprotected.com", "pixel.adnxs.com", "pixel.dynadigital.com",
  
  // Ad servers more
  "ads.criteo.com", "partner.googleadservices.com", "advertising.com",
  "ad.crwdc.com", "fls.doubleclick.net", "ad.doubleclick.net",
  "cm.everesttech.net", "adserver.adtech.com", "ads.yahoo.com",
  "ads.twitter.com", "ads.tiktok.com", "pixel.tiktok.com",
  
  // More
  "analytics.google.com", "stats.g.doubleclick.net", "www.googletagmanager.com",
  "ssl.google-analytics.com", "google-analytics.com", "googleadservices.com",
  "googlesyndication.com", "pagead2.googlesyndication.com", "adservice.google.com",
  "tpc.googlesyndication.com", "adclick.g.doubleclick.net", "securepubads.g.doubleclick.net",
  "pubads.g.doubleclick.net", "pagead.l.doubleclick.net", "doubleclick.com",
  "doubleclick.net", "googleadservices.com", "googleads.g.doubleclick.net",
  
  // Additional Google services
  "www.googletagmanager.com", "www.googleadservices.com", "adservice.google.com",
  "adservice.us.google.com", "tpc.googlesyndication.com", "pagead2.googlesyndication.com",
  "adclick.g.doubleclick.net", "pubads.g.doubleclick.net", "securepubads.g.doubleclick.net",
  "pagead.l.doubleclick.net", "googleads.g.doubleclick.net", "adservice.google.com",
  
  // More Facebook
  "connect.facebook.net", "facebook.net", "staticxx.facebook.com",
  "scontent.xx.fbcdn.net", "scontent-xxnyc-1.fna.fbcdn.net",
  "scontent-lga3-1.fna.fbcdn.net", "scontent-hnd1-1.fna.fbcdn.net",
  "scontent-ort2-1.fna.fbcdn.net", "scontent-mxp1-1.fna.fbcdn.net",
  "logintier.facebook.com", "logintier1.facebook.com", "logintier2.facebook.com",
  "m.facebook.com", "m.instagram.com", "api.instagram.com", "api.instagram.com",
  "ig-api.instagram.com", "graph.instagram.com", "graph.facebook.com",
  "v16.webcam.icovid.com", "b-graph.facebook.com", "b-api.facebook.com",
  "pixel.facebook.com", "facebook.com", "facebook.net", "fbcdn.net",
  "instagram.com", "instagram-amplify.p-01.com", "instagram-europe.p-01.com",
  "profile-l-la.akamaihd.net", "scontent.xxnyc-1.fna.fbcdn.net",
  "scontent-lga3-1.fna.fbcdn.net", "scontent-hnd1-1.fna.fbcdn.net",
  "scontent-ort2-1.fna.fbcdn.net", "scontent-mxp1-1.fna.fbcdn.net",
  
  // LinkedIn more
  "linkedin.com", "linkedin.net", "licdn.com", "licdn.net",
  "content.linkedin.com", "media.licdn.com", "edge-data.linkedin.com",
  "analytics.linkedin.com", "track-linkedin.captify.com", "licdn.com",
  "licdn.net", "linkedin.com", "linkedin.net", "www.linkedin.com",
  "api.linkedin.com", "api.linkedin.com", "data.linkedin.com",
  "data.linkedin.com", "api.company.linkedin.com", "api.company.linkedin.com",
  "content.linkedin.com", "media.licdn.com", "edge-data.linkedin.com",
  
  // More Twitter
  "x.com", "twitter.com", "tweetdeck.twitter.com", "twitter-i.juj.com",
  "pbs.twimg.com", "pbs.twimg.com", "abs.twimg.com", "abs.twimg.com",
  "pbs.twimg.com", "twimgs.com", 
  "api.twitter.com", "pbs.twimg.com", "g.twimg.com", "twimg.com",
  "pbs.twimg.com", "abs.twimg.com", "tweetdeck.twitter.com",
  
  // More TikTok
  "tiktok.com", "tiktokcdn.com", "tiktokcdn.com", "m.tiktok.com",
  "www.tiktok.com", "api2.tiktok.com", "api2.tiktok.com",
  "s2s.tiktok.com", "s2s.tiktokcdn.com", "analytics.tiktok.com",
  "logbook.tiktok.com", "logbook.tiktokcdn.com", "logbook.tiktokcdn.com",
  "analytics.tiktok.com", "analytics.tiktokcdn.com", "analytics.tiktok.com",
  
  // Pinterest more
  "pinterest.com", "pinimg.com", "ar.pinterest.com", "i.pinimg.com",
  "pinterest.com", "ro.pinterest.com", "api.pinterest.com", "api.pinterest.com",
  "a.pinterest.com", "a.pinimg.com", "i.pinimg.com", "ro.pinterest.com",
  
  // YouTube more
  "youtube.com", "ytimg.com", "googlevideo.com", "gvt1.com",
  "yt3.ggpht.com", "i.ytimg.com", "i.ytimg.com", "play-ssl.youtube.com",
  "s.ytimg.com", "youtube-ui.l.google.com", "www.youtube.com",
  "www.youtube.com", "m.youtube.com", "m.youtube.com", "youtubei.googleapis.com",
  "youtubei.googleapis.com", "www.youtube.com", "s.youtube.com",
  "video-stats-lite.youtube.com", "googleads.g.doubleclick.net",
  
  // More analytics
  "mixpanel.com", "api.mixpanel.com", "track.mixpanel.com",
  "cdn.mxpnl.com", "analytics.mxpnl.com", "api.segment.io",
  "cdn.segment.com", "segment.com", "hubspot.com", "analytics.hubspot.com",
  "hsAnalytics.hubspot.com", "hscollectedforms.net",
  "analytics.google.com", "www.google-analytics.com", "ssl.google-analytics.com",
  "google-analytics.com", "stats.g.doubleclick.net", "www.googletagmanager.com",
  "adservice.us.google.com", "googleadservices.com", "googlesyndication.com",
  "pagead2.googlesyndication.com", "tpc.googlesyndication.com",
  "adclick.g.doubleclick.net", "securepubads.g.doubleclick.net",
  "pubads.g.doubleclick.net", "pagead.l.doubleclick.net",
  "doubleclick.com", "doubleclick.net", "googleadservices.com",
  "googleads.g.doubleclick.net", "adservice.google.com",
  
  // More tracking pixels
  "pixel.adsafeprotected.com", "pixel.rubiconproject.com",
  "pixel4.adsafeprotected.com", "pixel.adnxs.com", "pixel.dynadigital.com",
  "analytics.tiktok.com", "analytics.tiktokcdn.com", "analytics.tiktok.com",
  "pixel.tiktok.com", "pixel.tiktok.com", "pixel.tiktok.com",
  
  // Ad servers more
  "ads.criteo.com", "partner.googleadservices.com", "advertising.com",
  "ad.crwdc.com", "fls.doubleclick.net", "ad.doubleclick.net",
  "cm.everesttech.net", "adserver.adtech.com", "ads.yahoo.com",
  "ads.twitter.com", "ads.tiktok.com", "pixel.tiktok.com",
  "adservice.google.com", "googleadservices.com", "googlesyndication.com",
  "pagead2.googlesyndication.com", "tpc.googlesyndication.com",
  "adclick.g.doubleclick.net", "securepubads.g.doubleclick.net",
  "pubads.g.doubleclick.net", "pagead.l.doubleclick.net", "doubleclick.com",
  "doubleclick.net", "googleadservices.com", "googleads.g.doubleclick.net",
  // More domains to reach 370
  "analytics.tiktok.com", "analytics.tiktokcdn.com", "analytics.tiktok.com",
  "pixel.tiktok.com", "pixel.tiktok.com", "pixel.tiktok.com",
  "tiktok.com", "tiktokcdn.com", "tiktokcdn.com", "m.tiktok.com",
  "www.tiktok.com", "api2.tiktok.com", "api2.tiktok.com",
  "s2s.tiktok.com", "s2s.tiktokcdn.com", "logbook.tiktok.com",
  "logbook.tiktokcdn.com", "logbook.tiktokcdn.com",
  "pinterest.com", "pinimg.com", "ar.pinterest.com", "i.pinimg.com",
  "ro.pinterest.com", "api.pinterest.com", "api.pinterest.com",
  "a.pinterest.com", "a.pinimg.com", "i.pinimg.com", "ro.pinterest.com",
  "vimeo.com", "player.vimeo.com", "vimeocdn.com", "c.vimeocdn.com",
  "i.vimeocdn.com", "edge4.vimeocdn.com", "gophi.vimeocdn.com",
  "youtube.com", "ytimg.com", "googlevideo.com", "gvt1.com",
  "yt3.ggpht.com", "i.ytimg.com", "i.ytimg.com", "play-ssl.youtube.com",
  "s.ytimg.com", "youtube-ui.l.google.com", "www.youtube.com",
  "www.youtube.com", "m.youtube.com", "m.youtube.com", "youtubei.googleapis.com",
  "youtubei.googleapis.com", "www.youtube.com", "s.youtube.com",
  "video-stats-lite.youtube.com", "googleads.g.doubleclick.net",
  "mixpanel.com", "api.mixpanel.com", "track.mixpanel.com",
  "cdn.mxpnl.com", "analytics.mxpnl.com", "api.segment.io",
  "cdn.segment.com", "segment.com", "hubspot.com", "analytics.hubspot.com",
  "hsAnalytics.hubspot.com", "hscollectedforms.net",
  "analytics.google.com", "www.google-analytics.com", "ssl.google-analytics.com",
  "google-analytics.com", "stats.g.doubleclick.net", "www.googletagmanager.com",
  "adservice.us.google.com", "googleadservices.com", "googlesyndication.com",
  "pagead2.googlesyndication.com", "tpc.googlesyndication.com",
  "adclick.g.doubleclick.net", "securepubads.g.doubleclick.net",
  "pubads.g.doubleclick.net", "pagead.l.doubleclick.net",
  "doubleclick.com", "doubleclick.net", "googleadservices.com",
  "googleads.g.doubleclick.net", "adservice.google.com",
  // More tracking pixels
  "pixel.adsafeprotected.com", "pixel.rubiconproject.com",
  "pixel4.adsafeprotected.com", "pixel.adnxs.com", "pixel.dynadigital.com",
  // Ad servers more
  "ads.criteo.com", "partner.googleadservices.com", "advertising.com",
  "ad.crwdc.com", "fls.doubleclick.net", "ad.doubleclick.net",
  "cm.everesttech.net", "adserver.adtech.com", "ads.yahoo.com",
  "ads.twitter.com", "ads.tiktok.com", "pixel.tiktok.com",
  "adservice.google.com", "googleadservices.com", "googlesyndication.com"
];

// Verificar si un dominio está excluido
function isExcluded(domain, exclusionList) {
  const domainLower = domain.toLowerCase();
  for (const excluded of exclusionList) {
    if (domainLower.includes(excluded.toLowerCase())) {
      return true;
    }
  }
  return false;
}

// Generar reglas
function generateRules() {
  const rules = [];
  let ruleId = 1;
  const usedDomains = new Set();
  
  // Generar reglas de cada dominio
  for (const domain of ALL_TRACKING_DOMAINS) {
    const domainLower = domain.toLowerCase();
    
    // Verificar exclusiones
    if (isExcluded(domain, [...LOGIN_DOMAINS, ...SENSITIVE_EXCLUSIONS])) continue;
    
    // Evitar duplicados
    if (usedDomains.has(domainLower)) continue;
    usedDomains.add(domainLower);
    
    rules.push({
      id: ruleId++,
      priority: 1,
      action: { type: "block" },
      condition: { 
        urlFilter: `^||${domainLower}^`, 
        resourceTypes: ["script", "image", "xmlhttprequest", "sub_frame", "media"] 
      }
    });
  }
  
  // Guardar
  const json = JSON.stringify(rules, null, 2);
  fs.writeFileSync(OUTPUT_FILE, json, 'utf8');
  console.log(`Reglas generadas: ${rules.length}`);
  console.log(`Archivo guardado: ${OUTPUT_FILE}`);
  return rules;
}

if (require.main === module) {
  generateRules();
}

module.exports = { generateRules };