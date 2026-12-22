import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { JUDETE } from '../templates/judete';
import type { ZoneData } from './geo';
import { deriveZones, findPlace, placeNames, syncZones, type Place, type ZoneSources } from './places';

const places: Place[] = [
  ['Maramureș', 'Satulung', 'Pribilești', 46.5, 23.5],
  ['Maramureș', 'Satulung', 'Satulung', 46.5, 24.5],
  ['Maramureș', 'Târgu Lăpuș', 'Târgu Lăpuș', 46.5, 23.5],
];
const zone = (value: string, x: number) => ({ value, outer: [[x, 46], [x + 1, 46], [x + 1, 47], [x, 47]] as [number, number][], holes: [] });
const two = [zone('A', 23), zone('B', 24)];
const sources: ZoneSources = { places, zoneData: { ag: two, sk: two, qb: two }, zones: [] };
const at = (sat: string) => ({ judet: 'Maramureș', uat_tip: 'com.', uat: 'Satulung', sat });

describe('localități', () => {
  it('găsește satul fără diacritice și nu ghicește', () => {
    expect(findPlace(places, at('pribilesti'))).toEqual({ lat: 46.5, lon: 23.5 });
    expect(findPlace(places, at('Alt sat'))).toBeNull();
    expect(findPlace(places, at(''))).toBeNull();
    expect(findPlace(places, { judet: 'Maramureș', uat_tip: 'oraș', uat: 'Tirgu Lapus', sat: 'str. Florilor' })).not.toBeNull();
  });

  it('propune numele din comună', () => {
    expect(placeNames(places, at('pri'), 'sat')).toEqual(['Pribilești']);
  });

  it('completează, actualizează și golește valorile automate', () => {
    const empty = at('');
    const first = syncZones(empty, at('Pribilești'), sources);
    expect(first).toMatchObject({ ag: 'A', sk: 'A', qb: 'A' });
    const manual = { ...first, qb: 'X' };
    expect(syncZones(manual, { ...manual, sat: 'Satulung' }, sources)).toMatchObject({ ag: 'B', sk: 'B', qb: 'X' });
    expect(syncZones(manual, { ...manual, sat: 'Satulun' }, sources)).toMatchObject({ ag: '', sk: '', qb: 'X' });
  });
});

const file = 'seed/maps/localitati.json';

describe.skipIf(!existsSync(file))('lista importată', () => {
  it('nu completează singură qb la Pribilești (limită de zonă) și folosește aceleași județe', () => {
    const all = JSON.parse(readFileSync(file, 'utf8')) as Place[];
    const zoneData = JSON.parse(readFileSync('seed/maps/zonare.json', 'utf8')) as ZoneData;
    const real = { places: all, zoneData, zones: [] };
    expect(deriveZones(at('Pribilești'), real).qb).toEqual({ value: '0,4', others: ['0,6'] });
    expect(syncZones(at(''), at('Pribilești'), real)).not.toHaveProperty('qb');
    // ce a reținut utilizatorul are prioritate
    const own = { ...real, zones: [{ judet: 'Maramureș', uat: 'Satulung', sat: 'Pribilești', qb: '0,6' }] };
    expect(syncZones(at(''), at('Pribilești'), own)).toMatchObject({ qb: '0,6' });
    expect([...new Set(all.map((p) => p[0]))].sort()).toEqual([...JUDETE].sort());
  });
});
