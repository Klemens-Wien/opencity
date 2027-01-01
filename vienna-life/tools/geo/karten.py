"""Schreibt die Kartenmaße aller fertigen Reiseziele nach src/reise/karten.json"""
import json, os
W = json.load(open('tools/geo/reiseziele.json')); o = {}
for z in W:
    p = f'public/{z}/meta.json'
    if os.path.exists(p): m = json.load(open(p)); o[z] = {k: m[k] for k in ('cx0','cx1','cz0','cz1','hs','hy','off','lon0','lat0','kx','ky')}
json.dump(o, open('src/reise/karten.json', 'w'), indent=1); print(list(o))
