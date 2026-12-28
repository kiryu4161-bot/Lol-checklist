# Amtliche Daten (LGL BW) -> Spieldaten: Gelände, Gebäude, Bäume
import numpy as np,cv2,pickle,json,math,collections,os,sys
from PIL import Image
from pyproj import Transformer
sys.path.insert(0,'..'); from tone import grade
OUT='../data/'
X0,X1,Z0,Z1=-4096,3840,-6144,7680; LON0,LAT0=8.7240,48.5512; KX=111320*math.cos(math.radians(LAT0)); KZ=111200
F=Transformer.from_crs(4326,25832,always_xy=True); I=Transformer.from_crs(25832,4326,always_xy=True)
E0,N1=475000,5384000
def l2u(x,z): e,n=F.transform(np.asarray(x)/KX+LON0,LAT0-np.asarray(z)/KZ); return e,n
def u2l(e,n): lo,la=I.transform(e,n); return (np.asarray(lo)-LON0)*KX,(LAT0-np.asarray(la))*KZ
g=np.load('dgm1.npy'); s=np.load('dom1.npy'); nd=s-g
def samp(a,x,z,interp=cv2.INTER_LINEAR):
    e,n=l2u(x,z); return cv2.remap(a,(e-E0-.5).astype(np.float32),(N1-n-.5).astype(np.float32),interp)
# Gelände 4 m
xs=np.arange(X0,X1+1,4); zs=np.arange(Z0,Z1+1,4); X,Z=np.meshgrid(xs,zs); H=samp(cv2.GaussianBlur(g,(5,5),1.1),X,Z)
hm=math.floor(H.min())-1; q=np.round((H-hm)*50).astype(np.uint16); Image.fromarray(np.dstack([q>>8,q&255,np.zeros_like(q)]).astype(np.uint8)).save(OUT+'dem.png',optimize=True); print('dem',q.shape,hm,H.max())
# Gebäude
R=pickle.load(open('b.pkl','rb')); ortho=None; full=all(os.path.exists(f'dop_{e}_{n}.ok') for e in(475,477,479,481,483) for n in range(5368,5384,2))
if os.path.exists('ortho.dat'): ortho=np.memmap('ortho.dat',dtype=np.uint8,mode='r',shape=((Z1-Z0)*4,(X1-X0)*4,3))
print('ortho vollständig',full)
B=[];C=collections.Counter(); bm=np.zeros(g.shape,np.uint8); BK=np.zeros(g.shape,np.uint8)
allv=np.array([q for r in R for k,p in r[3] for q in p]); lx,lz=u2l(allv[:,0],allv[:,1]); pos=0
def ty(fn,area,h,old,hid,nm):
    a,c=fn.split('_'); c=int(c)
    if a=='51001' : return 5
    if a=='51002' or a=='51003': return 10
    if a=='51009': return 9
    if a!='31001': return 3
    if c in(3041,3038,3031) : return 5
    if c in(2463,2461,2523,2513,2501,2571,2465) or area<18: return 6
    if 2720<=c<=2729 or c in(2740,2700,2715): return 7
    if c in(2111,2112,2120,2121,2140,2142,2143,2150,2160,2100): return 4 if area>500 else 3
    if c in(2020,2050,2051,2052,2053,2054,2055,2056,2060,2612,2611): return (1 if hid%3==0 else 2) if old else 3
    if 3000<=c<3300 or c in(2071,2081): return 2
    if old: return 1 if hid%100<30 else 2
    if h>12.5 and area>230: return 8
    return 1 if hid%100<2 else 0
