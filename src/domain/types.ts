export type FieldType = 'text' | 'multiline' | 'number' | 'date' | 'select' | 'multi' | 'lines' | 'images';

/** Mărimile care se citesc din hărțile de zonare. */
export type MapKind = 'ag' | 'sk' | 'qb';

export interface FieldDef {
  id: string;
  label: string;
  type: FieldType;
  section: string;
  /** Textul afișat în pagină cât timp câmpul e gol. */
  hint: string;
  options?: string[];
  /** Permite și alte valori decât cele din listă. */
  custom?: boolean;
  /** Separatorul folosit la afișarea unei liste cu mai multe valori. */
  join?: string;
  optional?: boolean;
  map?: MapKind;
  /** Se rețin valorile introduse, pentru sugestii data viitoare. */
  remember?: boolean;
  source?: string;
  initial?: string | string[];
  /** Textul butonului care adaugă un rând (tipul `lines`). */
  addLabel?: string;
}

/** O imagine din referat; fișierul stă în folderul aplicației, aici doar numele lui. */
export interface Figure {
  file: string;
  w: number;
  h: number;
  caption: string;
  /** Jumătate de lățime: două imagini consecutive stau alăturat. */
  half?: boolean;
}

export type Value = string | string[] | Figure[];
export type Values = Record<string, Value>;

export type Part =
  | string
  /** `before` e textul de legătură, omis în PDF dacă un câmp opțional e gol. */
  | { field: string; before?: string | ((values: Values) => string); add?: (values: Values) => string }
  | { setting: keyof Settings }
  | { sub: string }
  | { sup: string }
  | { strong: string }
  /** Simbol cu indice și linie deasupra, ca p̄conv din formulele Word: [literă, indice]. */
  | { overline: [string, string] }
  | { tab: true };

export type BlockStyle = 'title' | 'heading' | 'text' | 'number' | 'dash' | 'check' | 'sub' | 'indent' | 'figures';

export interface Block {
  id: string;
  style: BlockStyle;
  parts: Part[];
  bold?: boolean;
  italic?: boolean;
  /** Câte un paragraf pentru fiecare rând al acestui câmp de tip `lines`. */
  repeat?: string;
  /** Galeria de imagini a acestui câmp de tip `images`. */
  figures?: string;
}

export interface Section {
  id: string;
  title: string;
}

/** Ce se afișează despre un referat în lista „Referatele mele”. */
export interface Summary {
  number: string;
  date: string;
  client: string;
  place: string;
  title: string;
}

export interface Template {
  id: string;
  /** Codul scurt de pe cardul formularului. */
  code: string;
  name: string;
  description: string;
  /** Câmpul numerotat automat și primul număr. */
  numbering?: { field: string; start: number };
  summary(values: Values): Summary;
  /** Aduce valorile salvate de o versiune mai veche la câmpurile de acum. */
  upgrade?(saved: Record<string, unknown>): Record<string, unknown>;
  sections: Section[];
  fields: FieldDef[];
  header: Part[][];
  body: Block[];
  /** Rândurile de semnături de la finalul documentului. */
  closing: Part[][];
}

export interface Settings {
  verificator: string;
  atestat: string;
  firma: string;
  contact: string;
}

export interface Project {
  format: 1;
  templateId: string;
  values: Values;
}

export interface Zone {
  judet: string;
  uat: string;
  sat: string;
  ag?: string;
  sk?: string;
  qb?: string;
  note?: string;
}
