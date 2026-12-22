import type { MapKind, Values, Zone } from './types';

export const MAP_KINDS: Record<MapKind, { title: string; norm: string; unit: string }> = {
  ag: { title: 'Harta seismică (ag)', norm: 'P100-1/2013', unit: 'g' },
  sk: { title: 'Harta de zăpadă (sk)', norm: 'CR 1-1-3/2012', unit: 'kN/m²' },
  qb: { title: 'Harta de vânt (qb)', norm: 'CR 1-1-4/2012', unit: 'kPa' },
};

/** Compară nume de localități fără diacritice, majuscule sau spații în plus. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function str(values: Values, id: string): string {
  const v = values[id];
  return typeof v === 'string' ? v : '';
}

export function sameplace(zone: Zone, judet: string, uat: string, sat: string): boolean {
  return fold(zone.judet) === fold(judet) && fold(zone.uat) === fold(uat) && fold(zone.sat) === fold(sat);
}

/** Zona reținută exact pentru amplasamentul proiectului. Nu se ghicește din sate vecine. */
export function findZone(zones: Zone[], values: Values): Zone | undefined {
  const judet = str(values, 'judet');
  const uat = str(values, 'uat');
  if (!judet || !uat) return undefined;
  return zones.find((z) => sameplace(z, judet, uat, str(values, 'sat')));
}

export function rememberZone(zones: Zone[], values: Values): Zone[] {
  const judet = str(values, 'judet').trim();
  const uat = str(values, 'uat').trim();
  if (!judet || !uat) return zones;
  const sat = str(values, 'sat').trim();
  const zone: Zone = { judet, uat, sat };
  for (const kind of Object.keys(MAP_KINDS) as MapKind[]) {
    const v = str(values, kind).trim();
    if (v) zone[kind] = v;
  }
  return [...zones.filter((z) => !sameplace(z, judet, uat, sat)), zone];
}
