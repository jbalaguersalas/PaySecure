#!/usr/bin/env node
// Compiles src/ and writes the extension, ready for "Load unpacked", to build/:
//   node tools/build.js            build
//   node tools/build.js --check    only type-check (nothing is written)
// No dependencies besides TypeScript itself.

const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const BUILD = path.join(ROOT, "build");
const TSC = path.join(ROOT, "node_modules", "typescript", "lib", "tsc.js");

// Each one is a separate program, see tsconfig.base.json.
const TSCONFIGS = ["tsconfig.json", "tsconfig.popup.json", "tsconfig.welcome.json", "tsconfig.fingerprint.json"];

// Everything the extension needs besides the compiled scripts.
const STATIC_FILES = [
  "manifest.json", "LICENSE", "ATRIBUCIONES.md", "popup.html", "popup.css", "welcome.html", "welcome.css", "theme.css",
  "icons", "media", "rules"
];

const checkOnly = process.argv.includes("--check");

if (!checkOnly) {
  fs.rmSync(BUILD, { recursive: true, force: true }); // no leftovers from older builds
}

for (const config of TSCONFIGS) {
  const args = [TSC, "-p", config];
  if (checkOnly) args.push("--noEmit");
  execFileSync(process.execPath, args, { cwd: ROOT, stdio: "inherit" });
}

if (!checkOnly) {
  for (const name of STATIC_FILES) {
    fs.cpSync(path.join(ROOT, name), path.join(BUILD, name), { recursive: true });
  }
  console.log("Extensión generada en build/");
}
