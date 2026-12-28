# python3 fetch.py divisions/division_area base/water base/land base/land_use base/infrastructure transportation/segment buildings/building buildings/building_part places/place
import os,sys,re,time
import pyarrow.fs as fs, pyarrow.dataset as ds, pyarrow.parquet as pq, pyarrow.compute as pc
from urllib.parse import urlparse
p=urlparse(os.environ.get('HTTPS_PROXY') or '')
po={'scheme':p.scheme,'host':p.hostname,'port':p.port} if p.hostname else None
if p.username: po['username']=p.username; po['password']=p.password
s3=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=po)
os.makedirs('data',exist_ok=True)
W,S,E,N=8.655,48.485,8.845,48.615
f=(pc.field('bbox','xmin')<E)&(pc.field('bbox','xmax')>W)&(pc.field('bbox','ymin')<N)&(pc.field('bbox','ymax')>S)
for th,ty in [l.split('/') for l in sys.argv[1:]]:
    t=time.time()
    d=ds.dataset(f'overturemaps-us-west-2/release/2026-12-16.0/theme={th}/type={ty}/',filesystem=s3,format='parquet')
    tb=d.to_table(filter=f)
    pq.write_table(tb,f'data/{ty}.parquet'); print(ty,tb.num_rows,round(time.time()-t),flush=True)
