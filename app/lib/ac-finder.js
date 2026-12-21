const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const STEAM_REG_PATHS = [
  'HKLM\\SOFTWARE\\Valve\\Steam',
  'HKLM\\SOFTWARE\\WOW6432Node\\Valve\\Steam',
  'HKCU\\SOFTWARE\\Valve\\Steam'
];

function getSteamPath() {
  for (const key of STEAM_REG_PATHS) {
    try {
      const out = execSync(`reg query "${key}" /v InstallPath`, { encoding: 'utf8' });
      const match = out.match(/InstallPath\s+REG_SZ\s+(.+)/);
      if (match) return match[1].trim();
    } catch {}
  }
  return null;
}

function getLibraryFolders(steamPath) {
  const vdf = path.join(steamPath, 'steamapps', 'libraryfolders.vdf');
  if (!fs.existsSync(vdf)) return [steamPath];
  const content = fs.readFileSync(vdf, 'utf8');
  const paths = [steamPath];
  const regex = /"path"\s+"([^"]+)"/g;
  let m;
  while ((m = regex.exec(content))) paths.push(m[1].replace(/\\\\/g, '\\'));
  return [...new Set(paths)];
}

function findACInLibraries(libraries) {
  for (const lib of libraries) {
    const acPath = path.join(lib, 'steamapps', 'common', 'assettocorsa');
    if (validate(acPath)) return acPath;
  }
  return null;
}

function validate(dir) {
  return fs.existsSync(path.join(dir, 'acs.exe'));
}

function detect() {
  const steamPath = getSteamPath();
  if (!steamPath) return null;
  const libs = getLibraryFolders(steamPath);
  return findACInLibraries(libs);
}

module.exports = { detect, validate };
