# 지도 그림(img/map.webp, map-w.webp) 생성기. 실제 고도(AWS Terrain Tiles, terrarium)를 map.js와 같은 투영으로 그린다.
# 필요: numpy scipy pillow, 고도 타일 폴더(dem/z_x_y.png: z4 전 세계, z6 동아시아, z8 한반도).  실행: python3 render-map.py <dem 폴더>
import sys,re,json,os,numpy as np
from PIL import Image,ImageDraw,ImageFilter
from scipy import ndimage as ni
here=os.path.dirname(os.path.abspath(__file__)); dem=sys.argv[1]; Z=2.5; W,H=int(1400*Z),int(1000*Z)
M=json.loads(re.search(r'const MAP=(\{.*?\});',open(here+'/../map.js').read(),re.S).group(1))
yy,xx=np.mgrid[0:H,0:W].astype(np.float32); X=(xx/Z-770)/27; Y=(yy/Z-530)/27; s=np.hypot(X,Y)/26
ok=s<1.42; t=np.where(ok,s/np.maximum(3.3-2.3*s,1e-3),9); k=np.where(s>1e-6,t/np.maximum(s,1e-6),1/3.3)
lon=126.2+X*k/.8; lat=36.9-Y*k; far=np.hypot(X*k,Y*k)
def layer(z,a,b,c,d):
    n=2**z; f=[q for q in os.listdir(dem) if q.startswith(f'{z}_')]; xs=[int(q.split('_')[1]) for q in f]; ys=[int(q.split('_')[2][:-4]) for q in f]; x0,y0=min(xs),min(ys)
    A=np.zeros(((max(ys)-y0+1)*256,(max(xs)-x0+1)*256),np.float32)
    for q,x,y in zip(f,xs,ys):
        p=np.asarray(Image.open(f'{dem}/{q}').convert('RGB')).astype(np.float32); A[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=p[...,0]*256+p[...,1]+p[...,2]/256-32768
    la=np.radians(np.clip(lat,-60,80)); px=(np.clip(lon,-180,179.9)+180)/360*n*256-x0*256-.5; py=(1-np.arcsinh(np.tan(la))/np.pi)/2*n*256-y0*256-.5
    v=ni.map_coordinates(A,[py,px],order=1,mode='nearest'); m=np.clip(np.minimum.reduce([lon-a,b-lon,lat-c,d-lat])/1.2,0,1); return v,m
E=layer(4,-999,999,-99,99)[0]
for a in[(6,79,151,15,61),(8,118.5,141.5,30.5,45)]:
    v,m=layer(*a); E=E*(1-m)+v*m
def rast(path,fill=True,w=1):
    im=Image.new('L',(W,H),0); d=ImageDraw.Draw(im)
    for sub in re.findall(r'M([^MZ]+)Z?',path):
        p=[tuple(float(v)*Z for v in q.split()) for q in sub.split('L')]
        if fill: q=Image.new('1',(W,H)) if 0 else None
        if fill: d.polygon(p,fill=255)
        elif len(p)>1: d.line(p,fill=255,width=w,joint='curve')
    return np.asarray(im).astype(np.float32)/255
land=ni.gaussian_filter(rast(M['land']),.7); L=land>.5
rng=np.random.default_rng(440); 
def noise(sc,oc=4):
    o=np.zeros((H,W),np.float32);a=1
    for _ in range(oc):
        g=rng.random((int(H/sc)+4,int(W/sc)+4)).astype(np.float32); o+=a*np.asarray(Image.fromarray(g).resize((int((int(W/sc)+4)*sc),int((int(H/sc)+4)*sc)),Image.BICUBIC))[:H,:W]; a*=.55;sc=max(1.5,sc/2.1)
    return (o-o.mean())/o.std()
n1,n2=noise(160),noise(14,3)
El=np.where(L,np.maximum(E,1),0)
# 음영: 확대율이 달라도 산세가 고르게 보이도록 높이를 압축한 뒤 빛을 비춘다
hgt=np.power(El,.72)*.34; hs=0
for sg,w in((.8,.5),(2.5,.8),(7,1.5)):
    h=ni.gaussian_filter(hgt,sg)*w; gy,gx=np.gradient(h); nz=1/np.sqrt(gx*gx+gy*gy+1); lx,ly,lz=-.55,-.6,.58; hs=hs+(-gx*lx-gy*ly+lz)*nz
hs/=3; flat=.58; sh=np.clip(hs/flat,.5,1.5)
rough=np.clip(ni.gaussian_filter(np.abs(hgt-ni.gaussian_filter(hgt,6)),6)/1.6,0,1)
C=lambda h:np.array([int(h[i:i+2],16) for i in(0,2,4)],np.float32)
mix=lambda a,b,m:a*(1-m[...,None])+b*m[...,None]
g=lambda x0,y0,sx,sy:np.exp(-((lon-x0)/sx)**2-((lat-y0)/sy)**2)
dry=np.clip(1.15*g(101,43,17,6.5)+1.1*g(84,40,13,7)+.65*g(110,40,7,4)+.45*g(114,46,9,5)+.35*g(100,36,8,4)+n1*.05,0,1)
steppe=np.clip(1.2*g(108,47.5,17,5.5)+.6*g(120,46,7,5)+.55*g(107,37,9,3.5)+n1*.05,0,1)
def scene(winter):
    base=np.broadcast_to(C('6f8a4c'),(H,W,3)).copy()
    base=mix(base,C('5a7d46'),np.clip((33-lat)/7,0,1)); base=mix(base,C('6c8058'),np.clip((lat-42)/8,0,1))
    base=mix(base,C('a3a860'),np.clip((1-rough*2.2),0,1)*.42*(El<250))          # 들판
    base=mix(base,C('3f6240'),np.clip(rough*1.35,0,1)*np.clip(1-dry-steppe*.6,0,1)*.85) # 숲
    base=mix(base,C('a9a263'),steppe*.85); base=mix(base,C('c9ab72'),np.clip(dry*1.25,0,1))
    base=mix(base,C('8f7f62'),np.clip((El-1300)/1500,0,1)*.75); base=mix(base,C('a59a88'),np.clip((El-3000)/1500,0,1)*.8)
    snow=np.clip((El-4300+n2*250)/700,0,1)
    if winter:
        tm=21.5-.95*(lat-24)-El*.0062+n1*.9+n2*.5-np.clip((lon-128)*.0,0,1)+np.where((lon>129.5)&(lat<37),3,0); base=mix(base,C('8d8464'),np.clip((14-tm)/7,0,1)*.6*(1-dry)); snow=np.maximum(snow,np.clip((8.5-tm)/6,0,1)*(.93-dry*.35))
    base*= (1+n2*.035)[...,None]
    base=mix(base,C('eef2f4'),snow)
    lit=np.where(sh>1,1+(sh-1)*.75,1-(1-sh)*1.0)[...,None]; warm=np.where(sh[...,None]>1,np.array([1.03,1.01,.95]),np.array([.9,.95,1.08]))
    ld=base*lit*warm
    # 바다: 실제 수심
    dep=np.clip(-ni.gaussian_filter(np.where(L,-1,np.minimum(E,-1)),2.5),1,7000); q=np.power(dep/4200,.38)
    st=[C('5fa3a0'),C('3c8590'),C('246777'),C('174c60'),C('0f3247')]; qq=np.clip(q*4,0,3.999); i=qq.astype(int); fr=(qq-i)[...,None]; P=np.array(st+[st[-1]]); sea=P[i]*(1-fr)+P[i+1]*fr
    gy,gx=np.gradient(ni.gaussian_filter(np.maximum(E,-6000)*np.where(L,0,1),2)); sea*=np.clip(1+(gx+gy)*.0035,.75,1.25)[...,None]
    dist=ni.distance_transform_edt(~L); sea+=(np.exp(-dist/7)*34+np.exp(-((dist-13)/2.6)**2)*9+np.exp(-((dist-24)/3)**2)*5)[...,None]; sea*=(1+n2*.012)[...,None]
    if winter: ice=np.clip((lat-40.2)/2,0,1)*np.exp(-dist/22)*(lon<142)*(dep<90); sea=mix(sea,C('dfe9ec'),np.clip(ice*1.2+n2*.05*ice,0,1)*.7)
    a=land[...,None]; inner=ni.distance_transform_edt(L); ld=mix(ld,C('d9c794'),np.exp(-inner/2.2)*.65)
    shd=ni.shift(ni.gaussian_filter(land,4),(5,4),order=1)*(1-land); sea*=(1-.35*shd)[...,None]
    out=sea*(1-a)+ld*a
    rv=ni.gaussian_filter(rast(M['rivers'],False,4),.8)*land; big=ni.gaussian_filter(rast(M['rivers'],False,8),1.6)*land
    out=mix(out,C('2f4a3a'),big*.28*(1-.7*winter)); out=mix(out,C('4f97a6') if not winter else C('86b3c0'),np.clip(rv*1.1,0,1)*.9)
    fog=np.clip((far-33)/24+n1*.05,0,1)*ok+(~ok); fog=fog*fog*(3-2*fog); out=mix(out,C('17363f') if not winter else C('56707a'),fog)
    return Image.fromarray(np.clip(out,0,255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(1.2,60,2))
np.savez_compressed(f'{dem}/../elev.npz',E=E[::3,::3].astype(np.float32),L=L[::3,::3]) # render-routes.py가 쓴다
for w,f in((0,'map'),(1,'map-w')):
    im=scene(w); im.save(f'{here}/../img/{f}.webp',quality=82,method=6); print(f,os.path.getsize(f'{here}/../img/{f}.webp')//1024,'KB'); im.resize((1400,1000),Image.LANCZOS).save(f'{dem}/../{f}.png'); im.crop((1700,700,3100,1900)).save(f'{dem}/../{f}-k.png')
