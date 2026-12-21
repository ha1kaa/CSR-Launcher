const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

function hashFile(filePath) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(filePath)) return resolve(null);
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('data', (d) => hash.update(d));
    stream.on('end', () => resolve('sha256:' + hash.digest('hex')));
    stream.on('error', reject);
  });
}

async function checkMod(acPath, mod) {
  const modDir = path.join(acPath, mod.path);
  if (!fs.existsSync(modDir)) return { id: mod.id, status: 'missing', badFiles: [] };

  const badFiles = [];
  for (const [relPath, expectedHash] of Object.entries(mod.files || {})) {
    const fullPath = path.join(modDir, relPath);
    const actual = await hashFile(fullPath);
    if (actual !== expectedHash) badFiles.push({ file: relPath, expected: expectedHash, actual });
  }

  if (badFiles.length === 0) return { id: mod.id, status: 'ok', badFiles: [] };
  return { id: mod.id, status: 'outdated', badFiles };
}

module.exports = { checkMod, hashFile };
