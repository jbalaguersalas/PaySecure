#!/usr/bin/env node
/**
 * Script para optimizar easyprivacy.json consolidando reglas
 * Reduce el número de reglas para respetar el límite de Chrome (5,000)
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const EASYPRIVACY_INPUT = path.join(PROJECT_ROOT, 'rules', 'easyprivacy.json');
const EASYPRIVACY_OUTPUT = path.join(PROJECT_ROOT, 'rules', 'easyprivacy_optimized.json');
const EASYPRIVACY_DOMAINS = path.join(PROJECT_ROOT, 'rules', 'easyprivacy_domains.json');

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

// Dominios de tracking adicionales (de uBlock Origin)
const ADDITIONAL_TRACKING_DOMAINS = [
  // Google Analytics y servicios relacionados
  "analytics.google.com",
  "www.google-analytics.com",
  "ssl.google-analytics.com",
  "stats.g.doubleclick.net",
  "adservice.google.com",
  "adservice.us.google.com",
  "www.googletagmanager.com",
  "www.googleadservices.com",
  "tpc.googlesyndication.com",
  "pagead2.googlesyndication.com",
  "adclick.g.doubleclick.net",
  "pubads.g.doubleclick.net",
  "securepubads.g.doubleclick.net",
  "gads.dns-live.net",
  "g.doubleclick.net",
  "google.com",

  // TikTok
  "analytics.tiktok.com",
  "analytics.t.tiktok.com",
  "m.tiktok.com",
  "api-v1.tiktok.com",
  "api.tiktokv.com",
  "us.tiktok.com",
  "tiktok.com",
  "www.tiktok.com",
  "m.tiktok.com",
  "v16.tiktok.com",
  "v16-sdk.tiktok.com",
  "tiktokcdn.com",
  "p16.tiktokcdn.com",
  "p16.tiktokcdn.com",
  "v16-web.tiktok.com",
  "p3.tiktokcdn.com",
  "p26.tiktokcdn.com",
  "p29.tiktokcdn.com",
  "p33.tiktokcdn.com",
  "p34.tiktokcdn.com",
  "p39.tiktokcdn.com",
  "p23.tiktokcdn.com",
  "p24.tiktokcdn.com",
  "p25.tiktokcdn.com",
  "p27.tiktokcdn.com",
  "p28.tiktokcdn.com",
  "p30.tiktokcdn.com",
  "p31.tiktokcdn.com",
  "p32.tiktokcdn.com",
  "p35.tiktokcdn.com",
  "p36.tiktokcdn.com",
  "p37.tiktokcdn.com",
  "p38.tiktokcdn.com",
  "p40.tiktokcdn.com",
  "p41.tiktokcdn.com",
  "p42.tiktokcdn.com",
  "p43.tiktokcdn.com",
  "p44.tiktokcdn.com",
  "p45.tiktokcdn.com",
  "p46.tiktokcdn.com",
  "p47.tiktokcdn.com",
  "p48.tiktokcdn.com",
  "p49.tiktokcdn.com",
  "p50.tiktokcdn.com",
  "tiktokcdn.org",
  "p16.tiktokcdn.org",
  "p26.tiktokcdn.org",
  "p29.tiktokcdn.org",
  "p33.tiktokcdn.org",
  "p34.tiktokcdn.org",
  "p39.tiktokcdn.org",
  "p23.tiktokcdn.org",
  "p24.tiktokcdn.org",
  "p25.tiktokcdn.org",
  "p27.tiktokcdn.org",
  "p28.tiktokcdn.org",
  "p30.tiktokcdn.org",
  "p31.tiktokcdn.org",
  "p32.tiktokcdn.org",
  "p35.tiktokcdn.org",
  "p36.tiktokcdn.org",
  "p37.tiktokcdn.org",
  "p38.tiktokcdn.org",
  "p40.tiktokcdn.org",
  "p41.tiktokcdn.org",
  "p42.tiktokcdn.org",
  "p43.tiktokcdn.org",
  "p44.tiktokcdn.org",
  "p45.tiktokcdn.org",
  "p46.tiktokcdn.org",
  "p47.tiktokcdn.org",
  "p48.tiktokcdn.org",
  "p49.tiktokcdn.org",
  "p50.tiktokcdn.org",

  // Facebook/Meta
  "facebook.com", "www.facebook.com", "fbcdn.net", "scontent.xxx fbcdn.net",
  "fbsbx.com", "connect.facebook.net", "staticxx.facebook.com",
  "graph.facebook.com", "video.fbcdn.net", "scontent-xx.fbcdn.net",
  "scontent.fna.fbcdn.net", "scontent-bna.fbcdn.net", "scontent-lga3.fbcdn.net",

  // Twitter
  "twitter.com", "www.twitter.com", "twimg.com", "pbs.twimg.com",
  "pbs-prod.twitter.com", "api.twitter.com", "tweetdeck.twitter.com",
  "analytics.twitter.com", "syndication.twitter.com", "vixen.x.com",
  "x.com", "www.x.com",

  // Instagram
  "instagram.com", "www.instagram.com", "cdninstagram.com", "scontent.cdninstagram.com",
  "graph.instagram.com", "api.instagram.com", "i.instagram.com",

  // LinkedIn
  "linkedin.com", "www.linkedin.com", "licdn.com", "linkedin.com",
  "analytics.linkedin.com", "www.licdn.com",

  // Reddit
  "reddit.com", "www.reddit.com", "redditmedia.com", "gql.reddit.com",
  "api.reddit.com", "www.redditstatic.com", "reddit-dyn.maxcdn.com",

  // TikTok Pixel (ads)
  "analytics.tiktok.com",
  "analytics.t.tiktok.com",
  "m.tiktok.com",
  "api-v1.tiktok.com",
  "api.tiktokv.com",
  "us.tiktok.com",
  "tiktok.com",
  "www.tiktok.com",
  "m.tiktok.com",
  "v16.tiktok.com",
  "v16-sdk.tiktok.com",
  "tiktokcdn.com",
  "p16.tiktokcdn.com",
  "tiktokcdn.org",

  // Snapchat
  "snapchat.com", "www.snapchat.com", "sc-cdn.com", "sc-hkg.smtscdn.com",
  "sc-tok.smtscdn.com", "sc-lax.smtscdn.com", "sc-wdc.smtscdn.com",
  "ad.snapchat.com", "analytics.snapchat.com",

  // Pinterest
  "pinterest.com", "www.pinterest.com", "pinimg.com", "ar.pinterest.com",
  "analytics.pinterest.com", "pinterest.com",

  // Criteo
  "criteo.com", "www.criteo.com", "criteo.net", "static.criteo.com",
  "analytics.criteo.com", "secure.criteo.com",

  // Adform
  "adform.com", "www.adform.com", "adform.net", "secure.adform.com",
  "cdn.adform.net", "ad.dxp.com",

  // OpenX
  "openx.com", "openx.net", "pub.openx.net", "us-ce.openx.net",

  // AppNexus
  "appnexus.com", "advertising.com", "xandr.com", "dynamic.acris.io",

  // Rubicon Project
  "rubiconproject.com", "www.rubiconproject.com", "rubiconcdn.com",

  // Index Exchange
  "indexexchange.com", "admgr.com", "adform.com",

  // Sovrn // Ezoic
  "sovrn.com", "ehn.so", "ezoic.com", "annuaire.ezoic.com",

  // Amazon
  "amazon-adsystem.com", "aax.amazon-adsystem.com", "a9.com",
  "cloudfront.net", "ssl-image-map.amazon.com",

  // Microsoft
  "bing.com", "ads.microsoft.com", "advertising.microsoft.com",
  "edge-mcdn.net", "live.net", "microsoft.com",

  // Yahoo
  "yahoo.com", "www.yahoo.com", "yimg.com", "ads.yahoo.com",

  // Aol
  "aol.com", "aoid.com", "aolcdn.com",

  // IAB
  "iabtechlab.com", "iabcr.com",

  // DoubleClick
  "doubleclick.net", "googleadservices.com", "googlesyndication.com",

  // Taboola
  "taboola.com", "www.taboola.com", "taboolaseries.com",

  // Outbrain
  "outbrain.com", "www.outbrain.com", "outbrain.com",

  // Revcontent
  "revcontent.com", "revcontent.wpengine.com",

  // Integral Ad Science
  "integral-advision.com", "iabtechlab.com",

  // Moat
  "moatads.com", "moatanalytics.com",

  // GumGum
  "gumgum.com", "gumgum.io", "st.gumgum.com",

  // AdSpeed
  "adspeed.com", "ad-speed.com",

  // Adsterra
  "adsterra.com", "adservice.adsterra.com",

  // PropellerAds
  "propellerads.com", "propellerads.ws",

  // PopAds
  "popads.com", "popcash.com",

  // Chitika
  "chitika.net", "cdn2.chitika.net",

  // AdKnowledge
  "adknowledge.com", "adknowledge.fr", "cpcadnetwork.com",

  // Casale Media
  "casalemedia.com", "indexedadb.com", "casaleads.com",

  // PubMatic
  "pubmatic.com", "pubnub.com", "ad.pubmatic.com",

  // OpenX
  "openx.net", "openx.org", "openx.com",
];

function updateDomainsList() {
  console.log('Actualizando lista de dominios...');

  let domains = [];
  try {
    domains = JSON.parse(fs.readFileSync(EASYPRIVACY_DOMAINS, 'utf8'));
  } catch (e) {
    console.log('No existe easyprivacy_domains.json, creando nueva lista.');
  }

  const existingCount = domains.length;
  const newDomains = [...new Set([...domains, ...YOUTUBE_DOMAINS, ...FINGERPRINTING_DOMAINS, ...ADDITIONAL_TRACKING_DOMAINS])];
  const addedCount = newDomains.length - existingCount;

  fs.writeFileSync(EASYPRIVACY_DOMAINS, JSON.stringify(newDomains, null, 2));
  console.log(`Dominios existentes: ${existingCount}`);
  console.log(`Dominios añadidos: ${addedCount}`);
  console.log(`Total dominios: ${newDomains.length}`);

  return newDomains;
}

function optimizeRules(_domains) {
  console.log('\\nOptimizando reglas...');

  let rules;
  try {
    rules = JSON.parse(fs.readFileSync(EASYPRIVACY_INPUT, 'utf8'));
  } catch (e) {
    console.error('Error leyendo easyprivacy.json:', e.message);
    process.exit(1);
  }

  console.log(`Reglas originales: ${rules.length}`);

  // Crear nuevo ruleset optimizado
  const optimized = [];
  let ruleId = 1;

  // 1. Añadir regla de YouTube (allow) - ID 70001
  optimized.push({
    id: 70001,
    priority: 1,
    action: { type: 'allow' },
    condition: {
      resourceTypes: ['main_frame', 'sub_frame', 'script', 'media', 'image'],
      requestDomains: YOUTUBE_DOMAINS
    }
  });

  // 2. Añadir regla de fingerprinting (block) - ID 70002
  optimized.push({
    id: 70002,
    priority: 1,
    action: { type: 'block' },
    condition: {
      domainType: 'thirdParty',
      resourceTypes: ['script', 'xmlhttprequest', 'image', 'media', 'main_frame', 'sub_frame'],
      requestDomains: FINGERPRINTING_DOMAINS
    }
  });

  // 3. Procesar reglas existentes y consolidar
  // Agrupar por combinación de domainType + resourceTypes
  const groups = {};

  rules.forEach(rule => {
    const ct = rule.condition.domainType;
    const rt = rule.condition.resourceTypes || [];
    const dg = rule.condition.requestDomains || [];
    const uf = rule.condition.urlFilter;
    const action = rule.action.type;
    const priority = rule.priority || 1;

    if (action === 'allow') {
      // Mantener reglas de allow (más específicas)
      optimized.push({
        id: ruleId++,
        priority,
        action: { type: 'allow' },
        condition: rule.condition
      });
    } else if (action === 'block') {
      // Para block, consolidar
      if (dg.length > 0) {
        const key = `${ct}|${rt.join(',')}`;
        if (!groups[key]) {
          groups[key] = { ct, rt, dg: [] };
        }
        groups[key].dg.push(...dg);
      } else if (uf) {
        // Reglas con urlFilter, mantenerlas separadas (son específicas)
        optimized.push({
          id: ruleId++,
          priority,
          action: { type: 'block' },
          condition: rule.condition
        });
      }
    }
  });

  // Convertir grupos en reglas de bloqueo consolidadas
  for (const group of Object.values(groups)) {
    const uniqueDomains = [...new Set(group.dg)];
    if (uniqueDomains.length > 0) {
      optimized.push({
        id: ruleId++,
        priority: 1,
        action: { type: 'block' },
        condition: {
          domainType: group.ct,
          resourceTypes: group.rt,
          requestDomains: uniqueDomains
        }
      });
    }
  }

  console.log(`Reglas optimizadas: ${optimized.length}`);
  console.log(`Reducción: ${rules.length - optimized.length} reglas (${((rules.length - optimized.length) / rules.length * 100).toFixed(1)}%)`);

  // Verificar que no supera el límite
  if (optimized.length > 5000) {
    console.warn(`¡ADVERTENCIA: Aún hay ${optimized.length} reglas (> 5000 límite)`);
  } else {
    console.log(`✓ Reglas dentro del límite de Chrome (5000)`);
  }

  // Escribir archivo
  fs.writeFileSync(EASYPRIVACY_OUTPUT, JSON.stringify(optimized, null, 2));
  console.log(`\nArchivo escrito: ${EASYPRIVACY_OUTPUT}`);

  return optimized;
}

// Ejecutar
console.log('=== Optimización de reglas easyprivacy ===\n');
const domains = updateDomainsList();
optimizeRules(domains);
console.log('\n=== Optimización completada ===');