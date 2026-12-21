const fs = require('fs');
const path = require('path');
const { app } = require('electron');

let configPath;
let cache;

function getPath() {
  if (!configPath) {
    const dir = path.join(app.getPath('userData'));
    fs.mkdirSync(dir, { recursive: true });
    configPath = path.join(dir, 'launcher-config.json');
  }
  return configPath;
}

function load() {
  if (cache) return cache;
  try { cache = JSON.parse(fs.readFileSync(getPath(), 'utf8')); }
  catch { cache = {}; }
  return cache;
}

function save() {
  fs.writeFileSync(getPath(), JSON.stringify(cache, null, 2));
}

function get(key) { return load()[key]; }
function set(key, value) { load()[key] = value; save(); }

module.exports = { get, set };
