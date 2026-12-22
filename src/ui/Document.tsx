import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { formatValue } from '../domain/project';
import { printDocument, type Run } from '../domain/render';
import type { Block, Figure, FieldDef, Part, Settings, Template, Value, Values } from '../domain/types';

import { Gallery, imageUrl } from './Gallery';

export interface EditHandlers {
  active: string | null;
  onFocus(id: string): void;
  onChange(id: string, value: Value): void;
  onPick(id: string, anchor: HTMLElement): void;
}

interface DocumentProps {
  template: Template;
  values: Values;
  settings: Settings;
  /** Lipsește pentru varianta de tipărit. */
  edit?: EditHandlers;
}

type Props = DocumentProps & { edit: EditHandlers };

function Overline({ symbol: [base, index] }: { symbol: [string, string] }) {
  return (
    <span className="overline">
      {base}
      <sub>{index}</sub>
    </span>
  );
}

/** Câmp de text editabil direct în pagină; textul curge ca restul paragrafului. */
function TextSlot({ field, value, edit, autoFocus }: { field: FieldDef; value: string; edit: EditHandlers; autoFocus?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    if (el.textContent !== value) el.textContent = value;
  }, [value]);
  // un câmp opțional apare abia când e cerut: primește cursorul imediat
  useLayoutEffect(() => {
    if (autoFocus ?? (field.optional && edit.active === field.id)) ref.current!.focus();
  }, []);
  return (
    <span
      ref={ref}
      className={slotClass(field, value, edit)}
      data-field={field.id}
      data-hint={field.hint}
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      role="textbox"
      aria-label={field.label}
      onFocus={() => edit.onFocus(field.id)}
      onInput={(e) => edit.onChange(field.id, (e.currentTarget.textContent ?? '').replace(/[\r\n]+/g, ' '))}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
    />
  );
}

function slotClass(field: FieldDef, value: string, edit: EditHandlers) {
  return ['slot', value === '' && 'empty', field.optional && 'optional', field.map && 'from-map', edit.active === field.id && 'active']
    .filter(Boolean)
    .join(' ');
}

function PickSlot({ field, text, edit }: { field: FieldDef; text: string; edit: EditHandlers }) {
  return (
    <span
      className={`${slotClass(field, text, edit)} pick`}
      data-field={field.id}
      tabIndex={0}
      role="button"
      aria-label={field.label}
      onFocus={() => edit.onFocus(field.id)}
      onClick={(e) => edit.onPick(field.id, e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          edit.onPick(field.id, e.currentTarget);
        }
      }}
    >
      {text || field.hint}
    </span>
  );
}

function Parts({ parts, template, values, settings, edit }: Props & { parts: Part[] }) {
  return parts.map((part, i) => {
    if (typeof part === 'string') return <span key={i}>{part}</span>;
    if ('sub' in part) return <sub key={i}>{part.sub}</sub>;
    if ('sup' in part) return <sup key={i}>{part.sup}</sup>;
    if ('strong' in part) return <strong key={i}>{part.strong}</strong>;
    if ('overline' in part) return <Overline key={i} symbol={part.overline} />;
    if ('setting' in part) return <span key={i}>{settings[part.setting]}</span>;
    if ('tab' in part) return <span key={i} className="tab" />;
    const field = template.fields.find((f) => f.id === part.field)!;
    const text = formatValue(field, values[field.id]);
    const textual = field.type === 'text' || field.type === 'multiline' || field.type === 'number';
    const before = typeof part.before === 'function' ? part.before(values) : part.before;
    if (part.add && !text && edit.active !== field.id) {
      return (
        <button key={i} type="button" className="add" data-field={field.id} onClick={() => edit.onFocus(field.id)}>
          + {part.add(values)}
        </button>
      );
    }
    return (
      <span key={i}>
        {before}
        {textual ? (
          <TextSlot field={field} value={(values[field.id] as string | undefined) ?? ''} edit={edit} />
        ) : (
          <PickSlot field={field} text={text} edit={edit} />
        )}
      </span>
    );
  });
}

