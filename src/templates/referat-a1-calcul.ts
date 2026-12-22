import type { Template } from '../domain/types';
import { FAZE, referatA1 } from './referat-a1';

const f = (field: string) => ({ field });

/** Câmpurile comune se preiau din formularul simplu, ca hărțile și amplasamentul să meargă la fel. */
const shared = (...ids: string[]) => ids.map((id) => referatA1.fields.find((field) => field.id === id)!);

export const referatA1Calcul: Template = {
  id: 'referat-a1-calcul',
  code: 'A1+N',
  name: 'Referat A1 – cu note de calcul',
  description: 'Cerința A1, cu mai multe construcții, note de calcul și imagini din programul de calcul.',
  numbering: referatA1.numbering,
  summary: referatA1.summary,
  sections: [
    { id: 'antet', title: 'Antet și proiect' },
    { id: 'identificare', title: 'Date de identificare' },
    { id: 'amplasament', title: 'Amplasament' },
    { id: 'seism', title: 'Încadrare și încărcări' },
    { id: 'constructie', title: 'Construcții' },
    { id: 'documente', title: 'Documente' },
    { id: 'calcul', title: 'Note de calcul' },
    { id: 'concluzii', title: 'Concluzii' },
  ],
  fields: [
    ...shared('nr_referat', 'data_referat', 'nr_proiect', 'an_proiect', 'titlu'),
    { id: 'faza', section: 'antet', label: 'Faza', type: 'select', options: FAZE, hint: 'faza', initial: 'PTh' },

    ...shared('proiectant_general'),
    { id: 'firma_rez', section: 'identificare', label: 'Firma de proiectare rezistență', type: 'text', hint: 'firma de rezistență', optional: true, remember: true },
    ...shared('proiectant_rez', 'investitor'),

    ...shared('judet', 'uat_tip', 'uat', 'sat', 'nr_amplasament'),

    ...shared('cc', 'nvp', 'ag', 'importanta', 'sk', 'qb', 'p_teren', 'natura_teren'),

    ...shared('constr_tip', 'constructii', 'sisteme'),

    { id: 'parte_scrisa', section: 'documente', label: 'Parte scrisă', type: 'multi', custom: true, hint: 'piese scrise', options: ['Memoriu de rezistență', 'studiu geotehnic', 'Memoriu arhitectură', 'breviar de calcul', 'caiet de sarcini'] },
    { id: 'piese_desenate', section: 'documente', label: 'Piese desenate', type: 'multiline', hint: 'ex. Planșe rezistență – Nivel: fundații; placa peste parter' },

    { id: 'materiale', section: 'calcul', label: 'Materiale', type: 'multiline', hint: 'ex. beton C25/30, oțel beton S500, zidărie autoportantă' },
    { id: 'metoda', section: 'calcul', label: 'Metoda de calcul seismic', type: 'multiline', hint: 'ex. calcul modal cu spectre de răspuns' },
    { id: 'incarcare_utila', section: 'calcul', label: 'Încărcare utilă (kN/mp)', type: 'text', hint: 'ex. 4' },
    { id: 'figuri', section: 'calcul', label: 'Imagini din calcul', type: 'images', hint: 'imagini', optional: true },

    { id: 'faza_exec', section: 'concluzii', label: 'Faza pentru planurile de execuție', type: 'select', options: FAZE, hint: 'faza', initial: 'DE' },
    { id: 'conditii', section: 'concluzii', label: 'Condiții suplimentare', type: 'lines', hint: 'scrie condiția', optional: true, addLabel: 'adaugă condiție', initial: ['Proiectantul, în cadrul asistenței tehnice, trebuie să supervizeze întocmirea și adaptarea funcțională a tuturor detaliilor de execuție;'] },
  ],
  header: referatA1.header,
  body: [
    { id: 'titlu', style: 'title', bold: true, parts: ['REFERAT'] },
    { id: 'obiect', style: 'text', parts: [{ strong: 'privind verificarea de calitate la cerința A1' }, ' – Rezistență mecanică și stabilitate pentru construcții civile, industriale, agricole, energetice, miniere, pentru telecomunicații și construcții aferente rețelelor edilitare și de gospodărire comunală cu structura de rezistență din beton, beton armat, zidărie, lemn,'] },
    { id: 'proiect', style: 'text', bold: true, italic: true, parts: ['a proiectului cu nr. ', f('nr_proiect'), '/', f('an_proiect'), ' “', f('titlu'), '”, faza ', f('faza'), ':'] },

    { id: 'h1', style: 'number', bold: true, italic: true, parts: ['Date de identificare:'] },
    { id: 'pg', style: 'dash', parts: ['Proiectant general: ', f('proiectant_general'), ' ;'] },
    { id: 'pr', style: 'dash', parts: ['Proiectant de specialitate rezistență: ', f('firma_rez'), { field: 'proiectant_rez', before: (v) => (v.firma_rez ? ' , ing. ' : 'ing. ') }, ' ;'] },
    { id: 'inv', style: 'dash', parts: ['Investitor: ', f('investitor'), ';'] },
    referatA1.body.find((b) => b.id === 'amp')!,

    { id: 'h2', style: 'number', bold: true, italic: true, parts: ['Caracteristicile principale ale proiectului și ale construcțiilor:'] },
    ...referatA1.body.filter((b) => ['cc', 'ag', 'sk', 'qb', 'teren', 'constr', 'constr_lista', 'sistem', 'sistem_lista'].includes(b.id)),

    { id: 'h3', style: 'number', bold: true, italic: true, parts: ['Documente care se prezintă la verificare:'] },
    { id: 'ps', style: 'dash', parts: ['Piese scrise: ', f('parte_scrisa'), ';'] },
    { id: 'pd', style: 'dash', parts: ['Piese desenate: ', f('piese_desenate'), '.'] },

    { id: 'h4', style: 'number', bold: true, italic: true, parts: ['Note de calcul:'] },
    { id: 'mat', style: 'indent', parts: ['Materiale: ', f('materiale')] },
    { id: 'met', style: 'indent', italic: true, parts: ['Metoda de calcul structural seismic: ', f('metoda')] },
    { id: 'util', style: 'indent', italic: true, parts: ['Încărcare utilă = ', f('incarcare_utila'), ' kN/mp'] },
    { id: 'figuri', style: 'figures', figures: 'figuri', parts: [] },

    { id: 'h5', style: 'number', bold: true, italic: true, parts: ['Concluzii asupra verificării:'] },
    { id: 'concl', style: 'indent', parts: ['În urma verificării se consideră proiectul corespunzător pentru faza ', f('faza'), ', semnându-se și ștampilându-se conform îndrumătorului, cu următoarele condiții obligatorii a fi introduse în proiect prin grija investitorului de către proiectant:'] },
    { id: 'exec', style: 'dash', parts: ['Planurile complete pentru execuție se vor prezenta spre verificare în faza ', f('faza_exec'), ' ;'] },
    { id: 'cond', style: 'dash', repeat: 'conditii', parts: [] },
  ],
  // în modelul acestui referat numele nu se tipărește sub semnătură
  closing: referatA1.closing.slice(0, 3),
};
