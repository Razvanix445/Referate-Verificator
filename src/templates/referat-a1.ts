import type { Template } from '../domain/types';
import { JUDETE } from './judete';

const f = (field: string) => ({ field });
const tab = { tab: true } as const;

export const FAZE = ['PAC', 'PAC + PTh', 'PTh', 'PTh + DE', 'DE'];

export const referatA1: Template = {
  id: 'referat-a1',
  code: 'A1',
  name: 'Referat de verificare – cerința A1',
  description: 'Rezistență mecanică și stabilitate: construcții din beton, beton armat, zidărie, lemn.',
  summary: (values) => {
    const text = (id: string) => (typeof values[id] === 'string' ? (values[id] as string) : '');
    return {
      number: text('nr_referat'),
      date: text('data_referat').split('-').reverse().join('.'),
      client: text('investitor'),
      place: [text('sat'), text('uat'), text('judet')].filter(Boolean).join(', '),
      title: text('titlu'),
    };
  },
  numbering: { field: 'nr_referat', start: 635 },
  sections: [
    { id: 'antet', title: 'Antet și proiect' },
    { id: 'identificare', title: 'Date de identificare' },
    { id: 'amplasament', title: 'Amplasament' },
    { id: 'seism', title: 'Încadrare și încărcări' },
    { id: 'constructie', title: 'Construcția' },
    { id: 'documente', title: 'Documente și concluzii' },
  ],
  fields: [
    { id: 'nr_referat', section: 'antet', label: 'Număr referat', type: 'text', hint: 'nr.' },
    { id: 'data_referat', section: 'antet', label: 'Data referatului', type: 'date', hint: 'data', initial: 'today' },
    { id: 'nr_proiect', section: 'antet', label: 'Număr proiect', type: 'text', hint: 'nr. proiect' },
    { id: 'an_proiect', section: 'antet', label: 'Anul proiectului', type: 'number', hint: 'an' },
    { id: 'titlu', section: 'antet', label: 'Titlul proiectului', type: 'multiline', hint: 'titlul proiectului' },
    { id: 'faza', section: 'antet', label: 'Faza', type: 'select', options: FAZE, hint: 'faza', initial: 'PAC' },

    { id: 'proiectant_general', section: 'identificare', label: 'Proiectant general', type: 'text', hint: 'proiectant general', remember: true },
    { id: 'proiectant_rez', section: 'identificare', label: 'Proiectant rezistență (ing.)', type: 'text', hint: 'nume inginer', remember: true },
    { id: 'investitor', section: 'identificare', label: 'Investitor', type: 'multiline', hint: 'investitor' },

    { id: 'judet', section: 'amplasament', label: 'Județ', type: 'select', options: JUDETE, hint: 'județ', initial: 'Maramureș' },
    { id: 'uat_tip', section: 'amplasament', label: 'Tip localitate', type: 'select', options: ['com.', 'oraș', 'mun.'], hint: 'com./oraș', initial: 'com.' },
    { id: 'uat', section: 'amplasament', label: 'Comună / oraș', type: 'text', hint: 'comuna sau orașul', remember: true },
    { id: 'sat', section: 'amplasament', label: 'Sat / stradă', type: 'text', hint: 'sat, stradă sau cartier', optional: true, remember: true },
    { id: 'nr_amplasament', section: 'amplasament', label: 'Număr', type: 'text', hint: 'nr.', optional: true },

    { id: 'cc', section: 'seism', label: 'Clasa de consecință', type: 'select', options: ['CC1', 'CC2', 'CC3', 'CC4'], hint: 'CC' },
    { id: 'nvp', section: 'seism', label: 'Nivel de verificare', type: 'select', options: ['NVP1', 'NVP2', 'NVP3', 'NVP4'], hint: 'NVP' },
    { id: 'ag', section: 'seism', label: 'Accelerația terenului ag', type: 'text', hint: 'ag', map: 'ag', source: 'P100-1/2013, harta de zonare seismică' },
    { id: 'importanta', section: 'seism', label: 'Clasa de importanță-expunere', type: 'select', options: ['I', 'II', 'III', 'IV'], hint: 'clasa' },
    { id: 'sk', section: 'seism', label: 'Încărcarea din zăpadă sk', type: 'text', hint: 'sk', map: 'sk', source: 'CR 1-1-3/2012, harta de zăpadă' },
    { id: 'qb', section: 'seism', label: 'Presiunea vântului qb', type: 'text', hint: 'qb', map: 'qb', source: 'CR 1-1-4/2012, harta de vânt' },
    { id: 'p_teren', section: 'seism', label: 'p̄conv teren (kPa)', type: 'number', hint: 'p̄conv', source: 'Aviz / studiu geotehnic' },
    { id: 'natura_teren', section: 'seism', label: 'Natura terenului', type: 'select', custom: true, hint: 'natura terenului', source: 'Aviz / studiu geotehnic', options: ['praf nisipos', 'argilă', 'argilă prăfoasă', 'praf argilos', 'nisip', 'pietriș cu nisip', 'rocă'] },

    { id: 'tip_constructie', section: 'constructie', label: 'Construcție', type: 'select', options: ['propusă', 'existentă'], hint: 'propusă/existentă', initial: 'propusă' },
    { id: 'regim', section: 'constructie', label: 'Regim de înălțime', type: 'select', custom: true, hint: 'regim de înălțime', options: ['parter', 'parter + mansardă', 'parter + etaj', 'demisol + parter', 'subsol + parter', 'parter + etaj + mansardă'] },
    { id: 'suprafata', section: 'constructie', label: 'Suprafață desfășurată (mp)', type: 'number', hint: 'suprafața' },
    { id: 'fundatii', section: 'constructie', label: 'Fundații', type: 'multi', custom: true, hint: 'tipul fundațiilor', options: ['continue beton armat', 'continue beton simplu', 'izolate beton armat', 'radier general'] },
    { id: 'suprastructura', section: 'constructie', label: 'Suprastructură', type: 'multi', custom: true, hint: 'suprastructura', options: ['zidărie confinată', 'cadre beton armat', 'structură metalică', 'structură din lemn', 'planșeu beton armat peste parter', 'planșeu din lemn', 'șarpantă lemn în două ape', 'șarpantă lemn în patru ape', 'acoperiș tip terasă'] },

    { id: 'parte_scrisa', section: 'documente', label: 'Parte scrisă', type: 'multi', custom: true, hint: 'piese scrise', options: ['Memoriu arhitectură', 'Memoriu rezistență', 'studiu geotehnic', 'caiet de sarcini', 'breviar de calcul'] },
    { id: 'parte_desenata', section: 'documente', label: 'Parte desenată', type: 'multi', custom: true, join: '; ', hint: 'piese desenate', options: ['Planșe arhitectură', 'Planșe rezistență', 'Plan fundații', 'Detalii fundații', 'Plan cofraj și armare planșeu', 'Plan șarpantă'] },
    { id: 'faza_exec', section: 'documente', label: 'Faza pentru planurile de execuție', type: 'select', options: FAZE, hint: 'faza', initial: 'PTh + DE' },
    { id: 'conditii', section: 'documente', label: 'Condiții suplimentare', type: 'lines', hint: 'scrie condiția', optional: true, addLabel: 'adaugă condiție' },
  ],
  header: [
    ['Numele și prenumele verificatorului atestat:', tab, 'Nr. ', f('nr_referat'), ' Data ', f('data_referat')],
    [{ setting: 'verificator' }, ', ', { setting: 'atestat' }, tab, 'Conform registrului de evidență'],
    ['Firma : ', { setting: 'firma' }],
    [{ setting: 'contact' }],
  ],
  body: [
    { id: 'titlu', style: 'title', bold: true, parts: ['REFERAT'] },
    { id: 'obiect', style: 'text', parts: ['privind verificarea de calitate la cerința A1 – Rezistență mecanică și stabilitate pentru construcții civile, industriale, agricole, energetice, miniere, pentru telecomunicații și construcții aferente rețelelor edilitare și de gospodărire comunală cu structura de rezistență din beton, beton armat, zidărie, lemn.'] },
    { id: 'proiect', style: 'text', bold: true, italic: true, parts: ['a proiectului cu nr. ', f('nr_proiect'), '/', f('an_proiect'), ' “', f('titlu'), '”, faza ', f('faza'), ':'] },

    { id: 'h1', style: 'number', bold: true, italic: true, parts: ['Date de identificare:'] },
    { id: 'pg', style: 'dash', parts: ['Proiectant general: ', f('proiectant_general'), ' ;'] },
    { id: 'pr', style: 'dash', parts: ['Proiectant de specialitate rezistență: ing. ', f('proiectant_rez'), ' ;'] },
    { id: 'inv', style: 'dash', parts: ['Investitor: ', f('investitor'), ';'] },
    { id: 'amp', style: 'dash', parts: ['Amplasament: județ ', f('judet'), ', ', f('uat_tip'), ' ', f('uat'), { field: 'sat', before: (v) => (v.uat_tip === 'com.' ? ', sat ' : ', '), add: (v) => (v.uat_tip === 'com.' ? 'sat' : 'stradă / cartier') }, { field: 'nr_amplasament', before: ', nr.', add: () => 'număr' }, ';'] },

    { id: 'h2', style: 'number', bold: true, italic: true, parts: ['Caracteristicile principale ale proiectului și ale construcțiilor:'] },
    { id: 'cc', style: 'check', parts: ['Clasa de consecință ', f('cc'), ', nivel de verificare ', f('nvp'), ';'] },
    { id: 'ag', style: 'check', parts: ['Condiții seismice (P-100-1/2013): a', { sub: 'g' }, '=', f('ag'), '; Clasa de importanță-expunere: ', f('importanta')] },
    { id: 'sk', style: 'check', parts: ['Zonă de încărcare din zăpadă (CR1-1-3/2012): s', { sub: 'k' }, '=', f('sk'), ' kN/m', { sup: '2' }] },
    { id: 'qb', style: 'check', parts: ['Presiunea de referință a vântului (CR1-1-4/2012): q', { sub: 'b' }, '=', f('qb'), ' kPa'] },
    { id: 'teren', style: 'check', parts: ['Natură teren (aviz geotehnic): ', { overline: ['p', 'conv'] }, '=', f('p_teren'), 'kPa, ', f('natura_teren'), ' ;'] },
    { id: 'constr', style: 'check', parts: ['Construcție ', f('tip_constructie'), ' cu regim de înălțime ', f('regim'), ', suprafață desfășurată de ', f('suprafata'), 'mp, fundații ', f('fundatii'), ', suprastructură: ', f('suprastructura'), '.'] },

    { id: 'h3', style: 'number', bold: true, italic: true, parts: ['Documente care se prezintă la verificare:'] },
    { id: 'ps', style: 'dash', parts: ['Parte scrisă: ', f('parte_scrisa'), ';'] },
    { id: 'pd', style: 'dash', parts: ['Parte desenată: ', f('parte_desenata'), ';'] },

    { id: 'h4', style: 'number', bold: true, italic: true, parts: ['Concluzii asupra verificării:'] },
    { id: 'concl', style: 'text', parts: ['În urma verificării se consideră proiectul corespunzător pentru faza ', f('faza'), ' semnându-se și ștampilându-se conform îndrumătorului, cu următoarele condiții obligatorii a fi introduse în proiect prin grija investitorului de către proiectant:'] },
    { id: 'exec', style: 'dash', parts: ['Planurile complete pentru execuție se vor prezenta spre verificare în faza ', f('faza_exec'), ' ;'] },
    { id: 'cond', style: 'dash', repeat: 'conditii', parts: [] },
  ],
  closing: [
    ['Am primit 2 exemplare', tab, 'Am predat 2 exemplare'],
    ['Investitor / Proiectant', tab, 'Verificator tehnic atestat'],
    ['', tab, '(numele și semnătura)'],
    ['', tab, { setting: 'verificator' }],
  ],
};
