#!/usr/bin/env node
/**
 * Script conservador para optimizar easyprivacy.json
 * Mantiene todas las reglas de allow y las reglas de block existentes,
 * solo reorganizando para respetar el límite de Chrome
 */

const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const EASYPRIVACY_INPUT = path.join(PROJECT_ROOT, 'rules', 'easyprivacy.json');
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

function updateDomainsList() {
  console.log('Actualizando lista de dominios...');

  let domains = [];
  try {
    domains = JSON.parse(fs.readFileSync(EASYPRIVACY_DOMAINS, 'utf8'));
  } catch (e) {
    console.log('No existe easyprivacy_domains.json, creando nueva lista.');
  }

  // Solo añadir dominios que no existan
  const newDomains = [...domains];
  const alreadyHas = new Set(domains);

  YOUTUBE_DOMAINS.forEach(d => { if (!alreadyHas.has(d)) newDomains.push(d); });
  FINGERPRINTING_DOMAINS.forEach(d => { if (!alreadyHas.has(d)) newDomains.push(d); });

  const existingCount = domains.length;
  const addedCount = newDomains.length - existingCount;

  fs.writeFileSync(EASYPRIVACY_DOMAINS, JSON.stringify(newDomains, null, 2));
  console.log(`Dominios existentes: ${existingCount}`);
  console.log(`Dominios añadidos: ${addedCount}`);
  console.log(`Total dominios: ${newDomains.length}`);

  return newDomains;
}

function optimizeRulesConservatively() {
  console.log('\nOptimizando reglas de forma conservadora...');

  let rules;
  try {
    rules = JSON.parse(fs.readFileSync(EASYPRIVACY_INPUT, 'utf8'));
  } catch (e) {
    console.error('Error leyendo easyprivacy.json:', e.message);
    process.exit(1);
  }

  console.log(`Reglas originales: ${rules.length}`);

  // Separar reglas
  const allowRules = rules.filter(r => r.action.type === 'allow');
  const blockRules = rules.filter(r => r.action.type === 'block');

  console.log(`Allow rules originales: ${allowRules.length}`);
  console.log(`Block rules originales: ${blockRules.length}`);

  // Reasignar IDs de forma secuencial
  const optimized = [];
  let currentId = 1;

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
  currentId = 70002;

  // 2. Añadir regla de fingerprinting (block) - ID 70002
  optimized.push({
    id: currentId++,
    priority: 1,
    action: { type: 'block' },
    condition: {
      domainType: 'thirdParty',
      resourceTypes: ['script', 'xmlhttprequest', 'image', 'media', 'main_frame', 'sub_frame'],
      requestDomains: FINGERPRINTING_DOMAINS
    }
  });

  // 3. Añadir todas las reglas de allow (renumerar)
  allowRules.forEach(rule => {
    optimized.push({
      id: currentId++,
      priority: rule.priority || 1,
      action: { type: 'allow' },
      condition: rule.condition
    });
  });

  // 4. Consolidar block rules por domainType + resourceTypes
  // Esto es más conservador: agrupamos SOLO las que tienen mismo domainType y resourceTypes
  const blockGroups = {};

  blockRules.forEach(rule => {
    const ct = rule.condition.domainType;
    const rt = rule.condition.resourceTypes || [];
    const dg = rule.condition.requestDomains || [];
    const uf = rule.condition.urlFilter;

    if (dg.length > 0) {
      // Consolidar reglas con requestDomains
      const key = `domainType:${ct}|rt:${rt.join(',')}`;
      if (!blockGroups[key]) {
        blockGroups[key] = [];
      }
      blockGroups[key].push(...dg);
    } else if (uf) {
      // urlFilter no se pueden consolidar fácilmente, mantener separado
      optimized.push({
        id: currentId++,
        priority: rule.priority || 1,
        action: { type: 'block' },
        condition: rule.condition
      });
    }
  });

  // 5. Convertir grupos en reglas de bloqueo
  for (const [key, domains] of Object.entries(blockGroups)) {
    const uniqueDomains = [...new Set(domains)];
    // Parsear la clave para obtener domainType y resourceTypes
    const match = key.match(/domainType:(.+)\|rt:(.+)/);
    if (match) {
      const [, ct, rtStr] = match;
      const rt = rtStr.split(',');
      optimized.push({
        id: currentId++,
        priority: 1,
        action: { type: 'block' },
        condition: {
          domainType: ct,
          resourceTypes: rt,
          requestDomains: uniqueDomains
        }
      });
    }
  }

  console.log(`Reglas optimizadas: ${optimized.length}`);
  console.log(`Reducción: ${rules.length - optimized.length} reglas (${((rules.length - optimized.length) / rules.length * 100).toFixed(1)}%)`);

  // Verificar que no supera el límite
  if (optimized.length > 5000) {
    console.error(`ERROR: Aún hay ${optimized.length} reglas (> 5000 límite)`);
    process.exit(1);
  } else {
    console.log(`✓ Reglas dentro del límite de Chrome (5000)`);
  }

  // Validar IDs únicos
  const ids = optimized.map(r => r.id);
  const uniqueIds = new Set(ids);
  if (uniqueIds.size !== ids.length) {
    console.error('ERROR: IDs duplicados detectados');
    process.exit(1);
  }

  // Escribir archivo
  fs.writeFileSync(EASYPRIVACY_OUTPUT, JSON.stringify(optimized, null, 2));
  console.log(`\nArchivo escrito: ${EASYPRIVACY_OUTPUT}`);

  return optimized;
}

// Ejecutar
console.log('=== Optimización conservadora de reglas easyprivacy ===\n');
updateDomainsList();
optimizeRulesConservatively();
console.log('\n=== Optimización completada ===');