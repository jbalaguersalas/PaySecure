#!/usr/bin/env node
/**
 * Script para generar easyprivacy.json desde easyprivacy_index.json
 * Consolidando reglas para respetar el límite de Chrome (5,000 reglas)
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const EASYPRIVACY_INDEX = path.join(PROJECT_ROOT, 'rules', 'easyprivacy_index.json');
const EASYPRIVACY_OUTPUT = path.join(PROJECT_ROOT, 'rules', 'easyprivacy.json');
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

function generateRules() {
  console.log('Generando easyprivacy.json desde index...\n');

  // Cargar index
  const index = JSON.parse(fs.readFileSync(EASYPRIVACY_INDEX, 'utf8'));
  const entries = Object.entries(index);
  console.log(`Entries en index: ${entries.length}`);

  // Separar en dominios y filters
  const domains = [];
  const filters = [];

  for (const [idStr, name] of entries) {
    if (!name || typeof name !== 'string') continue;

    if (name.startsWith('||') || name.startsWith('/') || name.includes('^')) {
      // Es un filtro URL
      filters.push({ id: parseInt(idStr, 10), filter: name });
    } else {
      // Es un dominio
      domains.push({ id: parseInt(idStr, 10), domain: name });
    }
  }

  console.log(`Dominios: ${domains.length}`);
  console.log(`Filters: ${filters.length}`);

  // Crear reglas block para dominios (consolidando)
  // Agrupar dominios por las primeras letras del ID (simulando categorías)
  const rules = [];
  let currentId = 1;

  // 1. Añadir regla de YouTube (allow) - ID 70001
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

  // 2. Añadir regla de fingerprinting (block) - ID 70002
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

  // 3. Consolidar dominios en grupos por resourceTypes
  // Todos los dominios se bloquean como thirdParty con los mismos resourceTypes
  // Esto es una optimización agresiva pero efectiva
  const allDomains = domains.map(d => d.domain);

  // Dividir en grupos de ~400 dominios para no superar el límite
  const GROUP_SIZE = 400;
  for (let i = 0; i < allDomains.length; i += GROUP_SIZE) {
    const groupDomains = allDomains.slice(i, i + GROUP_SIZE);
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

  // 4. Añadir filtros URL (no se pueden consolidar fácilmente)
  for (const filter of filters) {
    rules.push({
      id: currentId++,
      priority: 1,
      action: { type: 'block' },
      condition: {
        urlFilter: filter.filter,
        resourceTypes: ['main_frame', 'sub_frame', 'script', 'media', 'image']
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
console.log('=== Generación easyprivacy.json ===\n');
updateDomainsList();
generateRules();
console.log('\n=== Completado ===');