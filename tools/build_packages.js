#!/usr/bin/env node
/**
 * PaySecure - tools/build_packages.js
 * ===================================
 * Genera los paquetes para cada tienda a partir del MISMO código:
 *
 *     node tools/build_packages.js
 *
 * Crea en la carpeta dist/:
 *   - PaySecure-firefox-X.Y.Z.zip      -> addons.mozilla.org
 *   - PaySecure-chrome-edge-X.Y.Z.zip  -> Chrome Web Store y Edge Add-ons
 *
 * ¿Por qué dos paquetes? Firefox y Chrome no aceptan exactamente el mismo
 * manifest.json: cambian "background" y "browser_specific_settings".
 * El resto del código es el mismo y funciona en los dos.
 *
 * No necesita dependencias: el ZIP se escribe con los módulos de Node.
 * Requiere Node 20.15 o superior (por zlib.crc32).
 */

const { Buffer } = require("buffer");
const { deflateRawSync, crc32 } = require("zlib");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const DIST = path.join(ROOT, "dist");

// Identificador único en Firefox. ¡No lo cambies una vez publicado!
const FIREFOX_ID = "paysecure@jbalaguersalas";
// 140 = primera versión que admite "data_collection_permissions",
// obligatorio en addons.mozilla.org (e incluye todo lo demás que usamos).
const FIREFOX_MIN_VERSION = "140.0";

// Lo que NO va dentro del paquete (es solo para desarrollo).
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
// Carpetas de configuración de GitHub: no hacen falta dentro de la extensión.
EXCLUDE_DIRS.add(".github");

// Devuelve los archivos del proyecto que van al paquete, con su ruta relativa.
// El manifest.json no se copia: se escribe aparte, adaptado a cada tienda.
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

// Firefox no usa service_worker ni importScripts: carga estos scripts en este orden.
function firefoxManifest(base) {
  return {
    ...base,
    background: { scripts: ["lists.js", "src/validation.js", "license.js", "background.js"] },
    browser_specific_settings: {
      gecko: {
        id: FIREFOX_ID,
        strict_min_version: FIREFOX_MIN_VERSION,
        // Obligatorio en addons.mozilla.org. PaySecure no recoge ni envía datos.
        data_collection_permissions: { required: ["none"] },
      },
    },
  };
}

// Escribe un ZIP válido (formato estándar) con las entradas dadas.
function makeZip(entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of entries) {
    const nameBuffer = Buffer.from(name, "utf8");
    const packed = deflateRawSync(data);
    const checksum = crc32(data);
    const flags = 0x0800; // nombres en UTF-8
    const method = 8; // deflate
    const fixedDate = 0x21; // 1 de enero de 1980: el ZIP sale igual en cada build

    // Cabecera que va delante de cada archivo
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

    // Cabecera del índice (directorio central) que va al final del ZIP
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

  // Cierre del ZIP: cuántos archivos hay y dónde empieza el índice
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
