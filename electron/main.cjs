const { app, BrowserWindow, Menu, dialog, ipcMain, protocol, shell } = require('electron');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const devUrl = process.env.VITE_DEV_URL;
const MAP_KINDS = ['ag', 'sk', 'qb'];
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };

const dataFile = (name) => path.join(app.getPath('userData'), name);

// imaginile din referate se afișează prin rvimg://i/<fișier>
protocol.registerSchemesAsPrivileged([{ scheme: 'rvimg', privileges: { standard: true, secure: true } }]);

function imageFile(name) {
  if (!/^[0-9a-f-]{36}\.(png|jpg)$/.test(name)) throw new Error('Nume de imagine invalid.');
  return dataFile(path.join('imagini', name));
}

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    // Păstrează fișierul stricat ca să nu fie suprascris cu date goale.
    fs.copyFileSync(file, `${file}.stricat-${Date.now()}`);
    return null;
  }
}

function readJsonSeed(file) {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

/** Scriere atomică: un fișier întrerupt la jumătate nu îl strică pe cel vechi. */
function writeText(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(`${file}.tmp`, text, 'utf8');
  fs.renameSync(`${file}.tmp`, file);
}

function referatFile(id) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw new Error('Identificator de referat invalid.');
  return dataFile(path.join('referate', `${id}.json`));
}

/** Imaginea aleasă de utilizator are prioritate față de cea livrată cu aplicația. */
function findMap(kind) {
  if (!MAP_KINDS.includes(kind)) return null;
  const places = [...Object.keys(MIME).map((ext) => [dataFile(path.join('maps', `${kind}.${ext}`)), ext]), [path.join(root, 'seed', 'maps', `${kind}.png`), 'png']];
  const found = places.find(([file]) => fs.existsSync(file));
  return found ? { file: found[0], ext: found[1] } : null;
}

function mapDataUrl(kind) {
  const found = findMap(kind);
  return found && `data:${MIME[found.ext]};base64,${fs.readFileSync(found.file).toString('base64')}`;
}

const defaultFolder = () => path.join(app.getPath('documents'), 'Referate Verificator');

/** Folderul ales în Setări (creat dacă lipsește) sau cel implicit. */
function reportsFolder() {
  // „Copiază ca și cale” din Windows pune ghilimele în jur
  const chosen = String(readJson(dataFile('store.json'))?.folder ?? '').trim().replace(/^"|"$/g, '');
  const folder = chosen || defaultFolder();
  const fail = () => new Error(`Folderul din Setări nu poate fi folosit: ${folder}`);
  if (!path.isAbsolute(folder)) throw fail();
  try {
    fs.mkdirSync(folder, { recursive: true });
  } catch {
    throw fail();
  }
  return folder;
}

function printPdf(contents) {
  const mm = (value) => value / 25.4;
  return contents.printToPDF({
    pageSize: 'A4',
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate:
      '<div style="width:100%;text-align:center;font:9pt Calibri,sans-serif">Pagina <span class="pageNumber"></span> din <span class="totalPages"></span></div>',
    margins: { top: mm(6.5), bottom: mm(11), left: mm(20), right: mm(10) },
  });
}

const windowOf = (event) => BrowserWindow.fromWebContents(event.sender);

