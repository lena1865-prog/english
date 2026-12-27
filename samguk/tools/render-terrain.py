# 전장 지형(terrain.js) 생성기. 성터 둘레의 실제 고도(AWS Terrain Tiles)와 땅 덮임(ESA WorldCover 2021 v200, CC BY 4.0)을 받아 줄인다.
# 필요: numpy pillow scipy rasterio.  실행: python3 render-terrain.py <내려받은 고도 타일을 둘 폴더>
# 성마다 가까운 땅 64x64칸(110m)과 먼 땅 44x44칸(650m). 북쪽이 위. 높이는 1바이트(최저+단위), 땅은 4비트
import sys,os,json,base64,math,subprocess,urllib.request,numpy as np
from io import BytesIO
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from scipy import ndimage as ni
import rasterio
from rasterio.vrt import WarpedVRT
from rasterio.transform import from_origin
from rasterio.enums import Resampling
from rasterio.merge import merge
here=os.path.dirname(os.path.abspath(__file__)); dem=sys.argv[1]; os.makedirs(dem,exist_ok=True)
C=json.loads(subprocess.check_output(['node','-e',f'require({json.dumps(here+"/../engine.js")});console.log(JSON.stringify(DATA.cities))']))
# 지도 배치 때문에 어긋난 곳은 알려진 성터 좌표로 바로잡는다(위도, 경도)
SITE=dict(pyeongyang=(39.06,125.82),gungnae=(41.125,126.18),yodong=(41.268,123.18),ansi=(40.785,122.80),sinseong=(41.885,123.93),ogol=(40.42,124.10),bisa=(39.10,121.80),jolbon=(41.325,125.41),chaek=(42.86,130.27),buyeo=(44.43,125.18),okjeo=(39.92,127.54),biyeol=(39.04,127.52),jangsu=(38.43,125.73),sugok=(38.50,126.55),hanseong=(37.533,127.117),danghang=(37.187,126.712),gukwon=(37.0,127.90),imjon=(36.605,126.77),ungjin=(36.463,127.127),wansan=(35.81,127.14),gosaburi=(35.625,126.765),mujin=(35.155,126.94),gampyeong=(34.95,127.52),geumseong=(35.832,129.222),dalgu=(35.873,128.577),gurahwa=(35.55,129.30),sabeol=(36.43,128.17),wasan=(36.487,127.741),gota=(36.565,128.73),siljik=(37.445,129.165),haseulla=(37.755,128.90),geumgwan=(35.232,128.878),ara=(35.272,128.41),gojaguk=(34.975,128.32),bisabeol=(35.545,128.49),daegaya=(35.726,128.265),gimun=(35.44,127.53),yamato=(34.54,135.84),kii=(34.23,135.17),kibi=(34.665,133.85),iyo=(33.84,132.77),izumo=(35.36,132.76),tsukushi=(33.515,130.515),hi=(32.80,130.71),hyuga=(32.12,131.39),tsushima=(34.30,129.28),owari=(35.18,136.93),koshi=(36.06,136.22),musashi=(35.67,139.48),seongrak=(40.46,111.82),gye=(39.89,116.35),yongseong=(41.575,120.45),jungsan=(38.515,114.99),sindo=(37.55,115.57),eop=(36.28,114.40),jinyang=(37.72,112.47),popan=(34.85,110.33),horo=(34.845,113.20),nakyang=(34.73,112.62),jangan=(34.31,108.86),sanggyu=(34.58,105.73),gojang=(37.93,102.64),donhwang=(40.14,94.66),geongang=(32.06,118.79),gwangneung=(32.42,119.42),hoegye=(30.0,120.58),jinan=(26.08,119.30),paengseong=(34.265,117.19),hyeonho=(33.0,114.36),yeokseong=(36.67,117.02),dongyang=(36.69,118.48),suyang=(32.575,116.785),simyang=(29.69,115.99),gangha=(30.545,114.30),yangyang=(32.015,112.145),gangneung=(30.35,112.19),jangsa=(28.19,112.975),hanjung=(33.07,107.03),padong=(31.055,109.565),pagun=(29.56,106.575),seongdo=(30.66,104.07),tamna=(33.51,126.525),usan=(37.48,130.90),kumaso=(31.74,130.75),kenu=(36.39,139.06),emishi=(38.307,140.988))
os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN','EMPTY_DIR');os.environ.setdefault('AWS_NO_SIGN_REQUEST','YES')
def tile(z,x,y):
    p=f'{dem}/{z}_{x}_{y}.png'
    if not os.path.exists(p):
        d=urllib.request.urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',timeout=30).read(); open(p,'wb').write(d)
    a=np.asarray(Image.open(p).convert('RGB')).astype(np.float32); return a[...,0]*256+a[...,1]+a[...,2]/256-32768
