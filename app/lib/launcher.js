const { shell } = require('electron');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');

async function join(server, acPath) {
  const cmUrl = `acmanager://race/online/join?ip=${server.ip}&httpPort=${server.httpPort}` +
    (server.password ? `&password=${encodeURIComponent(server.password)}` : '');

  try {
    await shell.openExternal(cmUrl);
    return { ok: true, method: 'content-manager' };
  } catch {
    return joinDirect(server, acPath);
  }
}

function joinDirect(server, acPath) {
  const raceIni = `[REMOTE]
NAME=CSR Driver
IP=${server.ip}
PORT=${server.port}
HTTP_PORT=${server.httpPort}
PASSWORD=${server.password || ''}
REQUESTED_CAR=
GUID=

[OPTIONS]
USE_DIGITAL_INSTRUMENTS=1`;

  const cfgDir = path.join(acPath, 'cfg');
  const iniPath = path.join(cfgDir, 'race.ini');

  try {
    fs.mkdirSync(cfgDir, { recursive: true });
    fs.writeFileSync(iniPath, raceIni);
    const acs = path.join(acPath, 'acs.exe');
    exec(`"${acs}"`, { cwd: acPath });
    return { ok: true, method: 'direct' };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

module.exports = { join };
