import { writeFileSync, mkdirSync } from 'node:fs';
import { Packer } from 'docx';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { newProject } from '../domain/project';
import { referatA1 } from '../templates/referat-a1';
import { buildDocx } from './docx';

const settings = { verificator: 'Ion <Test> & Co', atestat: 'A', firma: 'F', contact: 'C' };

describe('export Word', () => {
  it('conține valorile, condițiile ca rânduri, antetul și numerotarea paginilor', async () => {
    const values = { ...newProject(referatA1).values, investitor: 'Popescu Ana', conditii: ['Prima', '  ', 'A doua'], uat: 'Cluj-Napoca', uat_tip: 'oraș' };
    const buffer = await Packer.toBuffer(buildDocx(referatA1, values, settings));
    mkdirSync('smoke-out', { recursive: true });
    writeFileSync('smoke-out/test.docx', buffer);
    const zip = await JSZip.loadAsync(buffer);
    const read = (name: string) => zip.file(name)!.async('string');
    const text = (xml: string) => [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join('');
    const body = text(await read('word/document.xml'));
    expect(body).toContain('Investitor: Popescu Ana;');
    expect(body).toContain('PrimaA doua');
    expect(body).toContain('oraș Cluj-Napoca;'); // fără sat și fără număr
    expect(body).toContain('..........');
    expect(await read('word/document.xml')).toMatch(/<m:oMath><m:bar>.*<m:t>conv<\/m:t>/);
    const names = Object.keys(zip.files);
    const header = await read(names.find((n) => /word\/header\d*\.xml/.test(n))!);
    expect(text(header)).toContain('Ion &lt;Test&gt; &amp; Co');
    expect(await read(names.find((n) => /word\/footer\d*\.xml/.test(n))!)).toContain('NUMPAGES');
  });
});
