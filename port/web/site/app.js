/*
APP.JS

The launcher page (index.html): it checks that the browser can run the game,
copies the game data in from the player's disc image (xiso-worker.js), and
starts the game (halo.js and halo.wasm: tools/web_build.py), whose canvas
then fills the page.

- The game's threads need SharedArrayBuffer, so a cross-origin isolated
  page: GitHub Pages cannot send the headers for it, the service worker
  (sw.js) adds them, and the first visit loads the page once more under it.
- The game reads its maps, and keeps its saved games, config.toml and
  debug.txt, in the Origin Private File System (port/web/src/web_main.c
  mounts it at /data). Each origin has its own: the github.io address and
  the site's own domain do not share them.
- A build with Skate 3 mode (version.json's skate) offers a second import:
  the player's converted skate-data folder, into skate-data/ there, where
  the game looks for it (port/web/src/web_main.c). It is optional.
- Query parameters, for testing: ?set=NAME=value (any number) passes a
  setting's environment variable (port/linux/README.md, the settings
  table), ?room=<secret> joins a room (net.js; ?brokers= names other
  message brokers, for internet play's signalling too), ?menu=<screen> opens
  a menu screen (debug.menu_open), ?map=<level> starts a level (a10, or
  levels\a10\a10: the init.txt the game reads, which the page removes again
  the next time), ?play starts the game at once when it can.
- ?join=<invite> (a halo://join/ link's code, which native builds and the
  game here make: port/linux/src/p2p.c) joins that internet game once the
  game starts.
- A private server of the owner's own copy can provide the game data
  itself (server-data.js): with a server-data.json beside this page, the
  page downloads the files its manifest lists into the same places as the
  imports, instead of offering them, and later only what changed. Without
  one (the public site, the release zips) nothing changes.
*/

'use strict';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
// the Xbox window ends the game's memory: tools/web_build.py WEB_MEMORY_BYTES
const WEB_MEMORY_BYTES = 0x88000000;
const MAXIMUM_LOG_LINES = 20000;

// ---------- the log: the game's output, for the player to send

const log = [];

function logLine(text) {
  for (const line of String(text).replace(/\r/g, '').split('\n')) {
    if (line === '') continue;
    log.push(line);
  }
  if (log.length > MAXIMUM_LOG_LINES) log.splice(0, log.length - MAXIMUM_LOG_LINES);
}

function download(name, blob) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 10000);
}

async function readStorageText(name) {
  try {
    const root = await navigator.storage.getDirectory();
    const file = await (await root.getFileHandle(name)).getFile();
    return await file.text();
  } catch {
    return null;
  }
}

async function downloadLog() {
  let text = `OpenCE web ${JSON.stringify(stamp)}\n${navigator.userAgent}\n\n` + log.join('\n') + '\n';
  // (debug.txt, which the game writes, when it is not open: before or after
  // a game)
  if (!gameStarted || gameStopped) {
    const debug = await readStorageText('debug.txt');
    if (debug) text += '\n---------- debug.txt\n' + debug.slice(-2000000);
  }
  download('opence-web-log.txt', new Blob([text], { type: 'text/plain' }));
}

// ---------- errors: the game's own, not a browser extension's

function isExtensionNoise(message, source) {
  const text = String(message || '') + ' ' + String(source || '');
  return /chrome-extension:|moz-extension:|safari-extension:|MetaMask|ethereum/i.test(text);
}

window.addEventListener('error', (event) => {
  if (isExtensionNoise(event.message, event.filename)) return;
  logLine('page error: ' + (event.error && event.error.stack ? event.error.stack : event.message));
});
window.addEventListener('unhandledrejection', (event) => {
  const reason = event.reason;
  const text = reason && reason.stack ? reason.stack : String(reason);
  if (isExtensionNoise(text)) return;
  logLine('page error: ' + text);
});

// ---------- the build (version.json) and its updates

let stamp = {};

async function loadStamp() {
  try {
    stamp = await (await fetch('version.json', { cache: 'no-cache' })).json();
  } catch {
    stamp = {};
  }
  $('about-build').textContent = stamp.build ? `${stamp.build} (${stamp.flavor})` : `local (${stamp.flavor || 'unknown'})`;
  $('about-commit').textContent = stamp.commit ? stamp.commit.slice(0, 12) : '–';
  $('about-network').textContent = stamp.network_version != null ? String(stamp.network_version) : '–';
}

async function checkForUpdate() {
  if (!navigator.serviceWorker || !navigator.serviceWorker.controller || !stamp.version) return;
  try {
    const latest = await (await fetch('version.json?latest', { cache: 'no-store' })).json();
    if (latest.version && latest.version !== stamp.version) {
      $('update-text').textContent = latest.build ? `Build ${latest.build} is out.` : 'A new build is out.';
      $('update').hidden = false;
    }
  } catch {
    // offline: the build there is plays
  }
}

