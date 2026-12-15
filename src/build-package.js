#!/usr/bin/env node
/**
 * PaySecure Package Builder
 * Genera el ZIP limpio para AMO sin la carpeta tools/
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const PROJECT_ROOT = __dirname;
const DIST_DIR = path.join(PROJECT_ROOT, '..', 'dist');
const PACKAGE_NAME = 'PaySecure-firefox-10.4.0';

// Crear directorio dist si no existe
if (!fs.existsSync(DIST_DIR)) {
  fs.mkdirSync(DIST_DIR, { recursive: true });
}

// Archivos a excluir del ZIP
const EXCLUDE_PATTERNS = [
  /^\.git/,
  /^tools\//,
  /^node_modules/,
  /^\.amq-/,  // Scripts temporales
  /package-lock\.json/,
  /eslint\.config\.js/,
  /\.env/,
];

// Función para verificar si un archivo debe ser excluido
function shouldExclude(filePath) {
  const relativePath = path.relative(PROJECT_ROOT, filePath);
  return EXCLUDE_PATTERNS.some(pattern => pattern.test(relativePath));
}

// Función para crear el ZIP
function createZip() {
  const files = [];
  const zipName = `${PACKAGE_NAME}.zip`;
  const zipPath = path.join(DIST_DIR, zipName);

  // Leer todos los archivos del proyecto
  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      
      // Excluir archivos y carpetas
      if (shouldExclude(fullPath)) continue;
      
      if (entry.isDirectory()) {
        walk(fullPath);
      } else if (entry.isFile()) {
        files.push(fullPath);
      }
    }
  }

  walk(PROJECT_ROOT);
  
  console.log(`Archivos a incluir: ${files.length}`);
  
  // Crear ZIP usando PowerShell (más compatible en Windows)
  const tempDir = path.join(DIST_DIR, 'temp-package');
  
  // Limpiar directorio temporal
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true });
  }
  fs.mkdirSync(tempDir, { recursive: true });
  
  // Copiar archivos al directorio temporal
  for (const file of files) {
    const relativePath = path.relative(PROJECT_ROOT, file);
    const destPath = path.join(tempDir, relativePath);
    
    const destDir = path.dirname(destPath);
    if (!fs.existsSync(destDir)) {
      fs.mkdirSync(destDir, { recursive: true });
    }
    
    fs.copyFileSync(file, destPath);
  }
  
  // Crear ZIP
  console.log(`Creando ZIP: ${zipPath}`);
  
  // Usar PowerShell para crear el ZIP
  const psCommand = `Compress-Archive -Path "${tempDir}\\*" -DestinationPath "${zipPath}" -Force`;
  
  try {
    execSync(`powershell -Command "${psCommand}"`, { stdio: 'inherit' });
    console.log(`ZIP creado exitosamente: ${zipPath}`);
  } catch (error) {
    console.error('Error creando ZIP:', error.message);
  }
  
  // Limpiar directorio temporal
  fs.rmSync(tempDir, { recursive: true });
  
  return zipPath;
}

// Ejecutar
if (require.main === module) {
  createZip();
}

module.exports = { createZip };