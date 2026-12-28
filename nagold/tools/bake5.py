# Straßennetz (Knoten, Kanten, Einbahnstraßen, Tempo) für Verkehr, Polizei und Navi -> graph.json
import pyarrow.parquet as pq,math,json,collections
from shapely import wkb
from shapely.geometry import LineString
from shapely.ops import substring
OUT='../data/'; KX=111320*math.cos(math.radians(48.5512)); f=lambda c:((c[0]-8.7240)*KX,(48.5512-c[1])*111200)
KIN=dict(motorway=1,trunk=1,primary=1,secondary=2,tertiary=3,unclassified=4,residential=5,living_street=6,service=7,pedestrian=9,footway=9)
WID={1:8,2:7.2,3:6.4,4:5,5:5.4,6:5,7:3.6,9:3}; VM={1:19,2:17,3:13.5,4:13,5:9.5,6:5,7:5,9:0}
N={};P=[];E=[];ow=0; inb=lambda x,z:-4040<x<3780 and -6090<z<7620
def node(i,x,z):
    if i not in N: N[i]=len(P); P.append([round(x,1),round(z,1)])
    return N[i]
for x in pq.read_table('data/segment.parquet',columns=['id','class','subtype','connectors','geometry','access_restrictions','speed_limits','road_flags']).to_pylist():
    k=KIN.get(x['class'])
    if x['subtype']!='road' or not k: continue
    if any('is_tunnel' in q['values'] and (q['between'] or [0,1])[1]-(q['between'] or [0,1])[0]>.5 for q in x['road_flags'] or []) and k==9: continue
    l=LineString([f(c) for c in wkb.loads(x['geometry']).coords]); L=l.length
    if L<1: continue
    one=0
    for r in x['access_restrictions'] or []:
        w=r.get('when') or {}
        if r['access_type']=='denied' and w.get('heading') and not w.get('mode') and not w.get('using') and not w.get('during'): one=1 if w['heading']=='backward' else -1
    v=VM[k]
    for s in x['speed_limits'] or []:
        if s.get('max_speed') and not s.get('when') and k<8: v=min(22,s['max_speed']['value']/3.6)
    cs=sorted(x['connectors'] or [],key=lambda c:c['at'])
    for a,b in zip(cs,cs[1:]):
        g=substring(l,a['at']*L,b['at']*L)
        if g.geom_type!='LineString' or g.length<.8: continue
        g=g.simplify(.3); c=list(g.coords)
        if not all(inb(*q) for q in c): continue
        A,B=node(a['connector_id'],*c[0]),node(b['connector_id'],*c[-1])
        if one==-1: A,B=B,A; c=c[::-1]
        o=[];px=pz=0
        for q in c: X,Z=round(q[0]*10),round(q[1]*10); o+=[X-px,Z-pz]; px,pz=X,Z
        E.append([A,B,k,1 if one else 0,round(v,1),o]); ow+=bool(one)
# größte Zusammenhangskomponente der Fahrstraßen behalten
adj=collections.defaultdict(list)
for i,e in enumerate(E):
    if e[2]<8: adj[e[0]].append(e[1]); adj[e[1]].append(e[0])
seen={};best=[]
for s in list(adj):
    if s in seen: continue
    q=[s];seen[s]=1
    for u in q:
        for w in adj[u]:
            if w not in seen: seen[w]=1;q.append(w)
    if len(q)>len(best): best=q
best=set(best); E=[e for e in E if e[2]==9 or e[0] in best]; json.dump(dict(n=[v for p in P for v in p],e=E),open(OUT+'graph.json','w'),separators=(',',':'))
print(len(P),len(E),'Einbahn',ow,'Netz',len(best),collections.Counter(e[2] for e in E))
