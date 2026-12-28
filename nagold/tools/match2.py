# Grautöne der Orte im Süden neutral wie im Norden
import numpy as np,math,json,os
from pyproj import Transformer
from concurrent.futures import ThreadPoolExecutor
assert os.path.exists('matched.ok') and not os.path.exists('matched2.ok')
X0,Z0=-4096,-6144; W,H=31744,55296; KX=111320*math.cos(math.radians(48.5512)); T=Transformer.from_crs(25832,4326,always_xy=True)
M=np.memmap('ortho.dat',dtype=np.uint8,mode='r+',shape=(H,W,3)); e=np.linspace(475000,485000,50); lo,la=T.transform(e,np.full(50,5375000)); r=np.interp(np.arange(W)/4+X0,(lo-8.7240)*KX,((48.5512-la)*111200-Z0)*4).round().astype(int)
B=json.load(open('../data/buildings.json')); N=[];S=[]
for b in B[::3]:
    if b[0]!=0: continue
    x,z=int((b[1]-X0)*4),int((b[2]-Z0)*4); a=M[z-70:z+70:7,x-70:x+70:7].reshape(-1,3)
    if len(a): (S if z>r[min(x,W-1)] else N).append(a)
N=np.concatenate(N).astype(float);S=np.concatenate(S).astype(float)
def curve(A,B): # je Helligkeitsstufe mittlere Farbe
    la,lb=A.mean(1),B.mean(1); q=np.linspace(8,96,10); ca=np.percentile(la,q); cb=np.percentile(lb,q); o=[]
    for i in range(10): o.append((cb[i],np.median(A[abs(la-ca[i])<6],0)-np.median(B[abs(lb-cb[i])<6],0)))
    return np.array([x for x,_ in o]),np.array([y for _,y in o])
x,d=curve(N,S); print(np.c_[x,d].round(1)); x=np.r_[0,x]; d=np.r_[[d[0]*0],d]
def job(j):
    a=np.array(M[j:j+1024]).astype(np.float32); m=np.arange(j,j+len(a))[:,None]>=r[None]; l=a.mean(2); 
    for i in range(3): a[...,i]+=np.where(m,np.interp(l,x,d[:,i]),0)
    M[j:j+1024]=np.clip(a,0,255).astype(np.uint8)
with ThreadPoolExecutor(4) as ex: list(ex.map(job,range(r.min()//1024*1024,H,1024)))
M.flush(); open('matched2.ok','w').write('1')
