import { useEffect, useState } from 'react';
import type { Store } from '../api';
import { parseCoordinates, readZone, type ZoneData } from '../domain/geo';
import { findPlace, placeNames, type Place } from '../domain/places';
import { findZone, MAP_KINDS } from '../domain/regions';
import type { FieldDef, MapKind, Value, Values } from '../domain/types';

interface Props {
  field: FieldDef | undefined;
  values: Values;
  store: Store;
  onChange(id: string, value: Value): void;
  onRememberZone(): void;
  zoneData: ZoneData | null;
  places: Place[];
  coordinates: string;
  onCoordinates(text: string): void;
}

const TYPE_NAMES = { text: 'text', multiline: 'text lung', number: 'număr', date: 'dată', select: 'listă', multi: 'listă multiplă', lines: 'rânduri', images: 'imagini' };

export function Inspector(props: Props) {
  const { field, values, store, onChange, places } = props;
  if (!field) {
    return (
      <aside className="panel inspector">
        <div className="panel-title">Proprietăți câmp</div>
        <p className="muted">Selectează un câmp din pagină. Cu Tab treci la următorul.</p>
        <p className="muted">Ctrl+S salvează proiectul, Ctrl+E exportă PDF.</p>
      </aside>
    );
  }
  const value = values[field.id];
  const suggestions = field.remember ? (store.suggestions[field.id] ?? []).filter((s) => s !== value) : [];
  return (
    <aside className="panel inspector">
      <div className="panel-title">Proprietăți câmp</div>
      <h2>{field.label}</h2>
      <dl>
        <dt>ID</dt><dd>{field.id}</dd>
        <dt>Tip</dt><dd>{TYPE_NAMES[field.type]}{field.optional ? ', opțional' : ''}</dd>
        {field.source && <><dt>Sursa</dt><dd>{field.source}</dd></>}
      </dl>
      {suggestions.length > 0 && (
        <div className="suggestions">
          <div className="sub-title">Folosite anterior</div>
          {suggestions.map((s) => (
            <button key={s} type="button" onClick={() => onChange(field.id, s)}>{s}</button>
          ))}
        </div>
      )}
      {(field.id === 'uat' || field.id === 'sat') && places.length > 0 && (
        <div className="suggestions">
          <div className="sub-title">Din lista localităților</div>
          {placeNames(places, values, field.id).map((name) => (
            <button key={name} type="button" onClick={() => onChange(field.id, name)}>{name}</button>
          ))}
          {!findPlace(places, values) && !!values.uat && !!values.sat && <p className="warning">Localitatea nu e în listă: verifică numele.</p>}
          <p className="muted">GeoNames, CC BY 4.0</p>
        </div>
      )}
      {field.map && <ZonePanel key={field.map} {...props} kind={field.map} />}
    </aside>
  );
}

