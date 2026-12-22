import { useEffect, useRef, useState } from 'react';
import { figureRows } from '../domain/project';
import type { Figure, FieldDef } from '../domain/types';

export const imageUrl = (file: string) => `rvimg://i/${file}`;

/** Peste lățimea asta imaginea se micșorează: ajunge pentru tipar și ține documentul mic. */
const MAX_WIDTH = 2000;

const base64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

async function store(file: File): Promise<Figure> {
  const bitmap = await createImageBitmap(file);
  let { width, height } = bitmap;
  let blob: Blob = file;
  let ext: 'png' | 'jpg' = file.type === 'image/jpeg' ? 'jpg' : 'png';
  if (width > MAX_WIDTH) {
    height = Math.round((height * MAX_WIDTH) / width);
    width = MAX_WIDTH;
    const canvas = new OffscreenCanvas(width, height);
    canvas.getContext('2d')!.drawImage(bitmap, 0, 0, width, height);
    blob = await canvas.convertToBlob({ type: 'image/png' });
    ext = 'png';
  }
  return { file: await window.api.addImage(await base64(blob), ext), w: width, h: height, caption: '' };
}

const pictures = (list: FileList | undefined) => [...(list ?? [])].filter((f) => f.type === 'image/png' || f.type === 'image/jpeg');

interface Props {
  field: FieldDef;
  figures: Figure[];
  onChange(figures: Figure[]): void;
  onFocus(): void;
}

export function Gallery({ field, figures, onChange, onFocus }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const current = useRef(figures);
  current.current = figures;
  const [error, setError] = useState('');

  const add = async (files: File[]) => {
    if (!files.length) return setError('Se pot adăuga doar imagini PNG sau JPG.');
    setError('');
    try {
      const added: Figure[] = [];
      for (const file of files) added.push(await store(file));
      onChange([...current.current, ...added]);
    } catch {
      setError('Imaginea nu a putut fi citită.');
    }
  };

  // Ctrl+V cu o captură de ecran, oriunde în editor
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const files = pictures(e.clipboardData?.files);
      if (!files.length) return;
      e.preventDefault();
      void add(files);
    };
    window.addEventListener('paste', paste);
    return () => window.removeEventListener('paste', paste);
  }, []);

  const change = (index: number, figure: Figure) => onChange(figures.map((f, i) => (i === index ? figure : f)));
  const move = (index: number, by: number) => {
    const next = [...figures];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  };

  let index = 0;
  return (
    <div
      className="figures"
      data-field={field.id}
      tabIndex={-1}
      onFocus={onFocus}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        void add(pictures(e.dataTransfer.files));
      }}
    >
      {figureRows(figures).map((row) => (
        <div key={row[0].file + index} className="figure-row">
          {row.map((figure) => {
            const i = index++;
            return (
              <figure key={i} className={figure.half ? 'half' : ''}>
                <input type="text" className="caption" value={figure.caption} placeholder="titlul imaginii, ex. Modul 1: (opțional)" aria-label="Titlul imaginii" onChange={(e) => change(i, { ...figure, caption: e.target.value })} />
                <img src={imageUrl(figure.file)} width={figure.w} height={figure.h} alt={figure.caption} />
                <div className="figure-tools">
                  <button type="button" onClick={() => change(i, { ...figure, half: !figure.half })}>{figure.half ? 'Lățime întreagă' : 'Jumătate de lățime'}</button>
                  <button type="button" disabled={i === 0} aria-label="Mută mai sus" onClick={() => move(i, -1)}>↑</button>
                  <button type="button" disabled={i === figures.length - 1} aria-label="Mută mai jos" onClick={() => move(i, 1)}>↓</button>
                  <button type="button" onClick={() => onChange(figures.filter((_, j) => j !== i))}>Șterge imaginea</button>
                </div>
              </figure>
            );
          })}
        </div>
      ))}
      <p className="add-line">
        <button type="button" className="add" onClick={() => input.current!.click()}>+ adaugă imagini</button>
        <span className="figure-hint">sau lipește cu Ctrl+V, sau trage fișierele aici</span>
        {error && <span className="figure-hint warning">{error}</span>}
      </p>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files?.length) void add(pictures(e.target.files));
          e.target.value = '';
        }}
      />
    </div>
  );
}
