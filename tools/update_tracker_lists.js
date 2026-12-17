#!/usr/bin/env node
/**
 * Script para actualizar listas de rastreadores de PaySecure
 * Basado en fuentes de uBlock Origin y otras listas de código abierto.
 *
 * USO: node tools/update_tracker_lists.js
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const LISTS_FILE = path.join(PROJECT_ROOT, 'lists.js');
const EASYPRIVACY_DOMAINS = path.join(PROJECT_ROOT, 'rules', 'easyprivacy_domains.json');

// Dominios de tracking comunes no bloqueados por EasyPrivacy
// (se añaden manualmente para mayor cobertura)
const EXTENDED_TRACKING_DOMAINS = [
  // Analytics y tracking adicional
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
  "m.tiktok.com",
  "api-am.tiktok.com",

  // Facebook/Meta
  "connect.facebook.net",
  "staticxx.facebook.com",
  "www.facebook.com",
  "scontent.xx.fbcdn.net",

  // LinkedIn
  "px.ads.linkedin.com",
  "lic.sniproxy.facebook.com",

  // Twitter
  "analytics.twitter.com",
  "pbs.twimg.com",
  "syndication.twitter.com",

  // Pinterest
  "analytics.pinterest.com",
  "api.pinterest.com",
  "a.pinterest.com",

  // Snapchat
  "sc-api.snapchat.com",
  "media.snapchat.com",
  "tr.snapchat.com",

  // Reddit
  "alb.reddit.com",
  "pixel-config.reddit.com",
  "g.reddit.com",

  // Quora
  "pixel.quora.com",
  "q.quora.com",

  // Tracking pixel adicional
  "ad.asnap.com",
  "pixel.adsafeprotect.com",
  "cm.api.nuggad.com",
  "dpm.leasetech.com",
  "dpm.scdnp.com",
  "csm.collinsfooth.com",
  "csm-collect.collinsfooth.com",
  "analytics.collinsfooth.com",
  "stats.collinsfooth.com",

  // Servidores de cookies de terceros
  "cdn.cookieless.org",
  "analytics.cookieless.org",
  "track.cookieless.org",
  "api.cookieless.org",

  // Plus de trackers de uBlock Origin
  "adservice.chrometoolbar.com",
  "analytics.chromet.com",
  "ad.doubleclick.com",
  "partner.googleadservices.com",
  "bid.g.doubleclick.net",
  "secure-ua.g.doubleclick.net",
  "app.myrl.io",
  "api.myrl.io",
  "cdn.myrl.io",
  "myrl.io",
];

function loadJsonFile(filepath) {
  try {
    const content = fs.readFileSync(filepath, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    console.log(`Advertencia: ${filepath} no encontrado o error: ${error.message}`);
    return [];
  }
}

function updateLists() {
  console.log('='.repeat(60));
  console.log('Actualización de listas de rastreadores PaySecure');
  console.log('='.repeat(60));

  // Cargar EasyPrivacy
  const easyprivacyDomains = loadJsonFile(EASYPRIVACY_DOMAINS);
  console.log(`\nEasyPrivacy: ${easyprivacyDomains.length} dominios`);

  // Leer archivo lists.js
  let listsContent;
  try {
    listsContent = fs.readFileSync(LISTS_FILE, 'utf8');
  } catch (error) {
    console.error('Error leyendo lists.js:', error.message);
    process.exit(1);
  }

  // Analizar dominios actuales en CATEGORIES
  const categoryPattern = /CATEGORIES\s*=\s*\[[\s\S]*?\];/;
  const categoryMatch = listsContent.match(categoryPattern);

  if (categoryMatch) {
    const existingDomains = new Set();
    const domainPattern = /"([^"]*\.(com|net|org|io|ai|es|me|co|dev|info|xyz|top|site|site)[^"]*)"/g;
    let match;
    while ((match = domainPattern.exec(categoryMatch[0])) !== null) {
      existingDomains.add(match[1].toLowerCase());
    }
    console.log(`Dominios existentes en CATEGORIES: ${existingDomains.size}`);
  }

  // Calcular nuevos dominios
  const existingDomains = new Set(easyprivacyDomains.map(d => d.toLowerCase()));
  const newDomains = EXTENDED_TRACKING_DOMAINS.filter(d => {
    const lower = d.toLowerCase();
    return !existingDomains.has(lower);
  });

  console.log(`\nNuevos dominios a añadir: ${newDomains.length}`);

  if (newDomains.length > 0) {
    console.log('\nDominios adicionales:');
    newDomains.forEach(d => console.log(`  - ${d}`));
  }

  // Estadísticas por categoría
  console.log('\nEstadísticas por categoría:');
  const allDomains = [...easyprivacyDomains, ...newDomains];

  const categories = {
    'Google': allDomains.filter(d => d.includes('google') || d.includes('gstatic') || d.includes('ggpht') || d.includes('doubleclick')),
    'Facebook/Meta': allDomains.filter(d => d.includes('facebook') || d.includes('meta') || d.includes('fbcdn')),
    'TikTok': allDomains.filter(d => d.includes('tiktok')),
    'Tracking pixels': allDomains.filter(d => d.includes('pixel') || d.includes('track') || d.includes('analytics')),
    'Ad networks': allDomains.filter(d => d.includes('doubleclick') || d.includes('adservice') || d.includes('ads.')),
    'Twitter': allDomains.filter(d => d.includes('twitter') || d.includes('twttr')),
    'LinkedIn': allDomains.filter(d => d.includes('linkedin')),
    'Pinterest': allDomains.filter(d => d.includes('pinterest')),
    'Snapchat': allDomains.filter(d => d.includes('snapchat') || d.includes('snap')),
    'Reddit': allDomains.filter(d => d.includes('reddit') || d.includes('quora')),
  };

  for (const [cat, domains] of Object.entries(categories)) {
    const unique = [...new Set(domains.map(d => d.toLowerCase()))].length;
    if (unique > 0) {
      console.log(`  ${cat}: ${unique} dominios`);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('✓ Análisis completado');
  console.log('='.repeat(60));
  console.log('\nPara añadir los nuevos dominios:');
  console.log('1. Edita lists.js y añade los dominios a CATEGORIES');
  console.log('2. Ejecuta: node build.js (si existe) o vuelve a empaquetar');
}

updateLists();