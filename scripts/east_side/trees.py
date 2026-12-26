"""trees.py <repo> <infrared dir>: adds trees the lidar and the infrared aerial both see, where the tree survey is thin."""
import json,sys
from collections import Counter
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
# Sites cleared after the 2014 flight: Fire Station 52, Hillel, Triton Ballpark, the Scripps north tower.
BUILT=((-410,-1090,-330,-1025),(-400,1230,-290,1300),(985,-120,1160,45),(1210,-545,1310,-440))
X0,Z0,W,H=-1400,-1260,2820,3270
repo,near=sys.argv[1:3];dsm,g=np.load('dsm.npy'),np.load('gnd.npy')
veg=np.zeros((H,W),'f4')
for r in range(4):
    for c in range(4):
        try: t=np.asarray(Image.open(f'{near}/{r}_{c}.png').convert('RGB').resize((1050,1050),Image.BOX)).astype('f4')
        except FileNotFoundError: continue
        x,z=-2550+c*1050-X0,-1850+r*1050-Z0;a,b,d,e=max(0,x),max(0,z),min(W,x+1050),min(H,z+1050)
        if a<d and b<e: q=t[b-z:e-z,a-x:d-x];veg[b:e,a:d]=(q[...,0]-q[...,1])/(q[...,0]+q[...,1]+1)
solid=Image.new('1',(W,H));D=ImageDraw.Draw(solid)
for b in json.load(open('list.json.all'))+json.load(open('extra.json')):
    if len(b['ring'])>2: D.polygon([(x-X0,z-Z0) for x,z in b['ring']],fill=1)
for p in json.load(open('list.json.paths')):
    if p['road']: D.line([(x-X0,z-Z0) for x,z in p['pts']],fill=1,width=max(2,round(p['w']+1.6)))
solid=np.asarray(solid);away=nd.distance_transform_edt(~solid)
h=np.where((veg>.06)&(away>1.4),dsm-g,0);h[(h>32)]=0;s=nd.gaussian_filter(h,1.1)
peak=(s==nd.maximum_filter(s,7))&(s>3)
f=json.loads(open(repo+'/public/data/ucsd_trees.json').read());T=[t for t in f['trees']]
names=[q['id'] for q in f['species']];sp=names.index
used=np.zeros((H,W),bool)
for t in T:
    i,j=int(t[1]-Z0),int(t[0]-X0)
    if 0<=i<H and 0<=j<W: used[i,j]=1
free=nd.distance_transform_edt(~used);out=[]
z,x=np.nonzero(peak);o=np.argsort(-s[z,x]);taken=np.zeros((H,W),bool)
for i,j in zip(z[o],x[o]):
    wx,wz=j+X0+.5,i+Z0+.5
    if not((wz>1062 and wx>-560) or (wz>850 and wx>-1360 and wz<1062) or wx>800 or (wz<-930 and wx>-560)) or wz>1990 or wx>1330: continue
    if any(a<wx<c and b<wz<d for a,b,c,d in BUILT): continue
    if free[i,j]<6 or taken[max(0,i-9):i+10,max(0,j-9):j+10].any(): continue
    top=float(h[max(0,i-1):i+2,max(0,j-1):j+2].max())
    m=s[max(0,i-7):i+8,max(0,j-7):j+8]>top*.45;lab,_=nd.label(m);k=lab[min(7,i),min(7,j)];crown=float(np.clip(np.sqrt((lab==k).sum()/np.pi),1.4,6.5)) if k else 1.6
    if top<3.4: continue
    seed=(j*73856093^i*19349663)%100
    kind='mexican_fan_palm' if crown<1.9 and top>10 else 'sugar_gum' if top>15 else ('jacaranda','chinese_elm','brisbane_box','california_sycamore','carrotwood','torrey_pine','lemon_scented_gum','brisbane_box')[seed%8]
    if kind=='mexican_fan_palm': crown=1.6
    taken[i,j]=1;out.append([round(wx,1),round(wz,1),round(top,1),round(crown,1),sp(kind),2])
out=sorted(out,key=lambda t:-t[2]*t[3])[:2400];out.sort(key=lambda t:(t[1]//96,t[0]));print(len(out))
out=sorted(out,key=lambda t:-t[2]*t[3])[:2400];out.sort(key=lambda t:(t[1]//96,t[0]))
print(Counter(names[t[4]] for t in out))
f['trees']=T+out;f['speciesCounts']=dict(Counter(q['common'] for t in f['trees'] for q in (f['species'][t[4]],)));f['totalTrees']=len(f['trees']);f['sourceCounts']['canopyLidar']+=len(out)
open(repo+'/public/data/ucsd_trees.json','w').write(json.dumps(f,separators=(',',':')))
