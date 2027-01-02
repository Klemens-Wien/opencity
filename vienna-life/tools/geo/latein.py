"""Namen aus Tokio, Hongkong und Singapur in lateinischer Schrift: englischer Name der Karte, sonst der lateinische Teil, sonst japanische Umschrift."""
import re
CJK=re.compile(r'[\u0e00-\u0e7f\u0b80-\u0bff\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]+')
_k=None
def _roma(t):
    global _k
    if _k is None:
        import pykakasi; _k=pykakasi.kakasi()
    t=re.sub('通り$','ドオリ',t); w=' '.join(x['hepburn'].strip().capitalize() for x in _k.convert(t) if x['hepburn'].strip()); w=re.sub('ou','o',w); w=re.sub('oo','o',w); w=re.sub('uu','u',w); w=re.sub(r'\s*Doori$|\s*Dori$','-dori',w)
    w=re.sub(r'(\S+) (Ichi|Ni|San|Yon|Go|Roku)chome',lambda m:m[1]+' '+str('Ichi Ni San Yon Go Roku'.split().index(m[2])+1),w); return re.sub(r'\s+',' ',w).strip()
def latein(n):
    if not n or not n.get('primary'): return n
    p=n['primary']; c=dict(n.get('common') or []); e=c.get('en') or c.get('ja-Latn') or c.get('ja_rm')
    if e and not CJK.search(e): q=e
    elif not CJK.search(p): q=p
    else:
        q=re.sub(r'\s+',' ',CJK.sub(' ',p)).strip(' -/()（）・,'); 
        if len(re.sub('[^A-Za-z]','',q))<3: q=_roma(p) if re.search('[\u3040-\u9fff]',p) else ''
    q=re.sub(r'[’`]',"'",q); q=re.sub(r'(?i)\s*(\d+)[- ]ch[oō]me$',r' \1',q)
    return {**n,'primary':q.strip() or None}
