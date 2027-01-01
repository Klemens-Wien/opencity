"""Schritt 3: Rasterkarte (4 m/px) für Fernterrain, Minimap und Weltkarte."""
from common import *
import pickle, sys, json, gzip
from PIL import Image, ImageDraw
OUT=sys.argv[1]; S=.5; Wd=int((CX1-CX0)*CH*S); Hd=int((CZ1-CZ0)*CH*S)
COL={0:(92,92,96),1:(122,118,112),2:(168,162,152),3:(128,127,125),4:(92,112,58),5:(56,74,38),6:(160,148,122),7:(62,88,96),8:(150,134,86),9:(190,172,134),10:(84,116,60),11:(112,118,62),12:(104,98,92),13:(98,99,102),14:(150,148,142),15:(132,126,118),17:(92,112,58)}
im=Image.new('RGB',(Wd,Hd),COL[4]); d=ImageDraw.Draw(im); t=lambda r:[((x-CX0*CH)*S,(z-CZ0*CH)*S) for x,z in r.coords]
for g in pickle.load(open(f'{GEO}/cov.pkl','rb')):
    for l,p in g:
        if p.interiors:
            x0,z0,x1,z1=p.bounds; ox,oz=int((x0-CX0*CH)*S)-1,int((z0-CZ0*CH)*S)-1; w,h=int((x1-x0)*S)+4,int((z1-z0)*S)+4
            m=Image.new('L',(w,h),0); e=ImageDraw.Draw(m); q=lambda r:[(a-ox,b-oz) for a,b in t(r)]; e.polygon(q(p.exterior),fill=255); [e.polygon(q(r),fill=0) for r in p.interiors]; im.paste(COL[l],(ox,oz),m)
        else: d.polygon(t(p.exterior),fill=COL[l])
bld,lms=pickle.load(open(f'{GEO}/buildings.pkl','rb'))
for b in bld:
    c=(128,70,54) if b['old'] and b['seed']&3 else (104,92,88) if b['old'] else (140,92,72) if b['s']==10 else (150,148,144); k=.85+b['seed']/255*.3
    if isinstance(b.get('rc'),list): c,k=b['rc'],.98      # echte Dachfarbe
    d.polygon(t(b['g'].exterior),fill=tuple(int(v*k) for v in c))
    for r in b['g'].interiors: d.polygon(t(r),fill=(112,112,104))
# höchstens 4096 px je Seite
M=43; k=CH*S/M; im=im.resize((round(Wd/k),round(Hd/k)),Image.LANCZOS); im.save(f'{OUT}/map.webp',quality=82,method=6); print(im.size)
