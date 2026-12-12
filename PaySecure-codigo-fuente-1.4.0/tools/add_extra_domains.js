#!/usr/bin/env node
/**
 * Script para añadir dominios de tracking adicionales a easyprivacy_domains.json
 * Basado en listas de uBlock Origin y otras fuentes.
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const EASYPRIVACY_DOMAINS = path.join(PROJECT_ROOT, 'rules', 'easyprivacy_domains.json');

// Dominios adicionales de tracking (basados en uBlock Origin filters)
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

  // Reddit y Quora
  "alb.reddit.com",
  "pixel-config.reddit.com",
  "g.reddit.com",
  "pixel.quora.com",
  "q.quora.com",

  // Tracking pixel y servicios de conversión
  "ad.asnap.com",
  "pixel.adsafeprotect.com",
  "cm.api.nuggad.com",
  "dpm.leasetech.com",
  "dpm.scdnp.com",
  "csm.collinsfooth.com",
  "csm-collect.collinsfooth.com",
  "analytics.collinsfooth.com",
  "stats.collinsfooth.com",

  // Cookieless tracking
  "cdn.cookieless.org",
  "analytics.cookieless.org",
  "track.cookieless.org",
  "api.cookieless.org",

  // ChromeToolbar tracking
  "adservice.chrometoolbar.com",
  "analytics.chromet.com",
  "ad.doubleclick.com",
  "partner.googleadservices.com",
  "bid.g.doubleclick.net",
  "secure-ua.g.doubleclick.net",

  // Myrl.io (servicio de tracking)
  "app.myrl.io",
  "api.myrl.io",
  "cdn.myrl.io",
  "myrl.io",
];

function updateDomains() {
  console.log('Actualizando easyprivacy_domains.json con nuevos dominios de tracking...\n');

  // Cargar archivo existente
  let existingDomains;
  try {
    const content = fs.readFileSync(EASYPRIVACY_DOMAINS, 'utf8');
    existingDomains = JSON.parse(content);
    console.log(`Dominios existentes: ${existingDomains.length}`);
  } catch (error) {
    console.error('Error cargando easyprivacy_domains.json:', error.message);
    process.exit(1);
  }

  // Convertir a Set para fácil manipulación
  const domainSet = new Set(existingDomains.map(d => d.toLowerCase()));

  // Añadir nuevos dominios
  let addedCount = 0;
  for (const domain of ADDITIONAL_TRACKING_DOMAINS) {
    const lowerDomain = domain.toLowerCase();
    if (!domainSet.has(lowerDomain)) {
      domainSet.add(lowerDomain);
      addedCount++;
    }
  }

  // Convertir a array ordenado
  const allDomains = [...domainSet].sort();

  // Guardar archivo actualizado
  fs.writeFileSync(EASYPRIVACY_DOMAINS, JSON.stringify(allDomains, null, 2), 'utf8');

  console.log(`Dominios añadidos: ${addedCount}`);
  console.log(`Total dominios: ${allDomains.length}`);
  console.log(`\nArchivo actualizado: ${EASYPRIVACY_DOMAINS}`);
}

updateDomains();