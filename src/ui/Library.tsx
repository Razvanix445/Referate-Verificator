import { useState } from 'react';
import type { Referat } from '../api';
import { progress } from '../domain/project';
import { fold } from '../domain/regions';
import type { Template } from '../domain/types';

interface TableProps {
  templates: Template[];
  referate: Referat[];
  onEdit(referat: Referat): void;
  onOpenPdf?(id: string): void;
  onDelete?(id: string): void;
}

export function ReferatTable({ templates, referate, onEdit, onOpenPdf, onDelete }: TableProps) {
  return (
    <table className="list">
      <thead>
        <tr>
          <th>Formular</th><th>Nr.</th><th>Data</th><th>Investitor</th><th>Amplasament</th><th>Stare</th><th>Modificat</th><th />
        </tr>
      </thead>
      <tbody>
        {referate.map((r) => {
          const template = templates.find((t) => t.id === r.templateId)!;
          const summary = template.summary(r.values);
          const { done, total } = progress(template.fields, r.values);
          return (
            <tr key={r.id}>
              <td><span className="code">{template.code}</span></td>
              <td>{summary.number || '—'}</td>
              <td>{summary.date || '—'}</td>
              <td title={summary.title}>{summary.client || '—'}</td>
              <td>{summary.place}</td>
              <td className={done === total ? 'ok' : 'pending'}>{done === total ? 'complet' : `${done}/${total}`}</td>
              <td>{new Date(r.updatedAt).toLocaleDateString('ro-RO')}</td>
              <td className="actions">
                <button type="button" className="primary" onClick={() => onEdit(r)}>Editează</button>
                {onOpenPdf && (
                  <button type="button" disabled={!r.pdf} title={r.pdfAt && r.updatedAt > r.pdfAt ? 'Modificat după ultimul PDF' : ''} onClick={() => onOpenPdf(r.id)}>
                    PDF{r.pdfAt && r.updatedAt > r.pdfAt ? ' (vechi)' : ''}
                  </button>
                )}
                {onDelete && <button type="button" onClick={() => onDelete(r.id)}>Șterge</button>}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function Library(props: TableProps) {
  const [query, setQuery] = useState('');
  const found = props.referate.filter((r) => {
    const summary = props.templates.find((t) => t.id === r.templateId)!.summary(r.values);
    return fold(Object.values(summary).join(' ')).includes(fold(query));
  });
  return (
    <>
      <h1>Referatele mele</h1>
      {props.referate.length === 0 ? (
        <p className="muted">Încă nu ai niciun referat. Începe unul din „Formulare”; se păstrează aici automat.</p>
      ) : (
        <>
          <input type="search" className="search" placeholder="caută după număr, investitor, localitate, titlu" value={query} onChange={(e) => setQuery(e.target.value)} />
          <ReferatTable {...props} referate={found} />
        </>
      )}
    </>
  );
}
