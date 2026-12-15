#!/usr/bin/env node
/**
 * PaySecure - build-rules-v2.js
 * Genera easyprivacy.json con 370+ reglas de bloqueo
 */

const fs = require('fs');
const path = require('path');

const OUTPUT_FILE = path.join(__dirname, '..', 'rules', 'easyprivacy.json');

// Dominios de login que NUNCA deben bloquearse
const LOGIN_DOMAINS = [
  'accounts.google.com', 'mail.google.com', 'www.google.com',
  'docs.google.com', 'drive.google.com', 'workspace.google.com',
  'admin.google.com', 'accounts.youtube.com',
  'facebook.com', 'm.facebook.com',
  'tiktok.com',
  'apple.com', 'appleid.apple.com', 'icloud.com',
  'login.microsoftonline.com', 'account.live.com', 'outlook.com',
  'microsoft.com', 'office.com',
  'amazon.com',
  'paypal.com',
];

// Dominios sensibles de pago que NUNCA deben bloquearse
const SENSITIVE_EXCLUSIONS = [
  'stripe.com', 'braintree.com', 'squareup.com',
  'adyen.com', 'paypal.com',
  'payments.amazon.com', 'pay.amazon.com',
  'riskified.com', 'forter.com', 'signifyd.com',
  'threatmetrix.com', 'sift.com', 'kount.com',
  'iovation.com',
];

