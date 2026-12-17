// Globals for Node.js (tools/ directory)
const nodeGlobals = {
  require: "readonly",
  __dirname: "readonly",
  process: "readonly",
  module: "readonly",
  exports: "readonly",
  console: "readonly"
};

// Globals for browser extension context
const browserGlobals = {
  // DOM globals
  document: "readonly",
  window: "readonly",
  location: "readonly",
  history: "readonly",
  navigator: "readonly",
  localStorage: "readonly",
  sessionStorage: "readonly",
  performance: "readonly",
  setTimeout: "readonly",
  setInterval: "readonly",
  clearTimeout: "readonly",
  clearInterval: "readonly",
  console: "readonly",
  CustomEvent: "readonly",
  URL: "readonly",
  // Chrome Extension APIs
  chrome: "readonly",
  browser: "readonly",
  // Service Worker / Background script globals
  self: "readonly",
  importScripts: "readonly",
  fetch: "readonly",
  // Lists.js exports
  CATEGORIES: "readonly",
  PAYMENT_DOMAINS: "readonly",
  LOGIN_DOMAINS: "readonly",
  ANTIFRAUD_DOMAINS: "readonly",
  FINGERPRINT_KINDS: "readonly",
  TRACKING_COOKIE_PATTERNS: "readonly",
  isTrackingCookieName: "readonly",
  isTrackingCookie: "readonly",
  cleanCookieDomain: "readonly",
  cookieRemovalDetails: "readonly",
  EASYPRIVACY_RULESET: "readonly",
  RULE_INDEX: "readonly",
  CHECKOUT_PATTERNS: "readonly",
  isCheckoutUrl: "readonly",
  // Validation.js exports
  isValidHostname: "readonly",
  // Permissions.js exports
  hasSiteAccess: "readonly",
  setFeature: "readonly",
  requestFeature: "readonly",
  disableFeature: "readonly",
  onSiteAccessChange: "readonly",
  formatNumber: "readonly",
  // License.js exports
  checkProStatus: "readonly",
  isFeatureAvailable: "readonly",
  LICENSE_CONFIG: "readonly"
};

module.exports = [
  {
    files: ["**/*.js"],
    ignores: ["node_modules/**", "dist/**", "build/**", "out/**", "rules/**/*.json", "icons/**"],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: "script",
      globals: { ...browserGlobals, ...nodeGlobals }
    },
    rules: {
      "no-unused-vars": ["error", {
        "argsIgnorePattern": "^_",
        "caughtErrors": "none"
      }],
      "no-undef": "error",
      "no-console": ["warn", { "allow": ["warn", "error"] }],
      "prefer-const": "error",
      "no-var": "error",
      "eqeqeq": ["error", "always"],
      "no-eval": "error",
      "no-implied-eval": "error",
      "no-new-func": "error",
      "no-script-url": "error",
      "no-self-compare": "error",
      "no-trailing-spaces": "error",
      "no-unneeded-ternary": "error",
      "no-unused-expressions": "error",
      "no-with": "error",
      "radix": "error",
      "yoda": "error",
      "wrap-iife": "off"
    }
  },
  {
    // tools/ son scripts que ejecutas tú en la terminal: mostrar
    // mensajes por consola es su salida normal, no un descuido.
    files: ["tools/**/*.js"],
    rules: {
      "no-console": "off"
    }
  }
];