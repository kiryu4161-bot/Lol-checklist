# Lichter im Süden entgelben
import numpy as np,math,json,os
from pyproj import Transformer
from concurrent.futures import ThreadPoolExecutor
assert os.path.exists('matched.ok') and not os.path.exists('matched3.ok')
X0,Z0=-4096,-6144; W,H=31744,55296; KX=111320*math.cos(math.radians(48.5512)); T=Transformer.from_crs(25832,4326,always_xy=True)
M=np.memmap('ortho.dat',dtype=np.uint8,mode='r+',shape=(H,W,3)); e=np.linspace(475000,485000,50); lo,la=T.transform(e,np.full(50,5375000)); r=np.interp(np.arange(W)/4+X0,(lo-8.7240)*KX,((48.5512-la)*111200-Z0)*4).round().astype(int)
x=np.array([0,95,115,146,169,255]); d=np.array([[0,0,0],[0,0,0],[9,1,-7],[24,6,-1],[54,22,-6],[54,22,-6]],float)
def job(j):
    a=np.array(M[j:j+1024]).astype(np.float32); m=np.arange(j,j+len(a))[:,None]>=r[None]; l=a.mean(2); 
    for i in range(3): a[...,i]+=np.where(m,np.interp(l,x,d[:,i]),0)
    M[j:j+1024]=np.clip(a,0,255).astype(np.uint8)
with ThreadPoolExecutor(4) as ex: list(ex.map(job,range(r.min()//1024*1024,H,1024)))
M.flush(); open('matched3.ok','w').write('1')
