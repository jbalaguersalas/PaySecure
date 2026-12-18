const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");

const read = (file) => fs.readFileSync(path.join(__dirname, "..", file), "utf8");

// The quoted file names inside the first "[...]" or "(...)" after `marker`.
function namesAfter(text, marker, open, close) {
  const start = text.indexOf(open, text.indexOf(marker));
  const block = text.slice(start, text.indexOf(close, start));
  return [...block.matchAll(/"([^"]+\.js)"/g)].map((match) => match[1]);
}

// The three lists must say the same, or a helper is missing in one browser.
const importScriptsList = [...namesAfter(read("src/background.ts"), "importScripts(", "(", ")"), "background.js"];
const firefoxList = namesAfter(read("tools/build_packages.js"), "background: { scripts", "[", "]");
const manifestList = namesAfter(read("manifest.json"), "\"scripts\"", "[", "]");

test("the lists have the helpers and end with background.js", () => {
  assert.ok(importScriptsList.length > 2);
  assert.strictEqual(importScriptsList.at(-1), "background.js");
});

test("Chrome (importScripts) and Firefox (build_packages.js) load the same scripts", () => {
  assert.deepStrictEqual(firefoxList, importScriptsList);
});

test("manifest.json lists the same scripts (it also lists permissions.js, which background.js does not use)", () => {
  assert.deepStrictEqual(manifestList.filter((name) => name !== "permissions.js"), importScriptsList);
});
