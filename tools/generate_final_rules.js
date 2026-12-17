#!/usr/bin/env node
/**
 * Script final para generar easyprivacy.json desde easyprivacy_domains.json
 * Usa grupos de ~100 dominios para máxima compatibilidad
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


function generateRules() {
  console.log('Generando easyprivacy.json optimizado...\n');

  // Cargar todos los dominios de tracking
  const allDomains = JSON.parse(fs.readFileSync(EASYPRIVACY_DOMAINS, 'utf8'));
  console.log(`Dominios cargados: ${allDomains.length}`);

  // Separar YouTube, fingerprinting y resto
  const youTube = YOUTUBE_DOMAINS;
  const fingerprinting = FINGERPRINTING_DOMAINS.filter(d => allDomains.includes(d) || true);
  const trackingDomains = allDomains.filter(d =>
    !youTube.includes(d) && !fingerprinting.includes(d)
  );

  console.log(`YouTube domains (allow): ${youTube.length}`);
  console.log(`Fingerprinting domains (block): ${fingerprinting.length}`);
  console.log(`Tracking domains: ${trackingDomains.length}`);

  const rules = [];
  let currentId = 1;

  // 1. Regla allow para YouTube - ID 70001
  // Permite videos, thumbnails, iframes funcionando
  rules.push({
    id: 70001,
    priority: 1,
    action: { type: 'allow' },
    condition: {
      resourceTypes: ['main_frame', 'sub_frame', 'script', 'media', 'image'],
      requestDomains: youTube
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
      requestDomains: fingerprinting
    }
  });

  // 3. Consolidar dominios de tracking en grupos
  // Usar grupos de 100 dominios para máxima compatibilidad
  const GROUP_SIZE = 100;

  for (let i = 0; i < trackingDomains.length; i += GROUP_SIZE) {
    const groupDomains = trackingDomains.slice(i, i + GROUP_SIZE);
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

  console.log(`\nReglas generadas: ${rules.length}`);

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

  // Verificar
  const blockCount = rules.filter(r => r.action.type === 'block').length;
  const allowCount = rules.filter(r => r.action.type === 'allow').length;
  const totalDomains = rules.reduce((sum, r) => sum + (r.condition.requestDomains?.length || 0), 0);

  console.log(`\n=== Resumen ===`);
  console.log(`  - Allow rules: ${allowCount}`);
  console.log(`  - Block rules: ${blockCount}`);
  console.log(`  - Total reglas: ${rules.length}`);
  console.log(`  - Dominios cubiertos: ~${totalDomains}`);

  return rules;
}

// Ejecutar
console.log('=== Generación easyprivacy.json final ===\n');
generateRules();
console.log('\n=== Completado ===');