def grid(la,lo,n,res):
    o=(np.arange(n)-(n-1)/2)*res; return la-o[:,None]/111132+np.zeros((n,n)),lo+o[None,:]/(111320*math.cos(math.radians(la)))+np.zeros((n,n))
def height(la,lo,n,res,z):
    LA,LO=grid(la,lo,n,res); k=256*2**z; px=(LO+180)/360*k-.5; r=np.radians(LA); py=(1-np.arcsinh(np.tan(r))/np.pi)/2*k-.5
    x0,x1,y0,y1=int(px.min()//256),int((px.max()+1)//256),int(py.min()//256),int((py.max()+1)//256)
    A=np.block([[tile(z,x,y) for x in range(x0,x1+1)] for y in range(y0,y1+1)]); cell=res/(156543*math.cos(math.radians(la))/2**z)
    return ni.map_coordinates(ni.gaussian_filter(A,max(.6,cell*.4)),[py-y0*256,px-x0*256],order=1)
G={10:1,20:2,30:0,40:3,50:3,60:4,70:4,80:5,90:6,95:6,100:0} # 0 풀밭 1 숲 2 덤불 3 들 4 맨땅 5 물 6 습지
def cover(la,lo,n,res,sub,sea):
    m=res/sub; N=n*sub; h=N*m/2; dlat=h/111132; dlon=h/(111320*math.cos(math.radians(la))); tr=rasterio.transform.from_bounds(lo-dlon,la-dlat,lo+dlon,la+dlat,N,N); out=np.zeros((N,N),np.uint8)
    for ty in range(int((la-dlat)//3*3),int(la+dlat)+1,3):
        for tx in range(int((lo-dlon)//3*3),int(lo+dlon)+1,3):
            u=f"/vsicurl/https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_{'N%02d'%ty}{'E%03d'%tx}_Map.tif"
            try:
                with rasterio.open(u) as f, WarpedVRT(f,crs='EPSG:4326',transform=tr,width=N,height=N,resampling=Resampling.nearest,nodata=0) as v: a=v.read(1)
                out=np.where(out==0,a,out)
            except rasterio.errors.RasterioIOError as e:
                if '404' not in str(e) and 'not recognized' not in str(e) and 'does not exist' not in str(e): raise
    out[out==0]=80 # 자료가 없는 곳은 바다
    F={}
    for k,g in G.items(): F[g]=F.get(g,0)+(out==k).reshape(n,sub,n,sub).mean((1,3))
    c=np.argmax(np.stack([F[g] for g in range(7)]),0); c[(F[6]>.3)]=6; c[F[5]>.34]=5; return c.astype(np.uint8)
def pack(h,c):
    lo=float(h.min()); st=max((float(h.max())-lo)/255,.05); b=np.clip((h-lo)/st+.5,0,255).astype(np.uint8).tobytes(); q=c.ravel(); return b+(q[::2]|(q[1::2]<<4)).tobytes(),[round(lo,1),round(st,3)]
def one(i):
    la,lo=SITE.get(i,(C[i]['lat'],C[i]['lon'])); a=pack(height(la,lo,64,110,12),cover(la,lo,64,110,5,1)); b=pack(height(la,lo,44,650,9),cover(la,lo,44,650,4,1))
    return i,[*a[1],*b[1],base64.b64encode(a[0]+b[0]).decode()]
with ThreadPoolExecutor(12) as ex: R=dict(ex.map(one,C))
open(here+'/../terrain.js','w').write('// 성터 둘레의 실제 땅. tools/render-terrain.py가 만든다. 고도: AWS Terrain Tiles, 땅 덮임: ESA WorldCover 2021(CC BY 4.0)\n// 성: [가까운 땅 최저, 단위, 먼 땅 최저, 단위, base64(64x64 높이, 땅 | 44x44 높이, 땅)]\nvar TERRAIN='+json.dumps(R,separators=(',',':'))+';\nif(typeof module!=="undefined")module.exports=TERRAIN;\n')
print(len(R),'곳')