for fn,rt,nm,S in R:
    n=sum(len(p) for _,p in S); LX,LZ=lx[pos:pos+n],lz[pos:pos+n]; vz=allv[pos:pos+n,2]; pos+=n
    if fn.startswith('53') or fn.startswith('51007') : continue
    if LX.min()<X0+20 or LX.max()>X1-20 or LZ.min()<Z0+20 or LZ.max()>Z1-20: continue
    gz=vz.min(); V={};vl=[];faces=[[],[],[]]; k0=0; gp=[]
    ox,oz=round(float(LX.mean())),round(float(LZ.mean()))
    for k,p in S:
        idx=[]
        for j in range(len(p)):
            key=(round((LX[k0+j]-ox)*20),round((LZ[k0+j]-oz)*20),round((vz[k0+j]-gz)*20))
            if key not in V: V[key]=len(vl)//3; vl+=key
            i=V[key]
            if not idx or idx[-1]!=i: idx.append(i)
        if len(idx)>1 and idx[0]==idx[-1]: idx.pop()
        raw=[(p[j][0],p[j][1]) for j in range(len(p))]
        k0+=len(p)
        if len(idx)<3: continue
        faces['rwg'.index(k)].append(idx)
        if k=='g': gp.append((idx,raw))
    if not faces[0] or not gp: continue
    def ar(idx): a=0; m=len(idx); 
    A=lambda I: abs(sum(vl[I[i]*3]*vl[I[(i+1)%len(I)]*3+1]-vl[I[(i+1)%len(I)]*3]*vl[I[i]*3+1] for i in range(len(I))))/800
    gp.sort(key=lambda t:-A(t[0])); area=sum(A(t[0]) for t in gp); h=vz.max()-gz
    if area<5 or h<1.6: continue
    old=math.hypot(ox+95,oz-5)<215; hid=(int(LX[0]*7)*31+int(LZ[0]*13))&0xffff
    t=ty(fn,area,h,old,hid,nm); C[t]+=1
    for _,raw in gp:
        pts=np.round((np.array(raw)-[E0,N1])*[1,-1]).astype(np.int32); cv2.fillPoly(bm,[pts],1)
    rc=None
    if full:
        big=max(faces[0],key=lambda I:A(I)); P=np.array([[vl[i*3]/20+ox,vl[i*3+1]/20+oz] for i in big]); a0=P.min(0);a1=P.max(0); i0,j0=int((a0[0]-X0)*4),int((a0[1]-Z0)*4); i1,j1=int((a1[0]-X0)*4)+2,int((a1[1]-Z0)*4)+2
        crop=np.asarray(ortho[j0:j1,i0:i1]); m=np.zeros(crop.shape[:2],np.uint8); cv2.fillPoly(m,[np.round((P-[X0,Z0])*4-[i0,j0]).astype(np.int32)],1); 
        if m.sum()>60: m=cv2.erode(m,np.ones((3,3)))
        px=crop[m>0]
        if len(px)>6: b=grade(np.median(px,axis=0).astype(np.float32)/255)*255; rc=(int(b[2])<<16)|(int(b[1])<<8)|int(b[0])
    B.append([t,ox,oz,round(gz*20),vl,faces[0],faces[1],gp[0][0],rc or 0,nm or 0])
# fehlende Kirchtürme aus dem Oberflächenmodell
done=[]
for fn,rt,nm,S in R:
    if fn!='31001_3041': continue
    q=np.array([v for k,p in S for v in p]); e0,n1=q[:,0].min()-4,q[:,1].max()+4; i0,i1=int(e0-E0),int(q[:,0].max()+4-E0); j0,j1=int(N1-n1),int(N1-q[:,1].min()+4)
    if i0<0 or j0<0 or i1>=10000 or j1>=16000: continue
    a=np.nan_to_num(s[j0:j1,i0:i1]); k=np.unravel_index(a.argmax(),a.shape); te,tn=e0+k[1],n1-k[0]; peak=a.max()
    near=[max(v[2] for kk,p in S2 for v in p) for f2,_,_,S2 in R if abs(S2[0][1][0][0]-te)<40 and abs(S2[0][1][0][1]-tn)<40]
    if peak-max(near)<7 or any(math.hypot(te-d[0],tn-d[1])<30 for d in done): continue
    done.append((te,tn)); base=float(np.nan_to_num(g[j0+k[0],i0+k[1]],nan=0)); roof=max(near); lab,m=cv2.connectedComponents((a>roof+1.5).astype(np.uint8)); reg=m==m[k]; A=reg.sum(); (cx,cy),(rw,rh),ang=cv2.minAreaRect(np.argwhere(reg)[:,::-1].astype(np.float32)); side=max(4.5,min(9,math.sqrt(max(rw,3)*max(rh,3))+.6)); hs=a[reg]; eave=float(np.percentile(hs,72 if peak-roof>20 else 40)); eave=max(eave,roof+2); eave=min(eave,peak-side*.8)
    cx_,cy_=e0+cx+.5,n1-cy-.5; ws=[(math.atan2(p[1][1]-p[0][1],p[1][0]-p[0][0]),math.dist(p[0][:2],p[1][:2])) for kk,p in S if kk=='g']; an=max([(math.dist(p[i][:2],p[(i+1)%len(p)][:2]),math.atan2(p[(i+1)%len(p)][1]-p[i][1],p[(i+1)%len(p)][0]-p[i][0])) for kk,p in S if kk=='g' for i in range(len(p))])[1]
    cs=[(cx_+side/2*(math.cos(an)*u-math.sin(an)*w),cy_+side/2*(math.sin(an)*u+math.cos(an)*w)) for u,w in((-1,-1),(1,-1),(1,1),(-1,1))]; tx,tz=u2l(np.array([c[0] for c in cs]+[cx_]),np.array([c[1] for c in cs]+[cy_])); ox,oz=round(float(tx[4])),round(float(tz[4])); vl=[]
    for h in(base,eave):
        for i in range(4): vl+=[round((tx[i]-ox)*20),round((tz[i]-oz)*20),round((h-base)*20)]
    vl+=[round((tx[4]-ox)*20),round((tz[4]-oz)*20),round((peak-base)*20)]
    B.append([5,ox,oz,round(base*20),vl,[[4+i,4+(i+1)%4,8] for i in range(4)],[[i,(i+1)%4,4+(i+1)%4,4+i] for i in range(4)],[0,1,2,3],0x4a4a50,nm or 0]); print('Turm',nm,ox,oz,'Höhe',round(peak-base,1),'Traufe',round(eave-base,1),'Seite',round(side,1),'Schiff',round(roof-base,1))
