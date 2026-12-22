import { describe, expect, it } from 'vitest';
import { TEMPLATES } from '../templates';
import { referatA1 } from '../templates/referat-a1';
import { formatValue, newProject, parseProject, progress, suggestedName } from './project';
import { findZone, rememberZone } from './regions';

const field = (id: string) => referatA1.fields.find((f) => f.id === id)!;

describe('formular', () => {
  it('folosește numai câmpuri definite și le folosește pe toate', () => {
    const used = new Set(
      [...referatA1.header, ...referatA1.body.map((b) => b.parts), ...referatA1.closing]
        .flat()
        .flatMap((p) => (typeof p !== 'string' && 'field' in p ? [p.field] : []))
        .concat(referatA1.body.flatMap((b) => (b.repeat ? [b.repeat] : []))),
    );
    expect([...used].sort()).toEqual(referatA1.fields.map((f) => f.id).sort());
  });

  it('are id-uri unice și secțiuni existente', () => {
    expect(new Set(referatA1.fields.map((f) => f.id)).size).toBe(referatA1.fields.length);
    const sections = referatA1.sections.map((s) => s.id);
    for (const f of referatA1.fields) expect(sections).toContain(f.section);
  });
});

describe('valori', () => {
  it('formatează data și listele', () => {
    expect(formatValue(field('data_referat'), '2026-11-17')).toBe('17.11.2026');
    expect(formatValue(field('parte_desenata'), ['A', 'B'])).toBe('A; B');
    expect(formatValue(field('fundatii'), [])).toBe('');
  });

  it('numără doar câmpurile obligatorii', () => {
    const p = progress(referatA1.fields, newProject(referatA1).values);
    expect(p.missing.map((f) => f.id)).not.toContain('conditii');
    expect(p.done + p.missing.length).toBe(p.total);
  });

  it('păstrează condițiile ca rânduri și le citește pe cele vechi', () => {
    const load = (conditii: unknown) => parseProject(JSON.stringify({ format: 1, templateId: 'referat-a1', values: { conditii } }), TEMPLATES).values.conditii;
    expect(load('veche')).toEqual(['veche']);
    expect(load('')).toEqual([]);
    expect(load(['a', 'b'])).toEqual(['a', 'b']);
  });

  it('propune un nume de fișier fără caractere interzise', () => {
    expect(suggestedName({ nr_referat: '615', investitor: 'A/B "C".', sat: 'X' })).toBe('615 - A_B _C_. - X');
    expect(suggestedName({})).toBe('referat');
  });

  it('citește proiectul salvat și ignoră valorile de tip greșit', () => {
    const text = JSON.stringify({ format: 1, templateId: 'referat-a1', values: { sat: 'X', parte_scrisa: 'nu', x: '1' } });
    expect(parseProject(text, TEMPLATES).values).toEqual({ sat: 'X' });
    expect(() => parseProject('{', TEMPLATES)).toThrow();
    expect(() => parseProject('{}', TEMPLATES)).toThrow();
  });
});

describe('zone', () => {
  const values = { judet: 'Maramureș', uat: 'Satulung', sat: 'Pribilești', ag: '0,10g', sk: '1,5' };

  it('reține și regăsește localitatea indiferent de diacritice', () => {
    const zones = rememberZone([], values);
    expect(findZone(zones, { judet: 'maramures', uat: 'SATULUNG', sat: 'pribilesti' })?.sk).toBe('1,5');
    expect(findZone(zones, { ...values, sat: 'Alt sat' })).toBeUndefined();
    expect(rememberZone(zones, { ...values, sk: '2,0' })).toHaveLength(1);
  });
});
