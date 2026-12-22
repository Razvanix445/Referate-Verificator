import { useEffect, useState } from 'react';
import type { Store } from '../api';
import type { Settings } from '../domain/types';

interface Props {
  store: Store;
  onChange(store: Store): void;
  onClose(): void;
}

const LABELS: Record<keyof Settings, string> = {
  verificator: 'Numele verificatorului',
  atestat: 'Atestat',
  firma: 'Firma și adresa',
  contact: 'Email și telefon',
};

export function SettingsDialog({ store, onChange, onClose }: Props) {
  const [fallback, setFallback] = useState('');
  useEffect(() => void window.api.defaultFolder().then(setFallback), []);
  const pick = async () => {
    const folder = await window.api.pickFolder(store.folder ?? '');
    if (folder) onChange({ ...store, folder });
  };
  return (
    <div className="overlay" onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="dialog">
        <div className="panel-title">Setări</div>
        {(Object.keys(LABELS) as (keyof Settings)[]).map((key, i) => (
          <label key={key} className="form-row">
            {LABELS[key]}
            <input
              type="text"
              autoFocus={i === 0}
              value={store.settings[key]}
              onChange={(e) => onChange({ ...store, settings: { ...store.settings, [key]: e.target.value } })}
            />
          </label>
        ))}
        <div className="sub-title">Folderul referatelor</div>
        <div className="folder-row">
          <input
            type="text"
            aria-label="Folderul referatelor"
            value={store.folder ?? ''}
            placeholder={fallback}
            onChange={(e) => onChange({ ...store, folder: e.target.value })}
          />
          <button type="button" onClick={() => void pick()}>Alege…</button>
        </div>
        <p className="muted">Aici se salvează PDF-urile și Word-ul. Lasă gol pentru folderul implicit.</p>
        <div className="sub-title">Zone reținute</div>
        {store.zones.length === 0 ? (
          <p className="muted">Încă nu ai reținut nicio localitate.</p>
        ) : (
          <table className="zones">
            <thead>
              <tr><th>Județ</th><th>Localitate</th><th>Sat</th><th>ag</th><th>sk</th><th>qb</th><th /></tr>
            </thead>
            <tbody>
              {store.zones.map((z, i) => (
                <tr key={i}>
                  <td>{z.judet}</td><td>{z.uat}</td><td>{z.sat}</td><td>{z.ag}</td><td>{z.sk}</td><td>{z.qb}</td>
                  <td>
                    <button type="button" onClick={() => onChange({ ...store, zones: store.zones.filter((_, j) => j !== i) })}>Șterge</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="dialog-actions">
          <button type="button" className="primary" onClick={onClose}>Gata</button>
        </div>
      </div>
    </div>
  );
}
