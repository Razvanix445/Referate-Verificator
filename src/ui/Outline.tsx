import { formatValue, isEmpty, progress } from '../domain/project';
import type { Template, Values } from '../domain/types';

interface Props {
  template: Template;
  values: Values;
  active: string | null;
  onSelect(id: string): void;
}

export function Outline({ template, values, active, onSelect }: Props) {
  return (
    <nav className="panel outline">
      <div className="panel-title">Structura documentului</div>
      {template.sections.map((section, n) => {
        const fields = template.fields.filter((f) => f.section === section.id);
        const { done, total } = progress(fields, values);
        return (
          <section key={section.id}>
            <h3>
              <span className="code">{String(n + 1).padStart(2, '0')}</span>
              {section.title}
              <span className={`count ${done === total ? 'ok' : ''}`}>{done}/{total}</span>
            </h3>
            {fields.map((f) => (
              <button
                key={f.id}
                type="button"
                className={`row ${active === f.id ? 'active' : ''}`}
                onClick={() => onSelect(f.id)}
              >
                <span className={`led ${!isEmpty(values[f.id]) ? 'on' : f.optional ? 'opt' : ''}`} />
                <span className="name">{f.label}</span>
                <span className="preview">{formatValue(f, values[f.id])}</span>
              </button>
            ))}
          </section>
        );
      })}
    </nav>
  );
}