/** Rândurile adăugate de utilizator, fiecare ca paragraf separat. */
function Lines({ block, template, values, edit }: Props & { block: Block }) {
  // rândul abia adăugat primește cursorul
  const added = useRef(false);
  const field = template.fields.find((f) => f.id === block.repeat)!;
  const lines = (values[field.id] as string[] | undefined) ?? [];
  const set = (next: string[]) => edit.onChange(field.id, next);
  return (
    <>
      {lines.map((line, i) => (
        <p key={i} className={blockClass(block)}>
          <TextSlot
            field={{ ...field, optional: false }}
            value={line}
            autoFocus={added.current && i === lines.length - 1}
            edit={{ ...edit, onChange: (_id, text) => set(lines.map((l, j) => (j === i ? (text as string) : l))) }}
          />
          <button type="button" className="remove" aria-label="Șterge rândul" onClick={() => set(lines.filter((_, j) => j !== i))}>
            ×
          </button>
        </p>
      ))}
      <p className={`add-line ${block.style}`}>
        <button type="button" className="add" data-field={field.id} onClick={() => {
          added.current = true;
          set([...lines, '']);
        }}>
          + {field.addLabel ?? 'adaugă rând'}
        </button>
      </p>
    </>
  );
}

function blockClass(block: { style: string; bold?: boolean; italic?: boolean }) {
  return ['block', block.style, block.bold && 'bold', block.italic && 'italic'].filter(Boolean).join(' ');
}

/** Cadrul paginii; thead se repetă pe fiecare pagină tipărită, ca antetul din Word. */
function Sheet({ header, closing, children }: { header: ReactNode; closing: ReactNode; children: ReactNode }) {
  return (
    <table className="doc">
      <thead>
        <tr>
          <td>
            <header className="doc-header">{header}</header>
          </td>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            {children}
            <div className="closing">{closing}</div>
          </td>
        </tr>
      </tbody>
    </table>
  );
}

function EditableDocument(props: Props) {
  const { template } = props;
  let number = 0;
  return (
    <Sheet
      header={template.header.map((parts, i) => (
        <div key={i} className="line">
          <Parts {...props} parts={parts} />
        </div>
      ))}
      closing={template.closing.map((parts, i) => (
        <div key={i} className="line">
          <Parts {...props} parts={parts} />
        </div>
      ))}
    >
      {template.body.map((block) => {
              if (block.style === 'number') number += 1;
              if (block.figures) {
                const field = template.fields.find((f) => f.id === block.figures)!;
                const { edit } = props;
                return (
                  <Gallery
                    key={block.id}
                    field={field}
                    figures={(props.values[field.id] as Figure[] | undefined) ?? []}
                    onChange={(figures) => edit.onChange(field.id, figures)}
                    onFocus={() => edit.onFocus(field.id)}
                  />
                );
              }
              if (block.repeat) return <Lines key={block.id} {...props} block={block} />;
              return (
                <p key={block.id} className={blockClass(block)} data-marker={block.style === 'number' ? `${number}.` : undefined}>
                  <Parts {...props} parts={block.parts} />
                </p>
              );
            })}
    </Sheet>
  );
}

const printedRuns = (runs: Run[]) =>
  runs.map((run, i) => {
    if ('tab' in run) return <span key={i} className="tab" />;
    if ('overline' in run) return <Overline key={i} symbol={run.overline} />;
    if (run.sub) return <sub key={i}>{run.text}</sub>;
    if (run.sup) return <sup key={i}>{run.text}</sup>;
    if (run.bold) return <strong key={i}>{run.text}</strong>;
    return <span key={i}>{run.text}</span>;
  });

const lines = (rows: Run[][]) =>
  rows.map((runs, i) => (
    <div key={i} className="line">
      {printedRuns(runs)}
    </div>
  ));

function PrintableDocument({ template, values, settings }: DocumentProps) {
  const printed = printDocument(template, values, settings);
  return (
    <Sheet header={lines(printed.header)} closing={lines(printed.closing)}>
      {printed.body.map((p, i) =>
        p.rows ? (
          <div key={i} className="figures">
            {p.rows.map((row, j) => (
              <div key={j} className="figure-row">
                {row.map((figure, k) => (
                  <figure key={k} className={figure.half ? 'half' : ''}>
                    {figure.caption && <figcaption>{figure.caption}</figcaption>}
                    <img src={imageUrl(figure.file)} width={figure.w} height={figure.h} alt="" />
                  </figure>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <p key={i} className={blockClass(p)} data-marker={p.number ? `${p.number}.` : undefined}>
            {printedRuns(p.runs)}
          </p>
        ),
      )}
    </Sheet>
  );
}

export function Document(props: DocumentProps) {
  return props.edit ? <EditableDocument {...props} edit={props.edit} /> : <PrintableDocument {...props} />;
}
