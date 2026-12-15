#!/usr/bin/env node
/**
 * PaySecure - tools/build_lists.js
 * =================================
 * Genera las listas de dominios a bloquear combinando:
 * - easyprivacy_domains.json (listado base de AMO)
 * - cookie_domains_extra.json (dominios adicionales con exclusiones)
 *
 * Este archivo NO forma parte de la extensión. Lo ejecutas tú,
 * en tu ordenador, cuando quieras actualizar las listas.
 */

const fs = require("fs");
const path = require("path");

const PROJECT_ROOT = __dirname;
const EXTRA_DOMAINS_FILE = path.join(PROJECT_ROOT, "cookie_domains_extra.json");

// Dominios de login que NUNCA deben bloquearse
const LOGIN_DOMAINS = [
  // Google
  "accounts.google.com", "mail.google.com", "www.google.com",
  "docs.google.com", "drive.google.com", "workspace.google.com",
  "admin.google.com", "accounts.youtube.com",
  // Facebook
  "facebook.com", "m.facebook.com",
  // TikTok
  "tiktok.com",
  // Apple
  "apple.com", "appleid.apple.com", "icloud.com",
  // Microsoft
  "login.microsoftonline.com", "account.live.com", "outlook.com",
  "microsoft.com", "office.com",
  // Amazon
  "amazon.com",
  // PayPal
  "paypal.com",
];

// Dominios sensibles de pago que NUNCA deben bloquearse
const SENSITIVE_EXCLUSIONS = [
  // Pagos y finanzas
  "stripe.com", "braintree.com", "squareup.com",
  "adyen.com", "checkout.adyen.com", "paypal.com",
  "payments.amazon.com", "pay.amazon.com",
  // Antifraude
  "riskified.com", "forter.com", "signifyd.com",
  "threatmetrix.com", "sift.com", "kount.com",
  "iovation.com",
];

/**
 * Carga los dominios extra del archivo cookie_domains_extra.json
 * @returns {Array<string>} Lista de dominios
 */
function loadExtraDomains() {
  try {
    const data = fs.readFileSync(EXTRA_DOMAINS_FILE, "utf8");
    return JSON.parse(data);
  } catch (error) {
    console.error("Error al leer cookie_domains_extra.json:", error.message);
    return [];
  }
}

/**
 * Verifica si un dominio está en una lista de exclusión
 * @param {string} domain - Dominio a verificar
 * @param {Array<string>} exclusionList - Lista de exclusión
 * @returns {boolean}
 */
function isExcluded(domain, exclusionList) {
  const domainLower = domain.toLowerCase();
  for (const excluded of exclusionList) {
    if (domainLower.includes(excluded.toLowerCase())) {
      return true;
    }
  }
  return false;
}

/**
 * Filtra dominios excluyendo los sensibles
 * @param {Array<string>} domains - Dominios a filtrar
 * @returns {Array<string>} Dominios filtrados
 */
function filterDomains(domains) {
  return domains.filter(domain => {
    // Excluir dominios de login
    if (isExcluded(domain, LOGIN_DOMAINS)) return false;
    // Excluir dominios sensibles de pago
    if (isExcluded(domain, SENSITIVE_EXCLUSIONS)) return false;
    return true;
  });
}

/**
 * Genera las reglas combinadas
 * @returns {Object}
 */
function buildRules() {
  const extraDomains = loadExtraDomains();
  const filteredDomains = filterDomains(extraDomains);
  
  // Remover duplicados
  const uniqueDomains = [...new Set(filteredDomains)];
  
  return {
    totalDomains: uniqueDomains.length,
    domains: uniqueDomains,
    excludedCount: extraDomains.length - uniqueDomains.length,
  };
}

// Ejecutar si se llama directamente
if (require.main === module) {
  const result = buildRules();
  console.log(`Dominios procesados: ${result.totalDomains}`);
  console.log(`Dominios excluidos (login/pago): ${result.excludedCount}`);
}

module.exports = { buildRules, loadExtraDomains, filterDomains, isExcluded };