$('update-button').addEventListener('click', () => {
  $('update-button').disabled = true;
  $('update-text').textContent = 'Updating…';
  navigator.serviceWorker.addEventListener('message', (event) => {
    if (event.data === 'updated') location.reload();
    else if (event.data === 'update-failed') $('update-text').textContent = 'The update could not be downloaded.';
  });
  navigator.serviceWorker.controller.postMessage('update');
});

// ---------- cross-origin isolation (sw.js)

async function isolate() {
  if (window.crossOriginIsolated || !('serviceWorker' in navigator) || !window.isSecureContext) return;
  try {
    await navigator.serviceWorker.register('sw.js');
    await navigator.serviceWorker.ready;
  } catch (error) {
    logLine('service worker: ' + error);
    return;
  }
  // once: a page the worker still does not isolate stays as it is
  if (!sessionStorage.getItem('opence-isolating')) {
    sessionStorage.setItem('opence-isolating', '1');
    $('checks-note').textContent = 'Preparing the page (it loads once more)…';
    $('checks-note').hidden = false;
    location.reload();
    await new Promise(() => {});
  }
}

// ---------- the browser's checks

const results = {};

function addCheck(name, state, text, detail) {
  results[name] = state;
  const item = document.createElement('li');
  item.className = state;
  item.dataset.check = name;
  // (the text and its detail in one box, which wraps as a paragraph does)
  const label = document.createElement('span');
  label.append(text);
  if (detail) {
    const span = document.createElement('span');
    span.className = 'detail';
    span.textContent = ' ' + detail;
    label.append(span);
  }
  item.append(label);
  $('checks').append(item);
}

// a WebGL 2 context of an OffscreenCanvas in a worker, as the game draws
// from its worker: { webgl2, renderer }, the renderer the GPU the game will
// draw on (gpu.js). RENDERER first: Firefox reports the GPU there, and
// deprecates WEBGL_debug_renderer_info; Chromium reports "WebKit WebGL",
// and the GPU through the extension.
function workerWebGL2() {
  const none = { webgl2: false, renderer: null };
  return new Promise((resolve) => {
    const source = `try {
  const gl = new OffscreenCanvas(1, 1).getContext('webgl2');
  let renderer = null;
  if (gl) {
    renderer = gl.getParameter(gl.RENDERER);
    if (!renderer || /^(WebKit WebGL|Mozilla|WebKit)$/.test(renderer)) {
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      if (info) renderer = gl.getParameter(info.UNMASKED_RENDERER_WEBGL) || renderer;
    }
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
  }
  postMessage({ webgl2: !!gl, renderer: typeof renderer === 'string' ? renderer : null });
} catch (e) {
  postMessage({ webgl2: false, renderer: null });
}`;
    let worker;
    try {
      worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })));
    } catch {
      resolve(none);
      return;
    }
    const timer = setTimeout(() => { worker.terminate(); resolve(none); }, 5000);
    worker.onmessage = (event) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(event.data && typeof event.data === 'object' ? { webgl2: event.data.webgl2 === true, renderer: event.data.renderer } : none);
    };
    worker.onerror = () => { clearTimeout(timer); worker.terminate(); resolve(none); };
  });
}

function memoryAvailable() {
  try {
    const pages = WEB_MEMORY_BYTES / 65536;
    new WebAssembly.Memory({ initial: pages, maximum: pages, shared: true });
    return true;
  } catch {
    return false;
  }
}

async function runChecks() {
  $('checks').textContent = '';
  addCheck('secure', window.isSecureContext ? 'good' : 'bad', 'A secure page (https)');
  addCheck('isolated', window.crossOriginIsolated ? 'good' : 'bad', 'Threads (cross-origin isolation)',
    window.crossOriginIsolated ? '' : 'reload the page; a private window may not allow it');
  const { webgl2: webgl, renderer } = typeof OffscreenCanvas !== 'undefined' ? await workerWebGL2() : { webgl2: false };
  addCheck('webgl', webgl ? 'good' : 'bad', 'WebGL 2 from a worker');
  // (a warning, not a failure: the game runs, if slowly)
  if (webgl) {
    const gpu = window.HaloGpu.describe(renderer);
    addCheck('gpu', gpu.state, 'The GPU: ' + gpu.name, window.HaloGpu.hint(gpu.kind));
    if (gpu.raw) $('checks').lastElementChild.title = gpu.raw;
  } else {
    addCheck('gpu', 'bad', 'The GPU', 'none: WebGL 2 did not start');
  }
  const opfs = !!(navigator.storage && navigator.storage.getDirectory);
  addCheck('opfs', opfs ? 'good' : 'bad', "The site's private storage (OPFS)");
  const memory = window.crossOriginIsolated && memoryAvailable();
  addCheck('memory', memory ? 'good' : 'bad', 'Memory for the game (2.1 GB)',
    memory ? '' : 'this browser could not give the game that much: a 64-bit browser on a computer has it');
  const required = ['secure', 'isolated', 'webgl', 'opfs', 'memory'];
  return required.every((name) => results[name] === 'good');
}