function registerIpc() {
  protocol.handle('rvimg', (request) => {
    try {
      const name = new URL(request.url).pathname.slice(1);
      return new Response(fs.readFileSync(imageFile(name)), { headers: { 'content-type': name.endsWith('.png') ? MIME.png : MIME.jpg } });
    } catch {
      return new Response(null, { status: 404 });
    }
  });
  ipcMain.handle('image:add', (_e, base64, ext) => {
    const name = `${crypto.randomUUID()}.${ext === 'jpg' ? 'jpg' : 'png'}`;
    fs.mkdirSync(dataFile('imagini'), { recursive: true });
    fs.writeFileSync(imageFile(name), Buffer.from(base64, 'base64'));
    return name;
  });
  ipcMain.handle('image:read', (_e, name) => fs.readFileSync(imageFile(name)).toString('base64'));

  ipcMain.handle('store:load', () => readJson(dataFile('store.json')) ?? readJsonSeed(path.join(root, 'seed', 'store.local.json')));
  ipcMain.handle('store:save', (_e, store) => writeText(dataFile('store.json'), JSON.stringify(store, null, 2)));
  ipcMain.handle('referat:list', () => {
    const folder = dataFile('referate');
    if (!fs.existsSync(folder)) return [];
    return fs.readdirSync(folder).filter((name) => name.endsWith('.json')).map((name) => readJson(path.join(folder, name))).filter(Boolean);
  });
  ipcMain.handle('referat:save', (_e, referat) => {
    const file = referatFile(referat.id);
    // calea PDF-ului o știe doar procesul principal
    const { pdf, pdfAt } = readJson(file) ?? {};
    writeText(file, JSON.stringify({ ...referat, pdf, pdfAt }, null, 2));
  });
  // la coșul de reciclare, ca să poată fi recuperat
  ipcMain.handle('referat:delete', (_e, id) => shell.trashItem(referatFile(id)));

  ipcMain.handle('draft:take', () => {
    const file = dataFile('draft.json');
    const draft = readJson(file);
    if (draft) fs.renameSync(file, `${file}.mutat`);
    return draft;
  });

  ipcMain.handle('pdf:save', async (event, id, name) => {
    const record = readJson(referatFile(id));
    const folder = reportsFolder();
    let target = path.join(folder, `${path.basename(name)}.pdf`);
    // nu suprascrie PDF-ul altui referat cu același nume
    for (let n = 2; fs.existsSync(target) && target !== record?.pdf; n++) target = path.join(folder, `${path.basename(name)} (${n}).pdf`);
    fs.writeFileSync(target, await printPdf(event.sender));
    const at = Date.now();
    if (record) writeText(referatFile(id), JSON.stringify({ ...record, pdf: target, pdfAt: at }, null, 2));
    shell.showItemInFolder(target);
    return { path: target, at };
  });

  ipcMain.handle('pdf:save-as', async (event, name) => {
    const result = await dialog.showSaveDialog(windowOf(event), { filters: [{ name: 'PDF', extensions: ['pdf'] }], defaultPath: path.join(reportsFolder(), `${path.basename(name)}.pdf`) });
    if (result.canceled) return null;
    fs.writeFileSync(result.filePath, await printPdf(event.sender));
    shell.showItemInFolder(result.filePath);
    return result.filePath;
  });

  ipcMain.handle('docx:save', async (event, base64, name) => {
    const folder = reportsFolder();
    const result = await dialog.showSaveDialog(windowOf(event), { filters: [{ name: 'Document Word', extensions: ['docx'] }], defaultPath: path.join(folder, `${path.basename(name)}.docx`) });
    if (result.canceled) return null;
    try {
      fs.writeFileSync(result.filePath, Buffer.from(base64, 'base64'));
    } catch (error) {
      if (error.code === 'EBUSY' || error.code === 'EPERM') throw new Error('Fișierul e deschis în alt program. Închide-l și încearcă din nou.');
      throw error;
    }
    shell.showItemInFolder(result.filePath);
    return result.filePath;
  });

  ipcMain.handle('pdf:open', async (_e, id) => {
    const pdf = readJson(referatFile(id))?.pdf;
    if (!pdf || !pdf.endsWith('.pdf') || !fs.existsSync(pdf)) return false;
    return (await shell.openPath(pdf)) === '';
  });

  ipcMain.handle('folder:default', () => defaultFolder());
  ipcMain.handle('folder:pick', async (event, current) => {
    const { canceled, filePaths } = await dialog.showOpenDialog(windowOf(event), {
      defaultPath: current || defaultFolder(),
      properties: ['openDirectory', 'createDirectory'],
    });
    return canceled ? null : filePaths[0];
  });

  ipcMain.handle('dialog:confirm', async (event, message, action) => {
    const { response } = await dialog.showMessageBox(windowOf(event), { type: 'warning', message, buttons: [action, 'Anulează'], defaultId: 1, cancelId: 1, noLink: true });
    return response === 0;
  });

  ipcMain.handle('places:load', () => readJsonSeed(path.join(root, 'seed', 'maps', 'localitati.json')));
  ipcMain.handle('zones:load', () => readJsonSeed(path.join(root, 'seed', 'maps', 'zonare.json')));
  ipcMain.handle('map:get', (_e, kind) => mapDataUrl(kind));
  ipcMain.handle('map:pick', async (event, kind) => {
    if (!MAP_KINDS.includes(kind)) return null;
    const { canceled, filePaths } = await dialog.showOpenDialog(windowOf(event), {
      filters: [{ name: 'Imagine', extensions: Object.keys(MIME) }],
      properties: ['openFile'],
    });
    if (canceled) return null;
    const ext = path.extname(filePaths[0]).slice(1).toLowerCase();
    if (!MIME[ext]) return null;
    for (const old of Object.keys(MIME)) fs.rmSync(dataFile(path.join('maps', `${kind}.${old}`)), { force: true });
    fs.mkdirSync(dataFile('maps'), { recursive: true });
    fs.copyFileSync(filePaths[0], dataFile(path.join('maps', `${kind}.${ext}`)));
    return mapDataUrl(kind);
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1100,
    minHeight: 700,
    // fără backgroundColor: PDF-ul își vopsește marginile cu fundalul ferestrei
    show: false,
    icon: path.join(root, 'build', 'icon.ico'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), spellcheck: false },
  });
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  if (devUrl) win.loadURL(devUrl);
  else win.loadFile(path.join(root, 'dist', 'index.html'));
}

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => {
    const [win] = BrowserWindow.getAllWindows();
    if (win?.isMinimized()) win.restore();
    win?.focus();
  });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    registerIpc();
    createWindow();
  });
}
app.on('window-all-closed', () => app.quit());

module.exports = { printPdf };
