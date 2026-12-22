import type { FieldDef, Project, Template, Value, Values } from './types';

export function newProject(template: Template): Project {
  const values: Values = {};
  for (const f of template.fields) {
    if (f.initial !== undefined) values[f.id] = f.type === 'multi' ? [f.initial] : f.initial;
  }
  return { format: 1, templateId: template.id, values };
}

export function isEmpty(value: Value | undefined): boolean {
  if (value === undefined) return true;
  return Array.isArray(value) ? value.length === 0 : value.trim() === '';
}

export function formatValue(field: FieldDef, value: Value | undefined): string {
  if (isEmpty(value)) return '';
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
  const values: Values = {};
  for (const f of template.fields) {
    const v = p.values[f.id];
    if (f.type === 'multi' || f.type === 'lines') {
      if (Array.isArray(v)) values[f.id] = v.filter((x) => typeof x === 'string');
      // proiectele mai vechi țineau condițiile într-un singur text
      else if (f.type === 'lines' && typeof v === 'string') values[f.id] = v.trim() ? [v] : [];
    } else if (typeof v === 'string') {
      values[f.id] = v;
    }
  }
  return { format: 1, templateId: template.id, values };
}
