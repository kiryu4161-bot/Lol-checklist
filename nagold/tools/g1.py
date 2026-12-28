# CityGML -> Liste {fn, rt, name, poly:[(kind,[[x,y,z]...])]} in UTM
import zipfile,glob,re,pickle
from multiprocessing import Pool
from lxml import etree
G='{http://www.opengis.net/gml}'
def loc(t): return etree.QName(t).localname
def surf(el):
    o=[]
    for b in el:
        if not isinstance(b.tag,str) or loc(b)!='boundedBy': continue
        for s in b:
            k={'RoofSurface':'r','WallSurface':'w','GroundSurface':'g'}.get(loc(s))
            if not k: continue
            for p in s.iter(G+'Polygon'):
                e=p.find('.//'+G+'exterior//'+G+'posList')
                if e is None:
                    continue
                v=[float(x) for x in e.text.split()]; o.append((k,[tuple(v[i:i+3]) for i in range(0,len(v)-3,3)]))
    return o
def txt(el,n):
    for c in el:
        if isinstance(c.tag,str) and loc(c)==n: return c.text
def job(f):
    z=zipfile.ZipFile(f); o=[]
    for n in z.namelist():
        if not n.endswith('.gml'): continue
        r=etree.fromstring(z.read(n),etree.XMLParser(huge_tree=True))
        for m in r:
            if loc(m)!='cityObjectMember': continue
            for b in m:
                if loc(b)!='Building': continue
                fn,nm=txt(b,'function'),txt(b,'name'); s=surf(b)
                if s: o.append((fn,txt(b,'roofType'),nm,s))
                for c in b:
                    if loc(c)=='consistsOfBuildingPart':
                        for q in c:
                            s=surf(q)
                            if s: o.append((txt(q,'function') or fn,txt(q,'roofType'),txt(q,'name') or nm,s))
    return o
if __name__=='__main__':
    with Pool(3) as p: R=[x for o in p.imap_unordered(job,glob.glob('LoD2*.zip')) for x in o]
    pickle.dump(R,open('b.pkl','wb')); import collections
    print(len(R),collections.Counter(x[0] for x in R).most_common(40)); print(set(x[2] for x in R if x[2]))
    print([x for x in R if x[2]=='Alter Turm'][:1])