// ---------- the game data (xiso-worker.js)

let dataReady = false;

function formatBytes(bytes) {
  return bytes >= 1e9 ? (bytes / 1e9).toFixed(2) + ' GB' : Math.round(bytes / 1e6) + ' MB';
}

async function refreshData() {
  dataReady = false;
  let text = serverData ? 'No game data yet: this server provides it.' :
    'No game data yet: choose your disc image of Halo: Combat Evolved for the Xbox.';
  try {
    const root = await navigator.storage.getDirectory();
    const maps = await root.getDirectoryHandle('maps');
    const marker = await (await maps.getFileHandle('.complete')).getFile();
    const complete = JSON.parse(await marker.text());
    text = `${complete.files.length} files of maps (${formatBytes(complete.bytes)}), ready.`;
    dataReady = true;
  } catch {
    // none, or a copy that did not finish
  }
  $('data-status').textContent = text;
  $('delete-data').disabled = !dataReady;
  await refreshStorage();
  updatePlay();
}

async function refreshStorage() {
  if (!navigator.storage || !navigator.storage.estimate) return;
  const { usage, quota } = await navigator.storage.estimate();
  const persisted = navigator.storage.persisted ? await navigator.storage.persisted() : false;
  $('storage-status').textContent = `This site keeps ${formatBytes(usage || 0)} of the ${formatBytes(quota || 0)} ` +
    `the browser allows it. ${persisted ? 'The browser keeps it.' : 'The browser may clear it when space runs low.'}`;
  $('persist').disabled = persisted;
}

function importData(message) {
  const worker = new Worker('xiso-worker.js');
  $('import-progress').hidden = false;
  $('import-bar').style.width = '0';
  $('import-text').textContent = 'Reading…';
  setImporting(true);
  // (asked before the copy: the maps are 2 GB the browser should not drop)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  worker.onmessage = async (event) => {
    const data = event.data;
    if (data.type === 'progress') {
      $('import-bar').style.width = (100 * data.done / data.total).toFixed(1) + '%';
      $('import-text').textContent = `Copying ${data.file}: ${formatBytes(data.done)} of ${formatBytes(data.total)}`;
      return;
    }
    worker.terminate();
    setImporting(false);
    if (data.type === 'done') {
      $('import-text').textContent = `Copied ${data.files} files.`;
      logLine(`import: ${data.files} files, ${data.bytes} bytes`);
    } else {
      $('import-text').textContent = data.message;
      logLine('import failed: ' + data.message);
    }
    await refreshData();
  };
  worker.onerror = (event) => {
    worker.terminate();
    setImporting(false);
    $('import-text').textContent = 'The copy failed: ' + event.message;
  };
  worker.postMessage(message);
}

function setImporting(importing) {
  for (const id of ['image-label', 'folder-label', 'skate-label']) $(id).classList.toggle('disabled', importing);
  $('image-input').disabled = importing;
  $('folder-input').disabled = importing;
  $('skate-input').disabled = importing;
  $('skate-delete').disabled = importing;
  $('play').disabled = importing || !canPlay();
  $('play-server').disabled = $('play').disabled;
}

// ---------- Skate 3 mode's data (xiso-worker.js too), in a build with it
// (version.json's skate): optional, the game plays without it

async function refreshSkate() {
  if (!stamp.skate) return;
  $('skate-panel').hidden = false;
  let text = 'No skate data: J in a game says so. Choose the skate-data folder converted from your copy of Skate 3.';
  let ready = false;
  try {
    const root = await navigator.storage.getDirectory();
    const folder = await root.getDirectoryHandle('skate-data');
    const complete = JSON.parse(await (await (await folder.getFileHandle('.complete')).getFile()).text());
    text = `${complete.files} files of skate data (${formatBytes(complete.bytes)}), ` +
      (complete.sounds ? `with ${complete.sounds} sound files, ready.` : 'no sounds of its own (the built-in ones play), ready.');
    ready = true;
  } catch {
    // none, or a copy that did not finish
  }
  $('skate-status').textContent = text;
  $('skate-delete').hidden = !ready || !!serverData;
}

