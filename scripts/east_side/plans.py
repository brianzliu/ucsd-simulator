import json,math,sys,numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage as nd
X0,Z0,W,H=-1400,-1260,2820,3270
p=np.load('pts.npz');X,Z,Y,C=p['X'],p['Z'],p['Y'],p['C']
k=(C!=7)&(Y<120);X,Z,Y=X[k],Z[k],Y[k]
o=np.argsort(((Z-Z0)//10).astype(int)*400+((X-X0)//10).astype(int),kind='stable');X,Z,Y=X[o],Z[o],Y[o]
key=((Z-Z0)//10).astype(int)*400+((X-X0)//10).astype(int)
def pts(x0,z0,x1,z1):
    out=[]
    for r in range(int((z0-Z0)//10),int((z1-Z0)//10)+1):
        a,b=np.searchsorted(key,[r*400+int((x0-X0)//10),r*400+int((x1-X0)//10)+1]);out.append(slice(a,b))
    x=np.concatenate([X[s] for s in out]);z=np.concatenate([Z[s] for s in out]);y=np.concatenate([Y[s] for s in out]);return x,z,y
g=np.fromfile('ground.f32',np.float32).reshape(1640,1390)
G=lambda x,z:float(g[int(np.clip((z+1260)/2,0,1639)),int(np.clip((x+1400)/2,0,1389))])
D=sys.argv[1]+'/land_cover/';tiles={}
def colour(ring,shrink=.8):
    cx=sum(q[0] for q in ring)/len(ring);cz=sum(q[1] for q in ring)/len(ring)
    c,r=int((cx+2550)//1050),int((cz+1850)//1050)
    if (r,c) not in tiles: tiles[r,c]=Image.merge('RGB',Image.open(D+f'naip_{r}_{c}.png').split()[:3])
    t=tiles[r,c];sx,sz=t.width/1050,t.height/1050
    im=Image.new('1',t.size);ImageDraw.Draw(im).polygon([((cx+(x-cx)*shrink+2550-c*1050)*sx,(cz+(z-cz)*shrink+1850-r*1050)*sz) for x,z in ring],fill=1)
    m=np.asarray(im);v=np.asarray(t)[m]
    if len(v)<8: return 'b8ae9c'
    br=v.sum(1);v=v[br>=np.percentile(br,35)];return ''.join('%02x'%int(q) for q in np.median(v,0))
def rects(mask,n=6,minnew=8,frac=.05):
    """Greedy largest rectangles inside a mask; they may overlap ones already taken."""
    left=mask.copy();out=[];h,w=mask.shape;I=np.pad(mask.astype(np.int64),((1,0),(1,0))).cumsum(0).cumsum(1);total=mask.sum()
    for _ in range(n):
        J=np.pad(left.astype(np.int64),((1,0),(1,0))).cumsum(0).cumsum(1);best=(0,)
        for a in range(h):
            for b in range(a+1,h+1):
                full=(I[b,1:]-I[a,1:]-I[b,:-1]+I[a,:-1])==b-a   # columns full
                if not full.any(): continue
                new=J[b,1:]-J[a,1:]-J[b,:-1]+J[a,:-1]
                run=0;st=0
                d=np.diff(np.concatenate([[0],full.astype(int),[0]]));s=np.where(d==1)[0];e=np.where(d==-1)[0]
                cs=np.concatenate([[0],new.cumsum()])
                v=(cs[e]-cs[s])+(b-a)*(e-s)*.02;i=v.argmax()
                if v[i]>best[0]: best=(v[i],a,b,s[i],e[i])
        if best[0]<max(minnew,frac*total): break
        _,a,b,s,e=best;out.append((s,a,e,b));left[a:b,s:e]=False
    return out
def plan(ring,force=None,walls=False):
    n=len(ring);ang={};
    for i in range(n):
        (x,z),(u,v)=ring[i],ring[(i+1)%n];L=math.hypot(u-x,v-z)
        if L>.5:
            t=math.degrees(math.atan2(-(v-z),u-x))%90;b=round(t/2);ang.setdefault(b%45,[]).append((L,t))
    b=max(ang,key=lambda q:sum(sum(l for l,_ in ang.get((q+d)%45,[])) for d in(-1,0,1)))
    c=0;s=0
    for d in(-1,0,1):
        for L,t in ang.get((b+d)%45,[]): c+=L*math.cos(math.radians(4*t));s+=L*math.sin(math.radians(4*t))
    yaw=math.atan2(s,c)/4   # rotation.y; local x axis = (cos, -sin)
    co,si=math.cos(yaw),math.sin(yaw);cx=sum(q[0] for q in ring)/n;cz=sum(q[1] for q in ring)/n
    loc=lambda x,z:((x-cx)*co-(z-cz)*si,(x-cx)*si+(z-cz)*co);wor=lambda a,b:(cx+a*co+b*si,cz-a*si+b*co)
    L=[loc(*q) for q in ring];a0=min(q[0] for q in L);b0=min(q[1] for q in L);a1=max(q[0] for q in L);b1=max(q[1] for q in L)
    size=max(a1-a0,b1-b0);cell=.5 if size<22 else 1 if size<46 else 2 if size<110 else 3
    w,h=math.ceil((a1-a0)/cell),math.ceil((b1-b0)/cell);S=6
    im=Image.new('1',(w*S,h*S));ImageDraw.Draw(im).polygon([((a-a0)/cell*S,(q-b0)/cell*S) for a,q in L],fill=1)
    M=np.asarray(im).reshape(h,S,w,S).mean((1,3))>.62
    xs=[q[0] for q in ring];zs=[q[1] for q in ring];x,z,y=pts(min(xs),min(zs),max(xs),max(zs))
    A,B=loc(x,z);i=np.floor((B-b0)/cell).astype(int);j=np.floor((A-a0)/cell).astype(int);ok=(i>=0)&(i<h)&(j>=0)&(j<w);ok[ok]&=M[i[ok],j[ok]]
    A,B,y,i,j=A[ok],B[ok],y[ok],i[ok],j[ok]
    gr=np.median([G(*q) for q in ring]);lo=min(G(*q) for q in ring)
    hi=y>gr+2.2;res=dict(yaw=round(yaw,3),ground=round(float(gr),1),c=colour(ring))
    if hi.sum()<12 or hi.mean()<.45: res['none']=1;return res
    A,B,y,i,j=A[hi],B[hi],y[hi],i[hi],j[hi]
    # height per cell (median: ignores wires and branches)
    f=np.full((h,w),np.nan);order=np.lexsort((y,i*w+j));kk=(i*w+j)[order];yy=y[order];u,st,ct=np.unique(kk,return_index=True,return_counts=True)
    f[u//w,u%w]=yy[st+ct//2]
    miss=np.isnan(f);idx=nd.distance_transform_edt(miss,return_distances=False,return_indices=True);f=f[tuple(idx)]
    er=nd.binary_erosion(M,iterations=max(1,round(1/cell)));er=er if er.sum()>8 else M
    gy,gx=np.gradient(nd.median_filter(f,3),cell);sl=np.hypot(gx,gy)[er];pitch=((sl>.17)&(sl<.8)).mean()
    res['pitch']=round(float(pitch),2)
    pit=pitch>.42 if force is None else force
    if pit:
        R=[]
        for s0,r0,e0,r1 in rects(M,7 if cell<=1 else 9):
            q=(s0*cell+a0,r0*cell+b0,e0*cell+a0,r1*cell+b0);ww,dd=q[2]-q[0],q[3]-q[1]
            if min(ww,dd)<2.2: continue
            kin=(A>q[0]+.3)&(A<q[2]-.3)&(B>q[1]+.3)&(B<q[3]-.3)
            if kin.sum()<8: continue
            a,b_,yy=A[kin],B[kin],y[kin];alongx=ww>=dd
            best=None
            for ax in ((1,0) if abs(ww-dd)<.35*max(ww,dd) else ((1,) if alongx else (0,))):
                half=(dd if ax else ww)/2;d=np.minimum(b_-q[1],q[3]-b_) if ax else np.minimum(a-q[0],q[2]-a)
                keep=np.ones(len(d),bool)
                for _ in range(6):
                    if keep.sum()<6: break
                    P=np.polyfit(d[keep],yy[keep],1);rs=yy-np.polyval(P,d);md=np.median(np.abs(rs[keep]))+.12;keep=(rs<1.8*md)&(rs>-3*md)
                s_=float(np.clip(P[0],.0,.7));e_=float(np.median(yy[keep]-s_*d[keep]));err=float(np.median(np.abs(yy-e_-s_*d)))
                if best is None or err<best[0]: best=(err,ax,s_,e_,half)
            err,ax,s_,e_,half=best
            # hip: compare ridge height near the ends with the middle
            d=np.minimum(b_-q[1],q[3]-b_) if ax else np.minimum(a-q[0],q[2]-a);end=np.minimum(a-q[0],q[2]-a) if ax else np.minimum(b_-q[1],q[3]-b_)
            mid=(d>half*.55);n1=mid&(end<half*.45);n2=mid&(end>half*1.0);hip=bool(n1.sum()>2 and n2.sum()>2 and np.median(yy[n2])-np.median(yy[n1])>s_*half*.35)
            e_=max(e_,gr+2.1);mx,mz=wor((q[0]+q[2])/2,(q[1]+q[3])/2)
            R.append([round(mx,1),round(mz,1),round(ww,1),round(dd,1),round(e_,1),round(e_+max(.0,s_)*half,1),ax+2*hip])
        res['r']=R;res['t']=round(float(np.median([q[4] for q in R])) if R else float(np.percentile(y,20)),1)
    else:
        v=np.sort(f[er]);hist,edge=np.histogram(v,bins=np.arange(v[0]-.25,v[-1]+.75,.5))
        need=.12*len(v);t=None
        for q in range(len(hist)):
            if hist[q:q+2].sum()>need: t=float(np.median(v[(v>=edge[q])&(v<edge[min(q+2,len(edge)-1)])]));break
        t=t if t is not None else float(np.median(v));res['t']=round(t,1);U=[]
        smooth=nd.generic_filter(f,np.ptp,3)<1.0 if cell<2 else np.ones_like(M)
        up=M&(f>t+1.3);up=nd.binary_opening(up,iterations=1) if cell<=1 else up;lab,nn=nd.label(up)
        for q in range(1,nn+1):
            m=lab==q
            if m.sum()*cell*cell<max(9,.012*M.sum()*cell*cell): continue
            for s0,r0,e0,r1 in rects(m,3,max(4,.02*M.sum()),.12):
                fr=f[r0:r1,s0:e0];tt=float(np.median(fr));sp=float(np.percentile(fr,80)-np.percentile(fr,20))
                if sp>3.2 or tt>t+30: continue
                mx,mz=wor((s0+e0)/2*cell+a0,(r0+r1)/2*cell+b0);U.append([round(mx,1),round(mz,1),round((e0-s0)*cell,1),round((r1-r0)*cell,1),round(tt,1)])
        res['u']=U
        if walls: res['w']=[[*(round(v,1) for v in wor((s0+e0)/2*cell+a0,(r0+r1)/2*cell+b0)),round((e0-s0)*cell,1),round((r1-r0)*cell,1),round(t,1),round(t,1),8] for s0,r0,e0,r1 in rects(M,4)]
    return res
out={}
for b in json.load(open('list.json')): out[b['id']]=plan([tuple(q) for q in b['ring']])
ex={b['id']:plan([tuple(q) for q in b['ring']],walls=True) for b in json.load(open('extra.json')) if -1390<b['x']<1400}
json.dump(out,open('plans.json','w'),default=float);json.dump(ex,open('explans.json','w'),default=float)
for n,d in(('main',out),('extra',ex)):
    print(n,len(d),'none',sum('none' in v for v in d.values()),'pitched',sum('r' in v for v in d.values()),'rects',sum(len(v.get('r',[])) for v in d.values()),'uppers',sum(len(v.get('u',[])) for v in d.values()))
print([k for k,v in out.items() if 'none' in v])
