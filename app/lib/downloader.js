const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');

const MAX_RETRIES = 3;

function download(url, destDir, onProgress) {
  fs.mkdirSync(destDir, { recursive: true });
  const fileName = decodeURIComponent(url.split('/').pop().split('?')[0]);
  const destPath = path.join(destDir, fileName);

  return retry(() => _download(url, destPath, onProgress), MAX_RETRIES);
}

function _download(url, destPath, onProgress, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 10) return reject(new Error('Demasiados redirects'));
    const proto = url.startsWith('https') ? https : http;
    proto.get(url, { headers: { 'User-Agent': 'CSR-Launcher' } }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        res.resume();
        return resolve(_download(res.headers.location, destPath, onProgress, redirects + 1));
      }
      if (res.statusCode !== 200) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode}`));
      }
      const total = parseInt(res.headers['content-length'], 10) || 0;
      let received = 0;
      const file = fs.createWriteStream(destPath);
      res.on('data', (chunk) => {
        received += chunk.length;
        if (onProgress && total) onProgress({ received, total, percent: Math.round(received / total * 100) });
      });
      res.pipe(file);
      file.on('finish', () => { file.close(); resolve(destPath); });
      file.on('error', (e) => { fs.unlink(destPath, () => {}); reject(e); });
    }).on('error', reject);
  });
}

async function retry(fn, attempts) {
  for (let i = 0; i < attempts; i++) {
    try { return await fn(); }
    catch (e) {
      if (i === attempts - 1) throw e;
      await new Promise(r => setTimeout(r, 1000 * (i + 1)));
    }
  }
}

module.exports = { download };