function importSkate(files) {
  const worker = new Worker('xiso-worker.js');
  $('skate-progress').hidden = false;
  $('skate-bar').style.width = '0';
  $('skate-text').textContent = 'Reading…';
  setImporting(true);
  worker.onmessage = async (event) => {
    const data = event.data;
    if (data.type === 'progress') {
      $('skate-bar').style.width = (100 * data.done / data.total).toFixed(1) + '%';
      $('skate-text').textContent = `Copying ${data.file}: ${formatBytes(data.done)} of ${formatBytes(data.total)}`;
      return;
    }
    worker.terminate();
    setImporting(false);
    if (data.type === 'done') {
      $('skate-text').textContent = `Copied ${data.files} files.`;
      logLine(`skate import: ${data.files} files (${data.sounds} sounds), ${data.bytes} bytes`);
    } else {
      $('skate-text').textContent = data.message;
      logLine('skate import failed: ' + data.message);
    }
    await refreshSkate();
    await refreshStorage();
  };
  worker.onerror = (event) => {
    worker.terminate();
    setImporting(false);
    $('skate-text').textContent = 'The copy failed: ' + event.message;
  };
  worker.postMessage({ type: 'skate', files });
}

$('skate-input').addEventListener('change', (event) => {
  const files = [...event.target.files].map((file) => ({ path: file.webkitRelativePath || file.name, file }));
  event.target.value = '';
  if (files.length) importSkate(files);
});

$('skate-delete').addEventListener('click', async () => {
  if (gameStarted && !gameStopped) return;
  if (!confirm('Delete the skate data copied into this browser?')) return;
  const root = await navigator.storage.getDirectory();
  await root.removeEntry('skate-data', { recursive: true }).catch(() => {});
  $('skate-progress').hidden = true;
  await refreshSkate();
  await refreshStorage();
});

// ---------- the game data from this site's own server (server-data.js):
// opt-in, only where a server-data.json is beside the page

// the server's manifest (server-data.js parseManifest), when it provides the
// game data
let serverData = null;
// where the server's data stands: '' (no server-data.json), 'checking' (the
// copy in this browser is being compared or downloaded: what is there may be
// stale, so Play waits), 'done', 'failed' or 'refused' (a server-data.json that
// cannot be followed). Also the page's data-server-data attribute, for tests
// and anything else that drives the page.
let serverState = '';

function setServerState(state) {
  serverState = state;
  document.documentElement.dataset.serverData = state;
}

const SAME_ORIGIN = { mode: 'same-origin', credentials: 'same-origin', redirect: 'error', cache: 'no-store' };

// the manifest, or null: no server-data.json (a 404, as on the public site),
// or a file that is not one (a server that answers every address with a
// page); an error when there is one that cannot be followed
async function loadServerData() {
  let response;
  try {
    response = await fetch(window.HaloServerData.CONFIG_NAME, SAME_ORIGIN);
  } catch {
    return null;
  }
  if (!response.ok) return null;
  let value;
  try {
    value = await response.json();
  } catch {
    return null;
  }
  const config = window.HaloServerData.parseConfig(value, location.href);
  if (!config) return null;
  const manifest = await fetch(config.manifestUrl, SAME_ORIGIN);
  if (!manifest.ok) throw new Error(`The server did not give its manifest (HTTP ${manifest.status}).`);
  let parsed;
  try {
    parsed = await manifest.json();
  } catch {
    throw new Error("The server's manifest is not JSON.");
  }
  return window.HaloServerData.parseManifest(parsed, config.manifestUrl);
}

// the import panels say where the data comes from, without their buttons
function showServerData() {
  for (const id of ['image-label', 'folder-label', 'skate-label', 'skate-delete']) $(id).hidden = true;
  $('data-note').textContent = 'This server provides the game data: the page copies it into this browser\'s ' +
    'storage for this site, once, and again only what the server changes.';
  $('skate-note').textContent = 'In a game, J (or both sticks clicked in) drops Master Chief onto a skateboard driven ' +
    "by Skate 3's own physics. This server provides its data too, when it has it; without it the game plays as usual.";
}

