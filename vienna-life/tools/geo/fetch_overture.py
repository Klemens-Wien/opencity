import sys,re,io,requests,concurrent.futures as cf,pyarrow.parquet as pq,pyarrow as pa,pyarrow.compute as pc,os
R='2026-12-16.0';B='https://overturemaps-us-west-2.s3.amazonaws.com/'
ZIEL=sys.argv[3] if len(sys.argv)>3 else None      # Reiseziel aus reiseziele.json; ohne Angabe Wien
import json
BB=tuple(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'reiseziele.json')))[ZIEL]['bb']) if ZIEL else (16.150,48.073,16.628,48.2905)
s=requests.Session();a=requests.adapters.HTTPAdapter(pool_maxsize=32,max_retries=4);s.mount('https://',a)
class F(io.RawIOBase):
    def __init__(f,u,n):f.u,f.n,f.p=u,n,0
    def seekable(f):return True
    def readable(f):return True
    def tell(f):return f.p
    def seek(f,o,w=0):f.p=o if w==0 else f.p+o if w==1 else f.n+o;return f.p
    def read(f,n=-1):
        if n<0:n=f.n-f.p
        if n==0:return b''
        b=s.get(f.u,headers={'Range':f'bytes={f.p}-{f.p+n-1}'},timeout=60).content;f.p+=len(b);return b
    def size(f):return f.n
def ls(pref):
    out=[];tok=None
    while 1:
        r=s.get(B,params={'list-type':2,'prefix':pref,**({'continuation-token':tok} if tok else {})}).text
        out+=[(k,int(z)) for k,z in re.findall(r'<Key>([^<]+)</Key>.*?<Size>(\d+)</Size>',r,re.S)]
        m=re.search(r'<NextContinuationToken>([^<]+)',r)
        if not m:return out
        tok=m[1]
def hit(kz):
    k,z=kz;f=pq.ParquetFile(F(B+k,z));md=f.metadata;res=[]
    names=[md.schema.column(i).path for i in range(md.num_columns)]
    ix={c:names.index('bbox.'+c) for c in('xmin','xmax','ymin','ymax')}
    for g in range(md.num_row_groups):
        rg=md.row_group(g);st={c:rg.column(i).statistics for c,i in ix.items()}
        if st['xmin'].min<=BB[2] and st['xmax'].max>=BB[0] and st['ymin'].min<=BB[3] and st['ymax'].max>=BB[1]:res.append(g)
    return k,z,res
def rd(k,z,g):
    t=pq.ParquetFile(F(B+k,z),pre_buffer=True).read_row_group(g)
    b=t['bbox'].combine_chunks()
    m=pc.and_(pc.and_(pc.less_equal(b.field('xmin'),BB[2]),pc.greater_equal(b.field('xmax'),BB[0])),pc.and_(pc.less_equal(b.field('ymin'),BB[3]),pc.greater_equal(b.field('ymax'),BB[1])))
    return t.filter(m)
th,ty=sys.argv[1:3]
fs=[x for x in ls(f'release/{R}/theme={th}/type={ty}/') if x[1]>0]
with cf.ThreadPoolExecutor(24) as ex:
    hs=[h for h in ex.map(hit,fs) if h[2]]
    ts=list(ex.map(lambda a:rd(*a),[(k,z,g) for k,z,gs in hs for g in gs]))
t=pa.concat_tables(ts,promote_options='permissive');pq.write_table(t,f'{os.environ.get("GEO",os.path.dirname(os.path.abspath(__file__)))}/{ty}.parquet');print(ty,len(fs),len(ts),t.num_rows)
