# 도로와 바닷길의 모양(routes.js). 도로는 산을 피해 골짜기와 평지로, 바닷길은 뭍을 피해 연안을 따라간다.
# 필요: scikit-image, render-map.py가 남긴 elev.npz, 길 목록(node -e로 뽑은 edges.json).  실행: python3 render-routes.py <elev.npz> <edges.json> > ../routes.js
import sys,json,numpy as np
from scipy import ndimage as ni
from skimage.graph import route_through_array
z=np.load(sys.argv[1]);E,L=z['E'],z['L'];q=json.load(open(sys.argv[2]));S=2.5/3
h=np.where(L,np.maximum(E,0),0);sm=ni.gaussian_filter(h,1);gy,gx=np.gradient(sm);sl=np.hypot(gx,gy);dl=ni.distance_transform_edt(~L);di=ni.distance_transform_edt(L)
land=np.where(L,1+np.minimum(sl/22,9)+np.clip(sm-300,0,3000)/450,60)
sea=np.where(L,45+di*4,1+3.2*np.exp(-dl/2.2)+np.clip(dl-26,0,60)*.02)
out={}
for a,b,s in q['edges']:
    A,B=[np.array(q['pos'][i],float)*S for i in(a,b)];pad=34 if not s else 80
    x0,y0=np.maximum(np.minimum(A,B)-pad,0).astype(int);x1,y1=(np.maximum(A,B)+pad).astype(int)
    C=(sea if s else land)[y0:y1,x0:x1];f=lambda p:(min(int(p[1])-y0,C.shape[0]-1),min(int(p[0])-x0,C.shape[1]-1))
    p,_=route_through_array(C,f(A),f(B),fully_connected=True,geometric=True);p=np.array(p,float)[:,::-1]+[x0+.5,y0+.5]
    p[0],p[-1]=A,B;sg=min(9 if s else 1.5,len(p)/6)
    if len(p)>4:p=np.c_[ni.gaussian_filter1d(p[:,0],sg,mode='nearest'),ni.gaussian_filter1d(p[:,1],sg,mode='nearest')];p[0],p[-1]=A,B
    k=p[::4 if s else 3];k=np.vstack([k[:-1] if len(k)>1 and np.hypot(*(k[-1]-p[-1]))<2 else k,p[-1]])/S
    if not s and len(k)>1: pass
    out[a+'-'+b]=[round(float(v),1) for v in k.ravel()]
print('// tools/render-routes.py가 만든 파일. 길 이름: [x,y,x,y,…]\nconst ROUTES='+json.dumps(out,separators=(',',':'))+';\nif(typeof module!=="undefined")module.exports=ROUTES;')
