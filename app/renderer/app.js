const $ = (s) => document.querySelector(s);

let state = { acPath: null, manifest: null, modStatuses: [], ready: false };

// --- Init ---
async function init() {
  await detectAC();
  if (state.acPath) await fetchManifest();
}

// --- AC Detection ---
async function detectAC() {
  const result = await csr.detectAC();
  if (result?.path) {
    setAC(result.path);
  } else {
    setACMissing();
  }
}

function setAC(acPath) {
  state.acPath = acPath;
  $('#acPath').textContent = acPath;
  $('#acIcon').classList.remove('error');
}

function setACMissing() {
  $('#acPath').textContent = 'No se detectó — seleccioná la carpeta manualmente';
  $('#acIcon').classList.add('error');
}

$('#acBrowse').addEventListener('click', async () => {
  const result = await csr.browseAC();
  if (!result) return;
  if (result.error) {
    $('#acPath').textContent = result.error;
    $('#acIcon').classList.add('error');
    return;
  }
  setAC(result.path);
  if (!state.manifest) await fetchManifest();
  else await checkIntegrity();
});

// --- Manifest ---
async function fetchManifest() {
  const res = await csr.fetchManifest();
  if (!res.ok) {
    showError(res.error);
    return;
  }
  state.manifest = res.data;
  showEvent();
  await checkIntegrity();
}

function showError(msg) {
  $('#errorSection').style.display = 'flex';
  $('#errorDetail').textContent = msg;
  $('#eventSub').textContent = 'No se pudo conectar al servidor de mods';
}

$('#btnRetry').addEventListener('click', async () => {
  $('#errorSection').style.display = 'none';
  $('#eventSub').textContent = 'Conectando...';
  await fetchManifest();
});

function showEvent() {
  const m = state.manifest;
  $('#errorSection').style.display = 'none';
  $('#eventName').textContent = m.event || 'CSR Esports';
  $('#eventSub').textContent = 'Verificando contenido del evento...';
  $('#heroTags').style.display = 'flex';
  $('#packVersion').textContent = `Pack v${m.version}`;
  $('#serverInfo').textContent = `${m.server.name || m.server.ip + ':' + m.server.port}`;
  $('#modsSection').style.display = 'flex';
  renderModsList();
}

function renderModsList() {
  const list = $('#modsList');
  list.innerHTML = '';
  const mods = state.manifest.mods;
  for (const mod of mods) {
    const status = state.modStatuses.find(s => s.id === mod.id);
    const sc = status?.status || 'checking';
    const labels = { ok: 'Listo', outdated: 'Actualizar', missing: 'Falta', checking: 'Verificando...' };
    list.innerHTML += `
      <div class="mod-row" data-id="${mod.id}">
        <span class="mod-dot ${sc}"></span>
        <span class="mod-id">${mod.id.replace(/_/g, ' ')}</span>
        <span class="mod-type">${mod.type}</span>
        <span class="mod-status ${sc}">${labels[sc] || '...'}</span>
      </div>`;
  }
  updateModsCounter();
}

function updateModsCounter() {
  const total = state.manifest?.mods?.length || 0;
  const ok = state.modStatuses.filter(s => s.status === 'ok').length;
  if (total > 0 && ok > 0) {
    $('#modsCount').textContent = `${ok}/${total} listos`;
  } else {
    $('#modsCount').textContent = `${total} mods`;
  }
}

// --- Integrity ---
$('#btnVerify').addEventListener('click', () => checkIntegrity());

async function checkIntegrity() {
  if (!state.acPath || !state.manifest) return;
  state.modStatuses = [];
  renderModsList();

  const results = await csr.checkIntegrity(state.acPath, state.manifest.mods);
  state.modStatuses = results;
  renderModsList();
  updateButtons();

  const allOk = results.every(s => s.status === 'ok');
  $('#eventSub').textContent = allOk
    ? 'Todo el contenido está actualizado'
    : 'Hay contenido que necesita actualización';
}

csr.on('integrity:progress', (data) => {
  const existing = state.modStatuses.findIndex(s => s.id === data.id);
  if (existing >= 0) state.modStatuses[existing] = data;
  else state.modStatuses.push(data);
  renderModsList();
});

// --- Update ---
$('#btnUpdate').addEventListener('click', async () => {
  const toUpdate = state.manifest.mods.filter(m => {
    const s = state.modStatuses.find(x => x.id === m.id);
    return s && s.status !== 'ok';
  });
  if (!toUpdate.length) return;

  $('#btnUpdate').disabled = true;
  $('#btnJoin').disabled = true;
  $('#progressSection').style.display = 'block';

  const result = await csr.updateMods(state.acPath, toUpdate);
  $('#progressSection').style.display = 'none';

  if (result.ok) {
    await checkIntegrity();
  } else {
    showError(`Error actualizando ${result.failedMod}: ${result.error}`);
    $('#btnUpdate').disabled = false;
  }
});

csr.on('download:start', ({ id, index, total }) => {
  $('#progressLabel').textContent = `Descargando ${id.replace(/_/g, ' ')} (${index + 1}/${total})`;
  $('#progressPercent').textContent = '0%';
  $('#progressFill').style.width = '0%';
  updateModRow(id, 'downloading', 'Descargando...');
});

csr.on('download:progress', ({ id, percent }) => {
  $('#progressPercent').textContent = `${percent}%`;
  $('#progressFill').style.width = `${percent}%`;
});

csr.on('extract:start', ({ id }) => {
  $('#progressLabel').textContent = `Extrayendo ${id.replace(/_/g, ' ')}...`;
  updateModRow(id, 'checking', 'Extrayendo...');
});

csr.on('mod:done', ({ id, success }) => {
  updateModRow(id, success ? 'ok' : 'missing', success ? 'Listo' : 'Error');
});

function updateModRow(id, statusClass, label) {
  const row = document.querySelector(`.mod-row[data-id="${id}"]`);
  if (!row) return;
  const dot = row.querySelector('.mod-dot');
  const statusEl = row.querySelector('.mod-status');
  dot.className = `mod-dot ${statusClass}`;
  statusEl.className = `mod-status ${statusClass}`;
  statusEl.textContent = label;
}

// --- Buttons ---
function updateButtons() {
  const allOk = state.modStatuses.length > 0 && state.modStatuses.every(s => s.status === 'ok');
  const needsUpdate = state.modStatuses.some(s => s.status !== 'ok');

  $('#btnJoin').disabled = !allOk;
  $('#btnUpdate').disabled = !needsUpdate;
}

// --- Join ---
$('#btnJoin').addEventListener('click', async () => {
  if (!state.manifest?.server || !state.acPath) return;
  const btn = $('#btnJoin');
  const original = btn.innerHTML;
  btn.innerHTML = 'Conectando...';
  btn.disabled = true;
  const result = await csr.joinServer(state.manifest.server, state.acPath);
  if (result.ok) {
    btn.innerHTML = `Lanzado via ${result.method === 'content-manager' ? 'Content Manager' : 'AC directo'} ✓`;
    setTimeout(() => { btn.innerHTML = original; btn.disabled = false; }, 4000);
  } else {
    showError(`Error al conectar: ${result.error}`);
    btn.innerHTML = original;
    btn.disabled = false;
  }
});

// --- Start ---
init();
