"""Turns the CAMISETA .blend into public/models/tee.bin + tee.json
blender -b --disable-autoexec --factory-startup <file.blend> --python tools/build_tee.py -- <project folder>
Panels come from the UV islands (front, back, 2 sleeves, collar), so prints sit flat on the cloth."""
import bpy, bmesh, sys, json, math, numpy as np
from mathutils import Vector, kdtree
from mathutils.bvhtree import BVHTree
OUT=sys.argv[-1]; WIDE=1.10; DEEP=1.0; TALL=.95; TRIM=.045; CM=188.; TRIS=56000
src=bpy.data.objects['eeee']; me=src.data; M=src.matrix_world
bm=bmesh.new(); bm.from_mesh(me); bm.transform(M); uvl=bm.loops.layers.uv[0]
cx=(min(v.co.x for v in bm.verts)+max(v.co.x for v in bm.verts))/2; cy=sum(v.co.y for v in bm.verts)/len(bm.verts)
for v in bm.verts: v.co=Vector(((v.co.x-cx)*WIDE,(v.co.y-cy)*DEEP,v.co.z*TALL))
def panel(u,v):
    if v>1.88: return 4
    if v>1.36: return 0 if u<.4975 else 1
    return 2 if u<.5 else 3
# trim the hem along a straight pattern line
hem={}
for f in bm.faces:
    for l in f.loops:
        p=panel(*l[uvl].uv)
        if p<2: hem.setdefault(p,[]).append(l[uvl].uv.y)
cut={p:(min(a)+(max(a)-min(a))*TRIM) for p,a in hem.items()}; print('cut',cut)
kill=[f for f in bm.faces if panel(*f.loops[0][uvl].uv)<2 and sum(l[uvl].uv.y for l in f.loops)/3<cut[panel(*f.loops[0][uvl].uv)]]
bmesh.ops.delete(bm,geom=kill,context='FACES')
bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
# drop crumbs, then relax the jagged cut and the solver noise
for v in bm.verts: v.tag=False
seen=[]
for v in bm.verts:
    if v.tag: continue
    st=[v]; v.tag=True; c=[]
    while st:
        a=st.pop(); c.append(a)
        for e in a.link_edges:
            b=e.other_vert(a)
            if not b.tag: b.tag=True; st.append(b)
    seen.append(c)
seen.sort(key=len,reverse=True); bmesh.ops.delete(bm,geom=[v for c in seen[1:] for v in c],context='VERTS')
def relax(ws,rim):
    for w in ws:
        new={}
        for v in bm.verts:
            es=v.link_edges
            if v.is_boundary: es=[e for e in es if e.is_boundary]
            elif rim: continue
            n=len(es); s=Vector()
            for e in es: s+=e.other_vert(v).co
            d=(s/n-v.co)*w
            if not rim: d=v.normal*d.dot(v.normal)  # along the normal only, so prints do not swim
            new[v]=v.co+d
        for v,c in new.items(): v.co=c
        bm.normal_update()
relax([.5]*14,True); relax([.5,-.52]*5,False)
full=bpy.data.meshes.new('full'); bm.to_mesh(full); fbvh=BVHTree.FromBMesh(bm); bm.normal_update(); fn=[v.normal.copy() for v in bm.verts]; fkd=kdtree.KDTree(len(bm.verts))
for i,v in enumerate(bm.verts): fkd.insert(v.co,i)
fkd.balance(); print('full',len(bm.verts),len(bm.faces))
# lighter copy for the browser, seams respected
ob=bpy.data.objects.new('t',full); bpy.context.scene.collection.objects.link(ob); d=ob.modifiers.new('d','DECIMATE'); d.ratio=TRIS/len(full.polygons); d.use_collapse_triangulate=True
dg=bpy.context.evaluated_depsgraph_get(); lo=bmesh.new(); lo.from_mesh(ob.evaluated_get(dg).to_mesh()); uvl=lo.loops.layers.uv[0]; lo.verts.ensure_lookup_table(); lo.verts.index_update()
def nrm(co):
    s=Vector()
    for c,i,dist in fkd.find_n(co,5): s+=fn[i]/(dist+.002)
    return s.normalized()
