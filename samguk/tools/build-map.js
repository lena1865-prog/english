// 지도 자료(map.js) 생성기. Natural Earth 해안선·강(퍼블릭 도메인)을 한반도 중심으로 확대 투영한다.
// 필요: npm i world-atlas@2 topojson-client d3-delaunay@6 polygon-clipping + ne_50m_rivers_lake_centerlines.geojson
// 실행: NODE_PATH=<설치폴더>/node_modules node build-map.js <강 geojson> > ../map.js
const fs=require('fs'),topo=require('topojson-client'),{Delaunay}=require('d3-delaunay'),pc=require('polygon-clipping');
const D=require('../data.js'),W=1400,H=1000;
const w=topo.feature(require('world-atlas/land-10m.json'),'land'), polys=w.features?w.features.flatMap(f=>f.geometry.type=='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates):w.geometry.coordinates;
const box=[[[40,5],[170,5],[170,75],[40,75],[40,5]]];
const lon0=126.2,lat0=36.9,R=26,d=2.3,cx=770,cy=530,K=27;
const P=([a,b])=>{const x=(a-lon0)*.8,y=(lat0-b),r=Math.hypot(x,y)/R,k=r?((d+1)*r/(d*r+1))/r:d+1;return[cx+x*k*K,cy+y*k*K]};
const dens=r=>r.flatMap((p,i)=>{const q=r[i+1];if(!q)return[p];const n=Math.ceil(Math.hypot(q[0]-p[0],q[1]-p[1])/.7);return Array.from({length:n},(_,j)=>[p[0]+(q[0]-p[0])*j/n,p[1]+(q[1]-p[1])*j/n])});
const area=r=>Math.abs(r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2);
const simp=r=>{const o=[r[0]];for(const p of r)if(Math.hypot(p[0]-o.at(-1)[0],p[1]-o.at(-1)[1])>1.1)o.push(p);return o};
const near=polys.filter(p=>p[0].some(([a,b])=>a>40&&a<170&&b>5&&b<75));
const frame=[[[-10,-10],[W+10,-10],[W+10,H+10],[-10,H+10],[-10,-10]]];
let land=pc.intersection(near,box).map(p=>p.map(r=>simp(dens(r).map(P)))).map(p=>p.filter((r,i)=>r.length>4&&(area(r)>(i?60:14)))).filter(p=>p.length);
land=pc.intersection(land,frame);
const path=(m)=>m.map(p=>p.map(r=>'M'+r.slice(0,-1).map(q=>q.map(v=>Math.round(v*10)/10).join(' ')).join('L')+'Z').join('')).join('');
const ids=Object.keys(D.cities),pts=ids.map(i=>P([D.cities[i].lon,D.cities[i].lat]));
// 어느 나라 땅도 아닌 곳
const wild=[[130,48.5],[134,46.5],[135,50],[123,50],[112,52],[100,52],[93,46],[92,41],[95,35],[99,31],[101,27],[107,27.5],[111,27],[115,25.8],[142,43],[140.5,39.5],[143,50],[121,24]].map(P);
// 만·반도를 건너뛰는 경계를 바로잡는 보조점
const extra=[['dongyang',121.6,37.1],['dongyang',120.2,36.5],['yongseong',119.7,40.2],['tsushima',129.45,34.7],['kibi',132.3,34.5],['iyo',133.8,33.6],['iyo',134.3,34.0],['jangsu',125.0,37.9],['paengseong',119.2,34.6]];
const exP=extra.map(e=>P(e.slice(1)));
const vor=Delaunay.from([...pts,...exP,...wild]).voronoi([-10,-10,W+10,H+10]);
const shp={},cells={},pos={};
ids.forEach((id,i)=>{pos[id]=pts[i].map(Math.round);const shape=pc.union(...[i,...extra.flatMap((e,j)=>e[0]===id?[ids.length+j]:[])].map(k=>[vor.cellPolygon(k)]));cells[id]=path(shp[id]=pc.intersection(land,shape))});
// 육로: 땅 위에서 맞닿은 이웃 성끼리, 직선의 대부분이 땅인 경우
const inR=(p,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[x,y]=r[j];if((b>p[1])!==(y>p[1])&&p[0]<(x-a)*(p[1]-b)/(y-b)+a)c=!c}return c};
const onLand=p=>land.some(g=>inR(p,g[0])&&!g.slice(1).some(h=>inR(p,h)));
const own=i=>i<ids.length?i:i<ids.length+extra.length?ids.indexOf(extra[i-ids.length][0]):-1,seen=new Set,roads=[];
for(let i=0;i<ids.length+extra.length;i++)for(const j of vor.neighbors(i)){const a=own(i),b=own(j);if(a<0||b<0||a===b)continue;const k=[a,b].sort((x,y)=>x-y).join();if(seen.has(k))continue;
  let n=0;for(let t=1;t<40;t++)if(onLand([0,1].map(d=>pts[a][d]+(pts[b][d]-pts[a][d])*t/40)))n++;if(n>=29){seen.add(k);roads.push([ids[a],ids[b]])}}
const riv=JSON.parse(fs.readFileSync(process.argv[2])).features.filter(f=>f.geometry&&f.properties.scalerank<=6).flatMap(f=>f.geometry.type=='LineString'?[f.geometry.coordinates]:f.geometry.coordinates).filter(l=>l.some(([a,b])=>a>97&&a<142&&b>26&&b<52)).map(l=>simp(l.map(P))).filter(l=>l.length>3&&l.some(p=>p[0]>0&&p[0]<W&&p[1]>0&&p[1]<H));
console.log('// tools/build-map.js가 만든 파일. 직접 고치지 마세요.\nconst MAP='+JSON.stringify({W,H,land:path(land),rivers:riv.map(l=>'M'+l.map(q=>q.map(Math.round).join(' ')).join('L')).join(''),pos,roads,cells})+';\nif(typeof module!=="undefined")module.exports=MAP;');
