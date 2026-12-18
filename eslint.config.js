const nodeGlobals = {
  require: "readonly",
  __dirname: "readonly",
  process: "readonly",
  module: "readonly",
  exports: "readonly",
  console: "readonly"
};

const browserGlobals = {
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
  chrome: "readonly",
  browser: "readonly",
  self: "readonly",
  importScripts: "readonly",
  fetch: "readonly",
  // Defined by our own scripts, loaded before the ones that use them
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
  isValidHostname: "readonly",
  hasSiteAccess: "readonly",
  setFeature: "readonly",
  requestFeature: "readonly",
  disableFeature: "readonly",
  onSiteAccessChange: "readonly",
  formatNumber: "readonly",
  // Defined by the src/ helper scripts, loaded before the ones that use them
  buildRules: "readonly",
  buildSafeRules: "readonly",
  firstFreeSafeRuleId: "readonly",
  SAFE_RULE_BASE: "readonly",
  matchesAny: "readonly",
  isPaymentDomain: "readonly",
  isProtectedDomain: "readonly",
  isFingerprintExempt: "readonly",
  FP_SCRIPT_IDS: "readonly",
  buildFingerprintScripts: "readonly",
  createRemovedCounter: "readonly",
  createFingerprintLog: "readonly",
  isValidSetting: "readonly",
  isFromExtensionPage: "readonly",
  isValidFingerprintAlert: "readonly",
  togglePausedSite: "readonly",
  checkoutAlertHost: "readonly",
  checkoutAlertKey: "readonly",
  notificationIdFor: "readonly",
  tabIdFromNotification: "readonly",
  checkoutNotification: "readonly",
  parseTabUrl: "readonly",
  parseBadgeTotal: "readonly",
  groupMatchedRules: "readonly",
  sumCounts: "readonly",
  categoryShortName: "readonly",
  countKnownTrackers: "readonly",
  connectionInfo: "readonly",
  pendingLabel: "readonly",
  fingerprintStatusText: "readonly",
  autoCleanStatusText: "readonly",
  removedCookiesMessage: "readonly"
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
    // tools/ are terminal scripts: console output is expected.
    files: ["tools/**/*.js"],
    rules: {
      "no-console": "off"
    }
  }
];