function syncServerData() {
  return new Promise((resolve) => {
    const worker = new Worker('xiso-worker.js');
    $('import-progress').hidden = false;
    $('import-bar').style.width = '0';
    $('import-text').textContent = 'Checking the game data…';
    setImporting(true);
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    const finish = async (text, state) => {
      worker.terminate();
      setServerState(state);
      setImporting(false);
      $('import-text').textContent = text;
      await refreshData();
      await refreshSkate();
      resolve();
    };
    worker.onmessage = async (event) => {
      const data = event.data;
      if (data.type === 'progress') {
        $('import-bar').style.width = (100 * data.done / data.total).toFixed(1) + '%';
        $('import-text').textContent = `Downloading ${data.file}: ${formatBytes(data.done)} of ${formatBytes(data.total)}`;
        return;
      }
      if (data.type === 'done') {
        const skate = data.skate ? `, skate data ${data.skate.downloaded} of ${data.skate.files}` : '';
        logLine(`server data: downloaded maps ${data.maps.downloaded} of ${data.maps.files}${skate}, ${data.bytes} bytes`);
        $('import-bar').style.width = '100%';
        await finish(data.bytes ? `Downloaded ${formatBytes(data.bytes)} from this server.` : 'Up to date with this server.', 'done');
      } else {
        logLine('server data failed: ' + data.message);
        await finish('The game data could not be downloaded: ' + data.message, 'failed');
      }
    };
    worker.onerror = (event) => {
      logLine('server data failed: ' + event.message);
      finish('The game data could not be downloaded: ' + event.message, 'failed');
    };
    worker.postMessage({ type: 'server', manifest: serverData, skate: !!stamp.skate });
  });
}

$('image-input').addEventListener('change', (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (file) importData({ type: 'image', file });
});
$('folder-input').addEventListener('change', (event) => {
  const files = [...event.target.files];
  event.target.value = '';
  if (files.length) importData({ type: 'folder', files });
});

$('delete-data').addEventListener('click', async () => {
  if (!confirm('Delete the maps copied into this browser? Saved games stay.')) return;
  const root = await navigator.storage.getDirectory();
  await root.removeEntry('maps', { recursive: true }).catch(() => {});
  // (and the game's copies of them, save/z/cache000.map and on)
  try {
    const drive = await (await root.getDirectoryHandle('save')).getDirectoryHandle('z');
    for await (const [name] of drive.entries()) {
      if (/^cache\d+\.map$/i.test(name)) await drive.removeEntry(name).catch(() => {});
    }
  } catch {
    // no saved games yet
  }
  await refreshData();
});

$('persist').addEventListener('click', async () => {
  if (navigator.storage && navigator.storage.persist) await navigator.storage.persist();
  await refreshStorage();
});

