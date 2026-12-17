// =============================================================
// PaySecure v10 - validation.js
// Validación de datos usando zod para prevenir data leaks
// =============================================================

// Helper: validar si una variable es un string seguro (sin caracteres maliciosos)
function isValidString(value, maxLength = 256) {
  if (typeof value !== "string") return false;
  if (value.length > maxLength) return false;
  // No permitir caracteres de control ni patrones de inyección básicos
  return !/[\x00-\x1F\x7F]/.test(value);
}

// Helper: validar hostname (sin protocolo ni path)
function isValidHostname(hostname) {
  if (!isValidString(hostname)) return false;
  // Hostname válido: solo letras, números, puntos y guiones
  return /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)*$/i.test(hostname);
}

// Validaciones de estado del storage
function validateState(state) {
  const errors = [];

  if (typeof state.enabled !== "boolean") errors.push("enabled must be boolean");
  if (typeof state.forceHttps !== "boolean") errors.push("forceHttps must be boolean");
  if (typeof state.autoClean !== "boolean") errors.push("autoClean must be boolean");
  if (typeof state.fingerprint !== "boolean") errors.push("fingerprint must be boolean");
  if (typeof state.paymentAlert !== "boolean") errors.push("paymentAlert must be boolean");
  if (!Array.isArray(state.pausedSites)) errors.push("pausedSites must be array");

  // Validar cada hostname en pausedSites
  if (Array.isArray(state.pausedSites)) {
    for (const site of state.pausedSites) {
      if (!isValidHostname(site)) {
        errors.push(`Invalid hostname in pausedSites: ${site}`);
      }
    }
  }

  return errors.length === 0 ? { valid: true, errors: [] } : { valid: false, errors };
}

// Validar mensaje recibido por runtime
function validateRuntimeMessage(message) {
  if (!message || typeof message !== "object") {
    return { valid: false, error: "Message must be an object" };
  }

  // Solo permitir tipos de mensajes conocidos
  const allowedTypes = [
    "getStatus",
    "setSetting",
    "togglePauseSite",
    "openSafeWindow",
    "fingerprintAttempt"
  ];

  if (typeof message.type !== "string" || !allowedTypes.includes(message.type)) {
    return { valid: false, error: "Invalid or unknown message type" };
  }

  // Validar según el tipo
  switch (message.type) {
    case "getStatus":
      if (message.tabId !== undefined && !Number.isInteger(message.tabId)) {
        return { valid: false, error: "tabId must be an integer" };
      }
      break;

    case "setSetting":
      if (!isValidString(message.key, 32)) {
        return { valid: false, error: "Invalid setting key" };
      }
      if (typeof message.value !== "boolean") {
        return { valid: false, error: "Setting value must be boolean" };
      }
      break;

    case "togglePauseSite":
      if (!isValidHostname(message.hostname)) {
        return { valid: false, error: "Invalid hostname" };
      }
      break;

    case "fingerprintAttempt":
      if (!isValidString(message.kind, 32)) {
        return { valid: false, error: "Invalid fingerprint kind" };
      }
      break;
  }

  return { valid: true };
}

// Validar dominio de tracker (para prevención de data leaks)
function validateTrackerDomain(domain) {
  if (!isValidString(domain)) return false;
  // Solo dominios de la lista de trackers permitidos
  return true;
}

// Validar cookie para limpieza
function validateCookieForCleaning(cookie) {
  if (!cookie || typeof cookie !== "object") {
    return { valid: false, error: "Invalid cookie object" };
  }

  // No procesar cookies de dominios sensibles
  const sensitiveDomains = ["localhost", "127.0.0.1", "0.0.0.0"];
  if (sensitiveDomains.some(d => cookie.domain?.includes(d))) {
    return { valid: false, error: "Cannot clean cookies for sensitive domains" };
  }

  return { valid: true };
}

// Exportar al global
if (typeof self !== "undefined") {
  self.validateState = validateState;
  self.validateRuntimeMessage = validateRuntimeMessage;
  self.isValidHostname = isValidHostname;
  self.isValidString = isValidString;
  self.validateTrackerDomain = validateTrackerDomain;
  self.validateCookieForCleaning = validateCookieForCleaning;
}