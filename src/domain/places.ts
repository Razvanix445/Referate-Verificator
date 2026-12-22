import { readZone, type Coordinates, type Reading, type ZoneData } from './geo';
import { findZone, fold, MAP_KINDS } from './regions';
import { isEmpty } from './project';
import type { MapKind, Values, Zone } from './types';

export type Place = [judet: string, uat: string, sat: string, lat: number, lon: number];

/** Câmpurile care identifică localitatea. */
export const PLACE_FIELDS = ['judet', 'uat_tip', 'uat', 'sat'];

/** Ca fold, dar „â” și „î” se tratează la fel (Tîrgu = Târgu), iar cratima ca spațiu. */
const key = (text: string) => fold(text.toLowerCase().replace(/[âî]/g, 'i').replace(/-/g, ' '));

const str = (values: Values, id: string) => (typeof values[id] === 'string' ? (values[id] as string) : '');

function inCommune(places: Place[], judet: string, uat: string) {
  const j = key(judet);
  const u = key(uat);
  return places.filter((p) => key(p[0]) === j && key(p[1]) === u);
}

/** Localitatea din amplasament. Nu ghicește: un sat scris greșit nu primește valorile altuia. */
export function findPlace(places: Place[], values: Values): Coordinates | null {
  const judet = str(values, 'judet');
  const uat = str(values, 'uat');
  const sat = str(values, 'sat');
  if (!judet || !uat) return null;
  const town = str(values, 'uat_tip') !== 'com.';
  let hit: Place | undefined;
  if (judet === 'București') {
    hit = places.find((p) => p[0] === 'București' && p[2] === 'Bucharest');
  } else {
    const candidates = inCommune(places, judet, uat);
    if (sat) hit = candidates.find((p) => key(p[2]) === key(sat));
    // la orașe câmpul „sat” poate conține strada
    if (!hit && town) hit = candidates.find((p) => key(p[2]) === key(uat));
  }
  return hit ? { lat: hit[3], lon: hit[4] } : null;
}

/** Nume de propus pentru câmpurile „comună” și „sat”, filtrate după ce s-a scris. */
export function placeNames(places: Place[], values: Values, field: 'uat' | 'sat'): string[] {
  const judet = key(str(values, 'judet'));
  const typed = key(str(values, field));
  const pool =
    field === 'uat'
      ? places.filter((p) => key(p[0]) === judet).map((p) => p[1])
      : inCommune(places, str(values, 'judet'), str(values, 'uat')).map((p) => p[2]);
  return [...new Set(pool)]
    .filter((name) => key(name).includes(typed) && name !== str(values, field))
    .sort((a, b) => a.localeCompare(b, 'ro'))
    .slice(0, 30);
}

export interface ZoneSources {
  places: Place[];
  zoneData: ZoneData | null;
  zones: Zone[];
}

/** ag, sk, qb pentru amplasament: întâi valorile reținute de utilizator, apoi harta. */
export function deriveZones(values: Values, { places, zoneData, zones }: ZoneSources) {
  const remembered = findZone(zones, values);
  const point = findPlace(places, values);
  const result: Partial<Record<MapKind, Reading>> = {};
  for (const kind of Object.keys(MAP_KINDS) as MapKind[]) {
    const own = remembered?.[kind];
    const reading = own ? { value: own, others: [] } : point && zoneData ? readZone(zoneData[kind], point) : null;
    if (reading) result[kind] = reading;
  }
  return result;
}

/** Valoarea care se poate completa singură: nimic dacă localitatea e lângă limita a două zone. */
const sure = (reading: Reading | undefined) => (reading && reading.others.length === 0 ? reading.value : undefined);

/**
 * La schimbarea localității, câmpurile goale sau completate automat urmează noua localitate
 * (se golesc dacă aceasta nu e cunoscută). Ce a scris utilizatorul de mână rămâne.
 */
export function syncZones(before: Values, after: Values, sources: ZoneSources): Values {
  const old = deriveZones(before, sources);
  const now = deriveZones(after, sources);
  const values = { ...after };
  for (const kind of Object.keys(MAP_KINDS) as MapKind[]) {
    const automatic = isEmpty(values[kind]) || values[kind] === sure(old[kind]);
    const next = sure(now[kind]) ?? '';
    if (automatic && (next || !isEmpty(values[kind]))) values[kind] = next;
  }
  return values;
}
