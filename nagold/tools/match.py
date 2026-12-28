# südliche Flugkampagne farblich an die nördliche angleichen (einmalig)
import numpy as np,math,os,cv2
from pyproj import Transformer
from concurrent.futures import ThreadPoolExecutor
assert not os.path.exists('matched.ok')
X0,Z0=-4096,-6144; W,H=31744,55296; KX=111320*math.cos(math.radians(48.5512)); T=Transformer.from_crs(25832,4326,always_xy=True)
M=np.memmap('ortho.dat',dtype=np.uint8,mode='r+',shape=(H,W,3))
def row(n): e=np.linspace(475000,485000,50); lo,la=T.transform(e,np.full(50,n)); return np.interp(np.arange(W)/4+X0,(lo-8.7240)*KX,((48.5512-la)*111200-Z0)*4)
# Naht suchen: 2-km-Grenze mit dem größten Sprung
best=None
for n in (5372000,5373000,5374000,5375000):
    r=row(n).astype(int); c=np.arange(0,W,97); d=np.abs(np.stack([M[r[k]-40:r[k]-8:4,k].mean(0)-M[r[k]+8:r[k]+40:4,k].mean(0) for k in c])).mean(); print(n,round(float(d),2)); best=max(best or (0,0),(d,n))
r=row(best[1]).round().astype(int); c=np.arange(5,W,23); up=np.concatenate([M[r[k]-7000:r[k]-20:41,k] for k in c]); dn=np.concatenate([M[r[k]+20:r[k]+7000:41,k] for k in c]); q=[0,1,5,15,30,50,70,85,95,99,100]
L=[np.interp(np.arange(256),np.maximum.accumulate(np.percentile(dn[:,i],q)+np.arange(len(q))*1e-3),np.percentile(up[:,i],q)).astype(np.uint8) for i in range(3)]
print('Nord',np.percentile(up,[5,50,95],axis=0).round(),'Süd',np.percentile(dn,[5,50,95],axis=0).round())
lo=r.min()
def job(j):
    a=np.array(M[j:j+1024]); m=(np.arange(j,j+len(a))[:,None]>=r[None]); 
    for i in range(3): ch=a[...,i]; ch[m]=L[i][ch[m]]
    M[j:j+1024]=a
with ThreadPoolExecutor(4) as ex: list(ex.map(job,range(lo//1024*1024,H,1024)))
M.flush(); open('matched.ok','w').write('1')
