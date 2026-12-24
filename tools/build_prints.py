"""Renders the tee artwork as transparent chrome prints -> public/prints/*.webp
RGB = colour, A = ink coverage. The shader treats bright ink as foil."""
import numpy as np, sys
from scipy import ndimage as nd
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from build_logo import height
from glyphs import NOTSAG, N2K, smooth
W=2048
def mask(groups,scale,off,size,ss=2):
    im=Image.new('L',(size[0]*ss,size[1]*ss),0); d=ImageDraw.Draw(im)
    for g in groups:
        for i,c in enumerate(g): d.polygon([tuple((p*scale+off)*ss) for p in smooth(c)],fill=255 if i==0 else 0)
    return np.asarray(im.resize(size,Image.LANCZOS),float)/255
def rot(im,a): return np.asarray(Image.fromarray((im*255).astype('uint8')).rotate(a,Image.BICUBIC),float)/255
def ellipse_ring(size,c,rx,ry,ang,w0,w1,a0=0,a1=360):
    """tapered orbit swoosh"""
    im=Image.new('L',size,0); d=ImageDraw.Draw(im); t=np.radians(np.linspace(a0,a1,900)); u=np.linspace(0,1,900)
    x=rx*np.cos(t); y=ry*np.sin(t); A=np.radians(ang); X=c[0]+x*np.cos(A)-y*np.sin(A); Y=c[1]+x*np.sin(A)+y*np.cos(A)
    for a,b,v in zip(X,Y,u):
        r=w0+(w1-w0)*np.sin(np.pi*v)**1.2; d.ellipse((a-r,b-r,a+r,b+r),fill=255)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(.8)),float)/255
def normals(m,k,bev):
    d=nd.distance_transform_edt(m>.5); d=np.clip(nd.gaussian_filter(d,2.6)-1,0,None)/k; H=nd.gaussian_filter(height(d*15/bev)*bev/15*k,3.0)
    gy,gx=np.gradient(H); n=np.dstack([-gx,gy,np.ones_like(H)]); return n/np.linalg.norm(n,axis=2,keepdims=True)
def ramp(x,stops):
    xs=[s[0] for s in stops]; c=np.array([s[1] for s in stops],float); return np.dstack([np.interp(x,xs,c[:,i]) for i in range(3)])
CH=[(-1,(28,34,48)),(-.62,(120,132,152)),(-.3,(40,48,64)),(-.12,(70,82,104)),(.02,(232,240,248)),(.22,(170,186,206)),(.45,(208,220,234)),(.72,(250,252,255)),(.86,(96,110,136)),(1,(224,234,246))]
def chrome(n,stops=CH):
    r=2*n[...,2:3]*n-np.array([0,0,1.]); return ramp(np.clip(r[...,1]*.85+r[...,0]*.28+.10,-1,1),stops)
def irid(n,ph=0,sat=.42):
    r=2*n[...,2:3]*n-np.array([0,0,1.]); t=r[...,0]*.35+r[...,1]*.55+ph
    c=np.dstack([.5+.5*np.cos(6.283*(t*.8+o)) for o in (0,.36,.62)]); b=chrome(n)/255
    return 255*np.clip(b*(1-sat)+ (b*.5+.5)*(c*.5+.5)*np.array([.86,.88,1.04])*sat,0,1)
def over(dst,rgb,a):
    a=a[...,None]; A=dst[...,3:4]; o=a+A*(1-a); dst[...,:3]=np.where(o>0,(rgb*a+dst[...,:3]*A*(1-a))/np.maximum(o,1e-6),rgb); dst[...,3:4]=o
def text(dst,xy,s,px,col=(196,208,224),font='C:/Windows/Fonts/bahnschrift.ttf',a=.9,anchor='la',track=0):
    im=Image.new('L',(dst.shape[1],dst.shape[0]),0); d=ImageDraw.Draw(im); f=ImageFont.truetype(font,px); x,y=xy
    if anchor=='ra': x-=sum(d.textlength(c,f)+track for c in s)
    if anchor=='ma': x-=sum(d.textlength(c,f)+track for c in s)/2
    for c in s: d.text((x,y),c,font=f,fill=255); x+=d.textlength(c,f)+track
    over(dst,np.ones(dst.shape[:2]+(3,))*np.array(col,float),np.asarray(im,float)/255*a)