function CoordinateReading({ values, places, zoneData, coordinates, onCoordinates, onChange }: Props) {
  if (!zoneData) return null;
  const typed = parseCoordinates(coordinates);
  // coordonatele terenului sunt mai precise decât centrul satului
  const point = typed ?? (coordinates ? null : findPlace(places, values));
  const readings = point
    ? (Object.keys(MAP_KINDS) as MapKind[]).map((kind) => ({ kind, reading: readZone(zoneData[kind], point) }))
    : [];
  const found = readings.flatMap(({ kind, reading }) => (reading ? [{ kind, ...reading }] : []));
  return (
    <>
      <div className="sub-title">{typed ? 'Din coordonatele terenului' : 'Din hartă, pentru localitate'}</div>
      <input
        className="coords"
        type="text"
        value={coordinates}
        placeholder="47.55123, 23.46000"
        aria-label="Coordonatele terenului (latitudine, longitudine)"
        onChange={(e) => onCoordinates(e.target.value)}
      />
      {!point && <p className="muted">{coordinates ? 'Scrie latitudinea și longitudinea, cu punct la zecimale.' : 'Localitatea nu e recunoscută. Verifică numele sau lipește coordonatele din Google Maps (click dreapta pe teren).'}</p>}
      {point && !typed && <p className="muted">Calculat pentru centrul localității. Pentru terenul exact, lipește coordonatele din Google Maps.</p>}
      {point && found.length === 0 && <p className="muted">Punctul e în afara zonelor hărții.</p>}
      {found.length > 0 && (
        <>
          <div className="reading">
            {found.map((r) => (
              <div key={r.kind} className={values[r.kind] === r.value ? 'same' : ''}>
                {r.kind} = <strong>{r.value}</strong> {r.kind === 'ag' ? '' : MAP_KINDS[r.kind].unit}
              </div>
            ))}
          </div>
          {found.filter((r) => r.others.length > 0).map((r) => (
            <div key={r.kind} className="choose">
              <p className="warning">{r.kind}: la mai puțin de 5 km începe altă zonă. Verifică pe hartă și alege:</p>
              {[r.value, ...r.others].map((v) => (
                <button key={v} type="button" onClick={() => onChange(r.kind, v)}>
                  {r.kind} = {v}{v === r.value ? ' (în punct)' : ''}
                </button>
              ))}
            </div>
          ))}
          {found.some((r) => r.others.length === 0) && (
            <button type="button" className="primary" onClick={() => found.forEach((r) => r.others.length === 0 && onChange(r.kind, r.value))}>
              Aplică valorile sigure
            </button>
          )}
          <p className="muted">Hărți informative (Encipedia / UTCB). Peste 1000 m altitudine, sk și qb se calculează separat.</p>
        </>
      )}
    </>
  );
}

function ZonePanel(props: Props & { kind: MapKind }) {
  const { kind, values, store, onChange, onRememberZone } = props;
  const info = MAP_KINDS[kind];
  const zone = findZone(store.zones, values);
  const known = zone?.[kind];
  const current = (values[kind] as string | undefined) ?? '';
  const [image, setImage] = useState<string | null>(null);
  const [large, setLarge] = useState(false);
  const [zoom, setZoom] = useState(1);
  const place = [values.sat, values.uat, values.judet].filter(Boolean).join(', ');

  useEffect(() => {
    window.api.getMap(kind).then(setImage);
  }, [kind]);

  return (
    <div className="zone">
      <div className="sub-title">Zonare pentru amplasament</div>
      <p className="muted">{place || 'Completează întâi amplasamentul.'}</p>
      {known ? (
        <>
          <div className="reading">
            {kind} = <strong>{known}</strong> {info.unit}
          </div>
          {known !== current && <button type="button" className="primary" onClick={() => onChange(kind, known)}>Aplică valoarea</button>}
        </>
      ) : (
        <p className="muted">Nicio valoare reținută pentru această localitate. Citește-o de pe hartă.</p>
      )}
      <button type="button" disabled={!values.uat || !(values.ag || values.sk || values.qb)} onClick={onRememberZone}>
        Reține ag, sk, qb pentru localitate
      </button>

      <CoordinateReading {...props} />

      <div className="sub-title">{info.title}</div>
      {image ? (
        <img className="map-thumb" src={image} alt={info.title} onClick={() => setLarge(true)} />
      ) : (
        <p className="muted">Harta {info.norm} nu e încărcată.</p>
      )}
      <button type="button" onClick={() => window.api.pickMap(kind).then((url) => url && setImage(url))}>
        {image ? 'Schimbă imaginea' : 'Încarcă imaginea hărții'}
      </button>

      {large && image && (
        <div className="overlay" onKeyDown={(e) => e.key === 'Escape' && setLarge(false)}>
          <div className="map-window">
            <div className="map-bar">
              <span>{info.title} — {info.norm}</span>
              <input type="range" min="0.5" max="4" step="0.1" value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
              <label>
                {kind} =
                <input type="text" autoFocus value={current} onChange={(e) => onChange(kind, e.target.value)} />
                {info.unit}
              </label>
              <button type="button" onClick={() => setLarge(false)}>Închide</button>
            </div>
            <div className="map-scroll">
              <img src={image} alt={info.title} style={{ width: `${zoom * 100}%` }} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
