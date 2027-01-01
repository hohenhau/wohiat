"""Recover dated colonial relationships omitted from the compact geometry."""
import json
from pathlib import Path
import sys

# Prefer explicit source ties to colonial powers. The source also has
# unrelated SUBJECTO values, including occupations and ethnographic groups.
aliases = {
    'UK': 'United Kingdom', 'Great Britain': 'United Kingdom',
    'United Kingdom of Great Britain and Ireland': 'United Kingdom',
    'England': 'England and Ireland', 'Spanish Habsburg': 'Spain',
    'USA': 'United States', 'Kingdom of Italy': 'Italy',
}
powers = {'United Kingdom', 'England and Ireland', 'Spain', 'France', 'Portugal',
          'Netherlands', 'Belgium', 'German Empire', 'Germany', 'United States',
          'Italy', 'Empire of Japan', 'Denmark', 'Denmark-Norway'}
# Fill gaps where a named colony is self-referential in the source.
rules = [
    (1930, 1930, 'USSR', 'Far Eastern SSR'),
    (1500, 1815, 'Spain', 'Viceroyalty of New Spain|Viceroyalty of Peru|Viceroyalty of New Granada|Viceroyalty of the Río de la Plata|Cuba (Spain)|Hispaniola (Spain)|Florida (Spain)|Santo Domingo (Spain)'),
    (1500, 1815, 'Portugal', 'Portuguese Brazil|Viceroyalty of Brazil'),
    (1565, 1878, 'Spain', 'Philippines|Cuba|Puerto Rico'),
    (1500, 1762, 'France', 'New France'),
    (1600, 1945, 'Netherlands', 'Dutch East Indies|Netherlands Indies|Dutch Guiana|Dutch settlements|Ceylon (Dutch)|Dutch Formosa|Dutch Brazil|New Amsterdam'),
    (1600, 1974, 'Netherlands', 'Suriname'),
    (1600, 2010, 'Netherlands', 'Netherlands Antilles'),
    (1600, 2010, 'France', 'French Guiana|Martinique|Guadeloupe'),
    (1707, 1945, 'United Kingdom', 'British American colonies|British Raj|British East India Company|British Guiana|British Somaliland|British East Africa|Jamaica|Gibraltar'),
    (1802, 1945, 'United Kingdom', 'Ceylon|Malta|Sierra Leone|Gambia, The'),
    (1874, 1945, 'United Kingdom', 'Malaya|Gold Coast'),
    (1894, 1945, 'United Kingdom', 'Nigeria|Uganda|Kenya'),
    (1763, 1866, 'United Kingdom', 'Quebec|Canada'),
    (1815, 1960, 'United Kingdom', 'Cape Colony|Belize|Barbados|Trinidad|Bahamas|Guyana'),
    (1858, 1945, 'United Kingdom', 'India'),
    (1880, 1945, 'United Kingdom', 'Malawi|Botswana|Swaziland|Lesotho|Rhodesia|Northern Rhodesia|Southern Rhodesia|Trinidad|Fiji'),
    (1842, 1996, 'United Kingdom', 'Hong Kong'),
    (1830, 1960, 'France', 'Algeria'),
    (1881, 1945, 'France', 'Tunisia|French Indo-China|French Indochina|French West Africa|French Equatorial Africa|French Somaliland|Djibouti|Annam|Cochin China|Madagascar (France)'),
    (1912, 1945, 'France', 'Morocco'),
    (1878, 1960, 'Portugal', 'Angola|Mozambique|Guinea-Bissau'),
    (1500, 1960, 'Portugal', 'Portuguese East Africa|Portuguese Guinea'),
    (1783, 1960, 'Spain', 'Spanish Guinea|Spanish Sahara|Spanish Morocco|Rio De Oro'),
    (1899, 1945, 'United States', 'Philippines'),
    (1899, 2010, 'United States', 'Puerto Rico|American Samoa'),
    (1908, 1945, 'Belgium', 'Belgian Congo|Zaire (Belgium)'),
    (1890, 1938, 'Italy', 'Eritrea|Italian Somaliland'),
    (1919, 1945, 'United Kingdom', 'Zambia|Zimbabwe|Malawi|Southern Rhodesia|Northern Rhodesia|Kenya|Nigeria|Uganda|Ghana|Tanzania, United Republic of'),
    (1895, 1944, 'Empire of Japan', 'Taiwan'),
    (1910, 1944, 'Empire of Japan', 'Korea'),
]
root = Path(sys.argv[1])
result = {}
for row in json.loads((root/'years.json').read_text())['years']:
    year = int(row['year'])
    if year < 1500:
        continue
    features = json.loads((root/'history'/row['filename']).read_text())['features']
    links = {}
    for feature in features:
        p = feature['properties']
        name = (p.get('NAME') or '').strip()
        if not name or name.startswith(('Germany (','Korea (','Japan (')):
            continue
        parent = p.get('SUBJECTO')
        parent = aliases.get(parent, parent)
        if parent in powers and parent != name:
            links[name] = parent
        for start, end, owner, names in rules:
            if start <= year <= end and name in names.split('|'):
                links[name] = owner
    # These Lower Congo polygons depict Kongo around Mbanza Kongo.
    # The source's French dependency is inconsistent with that location.
    if year in (1878, 1880):
        links.pop('Congo', None)
    if year==1715:
        links.pop('Hindu kingdoms', None)
    # A non-contiguous province of Germany, also split out in interwar.js.
    if year in (1920, 1930, 1938):
        links['East Prussia'] = 'Germany'
    if year >= 1997:
        links.pop('Hong Kong', None)
    if year == 1500:
        links.pop('England', None)
    if year == 1938:
        links.update({'Cambodia':'France', 'Cochin China':'France'})
    if links:
        result[year] = links
out = Path(__file__).resolve().parents[1]/'data/affiliations.js'
out.write_text('const affiliations = ' + json.dumps(result, indent=2, ensure_ascii=False) + '\n')
