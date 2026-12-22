import { AlignmentType, Document, Footer, Header, ImageRun, ImportedXmlComponent, LevelFormat, Packer, PageNumber, Paragraph, Tab, TabStopType, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import { printDocument, type Run } from '../domain/render';
import type { Figure, Settings, Template, Values } from '../domain/types';

// Măsurile din șablonul original, în twips (1 mm ≈ 56,7).
const PAGE = { width: 11906, height: 16838 };
const MARGIN = { top: 371, right: 566, bottom: 624, left: 1134, header: 284, footer: 145 };
const TEXT_WIDTH = PAGE.width - MARGIN.left - MARGIN.right;
const SIGNATURE_CENTER = 8400;
// imaginile se dau în pixeli de ecran (15 twips unul)
const IMAGE_WIDTH = Math.floor(TEXT_WIDTH / 15);
const IMAGE_MAX_HEIGHT = Math.floor((215 / 25.4) * 96);

/** Conținutul imaginilor, în base64, după numele fișierului. */
export type Images = Record<string, string>;

function figureParagraphs(figure: Figure, images: Images, width: number): Paragraph[] {
  const scale = Math.min(width / figure.w, IMAGE_MAX_HEIGHT / figure.h);
  const image = new ImageRun({
    type: figure.file.endsWith('.jpg') ? 'jpg' : 'png',
    data: Uint8Array.from(atob(images[figure.file]), (c) => c.charCodeAt(0)),
    transformation: { width: Math.round(figure.w * scale), height: Math.round(figure.h * scale) },
  });
  const caption = figure.caption.trim() ? [new Paragraph({ keepNext: true, children: [new TextRun(figure.caption.trim())] })] : [];
  return [...caption, new Paragraph({ children: [image] })];
}

/** O imagine pe toată lățimea, sau două alăturate într-un tabel fără chenar. */
function figureRow(row: Figure[], images: Images): (Paragraph | Table)[] {
  if (!row[0].half) return figureParagraphs(row[0], images, IMAGE_WIDTH);
  const none = { style: 'none' as const, size: 0, color: 'FFFFFF' };
  const half = Math.floor(TEXT_WIDTH / 2);
  const cell = (figure?: Figure) =>
    new TableCell({
      width: { size: half, type: WidthType.DXA },
      margins: { left: 0, right: 90 },
      children: figure ? figureParagraphs(figure, images, Math.floor(half / 15) - 8) : [new Paragraph({})],
    });
  return [
    new Table({
      width: { size: half * 2, type: WidthType.DXA },
      columnWidths: [half, half],
      borders: { top: none, bottom: none, left: none, right: none, insideHorizontal: none, insideVertical: none },
      rows: [new TableRow({ cantSplit: true, children: [cell(row[0]), cell(row[1])] })],
    }),
    // fără el, Word lipește tabelele vecine într-unul singur
    new Paragraph({ spacing: { line: 120 } }),
  ];
}

/** Ecuația Word cu linie deasupra (p̄conv), la fel ca în șablonul original; biblioteca docx nu o are. */
function overline([base, index]: [string, string]) {
  const part = (text: string) =>
    `<m:r><w:rPr><w:rFonts w:ascii="Cambria Math" w:hAnsi="Cambria Math"/><w:sz w:val="24"/></w:rPr><m:t>${text}</m:t></m:r>`;
  const xml = `<m:oMath><m:bar><m:barPr><m:pos m:val="top"/></m:barPr><m:e><m:sSub><m:e>${part(base)}</m:e><m:sub>${part(index)}</m:sub></m:sSub></m:e></m:bar></m:oMath>`;
  // fromXmlString întoarce un nod-rădăcină fără nume; elementul e primul lui copil
  return (ImportedXmlComponent.fromXmlString(xml) as unknown as { root: TextRun[] }).root[0];
}

const textRuns = (runs: Run[], bold = false, italics = false) =>
  runs.map((run) => {
    if ('tab' in run) return new TextRun({ children: [new Tab()], bold, italics });
    if ('overline' in run) return overline(run.overline);
    return new TextRun({ text: run.text, bold: bold || run.bold, italics, subScript: run.sub, superScript: run.sup });
  });

const bullet = (reference: string, format: (typeof LevelFormat)[keyof typeof LevelFormat], text: string, left: number) => ({
  reference,
  levels: [{ level: 0, format, text, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left, hanging: 360 } } } }],
});

export function buildDocx(template: Template, values: Values, settings: Settings, images: Images = {}): Document {
  const printed = printDocument(template, values, settings);
  const empty = () => new Paragraph({});

  const header = new Header({
    children: [
      ...printed.header.map((runs) => new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: TEXT_WIDTH }], children: textRuns(runs) })),
      empty(),
      empty(),
    ],
  });

  const footer = new Footer({
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ size: 18, children: ['Pagina ', PageNumber.CURRENT, ' din ', PageNumber.TOTAL_PAGES] })],
      }),
    ],
  });

  const body = printed.body.flatMap((p): (Paragraph | Table)[] => {
    if (p.rows) return p.rows.flatMap((row) => figureRow(row, images));
    const listed = p.style === 'number' || p.style === 'dash' || p.style === 'check' || p.style === 'sub';
    return [
      new Paragraph({
        alignment: p.style === 'title' ? AlignmentType.CENTER : AlignmentType.LEFT,
        numbering: listed ? { reference: p.style, level: 0 } : undefined,
        indent: p.style === 'indent' ? { left: 720 } : undefined,
        children: textRuns(p.runs, p.bold, p.italic),
      }),
    ];
  });

  // Semnături: prima coloană la stânga, a doua centrată în dreapta; rândurile rămân împreună.
  const closing = printed.closing.map((runs, i) => {
    const split = runs.findIndex((r) => 'tab' in r);
    const columns: Run[] = split < 0 ? runs : [...runs.slice(0, split), { tab: true }, ...runs.slice(split + 1)];
    return new Paragraph({
      tabStops: [{ type: TabStopType.CENTER, position: SIGNATURE_CENTER }],
      keepNext: i < printed.closing.length - 1,
      keepLines: true,
      children: textRuns(columns),
    });
  });

  return new Document({
    styles: { default: { document: { run: { font: 'Calibri', size: 24 }, paragraph: { spacing: { after: 0 } } } } },
    numbering: {
      config: [
        bullet('number', LevelFormat.DECIMAL, '%1.', 720),
        bullet('dash', LevelFormat.BULLET, '-', 1080),
        bullet('check', LevelFormat.BULLET, '✓', 1494),
        bullet('sub', LevelFormat.BULLET, 'o', 1872),
      ],
    },
    sections: [
      {
        properties: { page: { size: PAGE, margin: MARGIN } },
        headers: { default: header },
        footers: { default: footer },
        children: [...body, empty(), empty(), empty(), empty(), ...closing],
      },
    ],
  });
}

export const docxBase64 = (template: Template, values: Values, settings: Settings, images: Images) => Packer.toBase64String(buildDocx(template, values, settings, images));
