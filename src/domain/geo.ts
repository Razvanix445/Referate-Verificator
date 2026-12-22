import type { MapKind } from './types';

type Point = [lon: number, lat: number];

export interface ZonePolygon {
  value: string;
  outer: Point[];
  holes: Point[][];
}

export type ZoneData = Record<MapKind, ZonePolygon[]>;

export interface Coordinates {
  lat: number;
  lon: number;
}

export interface Reading {
  value: string;
  /** Valorile altor zone aflate la mai puțin de ~5 km. Dacă există, alege inginerul. */
  others: string[];
}

/** Acceptă formatul copiat din Google Maps („47.55123, 23.46000”), doar pentru România. */
export function parseCoordinates(text: string): Coordinates | null {
  const m = /^\s*(\d{2}(?:\.\d+)?)\s*[,; ]\s*(\d{2}(?:\.\d+)?)\s*$/.exec(text);
  if (!m) return null;
  const lat = Number(m[1]);
  const lon = Number(m[2]);
  return lat >= 43.5 && lat <= 48.4 && lon >= 20.2 && lon <= 29.8 ? { lat, lon } : null;
}

function inRing(x: number, y: number, ring: Point[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function valueAt(polygons: ZonePolygon[], lat: number, lon: number): string | null {
  const hit = polygons.find((p) => inRing(lon, lat, p.outer) && !p.holes.some((h) => inRing(lon, lat, h)));
  return hit?.value ?? null;
}

export function readZone(polygons: ZonePolygon[], { lat, lon }: Coordinates): Reading | null {
  const value = valueAt(polygons, lat, lon);
  if (value === null) return null;
  const dLat = 0.045; // ~5 km
  const dLon = 0.065;
  const around = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7], [-0.7, -0.7]];
  const others = new Set<string>();
  for (const [a, b] of around) {
    const other = valueAt(polygons, lat + a * dLat, lon + b * dLon);
    if (other !== null && other !== value) others.add(other);
  }
  return { value, others: [...others].sort() };
}
