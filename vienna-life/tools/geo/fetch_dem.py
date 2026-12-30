import math,numpy as np,requests,io,concurrent.futures as cf
from PIL import Image
Z=14;n=2**Z
def t(lon,lat):return (lon+180)/360*n,(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
x0,y0=t(16.148,48.293);x1,y1=t(16.632,48.071)
X=range(int(x0),int(x1)+1);Y=range(int(y0),int(y1)+1)
def g(a):
    x,y=a;r=requests.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png');r.raise_for_status()
    p=np.asarray(Image.open(io.BytesIO(r.content)).convert('RGB')).astype(float);return a,p[...,0]*256+p[...,1]+p[...,2]/256-32768
H=np.zeros((len(Y)*256,len(X)*256))
with cf.ThreadPoolExecutor(16) as e:
    for (x,y),h in e.map(g,[(x,y) for x in X for y in Y]):H[(y-Y[0])*256:(y-Y[0]+1)*256,(x-X[0])*256:(x-X[0]+1)*256]=h
np.savez('dem.npz',H=H,x0=X[0],y0=Y[0],Z=Z);print(H.shape,H.min(),H.max())
def at(lon,lat):
    a,b=t(lon,lat);return H[int((b-Y[0])*256),int((a-X[0])*256)]
for k,v in dict(steph=(16.3725,48.2085),opera=(16.369,48.203),kanal=(16.3745,48.2125),gloriette=(16.3087,48.1783),kahlenberg=(16.3335,48.2755),prater=(16.3959,48.2166),donau=(16.405,48.228)).items():print(k,at(*v))
