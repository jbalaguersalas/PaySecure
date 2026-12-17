const fs = require("fs");
const path = require("path");
const vm = require("vm");

// The extension scripts are plain browser scripts (no modules). This runs one
// in an isolated context and returns what it publishes on `self`.
function loadScript(relativePath) {
  const code = fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8");
  const sandbox = { self: {}, URL };
  vm.runInNewContext(code, sandbox);
  return sandbox.self;
}

module.exports = { loadScript };