// ---------- saved games out, as a zip (stored, not compressed)

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) crc = crcTable[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function zip(entries) {
  const encoder = new TextEncoder();
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBytes = encoder.encode(name);
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    const header = new DataView(new ArrayBuffer(46));
    header.setUint32(0, 0x02014b50, true);
    header.setUint16(4, 20, true);
    header.setUint16(6, 20, true);
    header.setUint16(8, 0x0800, true);
    header.setUint32(16, crc, true);
    header.setUint32(20, data.length, true);
    header.setUint32(24, data.length, true);
    header.setUint16(28, nameBytes.length, true);
    header.setUint32(42, offset, true);
    parts.push(local.buffer, nameBytes, data);
    central.push(header.buffer, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const centralSize = central.reduce((sum, part) => sum + part.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

// the saved games and profiles, not the maps the game keeps a copy of as the
// Xbox's hard disk did (save/z/cache000.map and on: hundreds of MB the game
// makes again)
async function collect(directory, prefix, entries) {
  for await (const [name, handle] of directory.entries()) {
    if (/^cache\d+\.map$/i.test(name) || (prefix === 'save/z/' && name === 'maps')) continue;
    if (handle.kind === 'directory') await collect(handle, prefix + name + '/', entries);
    else entries.push({ name: prefix + name, data: new Uint8Array(await (await handle.getFile()).arrayBuffer()) });
  }
}

$('export-saves').addEventListener('click', async () => {
  if (gameStarted && !gameStopped) {
    alert('Quit the game first: its files are open while it runs.');
    return;
  }
  const entries = [];
  const root = await navigator.storage.getDirectory();
  try {
    await collect(await root.getDirectoryHandle('save'), 'save/', entries);
  } catch {
    // no saved games yet
  }
  const config = await readStorageText('config.toml');
  if (config != null) entries.push({ name: 'config.toml', data: new TextEncoder().encode(config) });
  if (!entries.length) {
    alert('There are no saved games yet.');
    return;
  }
  download('opence-saves.zip', zip(entries));
});

$('download-log').addEventListener('click', downloadLog);
$('fatal-log-download').addEventListener('click', downloadLog);
$('fatal-reload').addEventListener('click', () => location.reload());

// ---------- the game

let checksPassed = false;
let gameStarted = false;
let gameStopped = false;
let wakeLock = null;

function canPlay() {
  return checksPassed && dataReady && !gameStarted && serverState !== 'checking';
}

function updatePlay() {
  $('play').disabled = !canPlay();
  $('play-server').disabled = !canPlay();
  $('play-note').textContent = !checksPassed ? 'This browser cannot run the game (above).' :
    !dataReady ? 'The game data is needed first.' : '';
}

// init.txt in the data folder: the console commands the game runs as it
// starts. ?map= writes one, and the page removes it on the next visit
// without ?map=, only if it wrote it.
const INIT_MARKER = 'opence-page-wrote-init';

async function prepareInit() {
  const root = await navigator.storage.getDirectory();
  let wrote = false;
  try {
    wrote = localStorage.getItem(INIT_MARKER) === '1';
  } catch {
    // (no localStorage: nothing to undo)
  }
  if (params.has('map')) {
    const name = params.get('map');
    const level = name.includes('\\') ? name : `levels\\${name}\\${name}`;
    if (!/^[A-Za-z0-9_\\]+$/.test(level)) return;
    const handle = await root.getFileHandle('init.txt', { create: true });
    const writable = await handle.createWritable();
    await writable.write(`map_name ${level}\r\n`);
    await writable.close();
    try {
      localStorage.setItem(INIT_MARKER, '1');
    } catch {
      // as above
    }
  } else if (wrote) {
    await root.removeEntry('init.txt').catch(() => {});
    try {
      localStorage.removeItem(INIT_MARKER);
    } catch {
      // as above
    }
  }
}

// ---------- rooms (net.js)

function roomLink(secret) {
  return `${location.origin}${location.pathname}?room=${secret}`;
}

function showRoom(status) {
  const inRoom = !!status;
  $('room-create').hidden = inRoom || gameStarted;
  $('room-copy').hidden = !inRoom;
  $('room-leave').hidden = !inRoom || gameStarted;
  if (!inRoom) return;
  const brokers = status.brokers ? '' : ' (finding the message brokers…)';
  $('room-status').textContent = status.peers ?
    `In a room with ${status.connected} of ${status.peers} other browsers connected${brokers}. Your address: ${status.address}.` :
    `In a room, alone so far${brokers}: send its link to your friends.`;
}

async function joinRoom(secret) {
  const brokers = (params.get('brokers') || '').split(',').filter((url) => /^wss?:\/\//.test(url));
  showRoom(await window.HaloNet.join(secret, brokers));
  history.replaceState(null, '', `?${new URLSearchParams({ ...Object.fromEntries(params), room: secret })}`);
}

window.HaloNet.onChange(showRoom);

$('room-create').addEventListener('click', () => joinRoom(window.HaloNet.newSecret()));
$('room-copy').addEventListener('click', async () => {
  const status = window.HaloNet.status();
  if (!status) return;
  try {
    await navigator.clipboard.writeText(roomLink(status.secret));
    $('room-copy').textContent = 'Copied';
    setTimeout(() => { $('room-copy').textContent = "Copy the room's link"; }, 1500);
  } catch {
    prompt("The room's link:", roomLink(status.secret));
  }
});
$('room-leave').addEventListener('click', () => {
  window.HaloNet.leave();
  params.delete('room');
  history.replaceState(null, '', params.toString() ? `?${params}` : location.pathname);
});

function gameArguments() {
  const args = [];
  // (the game's address in the room: port/web/src/web_net.c)
  if (window.HaloNet.address()) args.push('--HALO_WEB_ADDRESS=' + window.HaloNet.address());
  for (const value of params.getAll('set')) {
    if (/^[A-Z0-9_]+=/.test(value)) args.push('--' + value);
  }
  if (params.has('menu')) args.push('--HALO_MENU_OPEN=' + params.get('menu'));
  // a spectator, with no player (port/linux/game/spectate.c)
  if (params.has('spectate')) args.push('--HALO_SPECTATE=1');
  // internet play's brokers (port/linux/src/p2p_signal.c), if not its own
  const brokers = (params.get('brokers') || '').split(',').filter((url) => /^wss?:\/\/[^,\s]+$/.test(url));
  if (brokers.length) args.push('--HALO_WEB_BROKERS=' + brokers.join(','));
  // an invite to join (its code, or a whole link)
  const invite = /([0-9a-f]{64})\s*$/i.exec(params.get('join') || '');
  if (invite) args.push('halo://join/' + invite[1].toLowerCase());
  return args;
}

function showFatal(text) {
  gameStopped = true;
  $('fatal-text').textContent = text;
  $('fatal-log').textContent = log.slice(-60).join('\n');
  $('fatal').hidden = false;
  if (document.exitPointerLock) document.exitPointerLock();
}

// a game hosted for the internet: its invite as this page's address with
// ?join= (which native builds take too), and a button that copies it (a
// page may write the clipboard only when it is clicked)
function showInvite(text) {
  const code = /([0-9a-f]{64})/.exec(text);
  if (!code) return;
  $('invite-link').value = `${location.origin}${location.pathname}?join=${code[1]}`;
  $('invite-copy').textContent = 'Copy';
  $('invite').hidden = false;
}

$('invite-copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText($('invite-link').value);
    $('invite-copy').textContent = 'Copied';
  } catch {
    $('invite-link').select();
  }
});
$('invite-close').addEventListener('click', () => { $('invite').hidden = true; });

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = () => reject(new Error('could not load ' + src));
    document.head.append(script);
  });
}

