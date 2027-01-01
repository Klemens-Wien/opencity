"""Baustile der Reiseziele: Fassadenart, Putz- und Dachfarben nach Ort, Höhe und Grundfläche. Alles aus der Hausnummer gewürfelt, damit jeder Lauf gleich ausfällt."""
import math
h6 = lambda *c: '#%02x%02x%02x' % c
# Putzfarben je Ort
PUTZ = dict(
 riviera=[(238,214,168),(232,196,140),(226,178,128),(214,150,112),(236,206,182),(244,230,204),(240,222,190),(222,164,130),(246,240,226),(230,204,160),(208,140,104),(242,226,212)],
 riviera_neu=[(244,240,230),(238,232,218),(232,224,208),(248,246,240),(226,214,196),(240,228,210)],
 alpen=[(246,242,232),(240,232,214),(236,222,192),(228,206,166),(244,238,226),(222,196,150),(238,214,186),(232,226,214)], alpen_holz=[(112,74,46),(96,62,38),(126,88,56),(84,56,36),(142,104,70)],
 zuerich=[(222,214,196),(208,202,188),(232,226,212),(214,198,170),(196,196,188),(226,210,184),(206,188,162),(236,232,222),(190,182,170)],
 dubai=[(232,218,192),(224,206,176),(240,230,210),(214,196,168),(246,240,228),(228,212,190)],
 london=[(168,104,80),(154,92,72),(186,150,108),(196,164,120),(176,118,90),(206,182,142)], london_weiss=[(240,236,226),(236,230,216),(244,242,234)], london_stein=[(214,206,188),(204,196,178),(222,214,198)],
 paris=[(228,214,186),(222,206,176),(234,222,198),(216,200,172),(230,218,194),(224,210,184)])
ZIEGEL = [(176,98,66),(188,112,76),(168,90,62),(196,124,88),(182,106,74),(160,88,62)]
DACH = dict(riviera=ZIEGEL, alpen=[(96,92,88),(110,104,98),(84,80,78),(120,112,102)], zuerich=[(122,72,54),(110,66,50),(134,82,60),(98,62,50),(90,86,84)], dubai=[(226,214,192),(214,204,186),(200,192,178)], london=[(78,80,86),(90,90,94),(70,72,78),(112,74,60)], paris=[(118,126,134),(108,116,124),(128,136,142),(98,106,114)])
def pick(L, r): return L[int(r.integers(len(L)))]
def stil(z, o, f, a, u, c, h):
    k = o['cls']; n = (o['name'] or '').lower(); hotel = 'hotel' in n or 'hôtel' in n or k == 'hotel'; d = math.hypot(c[0], c[1])
    halle = k in ('industrial', 'warehouse', 'hangar', 'retail', 'supermarket', 'parking') or f <= 2 and a > 1600
    if z == 'riviera':
        if f >= 9: return 'modern' if u < .9 else 'glass'
        if halle and not hotel and d > 2500: return 'indus' if f <= 2 else 'office'
        if f <= 2 and a < 420: return 'house'
        if hotel: return 'rich' if u < .8 else 'modern'
        if k in ('office', 'commercial'): return 'office'
        if f <= 6: return 'rich' if u < .22 else 'baroque' if u < .44 else 'bieder' if u < .56 else 'plain' if u < .7 else 'post' if u < .84 else 'modern'
        return 'modern' if u < .8 else 'post'
    if z == 'alpen':
        if halle and not hotel: return 'indus' if f <= 2 else 'post'
        if f >= 4 or a > 700: return 'rich' if hotel and u < .6 else 'plain' if u < .45 else 'post' if u < .8 else 'modern'
        return 'house'
    if z == 'zuerich':
        if f >= 11: return 'glass' if u < .5 else 'modern'
        if halle and d > 2500: return 'indus' if f <= 2 else 'office'
        if k in ('office', 'commercial') and d > 900: return 'office' if u < .75 else 'glass'
        if d < 700: return 'bieder' if u < .45 else 'baroque' if u < .62 else 'rich' if u < .9 else 'plain'
        if d < 2600 and f >= 3: return 'rich' if u < .42 else 'plain' if u < .62 else 'post' if u < .82 else 'modern'
        if f <= 2 and a < 260: return 'house'
        return 'post' if u < .45 else 'modern' if u < .8 else 'plain'
    if z == 'dubai':
        if f >= 12 or (h or 0) > 45: return 'glass' if u < .72 else 'modern'
        if halle: return 'indus' if f <= 2 and k != 'retail' else 'glass'
        if f >= 4: return 'glass' if u < .3 else 'modern' if u < .8 else 'office'
        return 'modern'
    if z == 'london':
        if f >= 11: return 'glass' if u < .7 else 'modern'
        if halle and a > 1200 and d > 2500: return 'indus' if f <= 2 else 'office'
        if k in ('office', 'commercial') or a > 2200: return 'glass' if u < .4 else 'office' if u < .7 else 'rich'
        if f <= 2 and a < 200: return 'house' if u < .3 else 'bieder'
        return 'bieder' if u < .46 else 'plain' if u < .62 else 'rich' if u < .82 else 'post' if u < .93 else 'modern'
    if z == 'paris':
        if f >= 12: return 'glass' if u < .35 else 'modern'
        if halle and a > 1600 and d > 4000: return 'indus' if f <= 2 else 'office'
        if f <= 2 and a < 220: return 'house'
        if f >= 4: return 'rich' if u < .74 else 'plain' if u < .88 else 'modern' if d > 1800 else 'rich'
        return 'plain' if u < .6 else 'post'
    return 'plain'
