# Orte: Märkte, Tankstellen, Brunnen, Schilder, Straßenmöbel -> poi.json
import pyarrow.parquet as pq,math,json,collections,re
from shapely import wkb
from shapely.ops import transform
OUT='../data/'; KX=111320*math.cos(math.radians(48.5512)); nm=lambda x:(x.get('names') or {}).get('primary') or ''
f=lambda lo,la:((lo-8.7240)*KX,(48.5512-la)*111200)
def r(t):
    for x in pq.read_table(f'data/{t}.parquet').to_pylist():
        g=transform(lambda a,b,c=None:tuple(zip(*[f(p,q) for p,q in zip(a,b)])) if hasattr(a,'__iter__') else f(a,b),wkb.loads(x['geometry'])); c=g.centroid
        if -4060<c.x<3800 and -6100<c.y<7640: yield x,g,round(c.x,1),round(c.y,1)
KIND={'bench':'bench','fire_hydrant':'hydrant','information':'info','bus_stop':'bus','bollard':'bollard','waste_basket':'bin','post_box':'post','recycling':'glass','street_lamp':'lamp','vending_machine':'vend','charging_station':'charge','power_tower':'mast','power_pole':'pole','bicycle_parking':'bike','traffic_signals':'light','give_way':'yield','gate':'gate','lift_gate':'gate','block':'block'}
props=collections.defaultdict(list); foun=[]
for x,g,X,Z in r('infrastructure'):
    k=KIND.get(x['class'])
    if k and g.geom_type=='Point': props[k]+=[round(X*2),round(Z*2)]
    if x['class'] in('fountain','drinking_water'): foun.append([nm(x) or ('Trinkbrunnen' if x['class']!='fountain' else 'Brunnen'),X,Z,[round(v,1) for p in g.exterior.coords[:-1] for v in p] if g.geom_type=='Polygon' else 0])
CAT={'restaurant','casual_eatery','bar','cafe','coffee_shop','fast_food_restaurant','fashion_and_apparel_store','food_and_beverage_store','pharmacy_and_drug_store','bank_or_credit_union','electronics_store','books_music_and_video_store','flowers_and_gifts_store','sporting_goods_store','convenience_store','hotel','specialty_store','personal_care_and_beauty_store','arts_crafts_and_hobby_store','telecommunications_service','movie_theater','vision_or_eye_care_clinic','museum','discount_store'}
BR=['lidl','aldi','kaufland','netto','penny','edeka','cap markt','rossmann','bauhaus','denns','norma','atm','sb-terminal']; S=[];seen=set()
for x,g,X,Z in r('place'):
    n=re.sub(r'\s*(GmbH.*|Gmbh.*|e\.K\.|Inh\..*|Nagold)$','',nm(x)).strip(); c=x['basic_category']; core=math.hypot(X+20,Z-60)<330
    if (x['confidence'] or 0)<.93 or not n or len(n)>27 or any(b in n.lower() for b in BR) or n.lower() in seen: continue
    if c in CAT or core and c=='hardware_home_and_garden_store': seen.add(n.lower()); S.append([n,X,Z,c])
S.sort(key=lambda s:math.hypot(s[1]+20,s[2]-60)); print(len(S),S[:40])
M=[['LIDL',-803,-15,'#0050aa','#ffe000'],['LIDL',79,-517,'#0050aa','#ffe000'],['ALDI SÜD',3,-880,'#00297a','#ffffff'],['ALDI SÜD',338,805,'#00297a','#ffffff'],['dm',336,864,'#ffffff','#c1121f'],['Kaufland',420,803,'#e10915','#ffffff'],['BAUHAUS',427,678,'#e30613','#ffffff'],['denns BioMarkt',198,328,'#5d8a2d','#ffffff'],['Netto',-334,5805,'#ffe500','#e2001a'],['EDEKA',3496,1515,'#ffe500','#1b4ea0'],['Netto',3417,1475,'#ffe500','#e2001a'],['CAP Markt',-2054,-1990,'#d8232a','#ffffff'],['Netto',-3113,-3223,'#ffe500','#e2001a'],['PENNY',-3159,-3249,'#cd1719','#ffffff'],['Kaufland',2927,-2469,'#e10915','#ffffff'],['ROSSMANN',2892,-2586,'#c3002d','#ffffff'],['ALDI SÜD',3712,-1354,'#00297a','#ffffff']]
T=[['ARAL',217,253,'#0063b0','#ffffff'],['JET',487,56,'#ffd800','#1b1b1b'],['SB TANK',-677,252,'#c8281c','#ffffff'],['MTB',109,1894,'#1d6b3c','#ffffff'],['HEM',-3233,-3284,'#e2001a','#ffffff'],['AVIA',3186,-2489,'#d7141a','#ffffff'],['SB Station',3053,-2500,'#2a5caa','#ffffff'],['bft',-3780,830,'#0a5aa8','#ffffff']]
B=json.load(open(OUT+'buildings.json'))
for t in M+T: print(t[0],t[1:3],[(b[0],b[1],b[2],max(b[4][2::3])/20) for b in B if math.hypot(b[1]-t[1],b[2]-t[2])<26][:6])
json.dump(dict(markets=M,fuel=T,fountains=foun,props=props,signs=S),open(OUT+'poi.json','w'),ensure_ascii=False,separators=(',',':')); print({k:len(v)//2 for k,v in props.items()}); print([q[:3] for q in foun if math.hypot(q[1],q[2])<400])