for w in [.5]*10:  # straighten open edges after decimation
    nv={v:sum((e.other_vert(v).co for e in v.link_edges if e.is_boundary),Vector())/2 for v in lo.verts if v.is_boundary}
    for v,c in nv.items(): v.co=v.co.lerp(c,w)
bmesh.ops.dissolve_degenerate(lo,dist=.0015,edges=lo.edges[:]); bmesh.ops.triangulate(lo,faces=lo.faces[:]); lo.verts.ensure_lookup_table(); lo.verts.index_update()
# exact pattern coordinates back from the full mesh
bm.faces.ensure_lookup_table(); bm.faces.index_update(); ful=bm.loops.layers.uv[0]; pk={}
def fpan(f): c=[l[ful].uv for l in f.loops]; return panel(sum(u.x for u in c)/3,sum(u.y for u in c)/3)
fp=[fpan(f) for f in bm.faces]
from mathutils.geometry import barycentric_transform
fix=0
for f in lo.faces:
    c=[l[uvl].uv for l in f.loops]; p=panel(sum(u.x for u in c)/3,sum(u.y for u in c)/3)
    for l in f.loops:
        if l.vert.is_boundary: continue
        h=fbvh.find_nearest(l.vert.co)
        if fp[h[2]]!=p or any(len({fp[q.index] for q in e.link_faces})>1 for e in bm.faces[h[2]].edges): continue
        q=bm.faces[h[2]].loops; a=barycentric_transform(h[0],*[x.vert.co for x in q],*[Vector((*x[ful].uv,0)) for x in q])
        if (a.xy-l[uvl].uv).length<.02: l[uvl].uv=a.xy; fix+=1
print('uv fixed',fix)
VN=[nrm(v.co) for v in lo.verts]; keep=[f for f in lo.faces]
# render vertices split per panel
idx=[]; key={}; vs=[]; alt={}
for f in lo.faces:
    c=[l[uvl].uv for l in f.loops]; p=panel(sum(u.x for u in c)/3,sum(u.y for u in c)/3)
    for l in f.loops:
        k=(l.vert.index,p,round(l[uvl].uv.x,3),round(l[uvl].uv.y,3)); alt.setdefault((l.vert.index,p),k)
        if k not in key: key[k]=len(vs); vs.append([l.vert.index,p,l[uvl].uv.x*CM,l[uvl].uv.y*CM])
        idx.append(key[k])
P=np.array([[a[2],a[3]] for a in vs]); pn=np.array([a[1] for a in vs]); vi=np.array([a[0] for a in vs]); W=np.array([lo.verts[i].co[:] for i in vi])
def edges(test):
    out={}
    for e in lo.edges:
        ps=[]
        for l in e.link_loops:
            c=[q[uvl].uv for q in l.face.loops]; ps.append(panel(sum(u.x for u in c)/3,sum(u.y for u in c)/3))
        for p in set(ps):
            if test(e,ps,p):
                for l in e.link_loops:
                    c=[q[uvl].uv for q in l.face.loops]
                    if panel(sum(u.x for u in c)/3,sum(u.y for u in c)/3)==p: out.setdefault(p,[]).append((np.array(l[uvl].uv[:])*CM,np.array(l.link_loop_next[uvl].uv[:])*CM))
    return out
def dist(segs,arc=False):
    D=np.full(len(P),60.)
    for p,s in segs.items():
        pts=np.array([a+(b-a)*t for a,b in s for t in np.linspace(0,1,max(2,int(np.hypot(*(b-a))/.12)))]); k=kdtree.KDTree(len(pts))
        for i,q in enumerate(pts): k.insert((*q,0),i)
        k.balance()
        for i in np.where(pn==p)[0]: D[i]=k.find((*P[i],0))[2]
    return D
