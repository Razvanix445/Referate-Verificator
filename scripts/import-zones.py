# Transformă hărțile interactive (KML) în seed/maps/zonare.json.
# Folosire: python scripts/import-zones.py <folder cu ag.kml, sk.kml, qb.kml>
import json, re, sys
from pathlib import Path
from xml.etree import ElementTree as ET

NS = '{http://www.opengis.net/kml/2.2}'

def ring(boundary):
    text = boundary.findtext('.//' + NS + 'coordinates')
    return [[round(float(v), 5) for v in point.split(',')[:2]] for point in text.split()]

result = {}
for kind in ('ag', 'sk', 'qb'):
    zones = []
    for placemark in ET.parse(Path(sys.argv[1]) / f'{kind}.kml').getroot().iter(NS + 'Placemark'):
        polygons = list(placemark.iter(NS + 'Polygon'))
        if not polygons:
            continue
        value = re.search(rf'{kind}\s*([=≥>])\s*([\d,]+g?)', placemark.findtext(NS + 'description'))
        assert value, placemark.findtext(NS + 'description')
        text = value[2] if value[1] == '=' else value[1] + value[2]
        for polygon in polygons:
            zones.append({
                'value': text,
                'outer': ring(polygon.find(NS + 'outerBoundaryIs')),
                'holes': [ring(h) for h in polygon.findall(NS + 'innerBoundaryIs')],
            })
    result[kind] = zones
    print(kind, len(zones), 'poligoane')

Path('seed/maps/zonare.json').write_text(json.dumps(result, separators=(',', ':'), ensure_ascii=False), encoding='utf-8')
