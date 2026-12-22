import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseCoordinates, readZone, type ZoneData, type ZonePolygon } from './geo';

const square = (value: string, x: number): ZonePolygon => ({
  value,
  outer: [[x, 46], [x + 1, 46], [x + 1, 47], [x, 47]],
  holes: [],
});

describe('coordonate', () => {
  it('citește formatul din Google Maps și respinge ce nu e în România', () => {
    expect(parseCoordinates(' 47.55, 23.46 ')).toEqual({ lat: 47.55, lon: 23.46 });
    expect(parseCoordinates('23.46, 47.55')).toBeNull();
    expect(parseCoordinates('47,55 23,46')).toBeNull();
    expect(parseCoordinates('abc')).toBeNull();
  });

  it('găsește zona și semnalează apropierea de limită', () => {
    const zones = [square('A', 23), square('B', 24)];
    expect(readZone(zones, { lat: 46.5, lon: 23.5 })).toEqual({ value: 'A', others: [] });
    expect(readZone(zones, { lat: 46.5, lon: 23.98 })).toEqual({ value: 'A', others: ['B'] });
    expect(readZone(zones, { lat: 45, lon: 23.5 })).toBeNull();
  });
});

const file = 'seed/maps/zonare.json';

// Datele hărților sunt doar locale; testul rulează unde există.
describe.skipIf(!existsSync(file))('hărțile importate', () => {
  it('dau pentru Pribilești valorile din referatul 615', () => {
    const data = JSON.parse(readFileSync(file, 'utf8')) as ZoneData;
    const at = { lat: 47.55, lon: 23.47 }; // în comună, la est de sat
    expect([data.ag, data.sk, data.qb].map((z) => readZone(z, at)?.value)).toEqual(['0,10g', '1,5', '0,6']);
  });
});
