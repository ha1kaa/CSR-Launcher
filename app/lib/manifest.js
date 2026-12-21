const https = require('https');
const http = require('http');

// Producción: 'https://github.com/ha1kaa/CSR-Launcher/releases/latest/download/manifest.json'
// Test local: CSR_MANIFEST_URL=http://localhost:8888/manifest.json
const MANIFEST_URL = process.env.CSR_MANIFEST_URL || 'https://github.com/ha1kaa/CSR-Launcher/releases/latest/download/manifest.json';

function fetch() {
  return new Promise((resolve, reject) => {
    const get = (url, redirects = 0) => {
      if (redirects > 5) return reject(new Error('Demasiados redirects'));
      const proto = url.startsWith('https') ? https : http;
      proto.get(url, { headers: { 'User-Agent': 'CSR-Launcher' } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          return get(res.headers.location, redirects + 1);
        }
        if (res.statusCode !== 200) {
          res.resume();
          return reject(new Error(`HTTP ${res.statusCode} al obtener manifiesto`));
        }
        let body = '';
        res.on('data', (chunk) => body += chunk);
        res.on('end', () => {
          try { resolve(JSON.parse(body)); }
          catch { reject(new Error('Manifiesto JSON inválido')); }
        });
      }).on('error', reject);
    };
    get(MANIFEST_URL);
  });
}

module.exports = { fetch, MANIFEST_URL };
