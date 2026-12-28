import pyarrow.parquet as pq, json, math, io, urllib.request, collections, os
import numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
from shapely import wkb
from shapely.geometry import box, Polygon, LineString, MultiLineString
from shapely.ops import transform, unary_union, substring
from shapely.strtree import STRtree
OUT='../data/' # aus tools/ starten; vorher fetch.py ausführen, Rohdaten liegen in tools/data/
LON0,LAT0=8.7240,48.5512
KX=111320*math.cos(math.radians(LAT0)); KZ=111200
W,So,E,No=8.6675,48.4825,8.7775,48.6055
x0=round((W-LON0)*KX/256)*256; x1=round((E-LON0)*KX/256)*256
z0=round((LAT0-No)*KZ/256)*256; z1=round((LAT0-So)*KZ/256)*256
print('rect',x0,x1,z0,z1)
P=lambda g:transform(lambda x,y:((np.asarray(x)-LON0)*KX,(LAT0-np.asarray(y))*KZ),g)
RB=box(x0,z0,x1,z1)
def r(t):
    out=[]
    for x in pq.read_table(f'data/{t}.parquet').to_pylist():
        g=P(wkb.loads(x['geometry']))
        if g.intersects(RB): x['g']=g; out.append(x)
    return out
nm=lambda x:(x.get('names') or {}).get('primary')
tags=lambda x:dict(x.get('source_tags') or [])
# ---- DEM
Z=14; n=2**Z
def tx(lon): return (lon+180)/360*n
def ty(lat): return (1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
X0,X1=int(tx(W-.01)),int(tx(E+.01)); Y0,Y1=int(ty(No+.01)),int(ty(So-.01))
def get(t):
    f=f'data/t_{t[0]}_{t[1]}.png'
    if not os.path.exists(f): open(f,'wb').write(urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{t[0]}/{t[1]}.png',timeout=60).read())
    return t,np.asarray(Image.open(f).convert('RGB')).astype(np.float64)
T=[(x,y) for x in range(X0,X1+1) for y in range(Y0,Y1+1)]
M=np.zeros(((Y1-Y0+1)*256,(X1-X0+1)*256))
with ThreadPoolExecutor(8) as ex:
    for (x,y),a in ex.map(get,T): M[(y-Y0)*256:(y-Y0+1)*256,(x-X0)*256:(x-X0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
STEP=16
xs=np.arange(x0,x1+1,STEP); zs=np.arange(z0,z1+1,STEP)
px=np.array([(tx(x/KX+LON0)-X0)*256-.5 for x in xs]); py=np.array([(ty(LAT0-z/KZ)-Y0)*256-.5 for z in zs])
# leichte Glättung
k=np.array([1,4,6,4,1])/16
M=np.apply_along_axis(lambda v:np.convolve(v,k,'same'),0,M); M=np.apply_along_axis(lambda v:np.convolve(v,k,'same'),1,M)
ix=px.astype(int); fx=px-ix; iy=py.astype(int); fy=(py-iy)[:,None]
H=(M[np.ix_(iy,ix)]*(1-fx)+M[np.ix_(iy,ix+1)]*fx)*(1-fy)+(M[np.ix_(iy+1,ix)]*(1-fx)+M[np.ix_(iy+1,ix+1)]*fx)*fy
print('H',H.shape,H.min(),H.max())
hmin=math.floor(H.min())-1; q=np.round((H-hmin)*100).astype(np.uint16)
Image.fromarray(np.dstack([q>>8,q&255,np.zeros_like(q)]).astype(np.uint8),'RGB').save(OUT+'dem.png',optimize=True)
def hat(x,z):
    u=min(max((x-x0)/STEP,0),len(xs)-1.001); v=min(max((z-z0)/STEP,0),len(zs)-1.001); i,j=int(u),int(v); u-=i; v-=j
    return (H[j,i]*(1-u)+H[j,i+1]*u)*(1-v)+(H[j+1,i]*(1-u)+H[j+1,i+1]*u)*v
# ---- Flächen
def polys(g):
    if g.is_empty: return []
    if g.geom_type=='Polygon': return [g]
    if hasattr(g,'geoms'): return [p for q in g.geoms for p in polys(q)]
    return []
def lines(g):
    if g.is_empty: return []
    if g.geom_type=='LineString': return [g]
    if g.geom_type=='LinearRing': return [LineString(g.coords)]
    if g.geom_type=='Polygon': return [LineString(g.exterior.coords)]
    if hasattr(g,'geoms'): return [p for q in g.geoms for p in lines(q)]
    return []
def enc(cs,s=1): # Delta-codiert; s=10 -> Dezimeter
    o=[];a=b=0
    for x,z in cs:
        x=round(x*s);z=round(z*s)
        if o and x==a and z==b: continue
        o+= [x-a,z-b]; a,b=x,z
    return o
CL=dict(farmland=1,meadow=2,grass=3,orchard=4,forest=5,wood=5,scrub=6,residential=7,commercial=8,industrial=8,retail=8,works=8,cemetery=9,park=3,pitch=10,playground=11,farmyard=12,parking=13,railway=14,brownfield=15,construction=15,quarry=15,landfill=15,allotments=4,garden=3,flowerbed=3,plaza=16,pedestrian=16,village_green=3,recreation_ground=3,grassland=2,plant_nursery=4,heath=6,wetland=6,scree=15,track=11,camp_site=3,water_park=3,school=7,garages=13,farmland_=1,golf_course=3,platform=16,apron=13,runway=3,camp=3)
PR={1:1,2:1,7:0,8:.5,5:3,6:3,4:2,3:4,9:4,12:4,15:4,14:4.5,16:5,13:5,11:6,10:6}
A=[]
landT=r('land'); luT=r('land_use'); inf=r('infrastructure'); watT=r('water'); seg=r('segment')
for x in luT+landT+inf:
    c=CL.get(x['class'])
    if not c: continue
    for p in polys(x['g'].intersection(RB)):
        p=p.simplify(.5)
        if p.area>25:
            for pp in polys(p): A.append((PR[c],-pp.area,c,pp))
from shapely.geometry import Point
A.append((.2,0,16,Point(-95,5).buffer(215,quad_segs=8)))
A.sort(key=lambda a:(a[0],a[1]))
water=[]
for x in watT:
    if x['class'] in('swimming_pool','basin','pond','river','water','reservoir','canal','stream','wastewater'):
        for p in polys(x['g'].intersection(RB)): water.append(p.simplify(.4))
riv=[x for x in watT if x['class']=='river' and x['g'].geom_type=='LineString']
rp=unary_union([p.buffer(.1) for p in water])
for x in riv:
    d=x['g'].intersection(RB).difference(rp).buffer(3.2,quad_segs=2)
    water+=[p.simplify(.4) for p in polys(d) if p.area>40]
print('water',len(water),sum(p.area for p in water))
streams=[l.simplify(.7) for x in watT if x['class'] in('stream','canal') for l in lines(x['g'].intersection(RB)) if x['g'].geom_type!='Polygon' and not any('underground' in str(v) or v=='culvert' for v in tags(x).values())]
# Klassenraster 8 m für Bäume und Fernsicht
C=8; im=Image.new('L',((x1-x0)//C,(z1-z0)//C),2); dr=ImageDraw.Draw(im)
def rast(p,c):
    dr.polygon([((x-x0)/C,(z-z0)/C) for x,z in p.exterior.coords],fill=c)
    for h in p.interiors:
        if Polygon(h).area>400: dr.polygon([((x-x0)/C,(z-z0)/C) for x,z in h.coords],fill=2)
for _,_,c,p in A: rast(p,c)
for p in water: rast(p,17)
# ---- Straßen
WID=dict(motorway=11,trunk=9,primary=8,secondary=7.2,tertiary=6.4,unclassified=5,residential=5.4,living_street=5,service=3.6,track=2.8,footway=1.8,path=1.3,cycleway=2.4,pedestrian=5,steps=1.8,bridleway=1.6,unknown=3,standard_gauge=3)
KIN=dict(motorway=1,trunk=1,primary=1,secondary=2,tertiary=3,unclassified=4,residential=5,living_street=6,service=7,track=8,footway=9,path=10,cycleway=9,pedestrian=6,steps=11,bridleway=10,unknown=7,standard_gauge=12)
roads=[];names=[];ni={};bridges=[]
def nid(n):
    if not n: return -1
    if n not in ni: ni[n]=len(names); names.append(n)
    return ni[n]
for x in seg:
    g=x['g']; cl=x['class']
    if g.geom_type!='LineString' or cl not in KIN: continue
    L=g.length
    cut=[]
    for f in (x['road_flags'] or [])+(x['rail_flags'] or []):
        a,b=f['between'] or (0,1)
        if 'is_bridge' in f['values']: cut.append((a*L,b*L,'b'))
        elif 'is_tunnel' in f['values']: cut.append((a*L,b*L,'t'))
    cut.sort(); parts=[];pos=0
    for a,b,k in cut:
        if a>pos+.2: parts.append((pos,a,'r'))
        parts.append((a,b,k)); pos=max(pos,b)
    if pos<L-.2: parts.append((pos,L,'r'))
    w=WID[cl]
    for a,b,k in parts:
        s=substring(g,a,b)
        if s.geom_type!='LineString' or s.length<.5: continue
        if k=='t': continue
        for l in lines(s.intersection(RB)):
            l=l.simplify(.35)
            if k=='b' and s.length>4 and cl!='path': bridges.append([KIN[cl],round(w*10),nid(nm(x)),enc(l.coords,10)])
            else: roads.append((KIN[cl],round(w*10),nid(nm(x)),l))
roads.sort(key=lambda a:-a[0])
for k,w,_,l in roads:
    if k<=7: dr.line([((x-x0)/C,(z-z0)/C) for x,z in l.coords],fill=18,width=1)
from shapely.ops import linemerge
_g=collections.defaultdict(list)
for k,w,i,e in bridges:
    a=b=0;pts=[]
    for q in range(0,len(e),2): a+=e[q];b+=e[q+1];pts.append((a/10,b/10))
    if len(pts)>1: _g[(k,w)].append((pts,i))
bridges=[]
for (k,w),v in _g.items():
    m=linemerge([LineString(p) for p,_ in v]) if len(v)>1 else LineString(v[0][0])
    for l in lines(m): bridges.append([k,w,-1,enc(l.coords,10)]); 
print('bridge lengths',sorted([round(sum(math.hypot(b[3][q],b[3][q+1]) for q in range(2,len(b[3]),2))/10) for b in bridges])[-12:])
print('roads',len(roads),'bridges',len(bridges))
# ---- Gebäude
B=[];cls=collections.Counter()
parts=collections.defaultdict(list)
for p in r('building_part'): parts[p['building_id']].append(p)
OLD=[(-90,20)] # Altstadtkern
LAND={'Alter Turm':dict(h=30,rs=4,rh=11,t=5),'Bergfried':dict(h=26,rs=0,t=5),'Rathaus':dict(h=11,rs=1,t=2),'St. Georg':{},'Alter Wasserturm':dict(h=19,rs=4,rh=5,t=5)}
raw=[]
for x in r('building'):
    if x['class'] in('roof','carport','bridge_structure') and x['g'].area>900: pass
    if x['id'] in parts and nm(x)=='St. Georg':
        seen=set()
        for p in parts[x['id']]:
            if p['height']==41: continue
            y=dict(x); y['g']=p['g']; y['height']=p['height']; y['_p']=p; raw.append(y)
        continue
    raw.append(x)
for x in raw:
    for g in polys(x['g'])[:3]:
        if not RB.buffer(-20).contains(g): continue
        a=g.area
        if a<6: continue
        g=Polygon(g.exterior).simplify(.25)
        if g.geom_type!='Polygon' or not g.is_valid: g=polys(g.buffer(0)); g=max(g,key=lambda q:q.area) if g else None
        if g is None: continue
        c=g.centroid; k=x['class'] or ''; name=nm(x); h=x['height']; fl=x['num_floors']
        old=math.hypot(c.x-(-95),c.y-5)<230
        # Typ: 0 Wohnhaus 1 Fachwerk 2 Altbau/öffentlich 3 Gewerbe 4 Industrie 5 Stein/Kirche 6 Garage/Schuppen 7 Holz/Scheune 8 Wohnblock
        hid=int(x['id'].replace('-','')[-6:],16)
        rs=-1; rh=0
        if k in('church','chapel') or (name and 'kirche' in name): t=5
        elif k in('garage','garages','carport','shed','hut','service','roof','shelter') or a<32: t=6 if k not in('shed','hut') else 7
        elif k in('barn','farm_auxiliary','stable','cowshed','sty'): t=7
        elif k in('industrial','warehouse','hangar','greenhouse') or a>1400: t=4
        elif k in('commercial','retail','office','supermarket','parking','sports_hall'): t=3
        elif k in('school','civic','public','train_station','hospital','kindergarten','hotel') : t=2
        elif old: t=1 if hid%100<48 else 2
        elif a>420: t=8 if (h or 9)>8 else 3
        else: t=1 if hid%100<4 else 0
        if h is None:
            h={0:6.6,1:9,2:10,3:6,4:8,5:9,6:2.7,7:4.5,8:10}[t]+(hid%7)*.2 if t not in(6,) else 2.6+(hid%3)*.15
            if fl: h=fl*3+1
        elif t in(0,1,2): h=max(h,5.2) if a>50 else max(h,2.6)
        if t==6: h=min(max(h,2.4),4)
        if old and t in(1,2): h=max(h,8.5)
        L=LAND.get(name)
        if L: h=L.get('h',h); rs=L.get('rs',rs); rh=L.get('rh',0); t=L.get('t',t)
        if h==25 and a<60: t=5; rs=0
        if x.get('_p'):
            p=x['_p']; t=5
            if p['height']==57: h=57; rs=4; rh=24
            elif p['height']==34: continue
            else: rh=p['roof_height'] or 8; rs=1 if p['roof_shape']=='gabled' else 2
        mr=g.minimum_rotated_rectangle; mc=list(mr.exterior.coords); s1=math.dist(mc[0],mc[1]); s2=math.dist(mc[1],mc[2]); mn=min(s1,s2)
        if rs<0:
            osmr=x['roof_shape']
            if osmr=='flat': rs=0
            elif osmr=='gabled': rs=1
            elif t in(4,3,8): rs=0 if (t!=8 or a>700 or h>13) else 1
            elif t==6: rs=1 if hid%4==0 and a>14 else 0
            else: rs=1 if a/mr.area>.62 or t in(1,5) else 1
            if t==2 and a>500: rs=2 if a/mr.area>.8 else 0
        if rs in(1,2) and not rh:
            pitch={1:1.05,2:.8,5:1.1,0:.72,7:.6,6:.5,8:.5}.get(t,.6)
            rh=min(mn/2*pitch,7.5 if t in(1,2) else 9 if t==5 else 5.5)
        if t==5 and k=='church' and a>200 and not x.get('_p'): h=max(h,8)
        # Höhe = Traufe + Dach
        eave=h-rh if rs else h
        if rs in(1,2) and not x.get('_p'): eave=max(eave+rh*.35, 2.5 if t in(6,7) else (5.4 if a>60 and t in(0,1,2) else 2.8))
        if old and t in(1,2) and a>60: eave=max(eave,7.6)
        eave=max(eave,2.2)
        if g.exterior.is_ccw: cs=list(g.exterior.coords)[:-1]
        else: cs=list(g.exterior.coords)[::-1][:-1]
        B.append([t,rs,round(eave*10),round(rh*10),nid(name) if name and t in(5,2) and k!='school' else -1,enc(cs,10)]); cls[(t,rs)]+=1
        raw_c=(c.x,c.y,a,name,k)
        # Kirchtürme (in den Kartendaten fehlen sie als Extra-Körper)
        if k=='church' and a>140 and not x.get('_p') and name!='Sankt Petrus und Paulus':
            big=name=='Johanneskirche'
            e=max([(math.dist(mc[i],mc[i+1]),i) for i in range(4)]); i=e[1]
            A0,B0=np.array(mc[i]),np.array(mc[i+1]); D0=np.array(mc[(i+3)%4]) if i<3 else np.array(mc[2])
            ends=[(np.array(mc[(i+1)%4])+np.array(mc[(i+2)%4]))/2,(np.array(mc[i%4])+np.array(mc[(i+3)%4]))/2]
            en=min(ends,key=lambda q:q[0]) if not big else min(ends,key=lambda q:q[0])
            d=(np.array([c.x,c.y])-en); d/=np.linalg.norm(d); nn=np.array([-d[1],d[0]]); s=3.6 if big else 2.4
            ct=en+d*s*.4
            sq=[ct+d*s+nn*s,ct-d*s+nn*s,ct-d*s-nn*s,ct+d*s-nn*s]
            if not Polygon(sq).exterior.is_ccw: sq=sq[::-1]
            B.append([5,4,340 if big else 170,240 if big else 90,-1,enc(sq,10)])
def tower(lon,lat,s,h,rh,t=5,rs=0):
    cx,cz=(lon-LON0)*KX,(LAT0-lat)*KZ
    pts=[(cx+s*math.cos(a),cz+s*math.sin(a)) for a in np.linspace(0,2*math.pi,9)[:-1]]
    B.append([t,rs,round(h*10),round(rh*10),-1,enc(pts,10)])
tower(8.733,48.55367,3.2,44,6,2,4)
B.sort(key=lambda b:(b[5][1]//2560,b[5][0]//2560))
print('buildings',len(B),cls)
# ---- Mauern/Hecken
walls=[]
for x in inf:
    if x['class'] in('wall','city_wall','retaining_wall','hedge','fence') :
        for l in lines(x['g'].intersection(RB)):
            l=l.simplify(.3)
            if l.length<3: continue
            c=l.centroid; castle=math.hypot(c.x-(8.7170-LON0)*KX,c.y-(LAT0-48.5533)*KZ)<110
            h=x['height'] or dict(wall=1.6,city_wall=4.5,retaining_wall=1.2,hedge=1.5,fence=1.3)[x['class']]
            if castle and x['class']!='fence': h=5.5 if x['class']=='wall' else 3
            k={'hedge':1,'fence':2}.get(x['class'],0)
            if castle or x['class']=='city_wall': k=3
            walls.append([k,round(h*10),enc(l.coords,10)])
# ---- Bäume
tr=[]
for x in landT:
    if x['class']=='tree' and x['g'].geom_type=='Point': tr.append((x['g'].x,x['g'].y))
    if x['class']=='tree_row':
        for l in lines(x['g']):
            for i in range(int(l.length//8)+1): p=l.interpolate(i*8); tr.append((p.x,p.y))
tr=[t for t in tr if x0<t[0]<x1 and z0<t[1]<z1]; tr.sort(key=lambda t:(t[1]//64,t[0]))
lampen=[]
# ---- Orte
divs=[]
for x in pq.read_table('data/division_area.parquet').to_pylist(): pass
places=[]
def pl(n,lon,lat,k): places.append([n,round((lon-LON0)*KX),round((LAT0-lat)*KZ),k])
pl('Innenstadt',8.72435,48.55020,1);pl('Burgruine Hohennagold',8.71731,48.55290,1);pl('Bahnhof',8.72795,48.55573,1);pl('Viadukt',8.72820,48.54560,1);pl('Stadtkirche',8.72520,48.55185,1);pl('Galgenbergturm',8.7332,48.5535,1);pl('Segelflugplatz',8.6757,48.5315,1);pl('Industriegebiet Wolfsberg',8.7528,48.5660,1)
for n,a,b in [('Iselshausen',8.7222,48.5312),('Emmingen',8.7360,48.5850),('Hochdorf',8.7215,48.4965),('Vollmaringen',8.7486,48.5133),('Gündringen',8.7083,48.5158),('Schietingen',8.6958,48.5068),('Mindersbach',8.7050,48.5843),('Pfrondorf',8.7245,48.5906)]: pl(n,a,b,2)
json.dump(dict(x0=x0,x1=x1,z0=z0,z1=z1,step=STEP,hmin=hmin,cell=C,names=names,places=places,
  areas=[[c,[enc(p.exterior.coords,2)]+[enc(h.coords,2) for h in p.interiors if Polygon(h).area>30]] for _,_,c,p in A],
  water=[[enc(p.exterior.coords,4)]+[enc(h.coords,4) for h in p.interiors if Polygon(h).area>10] for p in water for p in polys(p)],
  streams=[enc(l.coords,4) for l in streams],
  roads=[[k,w,i,enc(l.coords,10)] for k,w,i,l in roads],bridges=bridges,walls=walls,trees=enc(tr,2)),open(OUT+'map.json','w'),separators=(',',':'),ensure_ascii=False)
json.dump(B,open(OUT+'buildings.json','w'),separators=(',',':'))
im.save(OUT+'land.png',optimize=True)
import subprocess; print(subprocess.run(['ls','-la',OUT],capture_output=True,text=True).stdout, len(walls),len(tr),len(A))

