import { AlignmentType, Document, Footer, Header, ImportedXmlComponent, LevelFormat, Packer, PageNumber, Paragraph, Tab, TabStopType, TextRun } from 'docx';
import { printDocument, type Run } from '../domain/render';
import type { Settings, Template, Values } from '../domain/types';

// Măsurile din șablonul original, în twips (1 mm ≈ 56,7).
const PAGE = { width: 11906, height: 16838 };
const MARGIN = { top: 371, right: 566, bottom: 624, left: 1134, header: 284, footer: 145 };
const TEXT_WIDTH = PAGE.width - MARGIN.left - MARGIN.right;
const SIGNATURE_CENTER = 8400;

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
    return new TextRun({ text: run.text, bold, italics, subScript: run.sub, superScript: run.sup });
  });

const bullet = (reference: string, format: (typeof LevelFormat)[keyof typeof LevelFormat], text: string, left: number) => ({
  reference,
  levels: [{ level: 0, format, text, alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left, hanging: 360 } } } }],
});

export function buildDocx(template: Template, values: Values, settings: Settings): Document {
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

  const body = printed.body.map(
    (p) =>
      new Paragraph({
        alignment: p.style === 'title' ? AlignmentType.CENTER : AlignmentType.LEFT,
        numbering: p.style === 'number' || p.style === 'dash' || p.style === 'check' ? { reference: p.style, level: 0 } : undefined,
        children: textRuns(p.runs, p.bold, p.italic),
      }),
  );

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

export const docxBase64 = (template: Template, values: Values, settings: Settings) => Packer.toBase64String(buildDocx(template, values, settings));
