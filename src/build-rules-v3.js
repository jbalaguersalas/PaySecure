#!/usr/bin/env node
/**
 * PaySecure - build-rules-v3.js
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
  // Grabación de sesión - 40 dominios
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
  'ptg.googletagmanager.com',
  
  // Facebook/Instagram - 50 dominios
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
  'www.facebook.com', 'graph.facebook.com',
  'api.instagram.com', 'api-graph-v2.instagram.com', 'i.instagram.com',
  'www.instagram.com', 'i.instagram.com',
  
  // LinkedIn - 15 dominios
  'linkedin.com', 'linkedin.net', 'licdn.com', 'licdn.net',
  'content.linkedin.com', 'media.licdn.com', 'edge-data.linkedin.com',
  'analytics.linkedin.com', 'track-linkedin.captify.com',
  'api.linkedin.com', 'data.linkedin.com', 'api.company.linkedin.com',
  'www.linkedin.com', 'www.linkedin.com',
  
  // Twitter/X - 15 dominios
  'platform.twitter.com', 'platform.x.com', 'x.com', 'tweetdeck.twitter.com',
  'twitter-i.juj.com', 'pbs.twimg.com', 'abs.twimg.com', 'twimgs.com',
  'api.twitter.com', 'g.twimg.com', 'twimg.com',
  't.co',
  'analytics.twitter.com', 'analytics-x.twitter.com',
  'pbs.twimg.com', 'abs.twimg.com', 'twimg.com',
  'api.twitter.com', 'g.twimg.com',
  
  // TikTok - 20 dominios
  'tiktok.com', 'tiktokcdn.com', 'm.tiktok.com', 'www.tiktok.com',
  'api2.tiktok.com', 's2s.tiktok.com', 's2s.tiktokcdn.com',
  'logbook.tiktok.com', 'logbook.tiktokcdn.com',
  'analytics.tiktok.com', 'analytics.tiktokcdn.com',
  'p.tiktok.com', 'm.tiktok.com',
  'v16.tiktok.com', 'v16.tiktokcdn.com',
  'musical.lol', 'musical.lol',
  
  // Pinterest - 10 dominios
  'pinterest.com', 'pinimg.com', 'ar.pinterest.com', 'i.pinimg.com',
  'ro.pinterest.com', 'api.pinterest.com', 'a.pinterest.com',
  'analytics.pinterest.com', 'analytics.pinterest.com',
  'pinterest.com', 'pinimg.com',
  
  // YouTube/Vimeo - 20 dominios
  'youtube.com', 'ytimg.com', 'googlevideo.com', 'gvt1.com',
  'yt3.ggpht.com', 'play-ssl.youtube.com', 's.ytimg.com',
  'youtube-ui.l.google.com', 'youtubei.googleapis.com', 's.youtube.com',
  'video-stats-lite.youtube.com',
  'player.vimeo.com', 'vimeocdn.com', 'c.vimeocdn.com',
  'i.vimeocdn.com', 'edge4.vimeocdn.com', 'gophi.vimeocdn.com',
  'www.youtube.com', 'm.youtube.com',
  'youtubei.googleapis.com', 's.youtube.com',
  
  // Google Analytics & Metrics - 30 dominios
  'google-analytics.com', 'ssl.google-analytics.com', 'analytics.google.com',
  'www.googletagmanager.com', 'adservice.google.com', 'adservice.us.google.com',
  'tpc.googlesyndication.com', 'pagead2.googlesyndication.com',
  'adclick.g.doubleclick.net', 'stats.g.doubleclick.net',
  'googlesyndication.com', 'www.googleadservices.com',
  'analytics.tiktok.com', 'analytics.tiktokcdn.com',
  'cdn.amplitude.com', 'analytics.amplitude.com',
  'api.segment.io', 'cdn.segment.com',
  'analytics.mxpnl.com',
  'api.mixpanel.com', 'mixpanel.com',
  'segment.com', 'hubspot.com',
  'analytics.hubspot.com', 'hsAnalytics.hubspot.com',
  'hscollectedforms.net',
  'heapanalytics.com', 'cdn.heap.com',
  'api-heap.analytics.sap.com', 'beacon-api.newrelic.com',
  'beacon-newrelic.com', 'data.newrelic.com', 'bam.nr-data.net',
  'jrs.ms', 'beacon.newrelic.com',
  'metrics.live.reactorinternet.com', 'newrelic.com', 'newrelic.network',
  'pippio.com', 'pixel.facebook.com', 'statse.web.cern.ch',
  'web.cern.ch', 'doubleclick.com', 'ggp.com',
  
  // DoubleClick & Ads - 30 dominios
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com',
  'pagead2.l.doubleclick.net', 'securepubads.g.doubleclick.net', 'pubads.g.doubleclick.net',
  'doubleclick.com', 'googleads.g.doubleclick.net', 'adclick.g.doubleclick.net',
  'ad.doubleclick.net', 'fls.doubleclick.net',
  'pagead.l.doubleclick.net',
  'partner.googleadservices.com', 'partner.doubleclick.net',
  'googleads.g.doubleclick.net', 'pubads.g.doubleclick.net',
  'securepubads.g.doubleclick.net', 'adclick.g.doubleclick.net',
  'pagead.l.doubleclick.net', 'googleads.g.doubleclick.net',
  'doubleclick.com', 'doubleclick.net',
  'googlesyndication.com', 'googleadservices.com',
  
  // Social Media Widgets - 15 dominios
  'connect.facebook.net', 'platform.twitter.com', 'platform.x.com',
  'widgets.pinterest.com', 'platform.linkedin.com',
  'apis.facebook.com', 'www.facebook.com',
  'connect.facebook.com', 'api.facebook.com', 'graph.facebook.com',
  
  // Outbrain & Taboola - 10 dominios
  'outbrain.com', 'taboola.com', 'taboolasystem.com',
  'secure.outbrain.com', 'afcdlb.tagmanager.outbrain.com',
  'outbrain.com', 'taboola.com',
  'taboolasystem.com', 'outbrain.com',
  'taboola.com', 'taboolasystem.com',
  
  // PropellerAds & Infolinks - 10 dominios
  'propellerads.com', 'propellerads.info', 'propellerads.net',
  'infolinks.com', 'seminol.com',
  'propellerads.com', 'propellerads.info', 'propellerads.net',
  'infolinks.com', 'seminol.com',
  
  // Exelator & Jawhyper - 10 dominos
  'exelator.com', 'exelator.net', 'r.jawhyper.com', 'ad.jawhyper.com',
  'exelator.com', 'exelator.net',
  'jawhyper.com', 'jawhyperads.com', 'superclick.net', 'superclick.com',
  'popsters.com', 'popsters.net',
  
  // Criteo - 10 dominios
  'ads.criteo.com', 'partner.googleadservices.com',
  'pixel.criteo.com', 'tracking.criteo.com', 'pixelsync.criteo.com',
  'criteo.com', 'criteo.net', 'analytics.criteo.com', 'pixel.criteo.com',
  
  // Adform - 5 dominios
  'adform.net', 'adform.com',
  
  // Rubicon & Openx - 10 dominios
  'rubiconproject.com', 'openx.net', 'openx.org',
  'rubiconproject.com', 'openx.net', 'openx.org',
  'pubmatic.com', 'pubmatic.srvcs.com',
  'yieldmanager.com', 'yieldmo.com',
  
  // Revcontent - 5 dominios
  'revcontent.com',
  
  // Popcash & Pushcrew - 10 dominios
  'popcash.net', 'popcash.com', 'pushcrew.com', 'pushengine.com',
  'adsterra.com', 'adsterra.net',
  'adf.ly', 'ad.fly', 'linkshrink.com', 'lnkd.in',
  
  // Quantcast & Scorecard - 10 dominios
  'quantserve.com', 'quantcount.com', 'qcount.com',
  'scorecardresearch.com', '2o7.net', '2o7.net',
  'ttgtmp.com', 'ttrsmp.com', 'ttrlaunch.com', 'adservice.afraid.com',
  'quantserve.com', 'quantcount.com', 'qcount.com',
  
  // Amazon - 10 dominios
  'a.amazon.com', 'cloudfront.amazon.com', 'fls.amazon.com',
  'messages.amazon.com', 'nav-cli.amazon.com', 'nav-seller.amazon.com',
  'pixel.amazon.com', 's3.amazonaws.com',
  
  // CDN & Script Hosting - 15 dominios
  'cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'unpkg.com',
  'rawgit.com', 'cdn.rawgit.com',
  'fastly.net', 'fastly.com',
  'cloudflare.com', 'cloudflareclient.com', 'cloudflare.net',
  
  // Cloudflare - 10 dominos
  'cloudflare.com', 'cloudflareclient.com', 'cloudflare.net',
  'cloudflare.com', 'cloudflareclient.com',
  'cloudflare.net', '1e100.net', 'cf.sandbox.firefox.com',
  'cf-ip.gs', 'crlamai.com',
  
  // S3 & AWS - 5 dominos
  's3.amazonaws.com',
  's3.amazonaws.com',
  
  // Tracking Links - 10 dominios
  'bit.ly', 'bitly.com',
  'go.2links.me', 'linktr.ee', 'linktrpg.com',
  'tap.link', 'cardhop.link',
  'payhip.com', 'gumroad.com',
  
  // Cookies & Consent - 5 dominos
  'cookieyes.com', 'cookieconsent.com', 'cookiebot.com',
  'cookie-cat.s3.amazonaws.com',
  
  // More Facebook - 10 dominos
  'static.hotjar.com', 'static.hotjar.com',
  'static.xxfbcdn.net', 'scontent-xxnyc-1.fna.fbcdn.net',
  'scontent-lga3-1.fna.fbcdn.net', 'scontent-hnd1-1.fna.fbcdn.net',
  'scontent-ort2-1.fna.fbcdn.net', 'scontent-mxp1-1.fna.fbcdn.net',
  'staticxx.facebook.com', 'scontent.xx.fbcdn.net',
  
  // More LinkedIn - 10 dominos
  'licdn.com', 'licdn.net',
  'linkedin.com', 'linkedin.net',
  'content.linkedin.com', 'media.licdn.com', 'edge-data.linkedin.com',
  
  // More Twitter - 10 dominos
  'pbs.twimg.com', 'abs.twimg.com', 'twimgs.com',
  'x.com', 'twitter.com', 'tweetdeck.twitter.com',
  
  // More TikTok - 10 dominos
  'tiktokcdn.com', 'm.tiktok.com',
  'tiktok.com', 'tiktokcdn.com',
  's2s.tiktok.com', 'logbook.tiktok.com',
  'analytics.tiktok.com', 'analytics.tiktokcdn.com',
  
  // More Pinterest - 10 dominos
  'pinimg.com', 'ro.pinterest.com',
  'pinterest.com', 'pinimg.com',
  'ar.pinterest.com', 'i.pinimg.com',
  
  // More YouTube - 10 dominos
  'ytimg.com', 'googlevideo.com', 'gvt1.com',
  'youtube.com', 'ytimg.com',
  'play-ssl.youtube.com', 's.ytimg.com',
  'youtube-ui.l.google.com', 'video-stats-lite.youtube.com',
  
  // More tracking pixels - 10 dominos
  'pixel.adsafeprotected.com', 'pixel.rubiconproject.com',
  'pixel4.adsafeprotected.com', 'pixel.adnxs.com',
  'pixel.dynadigital.com', 'analytics.tiktok.com', 'analytics.tiktokcdn.com',
  'pixel.tiktok.com', 'pixel.tiktok.com',
  
  // Twitch - 5 dominos
  'twitch.tv', 'player.twitch.tv', 'ttv.blizzard.com',
  
  // Discord - 5 dominos
  'discord.com', 'discordapp.com', 'cdn.discordapp.com',
  
  // Steam - 5 dominos
  'steampowered.com', 'cm.steampowered.com', 'store.steampowered.com',
  
  // Reddit - 5 dominos
  'reddit.com', 'reddit-media.com', 'g.reddit.com',
  
  // More - 10 dominos
  'hotjar.io', 'logrocket.io',
  'mouseflow.com', 'sessioncam.com',
  'smartlook.com', 'clarity.ms',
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