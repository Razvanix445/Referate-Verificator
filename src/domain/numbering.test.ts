import { describe, expect, it } from 'vitest';
import { referatA1 } from '../templates/referat-a1';
import { referatA1Calcul } from '../templates/referat-a1-calcul';
import { figureRows, newProject, nextNumber, parseProject, today } from './project';

const numbered = (n: string) => ({ ...newProject(referatA1), values: { nr_referat: n } });

describe('numerotare și dată', () => {
  it('pornește de la 635 și continuă după cel mai mare număr', () => {
    expect(nextNumber(referatA1, [])).toBe(635);
    expect(nextNumber(referatA1, [numbered('615'), numbered('')])).toBe(635);
    expect(nextNumber(referatA1, [numbered('640'), numbered('636')])).toBe(641);
  });
  it('numără la comun toate formularele', () => {
    expect(nextNumber(referatA1Calcul, [numbered('640')])).toBe(641);
    expect(nextNumber(referatA1, [newProject(referatA1Calcul, 700)])).toBe(701);
  });
  it('nu refolosește numărul unui referat exportat și apoi șters', () => {
    expect(nextNumber(referatA1, [numbered('636')], 650)).toBe(651);
  });
  it('completează numărul și data de azi la un referat nou', () => {
    const { values } = newProject(referatA1, 635);
    expect(values.nr_referat).toBe('635');
    expect(values.data_referat).toBe(today());
    expect(today(new Date(2027, 0, 5, 0, 30))).toBe('2027-01-05');
  });
});

describe('imagini', () => {
  const figure = (half?: boolean) => ({ file: `${crypto.randomUUID()}.png`, w: 100, h: 50, caption: '', half });
  it('pune alăturat doar două imagini consecutive de jumătate de lățime', () => {
    expect(figureRows([figure(), figure(true), figure(true), figure(true), figure()]).map((r) => r.length)).toEqual([1, 2, 1, 1]);
  });
  it('păstrează la deschidere doar imaginile valide', () => {
    const good = figure();
    const project = { ...newProject(referatA1Calcul), values: { figuri: [good, { ...good, file: '../x.png' }] } };
    expect(parseProject(JSON.stringify(project), [referatA1Calcul]).values.figuri).toEqual([good]);
  });
});

describe('referate salvate de versiuni mai vechi', () => {
  it('păstrează descrierea construcției ca rânduri', () => {
    const old = { format: 1, templateId: 'referat-a1', values: { tip_constructie: 'propusă', regim: 'parter', suprafata: '143', fundatii: ['continue beton armat'], suprastructura: ['zidărie confinată', 'șarpantă lemn'] } };
    const { values } = parseProject(JSON.stringify(old), [referatA1]);
    expect(values.constructii).toEqual(['Construcție propusă cu regim de înălțime parter, suprafață desfășurată de 143mp;']);
    expect(values.constr_tip).toBe('noi');
    expect(values.sisteme).toEqual(['Fundații continue beton armat, suprastructură: zidărie confinată, șarpantă lemn.']);
  });
  it('nu inventează rânduri când nu era nimic completat', () => {
    const empty = { format: 1, templateId: 'referat-a1', values: { tip_constructie: 'propusă' } };
    expect(parseProject(JSON.stringify(empty), [referatA1]).values.constructii).toBeUndefined();
  });
});
