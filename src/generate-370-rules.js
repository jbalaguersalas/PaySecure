#!/usr/bin/env node
/**
 * PaySecure - generate-370-rules.js
 * Genera easyprivacy.json con 370+ reglas de bloqueo sin duplicados
 */

const fs = require('fs');
const path = require('path');

const OUTPUT_FILE = path.join(__dirname, '..', 'rules', 'easyprivacy.json');
const INPUT_FILE = path.join(__dirname, '..', 'PaySecure-codigo-fuente-1.4.0', 'rules', 'easyprivacy_domains.json');

// Dominios de login que NUNCA deben bloquearse (Google, Facebook, TikTok, etc.)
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

// Cargar dominios desde easyprivacy_domains.json
let ALL_TRACKING_DOMAINS = [];
try {
  const rawData = fs.readFileSync(INPUT_FILE, 'utf8');
  ALL_TRACKING_DOMAINS = JSON.parse(rawData);
  console.log(`Dominios cargados de ${INPUT_FILE}: ${ALL_TRACKING_DOMAINS.length}`);
} catch (err) {
  console.error('Error cargando easyprivacy_domains.json:', err.message);
  process.exit(1);
}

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
    
    // Verificar exclusiones (login y dominios sensibles de pago)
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