# Transformă lista GeoNames (RO.txt, licență CC BY 4.0) în seed/maps/localitati.json.
# Sursa: https://download.geonames.org/export/dump/RO.zip
# Folosire: python scripts/import-places.py <cale către RO.txt>
import json, re, sys
from pathlib import Path

def clean(name):
    name = name.translate(str.maketrans('şţŞŢ', 'șțȘȚ'))
    return re.sub(r'^(Județul|Judeţul|Comuna|Municipiul|Orașul|Oraşul|Oraș)\s+', '', name).strip()

rows = [line.rstrip('\n').split('\t') for line in open(sys.argv[1], encoding='utf-8')]
counties = {r[10]: clean(r[1]) for r in rows if r[7] == 'ADM1'}
communes = {(r[10], r[11]): clean(r[1]) for r in rows if r[7] == 'ADM2'}

places = []
for r in rows:
    # fără localitățile istorice, dispărute sau abandonate
    if r[6] != 'P' or r[7] in ('PPLH', 'PPLQ', 'PPLW'):
        continue
    county, commune = counties.get(r[10]), communes.get((r[10], r[11]))
    if county and commune:
        places.append([county, commune, clean(r[1]), round(float(r[4]), 5), round(float(r[5]), 5)])

places.sort()
Path('seed/maps/localitati.json').write_text(json.dumps(places, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(len(places), 'localități,', len({p[0] for p in places}), 'județe')
print('județe:', sorted({p[0] for p in places}))
print('București:', [p for p in places if 'Bucure' in p[0]][:8])
print('Pribilești:', [p for p in places if p[2] == 'Pribilești'])
