import type { Referat } from '../api';
import type { Template } from '../domain/types';
import { ReferatTable } from './Library';

interface Props {
  templates: Template[];
  referate: Referat[];
  onFill(template: Template): void;
  onEdit(referat: Referat): void;
  onAll(): void;
}

/** Meniul principal: câte un card pentru fiecare formular din `src/templates`. */
export function Home({ templates, referate, onFill, onEdit, onAll }: Props) {
  return (
    <>
      <h1>Ce referat completezi?</h1>
      <div className="cards">
        {templates.map((t) => (
          <button key={t.id} type="button" className="card" data-template={t.id} onClick={() => onFill(t)}>
            <span className="logo">{t.code}</span>
            <strong>{t.name}</strong>
            <span className="muted">{t.description}</span>
            <span className="action">+ Referat nou</span>
          </button>
        ))}
      </div>
      {referate.length > 0 && (
        <>
          <h2>Lucrate recent</h2>
          <ReferatTable templates={templates} referate={referate.slice(0, 5)} onEdit={onEdit} />
          {referate.length > 5 && <button type="button" onClick={onAll}>Toate referatele ({referate.length})</button>}
        </>
      )}
    </>
  );
}
