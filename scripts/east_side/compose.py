import json,math,sys,numpy as np
main=json.load(open('plans.json'));ex=json.load(open('explans.json'));ml={b['id']:b for b in json.load(open('list.json'))};xl={b['id']:b for b in json.load(open('extra.json'))}
osm=json.load(open(sys.argv[1]+'/data/raw/osm_ucsd.json'))
seg=[]
for p in osm['paths']:
    if p['highway'] in('residential','service','tertiary','unclassified','secondary','living_street'):
        q=[((a['lon']+117.23765)*93480,(32.88116-a['lat'])*110900) for a in p['points']];w=1 if p['highway']!='service' else 1.25
        seg+=[(*a,*b,w) for a,b in zip(q,q[1:])]
seg=np.array(seg)
def near(x,z):
    ax,az,bx,bz,w=seg.T;dx,dz=bx-ax,bz-az;t=np.clip(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz+1e-9),0,1);px,pz=ax+t*dx,az+t*dz;i=(np.hypot(px-x,pz-z)*w).argmin();return [round(float(px[i])),round(float(pz[i]))]
K={}
def kind(ids,k,**kw):
    for i in ids.split(): K[i]=dict(k=k,**kw)
kind('585946823 585946821 585946822 585946824 585946828 585946832 585946834','condo',s=0)
kind('51542616 51542621 51542611 51542624 50536215 50536216 92944611 92944620 51129923 51129927 51129920 92944605','condo',s=1)
kind('51366287 419137 51366296 51366295','condo',s=2)
kind('275142167 275142179 275142186','condo',s=3)
kind('583603030 583602242 583602243 583603029 583603028 583602245 583602244 583603027 583603033 583602247 583602246 583603032 583603035 583603034 583603037 583603036 583603262 583603265 583603263 583603264 583603267 583603266','condo',s=4)
kind('583589579 583589580','flats',s=0)
kind('421683 419151 51542666 51542670 51368112 51368114 51368113','flats',s=1)
kind('61604639 50535578','flats',s=2)
kind('6089138 51371260','flats',s=3)
kind('31817071 31818994','office',s=0)
kind('31817571 31842789 31840775','office',s=1)
kind('31842272 31818195 31841271 31840599','office',s=2)
kind('31842463 31800491 31840793 31840217 31816137','office',s=3)
kind('31842359 31844490 31810565 559995286','office',s=4)
kind('401316513 8274452 50796988 454684040','office',s=5)
kind('31817205 31803057 31816792 31818889 54928792','office',s=6)
kind('1076434094','office',s=7);main['osm_bldg_1076434094'].update(t=17.5,u=[[1262,-490,46,20,22]])
kind('31818359 121647033 121647031','shop',s=0)
kind('627265681 478380118 31842842','shop',s=1)
kind('31844357','shop',s=2)
kind('31802590 48654906 31843323 31803382 948293880 948293883 51129926','shop',s=3)
kind('31816833','shop',s=4)
kind('454684039 179978708 781452528','garage',s=0)
kind('854801696 129899911 1339936942 1339936943','garage',s=1)
for i,t in(('781452528',12),('1339936943',10.5),('854801696',-3.5),('129899911',-5.5)): main['osm_bldg_'+i]['t']=t
kind('948293881 948293882 1160099609 559978233','canopy')
main['osm_bldg_1160099609']['t']=-17.3
kind('31810081 444171236 560001223 1339936924 1381515276 1033966535 559995282 559995283 560001225','shed')
main['osm_nordstrom_rack_627265681']['t']=-5.6
SIGN={'627265681':'Nordstrom Rack','478380118':'Whole Foods Market','31842842':'CVS pharmacy','48654906':'UC Cyclery','31803382':'Urban Plates','31802590':'Chick-fil-A','31843323':'Union Bank','6089138':'Sheraton','31810565':'West Health','31842463':'Qualcomm','31844357':'La Jolla Village Square'}
# Directions in which shop fronts face, read from the aerial.
FRONT={'627265681':[[0,1],[1,0]],'478380118':[[-1,0]],'31842842':[[-1,0]],'31844357':[[0,-1],[.7,-.7],[-.7,-.7]],'121647033':[[0,1],[.7,.7],[-.7,.7]],'121647031':[[0,1],[.7,.7],[-.7,.7]],'31818359':[[0,1]]}
CUSTOM='31818137 31818369 559373013 179979906 559995280 559995281 33647441 1316224302 1353960172 1353960174 1524220247 379782062 379782063 379782064 31818092 31843033 39337285 39337286 39337288 39337289 39337291'.split()
out={}
for i,p in main.items():
    n=i.split('_')[-1]
    if n in CUSTOM: continue
    b=ml[i];q=K.get(n)
    if not q: q=dict(k='house') if ('134016' in n or n in('702166505','322996244')) else print('unassigned',i) or dict(k='office',s=0)
    if 'none' in p and 't' not in p: p['t']=round(p['ground']+(6 if q['k']=='house' else 7),1)
    e=dict(k=q['k'],t=p['t'],c=p['c'],f=near(b['x'],b['z']))
    if 's' in q: e['s']=q['s']
    if p.get('r') and q['k'] in('house','condo') or q.get('s')==6 and q['k']=='office' and p.get('r'): e['y']=p['yaw'];e['r']=p['r']
    if p.get('u') and q['k'] not in('garage','canopy'): e['y']=p['yaw'];e['u']=p['u']
    if n in SIGN: e['n']=SIGN[n]
    if n in FRONT: e['d']=FRONT[n]
    out[i]=e
nb=[]
for i,p in ex.items():
    b=xl[i]
    if b['z']<850 or b['x']>1300 or 'none' in p: continue
    if not p.get('r') and not p.get('w'): continue
    big=b['area']>420
    k='condo' if (b['type'] in('residential','apartments','yes') and (b['x']>0) and (big or b['type']!='yes' and b['type']!='house')) else 'shop' if b['type']=='retail' else 'house'
    e=dict(k=k,t=p['t'],c=p['c'],f=near(b['x'],b['z']),y=p['yaw'],r=p.get('r') or p['w'])
    if k=='condo': e['s']=0 if b['x']<600 and b['z']>1440 else 5 if b['x']<600 else 1 if b['x']>925 else 2
    if k=='condo' and not p.get('r'): e['k']='flats';e['s']=0
    if k=='shop': e['s']=0
    nb.append(e)
from collections import Counter
print(Counter(e['k'] for e in out.values()),Counter(e['k'] for e in nb))
s='{"buildings":{\n'+',\n'.join(json.dumps(k)+':'+json.dumps(v,separators=(',',':')) for k,v in sorted(out.items()))+'\n},"neighbours":[\n'+',\n'.join(json.dumps(v,separators=(',',':')) for v in nb)+'\n]}\n'
open(sys.argv[1]+'/src/world/districts/eastSide/plans.json','w').write(s);print(len(s))
