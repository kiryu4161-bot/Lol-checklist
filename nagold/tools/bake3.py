# Luftbilder -> Bodenpakete (512-m-Felder, je 2048-m-Paket) und Fernkarte
import numpy as np,cv2,json,os,struct
from concurrent.futures import ThreadPoolExecutor
OUT='../data/'; X0,X1,Z0,Z1=-4096,3840,-6144,7680; W,H=(X1-X0)*4,(Z1-Z0)*4
M=np.memmap('ortho.dat',dtype=np.uint8,mode='r',shape=(H,W,3)); B=json.load(open(OUT+'buildings.json')); cnt={}
for b in B:
    if b[0] not in(6,9): k=(int(b[1]-X0)//512,int(b[2]-Z0)//512); cnt[k]=cnt.get(k,0)+1
from tone import tone
def enc(a,q): return cv2.imencode('.webp',a,[cv2.IMWRITE_WEBP_QUALITY,q])[1].tobytes()
def pack(pq):
    p,q=pq; parts=[]
    for j in range(4):
        for i in range(4):
            a,b=p*4+i,q*4+j; w=min(2048,W-a*2048); h=min(2048,H-b*2048)
            if w<=0 or h<=0: parts.append(b''); continue
            im=np.zeros((2048,2048,3),np.uint8); im[:h,:w]=M[b*2048:b*2048+h,a*2048:a*2048+w]; hi=cnt.get((a,b),0)>45
            if not hi: im=cv2.resize(im,(1024,1024),interpolation=cv2.INTER_AREA)
            parts.append(enc(tone(im),52 if hi else 55))
    o=struct.pack('<16I',*[len(x) for x in parts])+b''.join(parts); open(OUT+f'ground/g_{p}_{q}.bin','wb').write(o); return len(o)
os.makedirs(OUT+'ground',exist_ok=True)
with ThreadPoolExecutor(4) as ex: S=list(ex.map(pack,[(p,q) for q in range(7) for p in range(4)]))
print('Pakete MB',round(sum(S)/1e6,1),'max',max(S)/1e6,'fein',sum(v>45 for v in cnt.values()))
far=np.empty((H//8,W//8,3),np.uint8)
for j in range(0,H,2048): far[j//8:(j+2048)//8]=cv2.resize(np.asarray(M[j:j+2048]),(W//8,min(2048,H-j)//8),interpolation=cv2.INTER_AREA)
far=tone(far); open(OUT+'far.webp','wb').write(enc(far,60)); open(OUT+'far_s.webp','wb').write(enc(cv2.resize(far,(W//16,H//16),interpolation=cv2.INTER_AREA),62)); cv2.imwrite('far_prev.jpg',cv2.resize(far,(W//64,H//64),interpolation=cv2.INTER_AREA)); print(os.path.getsize(OUT+'far.webp')/1e6,os.path.getsize(OUT+'far_s.webp')/1e6)
