import { useCallback, useEffect, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import type { Referat, Store } from '../api';
import type { ZoneData } from '../domain/geo';
import { deriveZones, PLACE_FIELDS, syncZones, type Place, type ZoneSources } from '../domain/places';
import { figureRows, isEmpty, progress, suggestedName } from '../domain/project';
import { rememberZone } from '../domain/regions';
import type { Figure, Template, Value } from '../domain/types';
import { docxBase64 } from '../export/docx';
import { TEMPLATES } from '../templates';
import { Document } from './Document';
import { Inspector } from './Inspector';
import { Outline } from './Outline';
import { Picker } from './Picker';

interface Props {
  nav: ReactNode;
  initial: Referat;
  store: Store;
  setStore: Dispatch<SetStateAction<Store>>;
  places: Place[];
  zoneData: ZoneData | null;
  keysEnabled: boolean;
  onNew(template: Template): void;
}

export function Editor({ nav, initial, store, setStore, places, zoneData, keysEnabled, onNew }: Props) {
  const template = TEMPLATES.find((t) => t.id === initial.templateId)!;
  const [referat, setReferat] = useState(initial);
  const [active, setActive] = useState<string | null>(null);
  const [picking, setPicking] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const [zoom, setZoom] = useState(1);
  const [message, setMessage] = useState('');
  const [coordinates, setCoordinates] = useState('');
  const sheet = useRef<HTMLDivElement>(null);

  const { values } = referat;
  const status = progress(template.fields, values);
  const fail = (error: unknown) => setMessage(`Eroare: ${error instanceof Error ? error.message : error}`);

  // Fiecare modificare se păstrează în „Referatele mele”; un formular neatins nu se salvează.
  useEffect(() => {
    if (referat !== initial) window.api.saveReferat(referat).catch(fail);
  }, [referat]);

  // Coordonatele țin de un anumit amplasament; la schimbarea lui se șterg.
  const place = `${values.judet}|${values.uat}|${values.sat}|${values.nr_amplasament}`;
  useEffect(() => setCoordinates(''), [place]);

  const sources = useRef<ZoneSources>({ places: [], zoneData: null, zones: [] });
  sources.current = { places, zoneData, zones: store.zones };

  const change = useCallback((id: string, value: Value) => {
    setReferat((r) => {
      let next = { ...r.values, [id]: value };
      if (PLACE_FIELDS.includes(id)) next = syncZones(r.values, next, sources.current);
      return { ...r, updatedAt: Date.now(), values: next };
    });
  }, []);

  const rememberSuggestions = () => {
    setStore((s) => {
      const suggestions = { ...s.suggestions };
      for (const f of template.fields) {
        const v = values[f.id];
        if (!f.remember || isEmpty(v) || typeof v !== 'string') continue;
        suggestions[f.id] = [v.trim(), ...(suggestions[f.id] ?? []).filter((x) => x !== v.trim())].slice(0, 12);
      }
      return { ...s, suggestions };
    });
  };

  /** După un export: numărul rămâne folosit și se rețin sugestiile. */
  const exported = () => {
    rememberSuggestions();
    const field = template.numbering?.field;
    const number = field ? parseInt(String(values[field] ?? ''), 10) : NaN;
    if (!Number.isSafeInteger(number)) return;
    setStore((s) => ({ ...s, lastNumber: Math.max(number, s.lastNumber ?? 0) }));
  };

  const confirmMissing = async () => {
    if (status.missing.length === 0) return true;
    const list = status.missing.map((f) => `• ${f.label}`).join('\n');
    return window.api.confirm(`Au rămas necompletate:\n${list}\n\nÎn PDF vor apărea ca puncte.`, 'Salvează totuși');
  };

  /** Imaginile trebuie încărcate înainte de tipărire, altfel lipsesc din PDF. */
  const imagesReady = () => Promise.all([...document.querySelectorAll<HTMLImageElement>('.print-root img')].map((img) => img.decode().catch(() => {
    throw new Error('O imagine din referat nu mai poate fi citită. Șterge-o și adaug-o din nou.');
  })));

  const wordImages = async () => {
    const figures = template.fields.filter((f) => f.type === 'images').flatMap((f) => figureRows((values[f.id] as Figure[] | undefined) ?? []).flat());
    return Object.fromEntries(await Promise.all(figures.map(async (f) => [f.file, await window.api.readImage(f.file)] as const)));
  };

  const save = async (choose: boolean) => {
    setPicking(null);
    if (!(await confirmMissing())) return;
    await window.api.saveReferat(referat);
    await imagesReady();
    if (choose) {
      const path = await window.api.savePdfAs(suggestedName(values));
      if (!path) return;
      setMessage(`PDF salvat: ${path}`);
    } else {
      const { path, at } = await window.api.savePdf(referat.id, suggestedName(values));
      setReferat((r) => ({ ...r, pdf: path, pdfAt: at }));
      setMessage(`PDF salvat: ${path}`);
    }
    exported();
  };

  const saveWord = async () => {
    setPicking(null);
    if (!(await confirmMissing())) return;
    await window.api.saveReferat(referat);
    const path = await window.api.saveDocx(await docxBase64(template, values, store.settings, await wordImages()), suggestedName(values));
    if (!path) return;
    setMessage(`Word salvat: ${path}`);
    exported();
  };

  const run = (action: () => Promise<void>) => () => void action().catch(fail);

  const shortcuts = useRef<(e: KeyboardEvent) => void>(() => {});
  shortcuts.current = (e) => {
    if (!e.ctrlKey || e.altKey || !keysEnabled) return;
    const action = { n: async () => onNew(template), s: () => save(e.shiftKey), e: () => save(true), w: saveWord }[e.key.toLowerCase()];
    if (!action) return;
    e.preventDefault();
    run(action)();
  };
  useEffect(() => {
    const listener = (e: KeyboardEvent) => shortcuts.current(e);
    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, []);

  const select = (id: string) => {
    setActive(id);
    const slot = sheet.current?.querySelector<HTMLElement>(`[data-field="${id}"]`);
    slot?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    slot?.focus({ preventScroll: true });
  };

  const derived = deriveZones(values, sources.current);
  const toChoose = (['ag', 'sk', 'qb'] as const).filter((k) => derived[k]?.others.length && isEmpty(values[k]));

  const pickingField = picking && template.fields.find((f) => f.id === picking.id);

  return (
    <>
      <div className="screen app">
        <header className="topbar">{nav}</header>
        <div className="toolbar">
          <span className="code">{template.code}</span>
          <strong>{template.name}</strong>
          <span className="spacer" />
          <button type="button" onClick={() => onNew(template)}>Referat nou <kbd>Ctrl N</kbd></button>
          <button type="button" onClick={run(() => save(true))}>Salvează PDF ca… <kbd>Ctrl E</kbd></button>
          <button type="button" onClick={run(saveWord)}>Salvează Word <kbd>Ctrl W</kbd></button>
          <button type="button" className="primary" onClick={run(() => save(false))}>Salvează PDF <kbd>Ctrl S</kbd></button>
        </div>

        <Outline template={template} values={values} active={active} onSelect={select} />

        <main className="workspace" onScroll={() => setPicking(null)}>
          <div className="sheet" ref={sheet} style={{ zoom }}>
            <Document
              template={template}
              values={values}
              settings={store.settings}
              edit={{
                active,
                onFocus: setActive,
                onChange: change,
                onPick: (id, anchor) => {
                  setActive(id);
                  setPicking({ id, anchor });
                },
              }}
            />
          </div>
        </main>

        <Inspector
          field={template.fields.find((f) => f.id === active)}
          values={values}
          store={store}
          onChange={change}
          places={places}
          zoneData={zoneData}
          coordinates={coordinates}
          onCoordinates={setCoordinates}
          onRememberZone={() => {
            setStore((s) => ({ ...s, zones: rememberZone(s.zones, values) }));
            setMessage('Valorile au fost reținute pentru localitate.');
          }}
        />

        <footer className="statusbar">
          <span className="meter"><span style={{ width: `${(status.done / status.total) * 100}%` }} /></span>
          <span>{status.done}/{status.total} câmpuri</span>
          <span className="file">{referat === initial && !referat.pdf ? 'referat neschimbat' : 'păstrat automat în „Referatele mele”'}</span>
          {toChoose.length > 0 && <span className="warn">⚠ {toChoose.join(', ')}: lângă o limită de zonă, alege valoarea</span>}
          <span className="message">{message}</span>
          <label>
            Zoom {Math.round(zoom * 100)}%
            <input type="range" min="0.7" max="1.6" step="0.05" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          </label>
        </footer>

        {picking && pickingField && (
          <Picker
            key={picking.id}
            field={pickingField}
            value={values[picking.id]}
            anchor={picking.anchor}
            onChange={(v) => change(picking.id, v)}
            onClose={() => setPicking(null)}
          />
        )}
      </div>

      <div className="print-root">
        <Document template={template} values={values} settings={store.settings} />
      </div>
    </>
  );
}