# Fürstentum Monaco: Die Karte kennt viele Geschoßzahlen nicht. Hier stehen sonst dicht gedrängte, flach gedeckte Wohnhäuser; der Felsen mit der Altstadt bleibt niedrig.
import shapely
MONACO = shapely.Polygon([(-1400,1700),(-1350,1350),(-950,700),(-760,250),(-430,-300),(-130,-700),(250,-950),(650,-1500),(1050,-1500),(900,-700),(600,-300),(450,600),(300,1000),(-200,1050),(-500,1400),(-1000,1700)])
ROCHER = shapely.box(-430, 690, 150, 1010)
# Bekannte Häuser: Mittelpunkt, Umkreis -> Geschoße, Art, Putz
BEKANNT = [(278,-108,25,7,'modern','#f1ece0'), (48,-35,25,7,'rich','#f3ead6'), (178,39,25,8,'modern','#efe6d6'), (107,116,25,5,'modern','#f8f7f3'), (132,-297,20,8,'glass',None), (115,-237,20,7,'glass',None), (292,-290,20,13,'modern','#f4f1ea'), (-121,650,25,6,'modern','#ece3d2'), (257,456,30,1,'office','#e9e4da'), (253,175,30,1,'office','#e9e4da'), (49,229,15,3,'modern','#f4f0e6'), (21,828,20,4,'rich','#f0e0bc')]
def monaco(o, f, a, u, c, h, s):
    p = shapely.Point(*c)
    if not MONACO.contains(p): return f, s
    for x, z, r, n, t, k in BEKANNT:
        if math.hypot(c[0]-x, c[1]-z) < r and a > 900: o['fc'] = k or o.get('fc'); return n, t
    if s in ('stone', 'green', 'shed', 'indus'): return f, s
    lang = o['g'].length / 2
    if lang > 150 and a / lang < 20 and o['f'] is None: return 1, 'office'       # Kaimauern und Molen mit Magazinen
    if ROCHER.contains(p): return min(f, 5), ('baroque' if u < .4 else 'plain' if u < .75 else 'rich')
    if o['f'] is None and not h and a > 110: f = max(f, 4 + int(u * 97) % 3 if a < 300 else 6 + int(u * 97) % 6)
    if f >= 8: return f, 'modern' if u < .93 else 'glass'
    if f >= 4: return f, 'modern' if u < .6 else 'rich' if u < .84 else 'plain'
    return f, s
def farbe(z, o, s, f, a, r):
    u = float(r.random())
    if not o.get('fc') and s not in ('glass', 'indus', 'green', 'shed'):
        L = PUTZ.get(z, PUTZ['zuerich'])
        if z == 'riviera' and s in ('modern', 'post', 'office'): L = PUTZ['riviera_neu']
        if z == 'riviera' and s == 'house' and u < .45: L = PUTZ['riviera_neu']
        if z == 'alpen' and s == 'house' and u < .42: L = PUTZ['alpen_holz']; o['fm'] = o.get('fm') or 'wood'
        if z == 'london' and not o.get('fm'):
            if s == 'rich' and u < .6: L = PUTZ['london_stein']
            elif u < .2: L = PUTZ['london_weiss']
            else: o['fm'] = 'brick'
        o['fc'] = h6(*pick(L, r))
    if not o.get('rc') and (s in ('rich', 'plain', 'baroque', 'bieder', 'jugend', 'house', 'stone') or z in ('paris', 'alpen') and s == 'post'): o['rc'] = h6(*pick(DACH[z], r))
    elif not o.get('rc') and z == 'dubai': o['rc'] = h6(*pick(DACH[z], r))
def dachform(z, o):
    s = o['s']; F = o['F']
    if s in (9, 8, 11, 15, 12): return None
    if z == 'dubai': return 'flat'
    if z == 'riviera': return 'flat' if s == 7 or s == 5 and o['seed'] < 170 or s == 10 and o['seed'] < 60 or F >= 8 else 'hipped'
    if z == 'alpen': return 'gabled' if s == 10 else ('flat' if s == 7 and o['seed'] < 120 or F >= 8 else 'hipped')
    if z == 'paris': return 'mansard' if s in (0, 1, 2) and F <= 9 else ('flat' if s in (7, 5) else 'hipped')
    if z == 'london': return 'flat' if s == 7 or s == 5 else 'hipped'
    return 'flat' if s == 7 or s == 5 and o['seed'] < 60 or F >= 9 else 'hipped'