async function play() {
  if (!canPlay()) return;
  // (on the site's own server: its invite now, not one left in the address)
  if (params.has('server')) {
    const code = await serverInvite();
    if (code) {
      params.set('join', code);
      history.replaceState(null, '', `?${params}`);
    }
  }
  gameStarted = true;
  watchFrames();
  $('launcher').hidden = true;
  $('update').hidden = true;
  $('game').hidden = false;
  const canvas = $('canvas');
  canvas.focus();
  try {
    if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen');
  } catch {
    // (a phone may still dim)
  }
  try {
    await prepareInit();
    await loadScript('halo.js');
    const options = {
      canvas,
      arguments: gameArguments(),
      print: (text) => { logLine(text); console.log(text); },
      printErr: (text) => {
        logLine(text);
        console.warn(text);
        if (!$('starting').hidden && /data root:/.test(text)) $('starting-text').textContent = 'Loading the menus…';
      },
      haloNetSend: (address, reliable, bytes) => window.HaloNet.send(address, reliable, bytes),
      // internet play's WebRTC connections (p2p.js)
      haloP2P: (command, connection, bytes) => window.HaloP2P.command(command, connection, bytes),
      haloMessage: (kind, text) => {
        logLine(text);
        if (kind === 2) showInvite(text);
        if (kind === 3) showFatal(text);
      },
      onAbort: (what) => showFatal('The game stopped: ' + what),
      onExit: (status) => {
        if (status) showFatal(`The game stopped (status ${status}). The log below says why.`);
        else location.reload();
      },
    };
    // (the module these options become, which p2p.js calls into as soon as
    // the game asks it for a connection)
    window.HaloP2P.attach(options);
    game = await window.createHalo(options);
    // the on-screen touch controls (touch.js), and the room's frames (net.js)
    window.HaloTouch.start(game, $('touch'));
    window.HaloNet.attach(game);
  } catch (error) {
    showFatal(String(error && error.message ? error.message : error));
  }
}

// While the game wants the mouse for the aim (its word in web_shared.h,
// port/web/src), a click on it takes the pointer lock back, from the click
// itself: the game's own request comes from its thread, after the click, and
// the browser refuses that once the player has let the lock go (Escape).
const MOUSE_WANTED_WORD = 48;

$('canvas').addEventListener('pointerdown', (event) => {
  const canvas = event.currentTarget;
  if (event.pointerType !== 'mouse' || !game || !game._web_state || document.pointerLockElement === canvas) return;
  if (!game.HEAPU32[(game._web_state() >> 2) + MOUSE_WANTED_WORD]) return;
  const request = canvas.requestPointerLock();
  // (refused for a moment after Escape: the next click asks again)
  if (request && request.catch) request.catch(() => {});
});

// The game counts the frames it shows in its memory (web_state,
// port/web/src/web_main.c), which the page reads: while the count stands
// still, the game is starting or loading a map, and the page says so.
let game = null;

function watchFrames() {
  let shown = -1;
  let changed = performance.now();
  const timer = setInterval(() => {
    if (gameStopped) {
      clearInterval(timer);
      $('starting').hidden = true;
      return;
    }
    if (!game || !game._web_state) return;
    const now = game.HEAPU32[game._web_state() >> 2];
    if (now !== shown) {
      if (shown < 0 && now === 0) return;
      shown = now;
      changed = performance.now();
      $('starting').hidden = true;
    } else if (performance.now() - changed > 600 && $('starting').hidden) {
      $('starting-text').textContent = 'Loading…';
      $('starting').hidden = false;
    }
  }, 200);
}

$('play').addEventListener('click', play);

