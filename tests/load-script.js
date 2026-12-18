const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("node:assert");

// The extension scripts are plain browser scripts (no modules). This runs them
// in an isolated context and returns what they publish on `self`.
// `paths` are relative to the repo root and run in the given order.
function loadScripts(paths) {
  const code = paths.map((relativePath) =>
    fs.readFileSync(path.join(__dirname, "..", relativePath), "utf8")).join("\n");
  const sandbox = { self: {}, URL, setTimeout, clearTimeout, Intl };
  vm.runInNewContext(code, sandbox);
  return sandbox.self;
}

function loadScript(relativePath) {
  return loadScripts([relativePath]);
}

// Objects made inside the vm have another Object.prototype, so deepStrictEqual
// would fail on them. This compares only the data.
function same(actual, expected) {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(actual)), expected);
}

module.exports = { loadScript, loadScripts, same };