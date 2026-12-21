#!/usr/bin/env node
// Rehashea los mods desde la carpeta de AC y actualiza manifest.json + GitHub Release.
// Uso: node tools/update-manifest.js [ruta-ac]
// Si no pasás ruta, usa la de tu Steam por defecto.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');

const MANIFEST_PATH = path.join(__dirname, '..', 'test-manifest', 'manifest.json');
const DEFAULT_AC = 'D:\\SteamLibrary\\steamapps\\common\\assettocorsa';

function sha256(filePath) {
  const data = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(data).digest('hex');
}

function main() {
  const acPath = process.argv[2] || DEFAULT_AC;
  if (!fs.existsSync(acPath)) {
    console.error(`AC no encontrado en: ${acPath}`);
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  let changed = 0;

  for (const mod of manifest.mods) {
    const modDir = path.join(acPath, mod.path);
    if (!fs.existsSync(modDir)) {
      console.log(`⚠ ${mod.id}: carpeta no encontrada, saltando`);
      continue;
    }

    for (const [relFile, oldHash] of Object.entries(mod.files)) {
      const fullPath = path.join(modDir, relFile);
      if (!fs.existsSync(fullPath)) {
        console.log(`⚠ ${mod.id}/${relFile}: archivo no encontrado`);
        continue;
      }
      const newHash = `sha256:${sha256(fullPath)}`;
      if (newHash !== oldHash) {
        console.log(`✓ ${mod.id}/${relFile}: hash actualizado`);
        mod.files[relFile] = newHash;
        changed++;
      } else {
        console.log(`  ${mod.id}/${relFile}: sin cambios`);
      }
    }
  }

  if (changed === 0) {
    console.log('\nNingún archivo cambió. Manifest sin modificar.');
    return;
  }

  manifest.updated = new Date().toISOString();
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`\n${changed} hash(es) actualizado(s) en manifest.json`);

  // Subir a GitHub Release
  const upload = process.argv.includes('--upload');
  if (upload) {
    console.log('Subiendo a GitHub Release...');
    try {
      execSync('gh release delete-asset v1.0.0 manifest.json --yes', { stdio: 'inherit' });
    } catch {}
    execSync(`gh release upload v1.0.0 "${MANIFEST_PATH}"`, { stdio: 'inherit' });
    console.log('✓ manifest.json actualizado en GitHub Release v1.0.0');
  } else {
    console.log('Usá --upload para subir a GitHub automáticamente.');
  }
}

main();
