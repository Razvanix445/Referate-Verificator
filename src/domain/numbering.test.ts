import { describe, expect, it } from 'vitest';
import { referatA1 } from '../templates/referat-a1';
import { newProject, nextNumber, today } from './project';

const numbered = (n: string) => ({ ...newProject(referatA1), values: { nr_referat: n } });

describe('numerotare și dată', () => {
  it('pornește de la 635 și continuă după cel mai mare număr', () => {
    expect(nextNumber(referatA1, [])).toBe(635);
    expect(nextNumber(referatA1, [numbered('615'), numbered('')])).toBe(635);
    expect(nextNumber(referatA1, [numbered('640'), numbered('636')])).toBe(641);
  });
  it('nu refolosește numărul unui referat exportat și apoi șters', () => {
    expect(nextNumber(referatA1, [numbered('636')], 650)).toBe(651);
  });
  it('completează numărul și data de azi la un referat nou', () => {
    const { values } = newProject(referatA1, 635);
    expect(values.nr_referat).toBe('635');
    expect(values.data_referat).toBe(today());
    expect(today(new Date(2027, 0, 5, 0, 30))).toBe('2027-01-05');
  });
});