def star(dst,x,y,r,a=1,col=(255,255,255)):
    yy,xx=np.mgrid[0:dst.shape[0],0:dst.shape[1]]; u=np.abs(xx-x)/r; v=np.abs(yy-y)/r
    s=np.clip(1-(np.sqrt(u)+np.sqrt(v)),0,1); over(dst,np.ones(dst.shape[:2]+(3,))*np.array(col,float),np.clip(s*6,0,1)*a)
def new(h): return np.zeros((h,W,4))
def save(d,name,w=1536):
    im=Image.fromarray(np.dstack([d[...,:3],d[...,3]*255]).clip(0,255).astype('uint8'),'RGBA'); im=im.resize((w,int(im.height*w/im.width)),Image.LANCZOS); im.save(f'public/prints/{name}.webp',quality=90,method=6,exact=True); print(name,im.size)
def swordmark(dst,scale,off,style=chrome,**k):
    m=mask(NOTSAG.values(),scale,np.array(off),(W,dst.shape[0])); sh=nd.gaussian_filter(m,5); over(dst,np.zeros(m.shape+(3,))+12,np.clip(sh*1.1,0,1)*.5); over(dst,style(normals(m,scale,15),**k),m); return m
def p_nebula():
    d=new(1000); r=ellipse_ring((W,1000),(1060,500),760,235,-17,2,15,-62,212); over(d,chrome(normals(r,1,9)),r)
    r2=ellipse_ring((W,1000),(1050,505),800,262,-17,1,6,-40,190); over(d,chrome(normals(r2,1,5)),r2*.8)
    swordmark(d,.98,(140,195)); star(d,1650,265,130); star(d,300,790,80); text(d,(1230,800),'above the weather',44,font='C:/Windows/Fonts/segoesc.ttf',a=.75); save(d,'nebula')
def sphere(dst,c,r,ph=0,sat=.85,a=.94):
    yy,xx=np.mgrid[0:dst.shape[0],0:W]; x=(xx-c[0])/r; y=-(yy-c[1])/r; q=x*x+y*y; z=np.sqrt(np.clip(1-q,0,1)); n=np.dstack([x,y,z])
    w=nd.gaussian_filter(np.random.default_rng(4).normal(size=q.shape),(60,130)); w/=np.abs(w).max(); n2=n+np.dstack([w*.35,w*.5,w*0]); n2/=np.linalg.norm(n2,axis=2,keepdims=True)
    col=irid(n2,ph,sat); fr=(1-z)**2; col=col*(1-fr[...,None]*.25)+fr[...,None]*70; h=np.exp(-((x+.38)**2+(y-.45)**2)/.018)[...,None]; col=col+h*190
    over(dst,col,np.clip((1-np.sqrt(q))*r,0,1)*a)
def p_orbit():
    d=new(1240); c=(1024,610); r=ellipse_ring((W,1240),c,840,270,-20,3,17,168,372); over(d,irid(normals(r,1,10),.2),r)
    sphere(d,c,400); m=mask(N2K.values(),1.5,np.array((165,260)),(W,1240)); sh=nd.gaussian_filter(m,9); over(d,np.zeros(m.shape+(3,))+20,np.clip(sh,0,1)*.55); over(d,irid(normals(m,1.5,19),.55,.36),m)
    r=ellipse_ring((W,1240),c,840,270,-20,3,17,8,172); over(d,irid(normals(r,1,10),.2),r); star(d,1320,300,150); star(d,1750,330,80)
    text(d,(170,190),'orbital textile unit',40); text(d,(170,240),'N2K system 02',40); text(d,(1880,960),'altitude 9 000 m',40,anchor='ra'); text(d,(1880,1010),'heavy wash cotton',40,anchor='ra'); save(d,'orbit')