B.sort(key=lambda b:(b[2]//512,b[1]//512)); print('Gebäude',len(B),C)
json.dump(B,open(OUT+'buildings.json','w'),separators=(',',':'),ensure_ascii=False)
# Bäume: höchster Punkt je 8-m-Zelle im normierten Oberflächenmodell
nd[cv2.dilate(bm,np.ones((5,5)))>0]=0; nd=np.nan_to_num(nd); sm=cv2.GaussianBlur(nd,(3,3),.8); w,h=(X1-X0),(Z1-Z0)
XX,ZZ=np.meshgrid(np.arange(X0,X1)+.5,np.arange(Z0,Z1)+.5); L=samp(sm,XX,ZZ); mx=cv2.dilate(L,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(5,5))); pk=np.where((L>=mx-1e-4)&(L>1.8),L,0)
low=cv2.blur((L>1.2).astype(np.float32),(3,3)); pk[low<.6]=0
c=8; P=pk.reshape(h//c,c,w//c,c).transpose(0,2,1,3).reshape(h//c,w//c,c*c); a=P.argmax(2); v=P.max(2); oz,ox_=a//c,a%c
ty_=np.where(v<3.2,3,2)
if full:
    sx=(np.arange(w//c)*c)[None]+ox_; sz=(np.arange(h//c)*c)[:,None]+oz; col=np.zeros((h//c,w//c,3),np.float32)
    small=np.empty((h,w,3),np.uint8)
    for j in range(0,h,512): small[j:j+512]=cv2.resize(np.asarray(ortho[j*4:(j+512)*4]),(w,min(512,h-j)),interpolation=cv2.INTER_AREA)
    np.save('small.npy',small); bl=cv2.blur(small,(3,3)); col=bl[sz,sx].astype(np.float32); lum=col.mean(2); con=(lum<np.percentile(lum[v>8],42))
    print('Baumfarbe',np.percentile(lum[v>8],[10,30,50,70,90])); ty_=np.where((v>=3.2)&con&(v>6),1,ty_)
else: ty_=np.where((v>9)&((np.arange(h//c)[:,None]*7+np.arange(w//c)[None]*13)%10<6),1,ty_)
Tm=np.dstack([np.clip(v*5,0,255),ox_*16+oz,np.where(v>0,ty_,0)]).astype(np.uint8); Image.fromarray(Tm).save(OUT+'trees.png',optimize=True); print('Bäume',(v>0).sum(),collections.Counter(Tm[...,2].ravel().tolist()))
print({f:os.path.getsize(OUT+f)//1024 for f in os.listdir(OUT)}); print(json.dumps(max(B,key=lambda b:b[0]==5 and len(b[5])))[:300])
