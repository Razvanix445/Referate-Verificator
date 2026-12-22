const { app, dialog, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const out = path.join(root, 'smoke-out');
const userData = path.join(out, 'userData');
const documents = path.join(out, 'documente');
fs.mkdirSync(userData, { recursive: true });
fs.mkdirSync(documents, { recursive: true });
app.setPath('userData', userData);
app.setPath('documents', documents);
// răspunde „da” la confirmări și nu deschide ferestre de Explorer
dialog.showMessageBox = async () => ({ response: 0 });
shell.showItemInFolder = () => {};
// „Salvează ca”: acceptă numele propus, în folderul de test
dialog.showSaveDialog = async (_win, options) => ({ canceled: false, filePath: path.join(documents, path.basename(options.defaultPath)) });

// exemplul local intră ca ciornă veche, ca să fie verificată și mutarea ei în listă
const example = path.join(root, 'seed', 'exemplu-615.local.referat');
const project = JSON.parse(fs.readFileSync(example, 'utf8'));
fs.writeFileSync(path.join(userData, 'draft.json'), JSON.stringify({ project }));
// fără zone reținute, ca rezultatul hărții să nu fie mascat
const seed = JSON.parse(fs.readFileSync(path.join(root, 'seed', 'store.local.json'), 'utf8'));
fs.writeFileSync(path.join(userData, 'store.json'), JSON.stringify({ ...seed, zones: [] }));

require('../electron/main.cjs');
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

app.on('browser-window-created', (_event, win) => {
  const page = win.webContents;
  const errors = [];
  page.on('console-message', (e) => e.level === 'error' && errors.push(e.message));
  const run = (code) => page.executeJavaScript(code);
  const shot = async (name) => {
    await wait(500);
    fs.writeFileSync(path.join(out, name), (await page.capturePage()).toPNG());
  };
  const check = (name, ok) => {
    console.log(`${ok ? 'OK  ' : 'FAIL'} ${name}`);
    if (!ok) process.exitCode = 1;
  };
  const slot = (id) => `document.querySelector('.screen [data-field="${id}"]')`;
  const button = (text, scope = '.screen') => `[...document.querySelectorAll('${scope} button')].find(b => b.textContent.trim().startsWith('${text}'))`;
  const click = async (code) => {
    await run(`${code}.click(); null`);
    await wait(400);
  };
  const type = async (id, text) => {
    await run(`${slot(id)}.focus(); document.execCommand('selectAll'); null`);
    await page.insertText(text);
    await wait(300);
  };
  const saved = () => {
    const folder = path.join(userData, 'referate');
    return fs.existsSync(folder) ? fs.readdirSync(folder).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(fs.readFileSync(path.join(folder, n), 'utf8'))) : [];
  };
  const pdfs = () => {
    const folder = path.join(documents, 'Referate Verificator');
    return fs.existsSync(folder) ? fs.readdirSync(folder) : [];
  };

  page.once('did-finish-load', async () => {
    try {
      win.focus();
      page.focus();
      // evenimentele de focus nu pornesc într-o fereastră din fundal
      page.debugger.attach();
      await page.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
      await wait(1200);
      check('meniul arată formularul', await run(`Boolean(document.querySelector('.card[data-template="referat-a1"]'))`));
      check('ciorna veche a ajuns în listă', saved().length === 1);
      await shot('1-meniu.png');

      await click(button('Editează'));
      await click(button('+ adaugă condiție'));
      await page.insertText('Prima condiție');
      await wait(200);
      await click(button('+ adaugă condiție'));
      await page.insertText('A doua condiție');
      await wait(300);
      await click(button('+ adaugă condiție'));
      await click(`[...document.querySelectorAll('.screen .remove')].at(-1)`);
      check('două condiții păstrate', JSON.stringify(saved()[0].values.conditii) === JSON.stringify(['Prima condiție', 'A doua condiție']));
      await click(button('Salvează PDF'.concat(' Ctrl S')));
      await wait(1500);
      check('PDF în Documente', pdfs().length === 1 && Boolean(saved()[0].pdf));
      await shot('2-editor.png');

      await click(button('Salvează Word'));
      await wait(1200);
      check('Word salvat', fs.readdirSync(documents).some((n) => n.endsWith('.docx') && fs.statSync(path.join(documents, n)).size > 5000));
      await click(button('Salvează PDF ca'));
      await wait(1500);
      check('PDF „salvează ca”', fs.readdirSync(documents).some((n) => n.endsWith('.pdf')));

      // text mult: PDF pe două pagini, cu antet repetat
      const first = saved()[0];
      for (let i = 0; i < 25; i++) {
        await click(button('+ adaugă condiție'));
        await page.insertText(`Condiția de probă ${i + 1}: se vor respecta detaliile din planșele de rezistență.`);
      }
      await click(button('Salvează PDF Ctrl S'));
      await wait(2000);
      fs.copyFileSync(saved().find((r) => r.id === first.id).pdf, path.join(out, 'doua-pagini.pdf'));

      await click(button('☀'));
      await shot('3-light.png');
      await click(button('Referat nou'));
      check('formular neatins nu se salvează', saved().length === 1);
      const now = new Date();
      const date = [now.getDate(), now.getMonth() + 1].map((n) => String(n).padStart(2, '0')).join('.') + '.' + now.getFullYear();
      const printed = () => run(`document.querySelector('.print-root').textContent`);
      check('primul număr nou este 635', (await run(`${slot('nr_referat')}.textContent`)) === '635');
      check('data de azi', (await printed()).includes(date));
      check('p̄conv în document', await run(`document.querySelector('.print-root .overline')?.textContent === 'pconv'`));
      await click(slot('faza'));
      check('fazele noi', (await run(`[...document.querySelectorAll('.picker li button')].map(b => b.textContent.slice(1)).join('|')`)) === 'PAC|PAC + PTh|PTh|PTh + DE|DE');
      await click(button('Gata', '.picker'));
      // folder ales în Setări, lipit cu ghilimele ca din Explorer
      const chosen = path.join(out, 'folder ales');
      await click(button('Setări'));
      await run(`document.querySelector('.folder-row input').focus(); null`);
      await page.insertText(`"${chosen}"`);
      await click(button('Gata', '.dialog'));
      await click(`${slot('uat_tip')}`);
      await click(`[...document.querySelectorAll('.picker li button')].find(b => b.textContent.endsWith('oraș'))`);
      await type('uat', 'Cluj-Napoca');
      check('oraș fără sat: rămâne doar butonul', await run(`${slot('sat')}.tagName === 'BUTTON' && !document.querySelector('.print-root').textContent.includes(', sat')`));
      await click(slot('sat'));
      await page.insertText('str. Florilor');
      await wait(300);
      check('strada apare fără „sat”', await run(`document.querySelector('.print-root').textContent.includes('Cluj-Napoca, str. Florilor')`));
      await shot('4-oras.png');
      await click(button('Referatele mele'));
      check('lista are două referate', await run(`document.querySelectorAll('.list tbody tr').length === 2`));
      await shot('5-lista.png');
      await click(`document.querySelector('.list tbody tr button.primary')`);
      check('redeschidere pentru editare', await run(`${slot('uat')}.textContent === 'Cluj-Napoca'`));
      await click(button('Salvează PDF Ctrl S'));
      await wait(1500);
      check('PDF în folderul ales', fs.existsSync(chosen) && fs.readdirSync(chosen).some((n) => n.startsWith('635') && n.endsWith('.pdf')));
      fs.copyFileSync(path.join(chosen, fs.readdirSync(chosen)[0]), path.join(out, 'nou.pdf'));
      await click(button('Referat nou'));
      check('următorul număr este 636', (await run(`${slot('nr_referat')}.textContent`)) === '636');
      check('tema se păstrează', JSON.parse(fs.readFileSync(path.join(userData, 'store.json'), 'utf8')).theme === 'light');
      await click(button('Referatele mele'));
      const before = saved().length;
      await click(button('Șterge'));
      await wait(1500);
      check('ștergere în Coșul de reciclare', saved().length === before - 1);

      // formularul cu note de calcul și imagini
      await click(button('Formulare'));
      await click(`document.querySelector('.card[data-template="referat-a1-calcul"]')`);
      check('numărul continuă din formularul celălalt', (await run(`${slot('nr_referat')}.textContent`)) === '636');
      const addLine = async (label, text) => {
        await click(button(label));
        await page.insertText(text);
        await wait(200);
      };
      await addLine('+ adaugă construcție', 'Imobil P+2 - cu o suprafață desfășurată de 889mp, regim de înălțime parter+două niveluri;');
      await addLine('+ adaugă construcție', 'Spațiu recreere - cu o suprafață desfășurată de 240mp;');
      await addLine('+ adaugă sistem structural', 'Construcție propusă imobil P+2, cu suprastructura în cadre de beton armat;');
      // trei „capturi de ecran” desenate, trimise ca la Ctrl+V
      await run(`(async () => {
        const data = new DataTransfer();
        for (const [name, color, w, h] of [['a', '#2a6', 2400, 700], ['b', '#36c', 800, 700], ['c', '#c63', 800, 700]]) {
          const canvas = new OffscreenCanvas(w, h);
          const g = canvas.getContext('2d');
          g.fillStyle = color;
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#fff';
          g.font = '200px sans-serif';
          g.fillText(name, 100, 300);
          data.items.add(new File([await canvas.convertToBlob()], name + '.png', { type: 'image/png' }));
        }
        window.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data }));
      })()`);
      await wait(2000);
      const current = () => saved().find((r) => r.templateId === 'referat-a1-calcul');
      check('trei imagini lipite, cea mare micșorată', current().values.figuri.length === 3 && current().values.figuri[0].w === 2000);
      await click(`[...document.querySelectorAll('.screen .figure-tools button')].filter(b => b.textContent === 'Jumătate de lățime')[1]`);
      await click(`[...document.querySelectorAll('.screen .figure-tools button')].filter(b => b.textContent === 'Jumătate de lățime')[1]`);
      const text = await run(`document.querySelector('.print-root').textContent`);
      check('modificările din formularul cu note', ['Clasa de consecință', 'Natură teren', 'Piese scrise: ..........', 'Note de calcul:Materiale'].every((t) => text.includes(t)) && !/Categoria de importanță|AxisVM|C25/.test(text));
      check('note de calcul goale, doar cu placeholder', await run(`['materiale', 'metoda', 'incarcare_utila'].every(id => { const s = document.querySelector('.screen [data-field="' + id + '"]'); return s.textContent === '' && s.dataset.hint.startsWith('ex. ') && !document.querySelector('.print-root').textContent.includes(s.dataset.hint); })`));
      await run(`${slot('materiale')}.scrollIntoView({ block: 'start' }); null`);
      await shot('7-note.png');
      check('două imagini alăturate', await run(`document.querySelectorAll('.print-root .figure-row').length === 2`));
      await run(`document.querySelector('.screen .caption').focus(); null`);
      await page.insertText('Calcul modal:');
      await wait(300);
      await run(`document.querySelector('.screen .figures').scrollIntoView(); null`);
      await shot('6-imagini.png');
      await click(button('Salvează PDF Ctrl S'));
      await wait(2500);
      fs.copyFileSync(current().pdf, path.join(out, 'calcul.pdf'));
      await click(button('Salvează Word'));
      await wait(1500);
      const word = fs.readdirSync(documents).find((n) => n.startsWith('636') && n.endsWith('.docx'));
      check('Word cu imagini', Boolean(word));
      if (word) fs.copyFileSync(path.join(documents, word), path.join(out, 'calcul.docx'));
      check(`fără erori în consolă ${errors.join(' | ')}`, errors.length === 0);
    } catch (error) {
      check(String(error), false);
    }
    app.exit(process.exitCode ?? 0);
  });
});
