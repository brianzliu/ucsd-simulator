"""doors.py <repo>: roof heights and main doors of the east side buildings, matching the fronts typical.ts chooses."""
import json,math,sys
repo=sys.argv[1];plans=json.load(open(repo+'/src/world/districts/eastSide/plans.json'))['buildings'];M=json.load(open('plans.json'))
def edges(ring):
    q=[p for i,p in enumerate(ring) if math.dist(p,ring[(i+1)%len(ring)])>.02]
    if sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(q,q[1:]+q[:1]))>0: q=q[::-1]
    out=[]
    for a,b in zip(q,q[1:]+q[:1]):
        L=math.dist(a,b);d=((b[0]-a[0])/L,(b[1]-a[1])/L);out.append(dict(a=a,b=b,L=L,d=d,n=(-d[1],d[0]),m=((a[0]+b[0])/2,(a[1]+b[1])/2)))
    return out
def front(es,f,least):
    best=None
    for e in es:
        dx,dz=f[0]-e['m'][0],f[1]-e['m'][1];away=math.hypot(dx,dz)
        if e['L']<least or (dx*e['n'][0]+dz*e['n'][1])/(away or 1)<.2: continue
        v=away-min(e['L'],9)*.7
        if best is None or v<best[0]: best=(v,e)
    return best and best[1]
def at(e,u,out): return [round(e['a'][0]+e['d'][0]*u+e['n'][0]*out,1),round(e['a'][1]+e['d'][1]*u+e['n'][1]*out,1),round(math.atan2(*e['n']),3)]
face=lambda es,x,z:min(es,key=lambda e:math.dist(e['m'],(x,z)))
HAND={  # id: height, edge near this point, distance along it (None = middle), distance out
'31818137':(52,1081,1164,None,1.7),'33647441':(16,829,1656,None,1.6),'379782062':(5,-1087,1712,4,1.4),'31843033':(4.6,-1105,1770,4,1.4),'31818092':(6,-1110,1806,4,1.4),
'1316224302':(9.2,-363.8,-1055,None,1.8),'379782064':(6.5,-1088,1831,None,1.8),'379782063':(6.8,-1076.5,1747.5,None,1.5),'179979906':(37.4,1056,-180.5,None,-1.7)}
out={}
for b in json.load(open('list.json')):
    i=b['id'];n=i.split('_')[-1];es=edges(b['ring']) if len(b['ring'])>2 else []
    if n in HAND:
        h,x,z,u,o=HAND[n];e=face(es,x,z);out[i]=[h,*at(e,e['L']/2 if u is None else u,o)]
        if n=='1316224302': out[i]=[h,-365.6,-1042.6,round(-math.pi/2,3)]
        continue
    p=plans.get(i)
    if not p: continue
    h=max(3,round(max([p['t']]+[q[5] for q in p.get('r',[])]+[q[4] for q in p.get('u',[])])-M[i]['ground'],1));out[i]=[h]
    if not b['portals']: continue
    k=p['k'];e=front(es,p['f'],dict(house=5,condo=5,flats=5,office=9,shop=6).get(k,5)) or max(es,key=lambda e:e['L']);u=e['L']/2
    if k=='shop':
        if 'd' in p: e=max((e for e in es if e['L']>=5 and any(x*e['n'][0]+z*e['n'][1]>.7 for x,z in p['d'])),key=lambda e:e['L'])
        c=max(1,round(e['L']/9));j=c//2;j-=j%2;u=e['L']*(j+.5)/c
    if k in('condo','flats'): c=max(1,round(e['L']/3.5));u=e['L']*((c>>1)+.5)/c
    out[i]+=at(e,u,1.5)
s='{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in sorted(out.items()))+'\n}\n'
open(repo+'/src/world/districts/eastSide/survey.json','w').write(s);print(len(out),len(s))
for k,v in out.items():
    if len(v)>1: print(k,v)