def clouds(h,seed,cover):
    rng=np.random.default_rng(seed); n=np.zeros((h,W))
    for o in range(6): n+=nd.gaussian_filter(rng.normal(size=(h,W)),(90/2**o,150/2**o),mode='wrap')*(90/2**o)*1.0/1.7**0/1.25**o
    n/=n.std(); return np.clip((n-cover)*.75,0,1),n
def p_golden():
    h=1900; d=new(h); yy,xx=np.mgrid[0:h,0:W]; t=(yy-120)/(h-240)
    sky=ramp(t,[(0,(38,52,110)),(.28,(118,92,158)),(.5,(236,126,112)),(.68,(255,178,96)),(.82,(255,222,150)),(1,(252,236,206))])
    sun=np.exp(-(((xx-1190)/210)**2+((yy-1130)/210)**2)**2); sky=sky*(1-sun[...,None])+np.array([255,244,214])*sun[...,None]
    lift=np.clip(np.abs(xx-1024)/1024,0,1)*1.6+np.clip((yy-900)/600,-2,1.6); a,n=clouds(h,8,.2); a=np.clip((n+lift-.7)*1.1,0,1); gy=nd.gaussian_filter(n,11); g=np.gradient(gy)[0]; g/=np.abs(g).max()
    lit=np.clip(.55+g*2.6,0,1); cc=ramp(lit,[(0,(112,78,132)),(.45,(226,132,130)),(.75,(255,206,164)),(1,(255,248,232))]); sky=sky*(1-a[...,None])+cc*a[...,None]
    e=(np.clip(np.minimum(np.minimum(xx-190,W-190-xx),np.minimum(yy-90,h-90-yy)),0,4)/4); over(d,sky,e); swordmark(d,.86,(245,430)); save(d,'golden')
def p_cirrus():
    d=new(1700); m=None
    for i in range(4):
        q=new(1700); swordmark(q,.98,(140,150+i*355)); f=[1,.62,.36,.18][i]; bl=ramp(np.clip(q[...,:3].mean(2)/255,0,1),[(0,(10,38,96)),(.5,(52,120,206)),(1,(206,232,252))]); over(d,bl,q[...,3]*f)
    save(d,'cirrus')
def p_halo():
    d=new(1700); c=(1024,850); yy,xx=np.mgrid[0:1700,0:W]; m=np.zeros((1700,W))
    for k,(R1,p) in enumerate([(820,.5),(470,.62)]):
        a=np.radians(0 if k==0 else 45); u=np.abs((xx-c[0])*np.cos(a)+(yy-c[1])*np.sin(a))/R1; v=np.abs(-(xx-c[0])*np.sin(a)+(yy-c[1])*np.cos(a))/R1; m=np.maximum(m,np.clip((1-(u**p+v**p))*R1*.4,0,1))
    for r,w in ((600,9),(640,4)):
        e=ellipse_ring((W,1700),c,r,r,0,w,w); over(d,chrome(normals(e,1,8)),e)
    over(d,chrome(normals(m,2.2,24)),m); swordmark(d,.5,(572,1390)); save(d,'halo')
def p_eclipse():
    d=new(1700); c=(1024,760); yy,xx=np.mgrid[0:1700,0:W]; r=np.hypot(xx-c[0],yy-c[1]); th=np.arctan2(yy-c[1],xx-c[0]); rays=.6+.4*np.sin(th*7+1.3)*np.sin(th*3+.4)
    g=np.clip(1-(r-520)/(150+230*rays),0,1)**2.2*(r>515); cor=ramp(np.clip((r-520)/330,0,1),[(0,(255,252,242)),(.25,(196,214,255)),(1,(92,104,214))]); over(d,cor,g*.95)
    e=ellipse_ring((W,1700),c,520,520,-60,3,30); over(d,irid(normals(e,1,14),.1,.5),e); star(d,1390,400,260); swordmark(d,.98,(140,440)); save(d,'eclipse')
def p_tag():
    d=new(660); swordmark(d,1.08,(48,-10)); save(d,'wordmark',1024)
P=dict(nebula=p_nebula,orbit=p_orbit,golden=p_golden,cirrus=p_cirrus,halo=p_halo,eclipse=p_eclipse,tag=p_tag)
if __name__=="__main__":
    for k in (sys.argv[1:] or P): P[k]()
