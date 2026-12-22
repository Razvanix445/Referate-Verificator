import { useEffect, useState } from 'react';
import type { Referat, Store, Theme } from '../api';
import type { ZoneData } from '../domain/geo';
import type { Place } from '../domain/places';
import { newProject, nextNumber, parseProject } from '../domain/project';
import type { Template } from '../domain/types';
import { TEMPLATES } from '../templates';
import { Editor } from './Editor';
import { Home } from './Home';
import { Library } from './Library';
import { SettingsDialog } from './SettingsDialog';

const EMPTY_STORE: Store = {
  settings: { verificator: '', atestat: '', firma: '', contact: '' },
  zones: [],
  suggestions: {},
  theme: 'dark',
};

type View = { name: 'home' } | { name: 'library' } | { name: 'editor'; referat: Referat };

const createReferat = (template: Template, number?: number): Referat => ({ ...newProject(template, number), id: crypto.randomUUID(), updatedAt: Date.now() });

export function App() {
  const [ready, setReady] = useState(false);
  const [store, setStore] = useState<Store>(EMPTY_STORE);
  const [referate, setReferate] = useState<Referat[]>([]);
  const [view, setView] = useState<View>({ name: 'home' });
  const [places, setPlaces] = useState<Place[]>([]);
  const [zoneData, setZoneData] = useState<ZoneData | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [message, setMessage] = useState('');

  const fail = (error: unknown) => setMessage(`Eroare: ${error instanceof Error ? error.message : error}`);

  /** Citește lista din nou; valorile trec prin aceeași validare ca la deschidere. */
  const refresh = async () => {
    const saved = await window.api.listReferate();
    const valid = saved.flatMap((r) => {
      try {
        return [{ ...r, ...parseProject(JSON.stringify(r), TEMPLATES) }];
      } catch {
        return [];
      }
    });
    setReferate(valid.sort((a, b) => b.updatedAt - a.updatedAt));
  };

  useEffect(() => {
    const start = async () => {
      const saved = await window.api.loadStore();
      setStore({ ...EMPTY_STORE, ...saved, settings: { ...EMPTY_STORE.settings, ...saved?.settings } });
      const draft = await window.api.takeDraft();
      if (draft) {
        const project = parseProject(JSON.stringify(draft.project), TEMPLATES);
        await window.api.saveReferat({ ...project, id: crypto.randomUUID(), updatedAt: Date.now() });
      }
      await refresh();
    };
    start().catch(fail).finally(() => setReady(true));
    window.api.loadZones().then(setZoneData).catch(fail);
    window.api.loadPlaces().then((list) => setPlaces(list ?? [])).catch(fail);
  }, []);

  useEffect(() => {
    if (ready) window.api.saveStore(store).catch(fail);
  }, [ready, store]);

  useEffect(() => {
    document.documentElement.dataset.theme = store.theme;
  }, [store.theme]);

  if (!ready) return null;

  const go = (next: View) => {
    setMessage('');
    setView(next);
    if (next.name !== 'editor') refresh().catch(fail);
  };
  // lista se citește de pe disc: cât ești în editor, cea din memorie e veche
  const fill = (template: Template) =>
    window.api
      .listReferate()
      .then((saved) => {
        const number = template.numbering && nextNumber(template, saved, store.lastNumbers?.[template.id]);
        go({ name: 'editor', referat: createReferat(template, number) });
      })
      .catch(fail);
  const edit = (referat: Referat) => go({ name: 'editor', referat });
  const theme: Theme = store.theme === 'dark' ? 'light' : 'dark';

  const nav = (
    <>
      <div className="brand">
        <span className="logo">RV</span>
        <strong>Referate Verificator</strong>
      </div>
      <nav className="tabs">
        <button type="button" className={view.name === 'home' ? 'current' : ''} onClick={() => go({ name: 'home' })}>Formulare</button>
        <button type="button" className={view.name === 'library' ? 'current' : ''} onClick={() => go({ name: 'library' })}>Referatele mele</button>
      </nav>
      <span className="spacer" />
      <button type="button" onClick={() => setStore((s) => ({ ...s, theme }))}>{theme === 'light' ? '☀ Temă deschisă' : '☾ Temă închisă'}</button>
      <button type="button" onClick={() => setSettingsOpen(true)}>Setări</button>
    </>
  );

  return (
    <>
      {view.name === 'editor' ? (
        <Editor
          key={view.referat.id}
          nav={nav}
          initial={view.referat}
          store={store}
          setStore={setStore}
          places={places}
          zoneData={zoneData}
          keysEnabled={!settingsOpen}
          onNew={fill}
        />
      ) : (
        <div className="screen page">
          <header className="topbar">{nav}</header>
          <main>
            {message && <p className="warning">{message}</p>}
            {view.name === 'home' ? (
              <Home templates={TEMPLATES} referate={referate} onFill={fill} onEdit={edit} onAll={() => go({ name: 'library' })} />
            ) : (
              <Library
                templates={TEMPLATES}
                referate={referate}
                onEdit={edit}
                onOpenPdf={(id) =>
                  window.api.openPdf(id).then((ok) => setMessage(ok ? '' : 'PDF-ul nu mai există. Deschide referatul și salvează-l din nou.'), fail)
                }
                onDelete={(id) =>
                  window.api
                    .confirm('Ștergi referatul? Ajunge în Coșul de reciclare. PDF-ul salvat rămâne.', 'Șterge')
                    .then(async (yes) => {
                      if (!yes) return;
                      await window.api.deleteReferat(id);
                      await refresh();
                    })
                    .catch(fail)
                }
              />
            )}
          </main>
        </div>
      )}
      {settingsOpen && <SettingsDialog store={store} onChange={setStore} onClose={() => setSettingsOpen(false)} />}
    </>
  );
}
