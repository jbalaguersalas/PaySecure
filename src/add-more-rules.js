#!/usr/bin/env node
/**
 * PaySecure - add-more-rules.js
 * Añade más dominios para alcanzar 370 reglas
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

// Más dominios de tracking
const EXTRA_DOMAINS = [
  // More Facebook
  'connect.facebook.com', 'api.facebook.com', 'graph.facebook.com',
  'api.graph.facebook.com', 'b-api.facebook.com', 'b-graph.facebook.com',
  'developers.facebook.com',
  'static.xxfbcdn.net',
  'logintier.facebook.com', 'logintier1.facebook.com', 'logintier2.facebook.com',
  'm.facebook.com', 'm.instagram.com', 'api.instagram.com',
  'ig-api.instagram.com', 'graph.instagram.com',
  'pixel.facebook.com',
  // Instagram
  'instagram.com', 'instagram-amplify.p-01.com', 'instagram-europe.p-01.com',
  'profile-l-la.akamaihd.net',
  // LinkedIn
  'linkedin.com', 'linkedin.net', 'licdn.com', 'licdn.net',
  'content.linkedin.com', 'media.licdn.com', 'edge-data.linkedin.com',
  'analytics.linkedin.com', 'track-linkedin.captify.com',
  'api.linkedin.com', 'data.linkedin.com', 'api.company.linkedin.com',
  // Twitter/X
  'x.com', 'twitter.com', 'tweetdeck.twitter.com',
  'pbs.twimg.com', 'abs.twimg.com', 'twimgs.com',
  'api.twitter.com', 'g.twimg.com', 'twimg.com',
  // TikTok
  'tiktok.com', 'tiktokcdn.com', 'm.tiktok.com', 'www.tiktok.com',
  'api2.tiktok.com', 's2s.tiktok.com', 'logbook.tiktok.com',
  // Pinterest
  'pinterest.com', 'pinimg.com', 'ar.pinterest.com', 'ro.pinterest.com',
  'api.pinterest.com', 'a.pinterest.com',
  // YouTube
  'youtube.com', 'ytimg.com', 'googlevideo.com', 'gvt1.com',
  'yt3.ggpht.com', 'play-ssl.youtube.com',
  's.ytimg.com', 'youtube-ui.l.google.com', 'youtubei.googleapis.com',
  's.youtube.com', 'video-stats-lite.youtube.com',
  // More analytics
  'mixpanel.com', 'api.mixpanel.com',
  'cdn.mxpnl.com', 'analytics.mxpnl.com',
  'cdn.segment.com',
  'segment.com', 'hubspot.com', 'analytics.hubspot.com',
  'hsAnalytics.hubspot.com', 'hscollectedforms.net',
  // More tracking pixels
  'pixel.adsafeprotected.com', 'pixel.rubiconproject.com',
  'pixel4.adsafeprotected.com', 'pixel.adnxs.com',
  // More ad servers
  'ads.criteo.com', 'partner.googleadservices.com',
  'ad.crwdc.com', 'fls.doubleclick.net',
  'cm.everesttech.net', 'adserver.adtech.com', 'ads.yahoo.com',
  'ads.twitter.com',
  // Amazon
  'a.amazon.com', 'fls.amazon.com',
  // Adform
  'adform.net', 'adform.com',
  // Criteo
  'criteo.com', 'criteo.net',
  // Rubicon
  'rubiconproject.com', 'openx.net', 'openx.org',
  // Pubmatic
  'pubmatic.com',
  // Yield
  'yieldmanager.com', 'yieldmo.com',
  // Revcontent
  'revcontent.com',
  // Cookies
  'cookieyes.com', 'cookieconsent.com',
  // Hotjar
  'hotjar.com', 'static.hotjar.com',
  // Fullstory
  'fullstory.com', 'cdn.fullstory.com',
  // Mouseflow
  'mouseflow.com', 'cdn.mouseflow.com',
  // Smartlook
  'smartlook.com', 'api.smartlook.com',
  // Logrocket
  'logrocket.io',
  // Sessioncam
  'sessioncam.com',
  // Twitch
  'twitch.tv', 'player.twitch.tv',
  // Discord
  'discord.com', 'discordapp.com', 'cdn.discordapp.com',
  // Steam
  'steampowered.com', 'cm.steampowered.com', 'store.steampowered.com',
  // Reddit
  'reddit.com', 'reddit-media.com', 'g.reddit.com',
  // S3 CDN
  's3.amazonaws.com',
  // Cloudflare
  'cloudflare.com',
  // Cloudflare services
  'cloudflareclient.com', 'cloudflare.net',
  // More Google
  'www.googletagmanager.com',
  'adservice.us.google.com',
  'pagead2.googlesyndication.com',
  'www.googleadservices.com',
  'adclick.g.doubleclick.net',
  'securepubads.g.doubleclick.net',
  'pubads.g.doubleclick.net',
  'pagead.l.doubleclick.net',
  'googleads.g.doubleclick.net',
  'doubleclick.com', 'doubleclick.net',
  'googlesyndication.com', 'googleadservices.com',
  // Tiktok CDN
  'tiktokcdn.com',
  // Instagram CDN
  'scontent',
  // Pinterest CDN
  'pinimg.com',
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

function addRules() {
  // Leer reglas actuales
  const existingData = JSON.parse(fs.readFileSync(OUTPUT_FILE, 'utf8'));
  const usedDomains = new Set();
  let ruleId = existingData.length + 1;
  
  // Add existing domains to usedDomains
  for (const rule of existingData) {
    const match = rule.condition.urlFilter.match(/\^\|\|([^\^]+)\^/);
    if (match) {
      usedDomains.add(match[1].toLowerCase());
    }
  }
  
  // Add new rules
  for (const domain of EXTRA_DOMAINS) {
    const domainLower = domain.toLowerCase();
    if (isExcluded(domain, [...LOGIN_DOMAINS, ...SENSITIVE_EXCLUSIONS])) continue;
    if (usedDomains.has(domainLower)) continue;
    usedDomains.add(domainLower);
    
    existingData.push({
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
  const json = JSON.stringify(existingData, null, 2);
  fs.writeFileSync(OUTPUT_FILE, json, 'utf8');
  console.log(`Reglas totales: ${existingData.length}`);
  console.log(`Archivo guardado: ${OUTPUT_FILE}`);
  return existingData;
}

addRules();