"""ept.py <depth>: lidar tiles around the buildings of list.json and extra.json."""
import json,urllib.request,os,sys,time
from concurrent.futures import ThreadPoolExecutor
from pyproj import Transformer
B='https://s3-us-west-2.amazonaws.com/usgs-lidar-public/CA_SanDiegoQL2_2014/'
os.makedirs('ept',exist_ok=True)
def get(p):
    f='ept/'+p.replace('/','_')
    if os.path.exists(f): return open(f,'rb').read()
    for k in range(5):
        try:
            d=urllib.request.urlopen(B+p,timeout=60).read(); open(f+'.t','wb').write(d); os.rename(f+'.t',f); return d
        except Exception as e: err=e; time.sleep(1)
    raise err
ept=json.loads(get('ept.json')); print(ept['srs'].get('horizontal'),ept['bounds'],ept['span'],ept['points'])
T=Transformer.from_crs(4326,3857,always_xy=True)
def ll(x,z): return x/93480-117.23765, 32.88116-z/110900
bl=[b for f in ('list.json','extra.json') for b in json.load(open(f)) if b['ring']]
boxes=[]
for b in bl:
    xs=[p[0] for p in b['ring']];zs=[p[1] for p in b['ring']]
    x0,y0=T.transform(*ll(min(xs)-2,max(zs)+2));x1,y1=T.transform(*ll(max(xs)+2,min(zs)-2));boxes.append((x0,y0,x1,y1))
b0=ept['bounds'];W=b0[3]-b0[0]
def hit(d,x,y):
    s=W/2**d;a=b0[0]+x*s;c=b0[1]+y*s
    return any(a<q[2] and a+s>q[0] and c<q[3] and c+s>q[1] for q in boxes)
need={}
def hier(k):
    h=json.loads(get(f'ept-hierarchy/{k}.json')); more=[]
    for n,c in h.items():
        d,x,y,z=map(int,n.split('-'))
        if hit(d,x,y):
            if c==-1: more.append(n)
            else: need[n]=c
    return more
q=['0-0-0-0'];
while q:
    with ThreadPoolExecutor(16) as p: r=list(p.map(hier,q))
    q=[m for l in r for m in l]
from collections import Counter
c=Counter();n=Counter()
for k,v in need.items(): c[int(k.split('-')[0])]+=v;n[int(k.split('-')[0])]+=1
print(sorted(n.items()),sorted(c.items()))
D=int(sys.argv[1]) if len(sys.argv)>1 else 0
ks=[k for k in need if int(k.split('-')[0])<=D and need[k]>0]
with ThreadPoolExecutor(24) as p: list(p.map(lambda k:get(f'ept-data/{k}.laz'),ks))
