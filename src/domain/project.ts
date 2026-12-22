import type { Figure, FieldDef, Project, Template, Value, Values } from './types';

/** Data de azi după ceasul calculatorului, în formatul câmpurilor de tip dată. */
export function today(now = new Date()): string {
  const two = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

/**
 * Următorul număr, din registrul comun tuturor formularelor: după cel mai mare dintre referatele păstrate și ultimul exportat
 * (ca un referat șters să nu-și elibereze numărul), dar nu mai mic decât primul.
 */
export function nextNumber(template: Template, saved: Project[], lastExported = 0): number {
  const { field, start } = template.numbering!;
  const used = saved
    .map((p) => parseInt(String(p.values[field] ?? ''), 10))
    .filter((n) => Number.isSafeInteger(n));
  return Math.max(start - 1, lastExported, ...used) + 1;
}

export function newProject(template: Template, number?: number): Project {
  const values: Values = {};
  for (const f of template.fields) {
    if (f.initial === undefined) continue;
    const initial = f.type === 'date' && f.initial === 'today' ? today() : f.initial;
    const list = f.type === 'multi' || f.type === 'lines';
    values[f.id] = list ? [initial].flat() : (initial as string);
  }
  if (number !== undefined && template.numbering) values[template.numbering.field] = String(number);
  return { format: 1, templateId: template.id, values };
}

export function isEmpty(value: Value | undefined): boolean {
  if (value === undefined) return true;
  return Array.isArray(value) ? value.length === 0 : value.trim() === '';
}

export function formatValue(field: FieldDef, value: Value | undefined): string {
  if (isEmpty(value)) return '';
  if (field.type === 'images') return value!.length === 1 ? '1 imagine' : `${value!.length} imagini`;
  if (Array.isArray(value)) return value.join(field.join ?? ', ');
  const text = value!.trim();
  if (field.type === 'date') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
    return m ? `${m[3]}.${m[2]}.${m[1]}` : text;
  }
  return text;
}

export interface Progress {
  done: number;
  total: number;
  missing: FieldDef[];
}

export function progress(fields: FieldDef[], values: Values): Progress {
  const required = fields.filter((f) => !f.optional);
  const missing = required.filter((f) => isEmpty(values[f.id]));
  return { done: required.length - missing.length, total: required.length, missing };
}

export function suggestedName(values: Values): string {
  const part = (id: string) => (typeof values[id] === 'string' ? (values[id] as string).trim() : '');
  const name = [part('nr_referat'), part('investitor').slice(0, 40), part('sat') || part('uat')]
    .filter(Boolean)
    .join(' - ');
  return (name || 'referat').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/[. ]+$/, '');
}

function isFigure(x: unknown): x is Figure {
  const f = x as Figure;
  return !!f && typeof f.file === 'string' && /^[0-9a-f-]{36}\.(png|jpg)$/.test(f.file) && f.w > 0 && f.h > 0 && typeof f.caption === 'string';
}

/** Rândurile galeriei: o imagine pe rând, sau două consecutive de jumătate de lățime. */
export function figureRows(figures: Figure[]): Figure[][] {
  const rows: Figure[][] = [];
  for (const figure of figures) {
    const last = rows.at(-1);
    if (figure.half && last?.length === 1 && last[0].half) last.push(figure);
    else rows.push([figure]);
  }
  return rows;
}

/** Citește un proiect salvat; aruncă o eroare cu mesaj pentru utilizator. */
export function parseProject(text: string, templates: Template[]): Project {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Fișierul nu este un proiect valid (conținut deteriorat).');
  }
  const p = data as Partial<Project> | null;
  if (!p || p.format !== 1 || typeof p.values !== 'object' || !p.values) {
    throw new Error('Fișierul nu este un proiect Referate Verificator.');
  }
  const template = templates.find((t) => t.id === p.templateId);
  if (!template) throw new Error('Proiectul folosește un formular necunoscut.');
  const saved: Record<string, unknown> = template.upgrade?.(p.values) ?? p.values;
  const values: Values = {};
  for (const f of template.fields) {
    const v = saved[f.id];
    if (f.type === 'multi' || f.type === 'lines') {
      if (Array.isArray(v)) values[f.id] = v.filter((x): x is string => typeof x === 'string');
      // proiectele mai vechi țineau condițiile într-un singur text
      else if (f.type === 'lines' && typeof v === 'string') values[f.id] = v.trim() ? [v] : [];
    } else if (f.type === 'images') {
      if (Array.isArray(v)) values[f.id] = (v as unknown[]).filter(isFigure);
    } else if (typeof v === 'string') {
      values[f.id] = v;
    }
  }
  return { format: 1, templateId: template.id, values };
}
