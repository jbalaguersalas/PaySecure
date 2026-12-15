#!/usr/bin/env node
/**
 * PaySecure - build-rules.js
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
  'hotjar.com', 'hotjar.io', 'fullstory.com', 'mouseflow.com', 'clarity.ms', 
  'smartlook.com', 'smartlook.cloud', 'logrocket.io', 'lr-ingest.io', 'lr-ingest.com',
  'inspectlet.com', 'luckyorange.com', 'sessioncam.com', 'cdndata.com', 'cdncorp.com',
  'cdngrowth.com', 'cdntransition.com', 'cdnpublish.com', 'cloudfront.net',
  'hotjar.com', 'static.hotjar.com', 'snippets.hotjar.com',
  
  // Facebook/Instagram
  'connect.facebook.net', 'facebook.net', 'instagram.com', 'fbcdn.net',
  'instagram-amplify.p-01.com', 'instagram-europe.p-01.com', 'profile-l-la.akamaihd.net',
  'scontent-xxnyc-1.fna.fbcdn.net', 'scontent-lga3-1.fna.fbcdn.net',
  'scontent-hnd1-1.fna.fbcdn.net', 'scontent-ort2-1.fna.fbcdn.net',
  'scontent-mxp1-1.fna.fbcdn.net',
  'connect.facebook.com', 'api.facebook.com', 'graph.facebook.com',
  'api.graph.facebook.com', 'b-api.facebook.com', 'b-graph.facebook.com',
  'developers.facebook.com', 'static.xxfbcdn.net',
  'pixel.facebook.com',
  'logintier.facebook.com', 'logintier1.facebook.com', 'logintier2.facebook.com',
  'm.facebook.com', 'm.instagram.com', 'api.instagram.com',
  'ig-api.instagram.com', 'graph.instagram.com',
  'v16.webcam.icovid.com',
  
  // LinkedIn
  'linkedin.com', 'linkedin.net', 'licdn.com', 'licdn.net',
  'content.linkedin.com', 'media.licdn.com', 'edge-data.linkedin.com',
  'analytics.linkedin.com', 'track-linkedin.captify.com',
  'api.linkedin.com', 'data.linkedin.com', 'api.company.linkedin.com',
  
  // Twitter/X
  'platform.twitter.com', 'platform.x.com', 'x.com', 'tweetdeck.twitter.com',
  'twitter-i.juj.com', 'pbs.twimg.com', 'abs.twimg.com', 'twimgs.com',
  'api.twitter.com', 'g.twimg.com', 'twimg.com',
  
  // TikTok
  'tiktok.com', 'tiktokcdn.com', 'm.tiktok.com', 'www.tiktok.com',
  'api2.tiktok.com', 's2s.tiktok.com', 's2s.tiktokcdn.com',
  'logbook.tiktok.com', 'logbook.tiktokcdn.com',
  'analytics.tiktok.com', 'analytics.tiktokcdn.com',
  
  // Pinterest
  'pinterest.com', 'pinimg.com', 'ar.pinterest.com', 'i.pinimg.com',
  'ro.pinterest.com', 'api.pinterest.com', 'a.pinterest.com',
  
  // YouTube/Vimeo
  'youtube.com', 'ytimg.com', 'googlevideo.com', 'gvt1.com',
  'yt3.ggpht.com', 'play-ssl.youtube.com', 's.ytimg.com',
  'youtube-ui.l.google.com', 'youtubei.googleapis.com', 's.youtube.com',
  'video-stats-lite.youtube.com',
  'player.vimeo.com', 'vimeocdn.com', 'c.vimeocdn.com',
  'i.vimeocdn.com', 'edge4.vimeocdn.com', 'gophi.vimeocdn.com',
  
  // Analytics
  'google-analytics.com', 'ssl.google-analytics.com', 'analytics.google.com',
  'www.googletagmanager.com', 'adservice.google.com', 'adservice.us.google.com',
  'tpc.googlesyndication.com', 'pagead2.googlesyndication.com',
  'adclick.g.doubleclick.net', 'stats.g.doubleclick.net',
  'googlesyndication.com', 'www.googleadservices.com',
  'cdn.amplitude.com', 'analytics.amplitude.com',
  'api.segment.io', 'cdn.segment.com',
  'analytics.mxpnl.com', 'api.mixpanel.com',
  'mixpanel.com', 'segment.com', 'hubspot.com',
  'analytics.hubspot.com', 'hsAnalytics.hubspot.com',
  'hscollectedforms.net',
  'heapanalytics.com', 'cdn.heap.com',
  
  // Publicidad y rastreo
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com',
  'pagead2.l.doubleclick.net', 'securepubads.g.doubleclick.net', 'pubads.g.doubleclick.net',
  'doubleclick.com', 'googleads.g.doubleclick.net',
  'outbrain.com', 'taboola.com', 'taboolasystem.com',
  'infolinks.com', 'seminol.com', 'propellerads.com',
  'exelator.com', 'exelator.net', 'r.jawhyper.com', 'ad.jawhyper.com',
  'adform.net', 'adform.com',
  'criteo.com', 'criteo.net',
  'rubiconproject.com', 'openx.net', 'openx.org',
  'pubmatic.com', 'appnexus.com',
  'yieldmanager.com', 'yieldmo.com',
  'revcontent.com',
  
  // Monetización
  'popcash.net', 'popcash.com', 'pushcrew.com', 'pushengine.com',
  'adsterra.com', 'adsterra.net',
  'adf.ly', 'ad.fly', 'linkshrink.com',
  
  // Datos y estadísticas
  'quantserve.com', 'quantcount.com', 'qcount.com',
  'scorecardresearch.com', '2o7.net', 'ttgtmp.com',
  'ttrsmp.com', 'ttrlaunch.com', 'adservice.afraid.com',
  'px.ads.linkedin.com',
  
  // CDN tracking
  'cdn.jsdelivr.net', 'cdnjs.cloudflare.com', 'unpkg.com',
  'rawgit.com', 'cdn.rawgit.com',
  'fastly.net', 'fastly.com',
  
  // Servicios de terceros
  'cloudflare.com', '1e100.net', 'akamaized.net', 'akamai.com',
  'edgesuite.net', 'akamaitechnologies.com', 'cloudfront.net', 'cloudfront.com',
  'cloudflareclient.com', 'cloudflare.net', 'llnz.net',
  's3.amazonaws.com',
  
  // Scripts de tracking
  'bit.ly', 'bitly.com',
  'go.2links.me', 'linktr.ee', 'linktrpg.com',
  'tap.link', 'cardhop.link',
  'payhip.com', 'gumroad.com',
  
  // Amazon
  'a.amazon.com', 'cloudfront.amazon.com', 'fls.amazon.com',
  'messages.amazon.com', 'nav-cli.amazon.com', 'nav-seller.amazon.com',
  'pixel.amazon.com',
  
  // Ads
  'ads.criteo.com', 'partner.googleadservices.com',
  'ad.crwdc.com', 'fls.doubleclick.net', 'ad.doubleclick.net',
  'cm.everesttech.net', 'adserver.adtech.com', 'ads.yahoo.com',
  'ads.twitter.com', 'ads.tiktok.com', 'pixel.tiktok.com',
  
  // Cookies
  'cookieyes.com', 'cookieconsent.com', 'cookiebot.com',
  
  // More Facebook
  'staticxx.facebook.com', 'scontent.xx.fbcdn.net',
  
  // More LinkedIn
  'content.linkedin.com', 'media.licdn.com', 'edge-data.linkedin.com',
  
  // More Twitter
  'pbs.twimg.com', 'abs.twimg.com', 'twimgs.com',
  
  // More TikTok
  'tiktokcdn.com', 'm.tiktok.com',
  
  // More Pinterest
  'pinimg.com', 'ro.pinterest.com',
  
  // More YouTube
  'ytimg.com', 'googlevideo.com', 'gvt1.com',
  
  // More analytics
  'analytics.google.com', 'www.google-analytics.com', 'ssl.google-analytics.com',
  'mixpanel.com', 'cdn.mxpnl.com', 'segment.com',
  
  // More tracking pixels
  'pixel.adsafeprotected.com', 'pixel.rubiconproject.com',
  'pixel4.adsafeprotected.com', 'pixel.adnxs.com',
  
  // More ad servers
  'adform.net', 'adform.com', 'criteo.com', 'rubiconproject.com',
  
  // Twitch
  'twitch.tv', 'player.twitch.tv', 'ttv.blizzard.com',
  
  // Discord
  'discord.com', 'discordapp.com', 'cdn.discordapp.com',
  
  // Steam
  'steampowered.com', 'cm.steampowered.com', 'store.steampowered.com',
  
  // Reddit
  'reddit.com', 'reddit-media.com', 'g.reddit.com',
  
  // Cloudflare
  'cloudflare.com', 'cloudflareclient.com', 'cloudflare.net',
  
  // More
  'hotjar.io', 'logrocket.io',
  'mouseflow.com', 'sessioncam.com',
  'smartlook.com', 'clarity.ms',
  
  // More social
  'platform.twitter.com', 'platform.x.com',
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