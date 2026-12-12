#!/usr/bin/env node
/**
 * Script para generar easyprivacy.json optimizado
 * Usa las reglas básicas de blocking con consolidación
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const EASYPRIVACY_DOMAINS = path.join(PROJECT_ROOT, 'rules', 'easyprivacy_domains.json');
const EASYPRIVACY_OUTPUT = path.join(PROJECT_ROOT, 'rules', 'easyprivacy.json');

// Dominios YouTube que necesitamos permitir (video funcional)
const YOUTUBE_DOMAINS = [
  'youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be',
  'youtubei.googleapis.com', 's.youtube.com', 'ytimg.com', 'googlevideo.com',
  'yt3.ggpht.com', 'i.ytimg.com', 'www.google.com'
];

// Dominios de fingerprinting que queremos bloquear
const FINGERPRINTING_DOMAINS = [
  'hotjar.com', 'static.hotjar.com', 'script.hotjar.com', 'scripts.hotjar.com',
  'fullstory.com', 'cdn.fullstory.com', 'mouseflow.com', 'clarity.ms',
  'smartlook.com', 'smartlook.cloud', 'logrocket.io', 'lr-ingest.io',
  'lr-ingest.com', 'inspectlet.com', 'luckyorange.com', 'luckyorange.net',
  'mixpanel.com', 'cdn.mxpnl.com', 'segment.com', 'cdn.segment.com',
  'intercom.com', 'cdn.intercom.com', 'widget.intercom.com',
  'zendesk.com', 'static.zdassets.com', 'assets.zendesk.com',
  'hubspot.com', 'js.hs-analytics.net', 'api.hs-scripts.com'
];

// Categorías de tracking basadas en EasyPrivacy
const TRACKING_CATEGORIES = {
  // Analytics
  'analytics': [
    'google-analytics.com', 'analytics.google.com', 'googletagmanager.com',
    'stats.g.doubleclick.net', 'www.google-analytics.com', 'ssl.google-analytics.com',
    'gtm.js', 'gtag.js', 'g.js', 'analytics.tiktok.com'
  ],

  // Social Media
  'social': [
    'connect.facebook.net', 'analytics.tiktok.com', 'ct.pinterest.com',
    'px.ads.linkedin.com', 'snap.licdn.com', 'tr.snapchat.com',
    'analytics.twitter.com', 'static.ads-twitter.com', 'alb.reddit.com',
    'pixel-config.reddit.com'
  ],

  // Advertising
  'ads': [
    'doubleclick.net', 'googleadservices.com', 'googlesyndication.com',
    'adservice.google.com', 'bat.bing.com', 'criteo.com', 'taboola.com',
    'outbrain.com', 'adnxs.com', 'adsrvr.org', 'amazon-adsystem.com',
    'rubiconproject.com', 'pubmatic.com', 'openx.net', 'casalemedia.com',
    'bidswitch.net', 'smartadserver.com', 'teads.tv', 'adform.net'
  ],

  // Affiliation/Remarketing
  'affiliation': [
    'adroll.com', 'steelhousemedia.com', 'perfectaudience.com',
    'rtbhouse.com', 'dwin1.drexel.edu', 'emjcd.com',
    'impactradius-event.com', 'tradetracker.net'
  ],

  // Email & Marketing
  'marketing': [
    'static-tracking.klaviyo.com', 'js.hs-analytics.net', 'track.hubspot.com',
    'munchkin.marketo.net', 'pi.pardot.com', 'clickdesk.com'
  ],

  // Content Delivery (often used for tracking)
  'cdn': [
    'cloudfront.net', 'akamaized.net', 'akamaihd.net',
    'cdn.jsdelivr.net', 'cdn.jsdelivr.com'
  ]
};

function generateRules() {
  console.log('Generando easyprivacy.json optimizado...\n');

  const rules = [];
  let currentId = 1;

  // 1. Regla allow para YouTube - ID 70001
  rules.push({
    id: 70001,
    priority: 1,
    action: { type: 'allow' },
    condition: {
      resourceTypes: ['main_frame', 'sub_frame', 'script', 'media', 'image'],
      requestDomains: YOUTUBE_DOMAINS
    }
  });
  currentId = 70002;

  // 2. Regla block para fingerprinting - ID 70002
  rules.push({
    id: currentId++,
    priority: 1,
    action: { type: 'block' },
    condition: {
      domainType: 'thirdParty',
      resourceTypes: ['script', 'xmlhttprequest', 'image', 'media', 'main_frame', 'sub_frame'],
      requestDomains: FINGERPRINTING_DOMAINS
    }
  });

  // 3. Reglas block por categoría (consolidadas)
  // Para analytics y social, bloquear solo scripts y XHR
  for (const domains of Object.values(TRACKING_CATEGORIES)) {
    const cleanDomains = domains.filter(d => !d.includes('/') && !d.startsWith('||'));
    if (cleanDomains.length > 0) {
      rules.push({
        id: currentId++,
        priority: 1,
        action: { type: 'block' },
        condition: {
          domainType: 'thirdParty',
          resourceTypes: ['script', 'xmlhttprequest'],
          requestDomains: cleanDomains
        }
      });
    }
  }

  // 4. Regla block general para imágenes de tracking
  const allTrackingDomains = [
    // Ads & Tracking domains (consolidated list)
    'doubleclick.net', 'googleadservices.com', 'googlesyndication.com',
    'adservice.google.com', 'bat.bing.com', 'criteo.com', 'criteo.net',
    'taboola.com', 'outbrain.com', 'adnxs.com', 'adsrvr.org',
    'amazon-adsystem.com', 'rubiconproject.com', 'pubmatic.com', 'openx.net',
    'casalemedia.com', 'bidswitch.net', 'smartadserver.com', 'adform.net',
    'tradedoubler.com', 'emjcd.com', 'impactradius-event.com', 'mathtag.com',
    'rlcdn.com', 'demdex.net', 'everesttech.net', 'bluekai.com', 'krxd.net',
    'exelator.com', 'eyeota.net', 'agkn.com', 'tapad.com', 'crwdcntrl.net',
    'sharethrough.com', '3lift.com', 'yieldmo.com', 'media.net',
    'contextweb.com', 'sonobi.com', 'indexww.com', 'lijit.com',
    '33across.com', 'gumgum.com', 'zemanta.com', 'ads.yahoo.com',
    'analytics.yahoo.com', 'rfihub.com', 'mookie1.com', 'tribalfusion.com',
    'dotomi.com', 'emxdgt.com', 'smilewanted.com', 'adscale.de',
    'yieldlab.net', 'plista.com', 'id5-sync.com', 'liadm.com',
    'adsafeprotected.com', 'moatads.com', 'doubleverify.com',
    'serving-sys.com', 'flashtalking.com', 'innovid.com', 'zeotap.com',
    'permutive.com', 'smaato.net', 'a-mo.net', 'advertising.com'
  ];

  // Dividir en grupos de ~400 dominios
  const GROUP_SIZE = 400;
  for (let i = 0; i < allTrackingDomains.length; i += GROUP_SIZE) {
    const groupDomains = allTrackingDomains.slice(i, i + GROUP_SIZE);
    rules.push({
      id: currentId++,
      priority: 1,
      action: { type: 'block' },
      condition: {
        domainType: 'thirdParty',
        resourceTypes: ['main_frame', 'sub_frame', 'script', 'media', 'image', 'xmlhttprequest'],
        requestDomains: groupDomains
      }
    });
  }

  // 5. Reglas urlFilter para tracking camuflado
  const urlFilters = [
    { filter: "||google.com/gad/?", resourceTypes: ['script'] },
    { filter: "||google-analytics.com/ga?", resourceTypes: ['script', 'xmlhttprequest'] },
    { filter: "||doubleclick.net/gpt?", resourceTypes: ['script'] },
    { filter: "||facebook.com/tr?", resourceTypes: ['image', 'script'] },
    { filter: "||connect.facebook.net/tr?", resourceTypes: ['script'] },
    { filter: "||tiktok.com/tr?", resourceTypes: ['script', 'image'] },
  ];

  for (const uf of urlFilters) {
    rules.push({
      id: currentId++,
      priority: 1,
      action: { type: 'block' },
      condition: {
        urlFilter: uf.filter,
        resourceTypes: uf.resourceTypes
      }
    });
  }

  console.log(`Reglas generadas: ${rules.length}`);

  if (rules.length > 5000) {
    console.error(`ERROR: ${rules.length} reglas supera el límite de Chrome (5000)`);
    process.exit(1);
  }

  // Validar IDs únicos
  const ids = rules.map(r => r.id);
  const uniqueIds = new Set(ids);
  if (uniqueIds.size !== ids.length) {
    console.error('ERROR: IDs duplicados');
    process.exit(1);
  }

  // Escribir archivo
  fs.writeFileSync(EASYPRIVACY_OUTPUT, JSON.stringify(rules, null, 2));
  console.log(`Archivo escrito: ${EASYPRIVACY_OUTPUT}`);

  return rules;
}

function updateDomainsList() {
  console.log('\nActualizando lista de dominios...');

  let domains = [];
  try {
    domains = JSON.parse(fs.readFileSync(EASYPRIVACY_DOMAINS, 'utf8'));
  } catch (e) {
    console.log('Creando nueva lista de dominios.');
  }

  const existingCount = domains.length;
  const newDomains = [...domains, ...YOUTUBE_DOMAINS, ...FINGERPRINTING_DOMAINS];
  const uniqueDomains = [...new Set(newDomains)].sort();
  const addedCount = uniqueDomains.length - existingCount;

  fs.writeFileSync(EASYPRIVACY_DOMAINS, JSON.stringify(uniqueDomains, null, 2));
  console.log(`Dominios existentes: ${existingCount}`);
  console.log(`Dominios añadidos: ${addedCount}`);
  console.log(`Total dominios: ${uniqueDomains.length}`);
}

// Ejecutar
console.log('=== Generación easyprivacy.json v2 ===\n');
updateDomainsList();
generateRules();
console.log('\n=== Completado ===');