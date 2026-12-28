# Luftbilder laden, ins Spielraster (0,25 m) umrechnen
import os,sys,zipfile,subprocess,math,threading
import numpy as np, cv2
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
X0,X1,Z0,Z1=-4096,3840,-6144,7680; LON0,LAT0=8.7240,48.5512; KX=111320*math.cos(math.radians(LAT0)); KZ=111200; S=4
T=Transformer.from_crs(4326,25832,always_xy=True)
W,H=(X1-X0)*S,(Z1-Z0)*S
fn='ortho.dat'
M=np.memmap(fn,dtype=np.uint8,mode='r+' if os.path.exists(fn) else 'w+',shape=(H,W,3))
lock=threading.Lock()
def job(en):
    e,n=en; f=f'dop_{e}_{n}.zip'; done=f'dop_{e}_{n}.ok'
    if os.path.exists(done): return
    for k in range(4):
        r=subprocess.run(['curl','-sf','-C','-','-m','1500','-o',f,f'https://opengeodata.lgl-bw.de/data/dop20/dop20rgb_32_{e}_{n}_2_bw.zip'])
        if r.returncode==0: break
    else: print('FAIL',en,flush=True); return
    with lock:
        z=zipfile.ZipFile(f)
        for i in z.namelist():
            if not i.lower().endswith(('.tif','.tiff')): continue
            p=os.path.basename(i).split('_'); ee,nn=int(p[2]),int(p[3]); im=cv2.imdecode(np.frombuffer(z.read(i),np.uint8),cv2.IMREAD_COLOR)
            if im is None: print('decode',i); continue
            res=1000/im.shape[0]
            # Zielbereich
            inv=Transformer.from_crs(25832,4326,always_xy=True); cs=[inv.transform(ee*1000+a,nn*1000+b) for a in(0,1000) for b in(0,1000)]
            xs=[(c[0]-LON0)*KX for c in cs]; zs=[(LAT0-c[1])*KZ for c in cs]
            i0,i1=max(0,int((min(xs)-X0)*S)),min(W,int((max(xs)-X0)*S)+1); j0,j1=max(0,int((min(zs)-Z0)*S)),min(H,int((max(zs)-Z0)*S)+1)
            if i1<=i0 or j1<=j0: continue
            # grobes Gitter transformieren, bilinear auffüllen
            gx=np.linspace(i0,i1-1,24); gz=np.linspace(j0,j1-1,24); GX,GZ=np.meshgrid(gx,gz)
            E,N=T.transform((GX+.5)/S/KX+X0/KX+LON0,LAT0-((GZ+.5)/S+Z0)/KZ)
            u=((E-ee*1000)/res-.5).astype(np.float32); v=((nn*1000+1000-N)/res-.5).astype(np.float32)
            w,h=i1-i0,j1-j0
            mx=np.interp(np.arange(w),gx-i0,np.arange(24)); my=np.interp(np.arange(h),gz-j0,np.arange(24)); A,B=np.meshgrid(mx.astype(np.float32),my.astype(np.float32))
            mu=cv2.remap(u,A,B,cv2.INTER_LINEAR); mv=cv2.remap(v,A,B,cv2.INTER_LINEAR)
            o=cv2.remap(cv2.GaussianBlur(im,(3,3),.5),mu,mv,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
            ok=(mu>-1)&(mv>-1)&(mu<im.shape[1])&(mv<im.shape[0]); t=M[j0:j1,i0:i1]; t[ok]=o[ok]
        M.flush()
    os.remove(f); open(done,'w').write('1'); print('ok',en,flush=True)
L=sorted([(e,n) for e in(475,477,479,481,483) for n in range(5368,5384,2)],key=lambda t:abs(t[0]-479)+abs(t[1]-5376))
with ThreadPoolExecutor(8) as ex: list(ex.map(job,L))
print('ALL DONE')