rim=dist(edges(lambda e,ps,p:len(ps)==1 and p!=4)); col=dist(edges(lambda e,ps,p:4 in ps and p in(0,1))); arm=dist(edges(lambda e,ps,p:len(set(ps))==2 and any(x in(2,3) for x in ps) and any(x in(0,1) for x in ps)))
c4=pn==4; vc=P[c4][:,1]; 
# which collar side is the open edge
op=edges(lambda e,ps,p:len(ps)==1 and p==4).get(4,[]); oy=np.mean([a[1] for a,b in op]); H=vc.max()-vc.min(); print('collar cm',H,'open edge',len(op))
neck=np.where(c4,0,2.25+col); neck[c4]=np.abs(P[c4][:,1]-oy)/H*2.2
# panel coordinates: 0,0 at the neck centre, +x towards the wearer's left as seen from the front
Q=P.copy()
for p in range(5):
    m=pn==p; 
    if p<2:
        cxp=(P[m][:,0].min()+P[m][:,0].max())/2; s=np.sign(np.corrcoef(P[m][:,0],W[m][:,0])[0,1]); Q[m,0]=(P[m][:,0]-cxp)*s
        mid=m&(np.abs(P[:,0]-cxp)<1.2); top=max(P[m][:,1]); Q[m,1]=P[m][:,1]-top; print('panel',p,'flip',s,'w',np.ptp(P[m][:,0]),'len',np.ptp(P[m][:,1]),'neck drop',top-P[mid][:,1].max())
    else: Q[m]=P[m]-P[m].min(0)+[p*41,0]
arc=np.where(c4,P[:,0],0)
S=7.4/np.ptp(W[:,2]); mz=(W[:,2].max()+W[:,2].min())/2
def T(c): return [c[0]*S,(c[2]-mz)*S,-c[1]*S]
def D3(n): return [n[0],n[2],-n[1]]
out=[]; 
for i in range(len(vs)): out.append([W[i],np.array(VN[vi[i]]),Q[i][0],Q[i][1],pn[i],neck[i],arc[i],min(rim[i],60),(arm[i] if pn[i] in(2,3) else -arm[i])])
# folded lip on open edges
cmw=np.ptp(W[pn==0][:,2])/np.ptp(P[pn==0][:,1]); lip={}
def mk(a):
    if a in lip: return lip[a]
    v=lo.verts[vi[a]]; N=out[a][1]; w=np.zeros(3)
    for e in v.link_edges:
        if not e.is_boundary: w+=np.array(e.other_vert(v).co-v.co)
    w/=np.linalg.norm(w)+1e-9; r=[]
    for dn,di,nn,no in ((.07,.0,.35,.9),(.22,.0,-.5,.75),(.34,.35,-1,.1),(.34,2.0,-1,0)):
        q=list(out[a]); q[0]=out[a][0]-N*dn*cmw+w*di*cmw; n=N*nn-w*no; q[1]=n/np.linalg.norm(n); out.append(q); r.append(len(out)-1)
    lip[a]=r; return r
for f in lo.faces:
    for l in f.loops:
        if l.edge.is_boundary:
            c=[q[uvl].uv for q in f.loops]; p=panel(sum(u.x for u in c)/3,sum(u.y for u in c)/3); n=l.link_loop_next; a,b=(key[(z.vert.index,p,round(z[uvl].uv.x,3),round(z[uvl].uv.y,3))] for z in (l,n)); A,B=mk(a),mk(b); x,y=a,b
            for i in range(4): idx+= [y,x,A[i], y,A[i],B[i]]; x,y=A[i],B[i]
# ambient occlusion, outside and inside
R=36; dirs=[]
for i in range(R):
    z=math.sqrt(1-(i+.5)/R); r=math.sqrt(1-z*z); a=i*2.39996; dirs.append((r*math.cos(a),r*math.sin(a),z))
def ao(p,n):
    n=Vector(n); t=n.orthogonal().normalized(); b=n.cross(t); o=0; p=Vector(p)+n*.012; far=.9
    for d in dirs:
        h=fbvh.ray_cast(p,t*d[0]+b*d[1]+n*d[2],far)
        if h[0]: o+=1-h[3]/far*.8
    return 1-o/R
arr=np.zeros((len(out),15),'<f4')
for i,o in enumerate(out): arr[i]=[*T(o[0]),*D3(o[1]),*o[2:],ao(o[0],o[1]),ao(o[0],-o[1])]
ix=np.array(idx,'<u4'); open(f'{OUT}/public/models/tee.bin','wb').write(arr.tobytes()+ix.tobytes()); json.dump(dict(verts=len(arr),index=len(ix),stride=15),open(f'{OUT}/public/models/tee.json','w'))
print('OUT verts',len(arr),'tris',len(ix)//3,'KB',(arr.nbytes+ix.nbytes)//1024,'x',np.ptp(arr[:,0]),'y',np.ptp(arr[:,1]),'z',np.ptp(arr[:,2]))
