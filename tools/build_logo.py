"""Inflates the vector letters into liquid-metal meshes -> public/models/logo.bin + logo.json"""
import json, numpy as np
from scipy import ndimage as nd
from scipy.spatial import Delaunay
from skimage import measure, draw
from glyphs import NOTSAG, smooth
R=15.0; S=3   # bevel radius (sketch px), supersample
CX,CY=905,320; UNIT=1/100.
def field(contours,pad=30):
    cs=[smooth(c,1.5) for c in contours]; mn=cs[0].min(0)-pad; mx=cs[0].max(0)+pad
    h,w=(np.ceil((mx-mn)*S).astype(int))[::-1]; m=np.zeros((h,w),bool)
    for i,c in enumerate(cs):
        q=(c-mn)*S; rr,cc=draw.polygon(q[:,1],q[:,0],(h,w)); m[rr,cc]= i==0
    d=(nd.distance_transform_edt(m)-nd.distance_transform_edt(~m))/S
    return cs,mn,m,nd.gaussian_filter(d,1.2)
def height(d):
    t=np.clip(d/R,0,1); return 15*np.sqrt(np.clip(1-(1-t)**2,0,1))+.42*np.clip(d-R*.45,0,None)**.92
def build(contours):
    cs,mn,m,d=field(contours); H=height(np.clip(d,0,None)); w=np.clip((d-7)/8,0,1); H=H*(1-w)+nd.gaussian_filter(H,10)*w
    pts=[smooth(c,4) for c in contours]; nb=sum(map(len,pts)); lev=[.5,1.6,3.6,6.5,11,16]; lv=[0]*nb
    for l in lev:
        for c in measure.find_contours(d,l):
            L=np.r_[0,np.cumsum(np.hypot(*np.diff(c,axis=0).T))]; k=max(3,int(L[-1]/S/(3.6+.12*l)))
            s=np.linspace(0,L[-1],k,endpoint=False); pts.append(np.c_[np.interp(s,L,c[:,1]),np.interp(s,L,c[:,0])]/S+mn); lv+=[l]*k
    gx,gy=np.meshgrid(np.arange(0,m.shape[1]/S,6.),np.arange(0,m.shape[0]/S,5.2)); gx[1::2]+=3
    g=np.c_[gx.ravel(),gy.ravel()]; dv=nd.map_coordinates(d,(g[:,1]*S,g[:,0]*S),order=1); pts.append(g[dv>19]+mn)
    P=np.vstack(pts); P[nb:]+=np.random.default_rng(1).normal(0,.02,P[nb:].shape)
    T=Delaunay(P).simplices; c=(P[T].mean(1)-mn)*S
    # keep triangles whose centroid is inside
    from matplotlib.path import Path as MP
    inside=MP(cs[0]).contains_points(c/S+mn)
    for q in cs[1:]: inside&=~MP(q).contains_points(c/S+mn)
    T=T[inside]
    q=(P-mn)*S; z=nd.map_coordinates(H,(q[:,1],q[:,0]),order=1); z[:nb]=0; lv=np.array(lv+[99.]*(len(P)-len(lv))); ex=lv<7; z[ex]=height(lv[ex])  # exact profile near the edge: no teeth when a letter turns
    # orient CCW after flipping y
    X=np.c_[(P[:,0]-CX)*UNIT,-(P[:,1]-CY)*UNIT,z*UNIT]
    a=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]])[:,2]; T[a<0]=T[a<0][:,::-1]
    n=len(X); back=np.arange(n); back[nb:]=np.arange(n-nb)+n
    Xb=X[nb:].copy(); Xb[:,2]*=-1; V=np.vstack([X,Xb]); F=np.vstack([T,back[T][:,::-1]])
    N=np.zeros_like(V); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
    for i in range(3): np.add.at(N,F[:,i],fn)
    N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
    Hs=np.where(d>0,H,d*2.2); w=np.clip((d-3)/6,0,1); Hs=nd.gaussian_filter(Hs,1.4)*(1-w)+nd.gaussian_filter(Hs,4)*w; gy,gx=np.gradient(Hs); sm=lambda a:nd.map_coordinates(a,(q[:,1],q[:,0]),order=1)*S
    A=np.c_[-sm(gx),sm(gy),np.ones(n)]; ds=nd.gaussian_filter(d,3.5); dy,dx=np.gradient(ds); e=lv<7; gd=np.c_[sm(dx),-sm(dy)]; gd/=np.linalg.norm(gd,axis=1,keepdims=True)+1e-9; sl=(height(lv[e]+.25)-height(np.maximum(lv[e]-.25,0)))/.5; A[e]=np.c_[-gd[e]*sl[:,None],np.ones(e.sum())]; A[:nb,2]=.05; A/=np.linalg.norm(A,axis=1,keepdims=True); N[:n]=A; Bk=A[nb:].copy(); Bk[:,2]*=-1; N[n:]=Bk; N[:nb,2]=0; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-12
    return V,N,F
def pack(V,N,F):
    """position and normal as 16-bit steps from the previous vertex: half the download, no visible loss"""
    q=np.c_[np.round(V*4000),np.round(N*8000)].astype('<i2'); d=np.diff(q,axis=0,prepend=np.zeros((1,6),'<i2')).astype('<i2').T
    return d.tobytes()+np.diff(F.ravel().astype('<i4'),prepend=0).astype('<i4').tobytes()
if __name__=="__main__":
    blob=b''; meta=[]
    for k,c in NOTSAG.items():
        V,N,F=build(c); ctr=(V.min(0)+V.max(0))/2; ctr[2]=0; V=V-ctr
        meta.append(dict(name=k,center=ctr.round(4).tolist(),verts=len(V),index=F.size,offset=len(blob)))
        blob+=pack(V,N,F); print(k,len(V),len(F))
    open('public/models/logo.bin','wb').write(blob); json.dump(meta,open('public/models/logo.json','w')); print(len(blob)//1024,'KB')
