# Referate Verificator

Aplicație de desktop (Electron + React + TypeScript) pentru referatele de verificare la cerința A1.
Alegi formularul din meniu, completezi direct pe pagina A4 și salvezi PDF sau Word. Referatele se păstrează automat
în „Referatele mele”, de unde pot fi redeschise. Temă deschisă sau închisă.

## Pornire

    npm install
    npm start          # construiește și pornește aplicația
    npm run dev        # pentru dezvoltare, cu reîncărcare automată
    npm run dist       # face instalatorul .exe în release/

## Verificare

    npm run typecheck
    npm test
    npm run smoke      # pornește aplicația cu date izolate; capturi și PDF în smoke-out/

## Structură

| Loc | Conținut |
|---|---|
| `src/templates/` | formularele: câmpuri, liste de valori, textul documentului |
| `src/domain/` | valori, progres, proiecte, zone (ag, sk, qb) |
| `src/ui/` | pagina A4, structura, panoul de proprietăți, setări |
| `electron/` | fereastra, fișiere, export PDF |
| `seed/maps/` | hărțile de zonare și lista localităților |
| `seed/*.local.*` | date personale inițiale (nu intră în git) |

Un formular nou se adaugă ca fișier în `src/templates/` și se trece în `src/templates/index.ts`; apare singur în meniu.

## Date

PDF-urile se salvează în `Documente\Referate Verificator`. Referatele (`referate\*.json`), setările, zonele reținute și hărțile încărcate stau în `%APPDATA%\Referate Verificator`.
Valorile ag, sk, qb se completează din numele localității (centrul satului), din coordonatele terenului sau din
localitățile reținute de tine; verifică-le. Lista localităților (`seed/maps/localitati.json`) vine de la
[GeoNames](https://www.geonames.org/) (CC BY 4.0) și se generează cu `python scripts/import-places.py <RO.txt>`.

Hărțile (`seed/maps/`, incluse în depozitul privat; nu le publica fără acordul autorilor) provin de la
<https://www.encipedia.org/articole/proiectare/resurse-utile/harti-de-zonare> (autor hărți: UTCB).
Imaginile sunt fișierele PNG din pagini, iar `zonare.json` se generează din hărțile interactive:
`python scripts/import-zones.py <folder cu ag.kml, sk.kml, qb.kml>`. Au caracter informativ.

## Reguli de completare

- Numărul referatului pornește de la 635 și crește cu fiecare referat, la comun pentru ambele formulare (se poate modifica de mână).
- Formularul cu note de calcul primește imagini PNG/JPG: buton, Ctrl+V sau tragere peste pagină. Se păstrează în folderul aplicației.
- Data este cea de azi la crearea referatului.
- PDF-ul și Word-ul se salvează în folderul ales în Setări (implicit `Documente\Referate Verificator`).

