// Dot-separated labels of 1-63 letters, digits or hyphens, not starting or ending
// with a hyphen, 253 characters at most. Rejects "a..b", "-x", "x-.com" and "a.com/".
const HOSTNAME_REGEX = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)*$/i;

function isValidHostname(hostname: unknown): hostname is string {
  return typeof hostname === "string" && hostname.length <= 253 && HOSTNAME_REGEX.test(hostname);
}

if (typeof self !== "undefined") {
  self.isValidHostname = isValidHostname;
}
