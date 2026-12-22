import type { ZoneData } from './domain/geo';
import type { Place } from './domain/places';
import type { MapKind, Project, Settings, Zone } from './domain/types';

export type Theme = 'dark' | 'light';

export interface Store {
  settings: Settings;
  zones: Zone[];
  suggestions: Record<string, string[]>;
  theme: Theme;
}

/** Un referat păstrat în aplicație. */
export interface Referat extends Project {
  id: string;
  updatedAt: number;
  /** Ultimul PDF salvat și momentul salvării. */
  pdf?: string;
  pdfAt?: number;
}

export interface Api {
  loadStore(): Promise<Partial<Store> | null>;
  saveStore(store: Store): Promise<void>;
  listReferate(): Promise<Referat[]>;
  saveReferat(referat: Referat): Promise<void>;
  deleteReferat(id: string): Promise<void>;
  /** Scrie PDF-ul în Documente\Referate Verificator. */
  savePdf(id: string, name: string): Promise<{ path: string; at: number }>;
  savePdfAs(name: string): Promise<string | null>;
  /** Întreabă unde; întoarce calea sau null dacă s-a renunțat. */
  saveDocx(base64: string, name: string): Promise<string | null>;
  openPdf(id: string): Promise<boolean>;
  /** Ciorna din versiunea anterioară, de mutat o singură dată în listă. */
  takeDraft(): Promise<{ project: Project } | null>;
  confirm(message: string, action: string): Promise<boolean>;
  loadPlaces(): Promise<Place[] | null>;
  loadZones(): Promise<ZoneData | null>;
  pickMap(kind: MapKind): Promise<string | null>;
  getMap(kind: MapKind): Promise<string | null>;
}

declare global {
  interface Window {
    api: Api;
  }
}
