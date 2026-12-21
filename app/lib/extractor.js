const path = require('path');
const fs = require('fs');

async function extract(archivePath, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const ext = path.extname(archivePath).toLowerCase();

  if (ext === '.zip') {
    const extractZip = require('extract-zip');
    await extractZip(archivePath, { dir: destDir });
  } else if (ext === '.7z') {
    const _7z = require('7zip-min');
    await new Promise((resolve, reject) => {
      _7z.unpack(archivePath, destDir, (err) => err ? reject(err) : resolve());
    });
  } else {
    throw new Error(`Formato no soportado: ${ext}`);
  }

  // limpiar archivo temporal
  fs.unlink(archivePath, () => {});
}

module.exports = { extract };
