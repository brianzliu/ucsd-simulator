import glob,json,numpy as np,laspy
from scipy import ndimage as nd
from pyproj import Transformer
T=Transformer.from_crs(3857,4326,always_xy=True)
X=[];Z=[];Y=[];C=[];R=[]
for f in glob.glob('ept/ept-data_*.laz'):
    l=laspy.read(f);lo,la=T.transform(np.asarray(l.x),np.asarray(l.y))
    x=(lo+117.23765)*93480;z=(32.88116-la)*110900
    k=(x>-1400)&(x<1420)&(z>-1260)&(z<2010)
    X.append(x[k]);Z.append(z[k]);Y.append(np.asarray(l.z)[k]);C.append(np.asarray(l.classification)[k])
X,Z,Y,C=map(np.concatenate,(X,Z,Y,C));print(len(X),np.unique(C,return_counts=True))
g=np.fromfile('ground.f32',np.float32).reshape(1640,1390)
def G(x,z): return g[np.clip(np.rint((z+1260)/2).astype(int),0,1639),np.clip(np.rint((x+1400)/2).astype(int),0,1389)]
k=C==2
d=Y[k]-G(X[k],Z[k]);print('offset',np.percentile(d,[5,25,50,75,95]))
Y=Y-np.median(d)
np.savez('pts.npz',X=X.astype('f4'),Z=Z.astype('f4'),Y=Y.astype('f4'),C=C)
# One metre rasters of the top surface and the ground for trees.py.
W,H=2820,3270;k=(C!=7)&(Y<120);dsm=np.full((H,W),-999.,'f4')
np.maximum.at(dsm,((Z[k]+1260).astype(int).clip(0,H-1),(X[k]+1400).astype(int).clip(0,W-1)),Y[k])
dsm=dsm[tuple(nd.distance_transform_edt(dsm<-900,return_distances=False,return_indices=True))]
g=np.kron(g,np.ones((2,2),'f4'))[:H];np.save('dsm.npy',dsm)
np.save('gnd.npy',np.pad(g,((0,H-g.shape[0]),(0,W-g.shape[1])),'edge'))