// a dedicated server's invite beside the page (server-invite.txt, the link
// the server writes to network.invite_file, served by the site's own server):
// Join the server plays with it as ?join=. None (a 404, as on the public
// site) or not a link leaves the button hidden. Asked again on the click: a
// server that restarted has a new invite.
//
// Asked again every INVITE_REFRESH_MS too: while the launcher is shown (on
// a visible page), and while a game on that server runs (shown or not). A
// site whose server runs only while someone uses it (an autoscaler started by
// this request and stopped a while after the last one: port/web/README.md)
// keeps it up that way, and the button shows once a server that was starting
// is up. Not for a hidden launcher or a game elsewhere, so the server can stop.
// A game is on the server when it was started with Join the server: the
// address then has ?server, kept across the reload after a game, so its
// invite is read again before each start (a server that stopped and started
// has a new one). A request gives up after INVITE_TIMEOUT_MS (the middleware
// can hold one while the server starts), so a hung one never stops the asking.
const INVITE_REFRESH_MS = 30000;
const INVITE_TIMEOUT_MS = 90000;
let invitePending = null;

// (one request at a time: a click while a refresh is out gets its answer)
function serverInvite() {
  invitePending ??= askInvite().finally(() => { invitePending = null; });
  return invitePending;
}

async function askInvite() {
  try {
    // (redirects followed, same-origin only: an autoscaler that held the
    // request while the server started may answer with one to the same file,
    // as Sablier's Traefik plugin does)
    const response = await fetch('server-invite.txt', { ...SAME_ORIGIN, redirect: 'follow', signal: AbortSignal.timeout(INVITE_TIMEOUT_MS) });
    const link = response.ok ? /^halo:\/\/join\/([0-9a-f]{64})\s*$/i.exec(await response.text()) : null;
    $('play-server').hidden = !link;
    return link ? link[1].toLowerCase() : null;
  } catch {
    $('play-server').hidden = true;
    return null;
  }
}

function onServer() {
  return gameStarted && !gameStopped && params.has('server');
}

setInterval(() => {
  if ((!gameStarted && document.visibilityState === 'visible') || onServer()) serverInvite();
}, INVITE_REFRESH_MS);

$('play-server').addEventListener('click', async () => {
  if (!(await serverInvite())) return;
  params.set('server', '1');
  play();
});

$('fullscreen').addEventListener('click', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await $('game').requestFullscreen({ navigationUI: 'hide' });
    // (Escape is the game's in fullscreen too, where the browser lets it)
    if (navigator.keyboard && navigator.keyboard.lock && document.fullscreenElement) {
      await navigator.keyboard.lock(['Escape']).catch(() => {});
    }
  } catch (error) {
    logLine('fullscreen: ' + error);
  }
});

$('leave').addEventListener('click', () => {
  if (confirm('Quit the game? Progress since the last checkpoint is lost.')) location.reload();
});

// Tab is the game's (switch weapons, the scoreboard), not the page's focus;
// the key still reaches the game (SDL listens on the window)
window.addEventListener('keydown', (event) => {
  if (gameStarted && !gameStopped && event.key === 'Tab') event.preventDefault();
}, true);

$('canvas').addEventListener('click', () => $('canvas').focus());
$('canvas').addEventListener('contextmenu', (event) => event.preventDefault());

document.addEventListener('visibilitychange', async () => {
  // (back to the launcher: whether the server is up now, without waiting)
  if (!gameStarted && document.visibilityState === 'visible') serverInvite();
  if (gameStarted && !gameStopped && document.visibilityState === 'visible' && navigator.wakeLock && !wakeLock) {
    try {
      wakeLock = await navigator.wakeLock.request('screen');
    } catch {
      // as before
    }
  }
  if (document.visibilityState === 'hidden') wakeLock = null;
});

// ---------- start

(async () => {
  await isolate();
  await loadStamp();
  checksPassed = await runChecks();
  if (!checksPassed) {
    $('checks-note').textContent = 'Desktop Chrome, Edge and Firefox run the game; Safari 17 or later may.';
    $('checks-note').hidden = false;
  }
  if (results.opfs === 'good') {
    let serverProblem = null;
    try {
      serverData = await loadServerData();
    } catch (error) {
      serverProblem = String(error && error.message ? error.message : error);
    }
    if (serverData) showServerData();
    // (until the copy here is checked against the server's, Play waits)
    if (serverData && checksPassed) {
      setServerState('checking');
      $('import-progress').hidden = false;
      $('import-text').textContent = 'Checking the game data…';
    }
    await refreshData();
    await refreshSkate();
    if (serverProblem) {
      // (the imports stay: the player can still bring their own)
      logLine('server data: ' + serverProblem);
      setServerState('refused');
      $('import-progress').hidden = false;
      $('import-text').textContent = "This server's game data cannot be used: " + serverProblem;
    } else if (serverData && checksPassed) {
      await syncServerData();
    }
  } else {
    updatePlay();
  }
  serverInvite();
  checkForUpdate();
  if (/^[0-9a-f]{32}$/.test(params.get('room') || '')) await joinRoom(params.get('room'));
  if (params.has('play')) play();
})();
