# DGM1 + DOM1 -> Mosaik in UTM (float32, 1 m)
import zipfile,glob,re,numpy as np,cv2,io
from multiprocessing import Pool
E0,E1,N0,N1=475000,485000,5368000,5384000
def job(f):
    z=zipfile.ZipFile(f); o=[]
    for n in z.namelist():
        m=re.search(r'(dgm1|dom1)_32_(\d+)_(\d+)_1_bw.*\.(xyz|tif)$',n)
        if not m: continue
        e,nn=int(m[2])*1000,int(m[3])*1000
        if m[4]=='xyz':
            a=np.fromstring(z.read(n).decode().replace('\n',' '),sep=' ',dtype=np.float64).reshape(-1,3); g=np.full((1000,1000),np.nan,np.float32); i=(a[:,0]-e).astype(int).clip(0,999); j=(nn+1000-a[:,1]-1e-6).astype(int).clip(0,999); g[j,i]=a[:,2]
        else: g=cv2.imdecode(np.frombuffer(z.read(n),np.uint8),cv2.IMREAD_UNCHANGED).astype(np.float32); g[g<-100]=np.nan
        o.append((m[1],e,nn,g))
    return o
if __name__=='__main__':
    A={k:np.full((N1-N0,E1-E0),np.nan,np.float32) for k in('dgm1','dom1')}
    with Pool(4) as p:
        for o in p.imap_unordered(job,glob.glob('dgm1*.zip')+glob.glob('dom1*.zip')):
            for k,e,n,g in o: A[k][N1-n-1000:N1-n,e-E0:e-E0+1000]=g
    for k,a in A.items(): print(k,np.isnan(a).mean(),np.nanmin(a),np.nanmax(a)); np.save(k+'.npy',a)
