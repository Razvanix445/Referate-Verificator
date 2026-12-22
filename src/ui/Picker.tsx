import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { FieldDef, Value } from '../domain/types';

interface Props {
  field: FieldDef;
  value: Value | undefined;
  anchor: HTMLElement;
  onChange(value: Value): void;
  onClose(): void;
}

/** Fereastra mică de alegere a unei valori (listă, listă multiplă sau dată). */
export function Picker({ field, value, anchor, onChange, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [text, setText] = useState('');
  const [position, setPosition] = useState({ left: 0, top: 0 });
  const chosen = Array.isArray(value) ? (value as string[]) : value ? [value] : [];
  const multi = field.type === 'multi';
  const options = [...(field.options ?? []), ...chosen.filter((v) => !field.options?.includes(v))];
  const shown = multi ? options : options.filter((o) => o.toLowerCase().includes(text.trim().toLowerCase()));

  useLayoutEffect(() => {
    const at = anchor.getBoundingClientRect();
    const box = ref.current!.getBoundingClientRect();
    const below = at.bottom + 4;
    setPosition({
      left: Math.max(8, Math.min(at.left, window.innerWidth - box.width - 8)),
      top: below + box.height > window.innerHeight - 8 ? Math.max(8, at.top - box.height - 4) : below,
    });
  }, [anchor, options.length]);

  useEffect(() => {
    ref.current!.querySelector<HTMLElement>('input')?.focus();
    const outside = (e: MouseEvent) => {
      if (!ref.current!.contains(e.target as Node)) onClose();
    };
    document.addEventListener('mousedown', outside);
    return () => document.removeEventListener('mousedown', outside);
  }, []);

  const close = () => {
    onClose();
    anchor.focus();
  };

  const choose = (option: string) => {
    if (!multi) {
      onChange(option);
      close();
    } else {
      // Ordinea din document este ordinea în care au fost bifate.
      onChange(chosen.includes(option) ? chosen.filter((v) => v !== option) : [...chosen, option]);
    }
  };

  const addTyped = () => {
    const typed = text.trim();
    if (!typed) return;
    if (!multi) choose(typed);
    else if (!chosen.includes(typed)) choose(typed);
    setText('');
  };

  return (
    <div
      ref={ref}
      className="picker"
      style={position}
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <div className="picker-title">{field.label}</div>
      {field.type === 'date' ? (
        <input type="date" value={(value as string) ?? ''} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && close()} />
      ) : (
        <>
          {(field.custom || options.length > 8) && (
            <input
              type="text"
              value={text}
              placeholder={field.custom ? 'scrie altă valoare + Enter' : 'caută'}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                if (field.custom) addTyped();
                else if (shown[0]) choose(shown[0]);
              }}
            />
          )}
          <ul>
            {shown.map((o) => (
              <li key={o}>
                <button type="button" className={chosen.includes(o) ? 'chosen' : ''} onClick={() => choose(o)}>
                  <span className="mark">{chosen.includes(o) ? '■' : '□'}</span>
                  {o}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="picker-actions">
        <button type="button" onClick={() => onChange(multi ? [] : '')}>Golește</button>
        <button type="button" onClick={close}>Gata</button>
      </div>
    </div>
  );
}
