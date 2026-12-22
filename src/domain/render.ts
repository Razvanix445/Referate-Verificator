/** Documentul „așa cum se tipărește”: aceeași sursă pentru PDF și pentru Word. */
import { figureRows, formatValue } from './project';
import type { Block, BlockStyle, Figure, Part, Settings, Template, Values } from './types';

export type Run = { text: string; sub?: boolean; sup?: boolean; bold?: boolean } | { overline: [string, string] } | { tab: true };

export interface Paragraph {
  style: BlockStyle;
  bold: boolean;
  italic: boolean;
  /** Numărul secțiunii, doar la stilul `number`. */
  number?: number;
  runs: Run[];
  /** Doar la stilul `figures`. */
  rows?: Figure[][];
}

export interface PrintedDocument {
  header: Run[][];
  body: Paragraph[];
  closing: Run[][];
}

export function printDocument(template: Template, values: Values, settings: Settings): PrintedDocument {
  const runs = (parts: Part[]): Run[] =>
    parts.flatMap((part): Run[] => {
      if (typeof part === 'string') return [{ text: part }];
      if ('sub' in part) return [{ text: part.sub, sub: true }];
      if ('sup' in part) return [{ text: part.sup, sup: true }];
      if ('strong' in part) return [{ text: part.strong, bold: true }];
      if ('setting' in part) return [{ text: settings[part.setting] }];
      if ('tab' in part) return [{ tab: true }];
      if ('overline' in part) return [{ overline: part.overline }];
      const field = template.fields.find((f) => f.id === part.field)!;
      const text = formatValue(field, values[field.id]);
      if (!text && field.optional) return [];
      const before = typeof part.before === 'function' ? part.before(values) : (part.before ?? '');
      return [{ text: before + (text || '..........') }];
    });

  let number = 0;
  const paragraph = (block: Block, content: Run[]): Paragraph => ({
    style: block.style,
    bold: !!block.bold,
    italic: !!block.italic,
    number: block.style === 'number' ? ++number : undefined,
    runs: content,
  });

  const body = template.body.flatMap((block): Paragraph[] => {
    if (block.figures) {
      const figures = (values[block.figures] as Figure[] | undefined) ?? [];
      return figures.length ? [{ ...paragraph(block, []), rows: figureRows(figures) }] : [];
    }
    if (!block.repeat) return [paragraph(block, runs(block.parts))];
    const lines = (values[block.repeat] as string[] | undefined) ?? [];
    return lines.filter((line) => line.trim()).map((line) => paragraph(block, [{ text: line }]));
  });

  return { header: template.header.map(runs), body, closing: template.closing.map(runs) };
}
