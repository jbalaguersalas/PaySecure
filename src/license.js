// =============================================================
// PaySecure v10 - license.js
// Gestión de licencia y actualizaciones
// =============================================================

const LICENSE_INFO = {
  license: "GPL-3.0-or-later",
  sourceUrl: "https://github.com/jbalaguersalas/paysecure",
  version: "10.4.0",
  author: "PaySecure Team",
};

// Verificar licencia al iniciar
const license = {
  check() {
    return LICENSE_INFO;
  },
  
  getSourceUrl() {
    return LICENSE_INFO.sourceUrl;
  },
  
  getLicense() {
    return LICENSE_INFO.license;
  },
};

// Exportamos
if (typeof module !== "undefined" && module.exports) {
  module.exports = { license, LICENSE_INFO };
}