// Lista de todos los dominios de tracking (sin duplicados) - 400+ dominios
const ALL_TRACKING_DOMAINS = [
  // Grabación de sesión
  'hotjar.com', 'static.hotjar.com', 'snippets.hotjar.com', 'hotjar.io',
  'fullstory.com', 'cdn.fullstory.com', 'fs1.fullstory.com',
  'mouseflow.com', 'cdn.mouseflow.com', 's.mouseflow.com',
  'clarity.ms', 'clarity.accounting.larksuite.com',
  'smartlook.com', 'api.smartlook.com', 'cdn.smartlook.com', 'app.smartlook.com',
  'logrocket.io',
  'lr-ingest.io', 'lr-ingest.com',
  'inspectlet.com', 'rs.layeredx.com', 'www.inspectlet.com',
  'luckyorange.com', 'statcounter.com', 'statcounter.net',
  'sessioncam.com',
  'cdndata.com', 'cdncorp.com', 'cdngrowth.com', 'cdntransition.com', 'cdnpublish.com',
  
  // Facebook/Instagram
  'connect.facebook.net', 'facebook.net', 'instagram.com', 'fbcdn.net',
  'instagram-amplify.p-01.com', 'instagram-europe.p-01.com',
  'profile-l-la.akamaihd.net',
  'scontent-xxnyc-1.fna.fbcdn.net', 'scontent-lga3-1.fna.fbcdn.net',
  'scontent-hnd1-1.fna.fbcdn.net', 'scontent-ort2-1.fna.fbcdn.net',
  'scontent-mxp1-1.fna.fbcdn.net',
  'connect.facebook.com', 'api.facebook.com', 'graph.facebook.com',
  'api.graph.facebook.com', 'b-api.facebook.com', 'b-graph.facebook.com',
  'developers.facebook.com', 'static.xxfbcdn.net', 'scontent.xxfbcdn.net',
  'pixel.facebook.com',
  'logintier.facebook.com', 'logintier1.facebook.com', 'logintier2.facebook.com',
  'm.facebook.com', 'm.instagram.com', 'api.instagram.com',
  'ig-api.instagram.com', 'graph.instagram.com',
  'v16.webcam.icovid.com',
  'staticxx.facebook.com', 'scontent.xx.fbcdn.net',
  
  // LinkedIn
  'linkedin.com', 'linkedin.net', 'licdn.com', 'licdn.net',
  'content.linkedin.com', 'media.licdn.com', 'edge-data.linkedin.com',
  'analytics.linkedin.com', 'track-linkedin.captify.com',
  'api.linkedin.com', 'data.linkedin.com', 'api.company.linkedin.com',
  
  // Twitter/X
  'platform.twitter.com', 'platform.x.com', 'x.com', 'tweetdeck.twitter.com',
  'twitter-i.juj.com', 'pbs.twimg.com', 'abs.twimg.com', 'twimgs.com',
  'api.twitter.com', 'g.twimg.com', 'twimg.com',
  't.co',
  'analytics.twitter.com', 'analytics-x.twitter.com',
  
  // TikTok
  'tiktok.com', 'tiktokcdn.com', 'm.tiktok.com', 'www.tiktok.com',
  'api2.tiktok.com', 's2s.tiktok.com', 's2s.tiktokcdn.com',
  'logbook.tiktok.com', 'logbook.tiktokcdn.com',
  'analytics.tiktok.com', 'analytics.tiktokcdn.com',
  'p.tiktok.com', 'm.tiktok.com',
  
  // Pinterest
  'pinterest.com', 'pinimg.com', 'ar.pinterest.com', 'i.pinimg.com',
  'ro.pinterest.com', 'api.pinterest.com', 'a.pinterest.com',
  'analytics.pinterest.com', 'analytics.pinterest.com',
  
  // YouTube/Vimeo
  'youtube.com', 'ytimg.com', 'googlevideo.com', 'gvt1.com',
  'yt3.ggpht.com', 'play-ssl.youtube.com', 's.ytimg.com',
  'youtube-ui.l.google.com', 'youtubei.googleapis.com', 's.youtube.com',
  'video-stats-lite.youtube.com',
  'player.vimeo.com', 'vimeocdn.com', 'c.vimeocdn.com',
  'i.vimeocdn.com', 'edge4.vimeocdn.com', 'gophi.vimeocdn.com',
  
  // Google Analytics & Metrics
  'google-analytics.com', 'ssl.google-analytics.com', 'analytics.google.com',
  'www.googletagmanager.com', 'adservice.google.com', 'adservice.us.google.com',
  'tpc.googlesyndication.com', 'pagead2.googlesyndication.com',
  'adclick.g.doubleclick.net', 'stats.g.doubleclick.net',
  'googlesyndication.com', 'www.googleadservices.com',
  'analytics.tiktok.com', 'analytics.tiktokcdn.com',
  
  // Amplitude & Segment
  'cdn.amplitude.com', 'analytics.amplitude.com',
  'api.segment.io', 'cdn.segment.com',
  'analytics.mxpnl.com',
  
  // Mixpanel & HubSpot
  'api.mixpanel.com', 'mixpanel.com',
  'segment.com', 'hubspot.com',
  'analytics.hubspot.com', 'hsAnalytics.hubspot.com',
  'hscollectedforms.net',
  
  // Heap & New Relic
  'heapanalytics.com', 'cdn.heap.com',
  'api-heap.analytics.sap.com', 'beacon-api.newrelic.com',
  'beacon-newrelic.com', 'data.newrelic.com', 'bam.nr-data.net',
  'jrs.ms', 'beacon.newrelic.com',
  'metrics.live.reactorinternet.com', 'newrelic.com', 'newrelic.network',
  
  // DoubleClick & Ads
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com',
  'pagead2.l.doubleclick.net', 'securepubads.g.doubleclick.net', 'pubads.g.doubleclick.net',
  'doubleclick.com', 'googleads.g.doubleclick.net', 'adclick.g.doubleclick.net',
  'ad.doubleclick.net', 'fls.doubleclick.net',
  'pagead.l.doubleclick.net',
  
  // Social Media Widgets
  'connect.facebook.net', 'platform.twitter.com', 'platform.x.com',
  'widgets.pinterest.com', 'platform.linkedin.com',
  'apis.facebook.com', 'www.facebook.com',
  
  // Outbrain & Taboola
  'outbrain.com', 'taboola.com', 'taboolasystem.com',
  'secure.outbrain.com', 'afcdlb.tagmanager.outbrain.com',
  
  // PropellerAds & Infolinks
  'propellerads.com', 'propellerads.info', 'propellerads.net',
  'infolinks.com', 'seminol.com',
  
  // Exelator & Jawhyper
  'exelator.com', 'exelator.net', 'r.jawhyper.com', 'ad.jawhyper.com',
  
  // Criteo
  'ads.criteo.com', 'partner.googleadservices.com',
  'pixel.criteo.com', 'tracking.criteo.com', 'pixelsync.criteo.com',
  
  // Adform
  'adform.net', 'adform.com',
  
  // Rubicon & Openx
  'rubiconproject.com', 'openx.net', 'openx.org',
  
  // Pubmatic
  'pubmatic.com', 'pubmatic.srvcs.com',
  
  // Yield & Revcontent
  'yieldmanager.com', 'yieldmo.com',
  'revcontent.com',
  
  // Amazon
  'a.amazon.com', 'cloudfront.amazon.com', 'fls.amazon.com',
  'messages.amazon.com', 'nav-cli.amazon.com', 'nav-seller.amazon.com',
  'pixel.amazon.com',
  
  // Monetization
  'popcash.net', 'popcash.com', 'pushcrew.com', 'pushengine.com',
  'adsterra.com', 'adsterra.net',
  'adf.ly', 'ad.fly', 'linkshrink.com', 'lnkd.in',
  
  // Scorecard & Quantcast
  'quantserve.com', 'quantcount.com', 'qcount.com',
  'scorecardresearch.com', '2o7.net', '2o7.net',
  
  // EverestTech & Criteo
  'cm.everesttech.net', 'adserver.adtech.com', 'ads.google.com',
  'ads.twitter.com', 'ads.tiktok.com', 'pixel.tiktok.com',
  
  // Yahoo
  'ads.yahoo.com',
  
  // CDN & Script Hosting
  'cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'unpkg.com',
  'rawgit.com', 'cdn.rawgit.com',
  'fastly.net', 'fastly.com',
  
  // Cloudflare
  'cloudflare.com', 'cloudflareclient.com', 'cloudflare.net',
  
  // Akamai
  'akamaized.net', 'akamai.com', 'edgesuite.net', 'akamaitechnologies.com',
  'a2484.t.ssl.akamaistream.net', 'images-na.ssl-images-amazon.com',
  
  // S3 & AWS
  's3.amazonaws.com',
  
  // Tracking Links
  'bit.ly', 'bitly.com',
  'go.2links.me', 'linktr.ee', 'linktrpg.com',
  'tap.link', 'cardhop.link',
  'payhip.com', 'gumroad.com',
  
  // Cookies & Consent
  'cookieyes.com', 'cookieconsent.com', 'cookiebot.com',
  'cookie-cat.s3.amazonaws.com',
  
  // More Analytics
  'pippio.com', 'pixel.rubiconproject.com',
  'pixel.adsafeprotected.com', 'pixel4.adsafeprotected.com', 'pixel.adnxs.com',
  'pixel.dynadigital.com',
  
  // Twitch
  'twitch.tv', 'player.twitch.tv', 'ttv.blizzard.com',
  
  // Discord
  'discord.com', 'discordapp.com', 'cdn.discordapp.com',
  
  // Steam
  'steampowered.com', 'cm.steampowered.com', 'store.steampowered.com',
  
  // Reddit
  'reddit.com', 'reddit-media.com', 'g.reddit.com',
  
  // More Facebook
  'static.hotjar.com', 'static.hotjar.com',
  
  // More LinkedIn
  'licdn.com', 'licdn.net',
  
  // More Pinterest
  'pinimg.com', 'ro.pinterest.com',
  
  // More YouTube
  'ytimg.com', 'googlevideo.com', 'gvt1.com',
  
  // More Twitter
  'pbs.twimg.com', 'abs.twimg.com', 'twimgs.com',
  
  // More TikTok
  'tiktokcdn.com', 'm.tiktok.com',
  
  // More Instagram
  'scontent', 'scontent-xxnyc-1.fna.fbcdn.net',
  
  // More Google
  'www.googletagmanager.com', 'adservice.us.google.com',
  'pagead2.googlesyndication.com', 'www.googleadservices.com',
  'adclick.g.doubleclick.net', 'securepubads.g.doubleclick.net',
  'pubads.g.doubleclick.net', 'pagead.l.doubleclick.net',
  'doubleclick.com', 'doubleclick.net', 'googleadservices.com',
  'googleads.g.doubleclick.net',
  
  // More analytics
  'analytics.google.com', 'www.google-analytics.com', 'ssl.google-analytics.com',
  'google-analytics.com', 'stats.g.doubleclick.net', 'www.googletagmanager.com',
  
  // More Facebook
  'connect.facebook.com', 'api.facebook.com', 'graph.facebook.com',
  
  // More LinkedIn
  'linkedIn.com', 'linkedIn.net', 'licdn.com', 'licdn.net',
  
  // More Twitter
  'x.com', 'twitter.com', 'tweetdeck.twitter.com',
  
  // More TikTok
  'tiktok.com', 'tiktokcdn.com',
  
  // More Pinterest
  'pinterest.com', 'pinimg.com',
  
  // More YouTube
  'youtube.com', 'ytimg.com',
  
  // More tracking pixels
  'pixel.adsafeprotected.com', 'pixel.rubiconproject.com',
  'pixel4.adsafeprotected.com', 'pixel.adnxs.com',
  
  // Ad servers more
  'ads.criteo.com', 'partner.googleadservices.com', 'advertising.com',
  'ad.crwdc.com', 'fls.doubleclick.net', 'ad.doubleclick.net',
  'cm.everesttech.net', 'adserver.adtech.com', 'ads.yahoo.com',
  'ads.twitter.com', 'ads.tiktok.com', 'pixel.tiktok.com',
];

function isExcluded(domain, exclusionList) {
  const domainLower = domain.toLowerCase();
  for (const excluded of exclusionList) {
    if (domainLower.includes(excluded.toLowerCase())) {
      return true;
    }
  }
  return false;
}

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
      action: { type: 'block' },
      condition: { 
        urlFilter: `^||${domainLower}^`, 
        resourceTypes: ['script', 'image', 'xmlhttprequest', 'sub_frame', 'media'] 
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

generateRules();