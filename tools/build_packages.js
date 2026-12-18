#!/usr/bin/env node
// Builds the store packages from the same code:
//   node tools/build_packages.js
// dist/ gets a Firefox ZIP and a Chrome/Edge ZIP. They only differ in the
// manifest ("background" and "browser_specific_settings"). Needs Node 20.15+
// (zlib.crc32); the ZIP is written with Node's own modules.

const { Buffer } = require("buffer");
const { deflateRawSync, crc32 } = require("zlib");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

// Firefox add-on id. Do not change it once published.
const FIREFOX_ID = "paysecure@jbalaguersalas";
// 140 is the first version supporting "data_collection_permissions",
// which addons.mozilla.org requires.
const FIREFOX_MIN_VERSION = "140.0";

// Development files that stay out of the package.
const EXCLUDE_DIRS = new Set(["tools", "tests", "dist", "_metadata", ".git", "node_modules"]);
const EXCLUDE_FILES = new Set([
  "README.md",
  "DESCRIPCION_TIENDA.md",
  "NOTAS_REVISORES.md",
  "sonar-project.properties",
  "eslint.config.js",
  "package.json",
  "package-lock.json",
  ".nvmrc",
  ".gitignore",
  ".DS_Store",
]);
EXCLUDE_DIRS.add(".github");

// Files for the package, as relative paths. manifest.json is written separately per store.
function listFiles(dir = ROOT, files = []) {
  for (const name of fs.readdirSync(dir).sort()) {
    if (EXCLUDE_DIRS.has(name) || EXCLUDE_FILES.has(name)) continue;

    const fullPath = path.join(dir, name);
    const relativePath = path.relative(ROOT, fullPath).split(path.sep).join("/");

    if (fs.statSync(fullPath).isDirectory()) {
      listFiles(fullPath, files);
    } else if (relativePath !== "manifest.json") {
      files.push({ name: relativePath, data: fs.readFileSync(fullPath) });
    }
  }
  return files;
}

// Firefox has no service worker or importScripts: it loads these in order.
function firefoxManifest(base) {
  return {
    ...base,
    background: { scripts: ["lists.js", "src/validation.js", "src/rules.js", "src/protection.js", "src/checkout.js", "src/fingerprint-scripts.js", "src/counters.js", "src/messages.js", "background.js"] },
    browser_specific_settings: {
      gecko: {
        id: FIREFOX_ID,
        strict_min_version: FIREFOX_MIN_VERSION,
        // Required by addons.mozilla.org. PaySecure collects nothing.
        data_collection_permissions: { required: ["none"] },
      },
    },
  };
}

// Writes a standard ZIP with the given entries.
function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const nameBuffer = Buffer.from(name, "utf8");
    const packed = deflateRawSync(data);
    const checksum = crc32(data);
    const flags = 0x0800; // UTF-8 names
    const method = 8; // deflate
    const fixedDate = 0x21; // 1 Jan 1980, so every build gives the same ZIP

    // local file header
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(fixedDate, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);

    // central directory
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(flags, 8);
    central.writeUInt16LE(method, 10);
    central.writeUInt16LE(fixedDate, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(packed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuffer.length, 28);
    central.writeUInt32LE(offset, 42);

    localParts.push(local, nameBuffer, packed);
    centralParts.push(central, nameBuffer);
    offset += local.length + nameBuffer.length + packed.length;
  }

  const centralDirectory = Buffer.concat(centralParts);

  // end of central directory
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralDirectory.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...localParts, centralDirectory, end]);
}

function build(name, manifest) {
  fs.mkdirSync(DIST, { recursive: true });
  const manifestEntry = { name: "manifest.json", data: Buffer.from(JSON.stringify(manifest, null, 2), "utf8") };
  const entries = [manifestEntry, ...listFiles()];
  const target = path.join(DIST, `PaySecure-${name}-${manifest.version}.zip`);

  fs.writeFileSync(target, makeZip(entries));
  console.log(`  ${path.relative(ROOT, target)}  (${entries.length} archivos)`);
}

const base = JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.json"), "utf8"));
console.log("Paquetes generados:");
build("firefox", firefoxManifest(base));
build("chrome-edge", base);
