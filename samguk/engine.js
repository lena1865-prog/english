// 게임 규칙. 화면과 무관하며 node에서도 돌아간다(tools/sim.js 참고).
if (typeof module!=='undefined') { globalThis.DATA=require('./data.js'); globalThis.MAP=require('./map.js'); globalThis.OFFICERS=require('./officers.js'); }
const G = (() => {
const N=DATA.nations, NI=Object.keys(N), CI=Object.keys(DATA.cities), U=['inf','arc','cav','nav'], SEASON=['봄','여름','가을','겨울'];
const LAST=480; // 40년, 한 턴이 한 달
const GRAIN=[.15,.12,.12,.15,.35,.3,.25,.8,1.1,.4,.14,.12]; // 달마다 거두는 곡식(음력). 5월 보리, 8~9월 가을걷이
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), sum=a=>a.reduce((x,y)=>x+y,0);

// ---- 길 ----
const adj={}; CI.forEach(i=>adj[i]=[]);
{ const cut=new Set(DATA.roadCut.split(' ')), seen=new Set;
  const add=(a,b,sea)=>{ const k=[a,b].sort().join('-'); if(seen.has(k)||cut.has(a+'-'+b)||cut.has(b+'-'+a))return; seen.add(k); adj[a].push({to:b,sea}); adj[b].push({to:a,sea}) };
  for(const[a,b]of[...MAP.roads,...DATA.roadAdd.split(' ').filter(Boolean).map(s=>s.split('-'))])add(a,b,false);
  for(const[a,b]of DATA.sea)add(a,b,true); }

// ---- 상태 ----
const rnd=S=>{ S.rng=(S.rng+0x6D2B79F5)|0; let t=Math.imul(S.rng^S.rng>>>15,1|S.rng); t=t+Math.imul(t^t>>>7,61|t)^t; return((t^t>>>14)>>>0)/4294967296 };
const pick=(S,a)=>a[Math.floor(rnd(S)*a.length)];
const key=(a,b)=>NI.indexOf(a)<NI.indexOf(b)?a+'-'+b:b+'-'+a;
const year=S=>440+Math.floor(S.turn/12), month=S=>S.turn%12+1, season=S=>Math.floor(S.turn%12/3), dateText=S=>`${year(S)}년 ${month(S)}월`;
const pact=(S,a,b)=>S.pact[key(a,b)], rel=(S,a,b)=>S.rel[key(a,b)];
const addRel=(S,a,b,v)=>{ if(a!==b&&a&&b)S.rel[key(a,b)]=clamp(rel(S,a,b)+v,-100,100) };
const own=(S,n)=>CI.filter(i=>S.cities[i].o===n);
const total=t=>t.inf+t.arc+t.cav+t.nav;
const army=(S,n)=>sum(own(S,n).map(i=>total(S.cities[i].t)));
const alive=S=>NI.filter(n=>S.nations[n].alive);
const has=(S,n,r)=>!!n&&S.nations[n].ref.includes(r);
const rl=(S,n,r)=>{ if(!n)return 0; let c=0;for(const x of S.nations[n].ref)if(x===r)c++; return c?.5+c*.5:0 }; // 국책의 세기: 한 번 1, 겹치면 하나마다 절반씩 더해 1.5, 2
const josa=t=>t.replace(/(.)(이\(가\)|을\(를\)|와\(과\)|\(으\)로)/g,(m,c,j)=>{ const k=c.charCodeAt(0)-0xAC00,f=k>=0&&k<11172?k%28:0; return c+(j[0]==='이'?(f?'이':'가'):j[0]==='을'?(f?'을':'를'):j[0]==='와'?(f?'과':'와'):(f&&f!==8?'으로':'로')) });
const log=(S,text,kind='',ns=[],off)=>{ S.log.push({t:S.turn,text:josa(text),kind,me:ns.includes(S.me),...(off?{off}:{})}); if(S.log.length>400)S.log.splice(0,100) };

function newGame(me,level='normal',seed=Date.now()|0){
  const S={v:3,rng:seed,turn:0,me,level,nations:{},cities:{},rel:{},pact:{},log:[],done:{},over:null,off:initOff(),gen:{}};
  for(const i of CI){ const c=DATA.cities[i]; S.cities[i]={o:c.o,pop:c.pop,agri:c.agri,comm:c.comm,craft:c.craft,cul:c.cul,wall:c.wall,order:c.o?68:60,t:{...c.t},fresh:{inf:0,arc:0,cav:0,nav:0},rec:0,did:{},train:40} }
  for(const n of NI){ const k=own({cities:S.cities},n).length;
    S.nations[n]={alive:true,ruler:N[n].ruler,cap:N[n].cap,gold:350+k*45,grain:700+k*90,iron:120+k*14,tax:1,ref:[],cmd:0,stock:{},use:{},auto:true,cap2:{},sat:{},tradeGold:0} }
  for(let a=0;a<NI.length;a++)for(let b=a+1;b<NI.length;b++){S.rel[NI[a]+'-'+NI[b]]=0;S.pact[NI[a]+'-'+NI[b]]={}}
  for(const s of DATA.relations.split(' ')){const[k,v]=s.split(':'),[a,b]=k.split('-');S.rel[key(a,b)]=+v}
  for(const k of DATA.start.ally)pact(S,...k.split('-')).ally=1;
  for(const k of DATA.start.trade)pact(S,...k.split('-')).trade=1;
  for(const k of DATA.start.war)pact(S,...k.split('-')).war=0;
  for(const s of DATA.start.truce){const[k,v]=s.split(':');pact(S,...k.split('-')).truce=+v*3}
  for(const n of NI){ for(const g in DATA.goods)S.nations[n].stock[g]=Math.min(4,Math.round(prod(S,n,g)*2)); refresh(S,n) }
  log(S,`${N[me].name}의 ${N[me].ruler}이(가) 되어 천하에 나섰다.`,'big',[me]);
  return S;
}

// ---- 장수 ----  id는 나라+번호(gog0). S.off[id]={n:섬기는 나라, done:이번 달 행동함, hurt:이 달까지 부상, xp, early:일찍 찾아냄}
const SI={lead:3,war:4,int:5,pol:6,cha:7};
function initOff(){ const o={}; for(const n in OFFICERS)OFFICERS[n].forEach((_,i)=>o[n+i]={n,done:0,hurt:0,xp:0,early:0}); return o }
let GX={}; // 새로 나타난 가상 인물(S.gen). id는 나라+x+번호
const raw=id=>{ if(GX[id])return GX[id]; const k=id.startsWith('song')?4:3;return OFFICERS[id.slice(0,k)][+id.slice(k)]};
const offName=id=>id?raw(id)[0]:'하급 관리', offInfo=id=>{const r=raw(id);return{name:r[0],from:r[1],to:r[2],note:r[8],home:id.startsWith('song')?'song':id.slice(0,3)}};
const stat=(S,id,k)=>id?Math.min(100,raw(id)[SI[k]]+Math.floor(S.off[id].xp/12)):42;
const active=(S,n)=>(GX=S.gen||{},Object.keys(S.off).filter(i=>S.off[i].n===n&&(raw(i)[1]<=year(S)||S.off[i].early)&&year(S)<raw(i)[2]));
const free=(S,n)=>active(S,n).filter(i=>!S.off[i].done&&S.off[i].hurt<=S.turn);
const count=(S,n)=>S.nations[n].cmd=free(S,n).length+S.nations[n].aide;
let who=null; const setWho=id=>who=id; // 화면에서 고른 담당 장수
const best=(S,n,k,force)=>{ const f=free(S,n); if(who&&f.includes(who))return who; if(!f.length)return null; const fit=i=>stat(S,i,k)-.4*Math.max(...['lead','int','pol','cha'].filter(x=>x!==k).map(x=>stat(S,i,x))),b=f.reduce((a,c)=>(force?stat(S,c,k)>stat(S,a,k):fit(c)>fit(a))?c:a); return !force&&stat(S,b,k)<42&&S.nations[n].aide?null:b };
function take(S,n,k,force){ const id=best(S,n,k,force); if(id){S.off[id].done=1;S.off[id].xp++}else S.nations[n].aide--; count(S,n); return{id,v:stat(S,id,k),name:offName(id)} }
const solo=(S,id,gold)=>{ const o=S.off[id],a=S.nations[o.n]; if(o.done)return'이번 달에 이미 움직였습니다'; if(o.hurt>S.turn)return'부상 중입니다'; if(a.gold<gold)return'금이 부족합니다'; a.gold-=gold;o.done=1;o.xp++;count(S,o.n);return null };
function tour(S,id){ const e=solo(S,id,20); if(e)return e; const v=Math.round(5*eff(stat(S,id,'cha'))),l=own(S,S.off[id].n).sort((a,b)=>S.cities[a].order-S.cities[b].order).slice(0,3); for(const i of l)S.cities[i].order=clamp(S.cities[i].order+v,0,100); return`${offName(id)}이(가) ${l.map(i=>DATA.cities[i].name).join(', ')}을(를) 돌아 민심이 ${v} 올랐다` }
function search(S,id){ const e=solo(S,id,15); if(e)return e; const n=S.off[id].n,i=stat(S,id,'int'),f=Object.keys(S.off).filter(x=>S.off[x].n===n&&!S.off[x].early&&raw(x)[1]>year(S)&&raw(x)[1]<=year(S)+10);
  if(f.length&&rnd(S)<.06+i/500){const x=pick(S,f);S.off[x].early=1;S.off[x].done=1;log(S,`${offName(id)}이(가) 인재 ${offName(x)}을(를) 찾아냈다.`,'',[n]);return`인재 ${offName(x)}을(를) 찾아냈다!`}
  if(active(S,n).length<SEATS[n]+6&&rnd(S)<.02+i/2500){const x=rise(S,n);S.off[x].done=1;log(S,`${offName(id)}이(가) 인재 ${offName(x)}을(를) 찾아냈다.`,'',[n],x);return`인재 ${offName(x)}을(를) 찾아냈다! ${S.gen[x][8]}`}
  if(rnd(S)<.3+i/300){ if(rnd(S)<.5){const g=30+Math.round(rnd(S)*i);S.nations[n].gold+=g;return`숨은 재물 금 ${g}을(를) 찾았다`} const g=pick(S,Object.keys(DATA.goods));S.nations[n].stock[g]=Math.min(30,(S.nations[n].stock[g]||0)+2);return`${DATA.goods[g].name} 2개를 구해 왔다`} return'아무것도 찾지 못했다' }
// ---- 장수의 죽음과 등장 ----
const ALIAS={문주왕:'여도','소지 마립간':'소지',처라가한:'토하진',수라부진가한:'여성'}, isKing=(S,id)=>{const n=S.off[id].n;return!!n&&offName(id)===(ALIAS[S.nations[n].ruler]||S.nations[n].ruler)};
const gone=(S,n,r)=>Object.keys(S.off).some(i=>S.off[i].dead!==undefined&&S.off[i].was===n&&offName(i)===(ALIAS[r]||r));
const heir=(S,n)=>DATA.rulers.filter(q=>q[1]===n&&q[0]>=year(S)&&!gone(S,n,q[2])).sort((a,b)=>a[0]-b[0])[0]?.[2]||(n==='gog'&&!gone(S,n,'조다')?'조다':'새 임금');
function die(S,id,how){ const o=S.off[id],n=o.n,king=isKing(S,id),nm=offName(id); o.dead=S.turn;o.was=n;o.n=null;o.done=1; const r={id,dead:true,king};
  if(king){ const h=heir(S,n);S.nations[n].ruler=h;r.heir=h;const e=Object.keys(S.off).find(i=>S.off[i].n===n&&offName(i)===(ALIAS[h]||h));if(e)S.off[e].early=1; for(const i of own(S,n))S.cities[i].order=clamp(S.cities[i].order-6,0,100); log(S,`${N[n].name}의 ${nm}이(가) ${how}. 온 나라가 슬픔에 잠기고 ${h}이(가) 뒤를 이었다.`,'big',[n],id) }
  else log(S,`${N[n].name} 장수 ${nm}이(가) ${how}.`,'war',[n],id); count(S,n); return r }
// 전투를 이끈 장수의 운명. 졌을 때, 군사를 많이 잃었을 때 위험하고 무력이 높으면 덜하다. 일기토에서 지면 더 위험하고, 임금은 호위가 있어 죽을 확률이 절반이다
function fates(S,B){ const out=[]; for(const k of['A','D']){ const id=B[k].off; if(!id||!S.off[id]?.n)continue; const won=(B.over.win==='a')===(k==='A'),lr=clamp(1-total(B[k].t)/Math.max(1,total(B[k].t0)),0,1),duel=B.hurt.find(h=>h[0]===id),g=1.3-stat(S,id,'war')/200;
    const pd=((won?.006+.04*lr:.05+.13*lr+(k==='D'?.04:0))+(duel?.1:0))*g*(isKing(S,id)?.5:1),ph=(won?.05+.2*lr:.2+.35*lr)*g,u=rnd(S);
    if(u<pd){out.push({...die(S,id,duel?'일기토에서 입은 상처로 숨졌다':`${DATA.cities[B.to].name} 싸움에서 전사했다`),k});continue}
    const m=Math.max(duel?duel[1]:0,u<pd+ph?2+Math.floor(rnd(S)*3)+(won?0:Math.floor(rnd(S)*4)):0); if(m){S.off[id].hurt=Math.max(S.off[id].hurt,S.turn+m);out.push({id,m,k});log(S,`${offName(id)}이(가) ${DATA.cities[B.to].name} 싸움에서 다쳐 ${m}달 동안 쉰다.`,'',[S.off[id].n],id)} }
  return out }
// 새 장수: 사서의 인물은 활동한 해에 나오고, 가상의 인물은 빈자리가 없어도 세월이 흐르면 나타난다(서너 해에 한 명꼴, 큰 나라와 문화 높은 나라는 더 자주). 빈자리가 있으면 훨씬 빨리 나온다. 처음 인원보다 여섯 명까지 늘 수 있다
const NAMES={gog:['고 해 우 을 명림 연 송 부','건무 소발 덕창 우루 사무 대련 무휼 온달 상부 수덕'],bae:['해 진 사 연 백 목 국 협','도한 마려 신충 고도 무인 지충 문사 온조 의직 덕솔'],sil:['김 박 석 설 배 최 손 정','이종 거칠 무력 도하 노리 수승 비조 알천 서현 세종'],gay:['김 이 도 허 아 우','무득 탈지 주지 구해 도설 월광 이뇌 노종 말로 유천'],wae:['오토모 모노노베 가즈라키 기노 소가 고세 헤구리 아베','가나무라 아라카히 마로 오키미 이와미 다케루 스쿠네 가타리 오시 히코'],wei:['탁발 장손 목 우 해 원 최 이','건 숙 진 흔 평 도 숭 휘 광 준'],song:['유 왕 사 소 심 원 장 단','도규 영조 숙달 경문 승건 연지 문수 회진 백옥 광세'],rou:['욱구려 아복간 후려 사근 을전 토해','발 대단 오제 부루 아나 사륜 곡률 타한 나양 도륵']};
const KIND=[['무예가 뛰어난 젊은 무장',[72,82,50,42,56]],['군사를 부리는 재주로 이름난 장수',[82,70,64,48,60]],['꾀가 많은 책사',[56,38,84,66,58]],['백성을 잘 다스리는 관리',[42,36,64,84,66]],['말솜씨와 덕망이 높은 사신',[44,38,68,66,84]]];
function rise(S,n){ GX=S.gen??={}; const[a,b]=NAMES[n].map(t=>t.split(' ')),used=new Set(Object.keys(S.off).map(offName)); let nm;for(let k=0;k<20;k++){nm=pick(S,a)+(n==='wae'||n==='rou'?' ':'')+pick(S,b);if(!used.has(nm))break}
  const[t,v]=pick(S,KIND),y=year(S),id=n+'x'+Object.keys(S.gen).length,up=Math.round(culture(S,n)/20); S.gen[id]=[nm,y,y+20+Math.floor(rnd(S)*16),...v.map(x=>clamp(x+up-2+Math.floor(rnd(S)*13)-6,15,97)),`${t} (가상 인물)`]; S.off[id]={n,done:0,hurt:0,xp:0,early:0}; return id }
const SEATS=Object.fromEntries(NI.map(n=>[n,OFFICERS[n].filter(r=>r[1]<=440&&r[2]>440).length]));
function arrive(S){ for(const n of alive(S)){ if(month(S)===1)for(const i in S.off){ const o=S.off[i]; if(o.n!==n||S.gen?.[i])continue; if(raw(i)[1]===year(S)&&!o.early)log(S,`${N[n].name}에 새 장수 ${offName(i)}이(가) 나왔다. ${raw(i)[8]}.`,n===S.me?'big':'',[n],i); else if(raw(i)[2]===year(S)&&n===S.me)log(S,`${offName(i)}이(가) 자리에서 물러났다.`,'',[n],i) }
    const A=active(S,n).length,lack=SEATS[n]-A; if(A<SEATS[n]+6&&rnd(S)<(.015+.0006*own(S,n).length+(lack>0?.03+.03*lack:0))*(.7+culture(S,n)/100)){const i=rise(S,n);log(S,`${N[n].name}에 새 장수 ${offName(i)}이(가) 나타났다. ${S.gen[i][8]}.`,n===S.me?'big':'',[n],i)} } }
function study(S,id){ const e=solo(S,id,10); if(e)return e; const b=Math.floor(S.off[id].xp/12);S.off[id].xp+=4;return Math.floor(S.off[id].xp/12)>b?`${offName(id)}의 모든 능력이 1 올랐다`:`${offName(id)}이(가) 수련했다. 경험 ${S.off[id].xp%12}/12` }
// 한 철이 한 턴이던 예전 저장(v2)을 한 달 단위로 옮긴다
function migrate(S){ GX=S?.gen||{}; if(!S||S.v===3)return S; if(S.v!==2)return null; S.v=3;S.turn*=3;S.off=initOff();for(const l of S.log)l.t*=3;for(const k of['goal','cul','uni'])if(S.done[k])S.done[k]*=3;for(const k in S.pact){const p=S.pact[k];if(p.truce)p.truce*=3;if(p.war!==undefined)p.war*=3}for(const c of Object.values(S.cities)){c.did={};c.train=40}for(const n of NI)refresh(S,n);return S }

// ---- 보정값 ----
function M(S,n,k){ if(!n)return({order:0,price:1,cap:0}[k]??1);
  let v=N[n].mods[k]; if(v===undefined)v=['order','cap','sea','supply','ironSell','tradeAcc','allyAcc','tributeAcc'].includes(k)?0:1;
  const r=x=>rl(S,n,x);
  if(k==='agri')v*=(1+.15*r('ugyeong'))*(1+.1*r('u_wae'))*(1+.12*r('u_song'));
  if(k==='comm')v*=(1+.08*r('sijeon'))*(1+.15*r('u_bae'))*(1+.12*r('u_song'))*(using(S,n,'lacquer')?1.06:1);
  if(k==='iron')v*=1+.15*r('gongbang');
  if(k==='order')v+=1*r('yul')+1*r('u_bae')+2*r('u_gay')+2*r('u_wei')+(using(S,n,'goldw')?.5:0)+(using(S,n,'buddha')?.5:0);
  if(k==='envoy')v*=(1+[0,.1,.2,.3,.4][cultureLv(S,n)])*(1+.2*r('bul'))*(using(S,n,'silk')?1.15:1);
  if(k==='envoy'&&natSum(S,n,'scholar',0,0,1))v*=1.1;
  if(k==='price')v*=(1+[0,0,.1,.2,.3][cultureLv(S,n)])*(using(S,n,'celadon')?1.08:1);
  if(k==='cap')v+=Math.floor(3*r('sijeon'))+(using(S,n,'glass')?1:0);
  if(k==='recruit')v*=1+.3*r('u_wae');
  if(k==='siege')v*=1+.3*r('gongseong');
  if(k==='cav')v*=1+.12*r('u_rou');
  if(k==='arc'&&using(S,n,'bow'))v*=1.08;
  if(k==='inf'&&using(S,n,'armor'))v*=1.08;
  if(k==='defend')v*=1+.15*r('u_gay');
  if(k==='defend'&&crisis(S,n))v*=1.25;
  if(k==='culw')v*=1+.3*r('taehak');
  return v;
}

// 국난: 성이 처음의 70% 아래로 줄면 온 나라가 방어에 힘을 모은다
const START={}; for(const n of NI)START[n]=CI.filter(i=>DATA.cities[i].o===n).length;
const crisis=(S,n)=>own(S,n).length<=START[n]*.7;

// ---- 문화 ----
const culture=(S,n)=>{ const o=own(S,n); if(!o.length)return 0; // 도읍과 상위 성이 이끈다
  const top=o.map(i=>S.cities[i].cul).sort((a,b)=>b-a).slice(0,5); return .5*(S.cities[capital(S,n)]?.cul??0)+.5*sum(top)/top.length };
function cultureLv(S,n){ const c=culture(S,n); let l=0; DATA.culture.forEach((d,i)=>{if(c>=d.min)l=i}); return l }
const capital=(S,n)=>S.cities[S.nations[n].cap].o===n?S.nations[n].cap:own(S,n)[0];

// ---- 도시 특성 ----
const tr=i=>DATA.cities[i].trait, tLv=(S,i)=>{const t=DATA.traits[tr(i)],v=S.cities[i][t.key];return t.at.filter(a=>v>=a).length};
const tv=(S,i,k,...v)=>{ if(tr(i)!==k)return 0; const l=tLv(S,i); return l?v[l-1]:0 }; // 특성이 k일 때 단계별 값
const capOf=(i,w)=>{ const g=DATA.grade[DATA.cities[i].apt[w]].max; if(w==='order'||w==='train')return 100; return w==='wall'?{S:120,A:105,B:92,C:80}[DATA.cities[i].apt.wall]:Math.max(g,DATA.cities[i][w]) };
const nearSum=(S,i,k,...v)=>sum(adj[i].map(e=>S.cities[e.to].o===S.cities[i].o?tv(S,e.to,k,...v):0));
const natSum=(S,n,k,...v)=>sum(own(S,n).map(i=>tv(S,i,k,...v)));

// ---- 교역품 ----
const opened=(S,i)=>{ const c=S.cities[i],[a,b]=DATA.cities[i].goods, need=DATA.goods[b].cul?'cul':'craft';
  const x=1+tv(S,i,'silk',.2,.5,1)+tv(S,i,'artisan',.4,.9,1.5);
  return [{g:a,need:'comm',lv:25,ok:c.comm>=25,out:c.comm>=25?(.35+c.comm/110)*x:0},{g:b,need,lv:55,ok:c[need]>=55,out:c[need]>=55?(.3+c[need]/130)*x:0}] };
function prod(S,n,g){ let q=0; for(const i of own(S,n))for(const o of opened(S,i))if(o.g===g)q+=o.out; return q*(1+.2*rl(S,n,'gongbang')) }
function using(S,n,g){ return n===S.me ? !!S.nations[n].use[g]&&(S.nations[n].stock[g]||0)>=1 : prodC(S,n,g)>=1 }
let pc={}; // AI가 쓰는 물건은 생산량으로 판단. 철마다 한 번만 계산
function prodC(S,n,g){ const k=n+g; if(pc.C!==S.cities||pc.t!==S.turn)pc={C:S.cities,t:S.turn}; return pc[k]??(pc[k]=prod0(S,n,g)) }
function prod0(S,n,g){ let q=0; for(const i of own(S,n))for(const o of opened(S,i))if(o.g===g)q+=o.out; return q }
const partners=(S,n)=>alive(S).filter(m=>m!==n&&pact(S,n,m).trade);
const capacity=(S,a,b)=>Math.max(2,Math.round((5+own(S,a).length*.25+own(S,b).length*.2)/3))+M(S,a,'cap')+(pact(S,a,b).ally?1:0)+Math.max(0,...own(S,a).map(i=>tv(S,i,'port',0,1,2)));
// 상대가 사 주는 값 / 상대에게서 사는 값 (1단위 금)
function sellPrice(S,n,m,g){ const t=S.nations[m]; let p=DATA.goods[g].p*(DATA.wants[m].includes(g)?1.45:1)*(prodC(S,m,g)>=1.5?.55:1)*(1+rel(S,n,m)/500)*M(S,n,'price'); return p*Math.max(.35,1-.05*(t.sat[g]||0)) }
function buyPrice(S,n,m,g){ return DATA.goods[g].p*1.25*(1-rel(S,n,m)/500)*(N[n].mods.buy||1) }
const offers=(S,m)=>Object.keys(DATA.goods).filter(g=>prodC(S,m,g)>=.8);
function sell(S,n,m,g,q){ const a=S.nations[n]; let gain=0,k=0;
  while(k<q&&a.stock[g]>=1&&(a.cap2[m]||0)<capacity(S,n,m)){ gain+=sellPrice(S,n,m,g); a.stock[g]--; a.cap2[m]=(a.cap2[m]||0)+1; S.nations[m].sat[g]=(S.nations[m].sat[g]||0)+1; k++ }
  gain=Math.round(gain); a.gold+=gain; a.tradeGold+=gain; return{k,gain} }
function buy(S,n,m,g,q){ const a=S.nations[n]; let cost=0,k=0; const p=buyPrice(S,n,m,g);
  while(k<q&&(a.cap2[m]||0)<capacity(S,n,m)&&a.gold>=p&&(a.stock[g]||0)<30){ a.gold-=p; cost+=p; a.stock[g]=(a.stock[g]||0)+1; a.cap2[m]=(a.cap2[m]||0)+1; k++ }
  a.gold=Math.round(a.gold); a.tradeGold-=Math.round(cost); return{k,cost:Math.round(cost)} }
// 곡물 시장: 금과 군량을 바꾼다. 한 철에 바꿀 수 있는 양은 상업에 달렸다
const grainRate=S=>({buy:[2,2.2,3,1.7][season(S)],sell:[3,3.2,4.4,2.5][season(S)]}); // 금 1에 사는 군량 / 금 1을 받으려면 파는 군량
const marketMax=(S,n)=>Math.round(sum(own(S,n).map(i=>S.cities[i].comm))*.75/10)*10;
function market(S,n,q){ const a=S.nations[n],r=grainRate(S),left=marketMax(S,n)-(a.mkt||0); if(q>0){q=Math.min(q,left,Math.floor(a.gold*r.buy));a.gold=Math.max(0,Math.round(a.gold-q/r.buy));a.grain+=q}else{q=-Math.min(-q,left,a.grain);a.gold+=Math.round(-q/r.sell);a.grain+=q} a.mkt=(a.mkt||0)+Math.abs(q); return q }
function autoSell(S,n){ const a=S.nations[n]; let gain=0,k=0; const ps=partners(S,n);
  for(let it=0;it<200;it++){ let best=null; for(const m of ps)if((a.cap2[m]||0)<capacity(S,n,m))for(const g in a.stock){ if(a.stock[g]<(a.use[g]?5:1))continue; const p=sellPrice(S,n,m,g); if(p>=DATA.goods[g].p*.5&&(!best||p>best.p))best={p,m,g} }
    if(!best)break; const r=sell(S,n,best.m,best.g,1); gain+=r.gain;k+=r.k } return{k,gain} }

// ---- 수입과 지출 ----
// 다스리는 성이 12개를 넘으면 행정 부담으로 금 수입이 줄고 민심도 떨어진다
const admin=(S,n)=>1/(1+Math.max(0,own(S,n).length-14)*.05);
const lvl=(S,n)=>n===S.me?1:{easy:.88,normal:1,hard:1.2}[S.level];
function cityIncome(S,i,s=month(S)-1){ const c=S.cities[i],n=c.o; if(!n)return{gold:0,grain:0,iron:0};
  const od=.5+c.order/200, L=lvl(S,n), tax=[.7,1,1.35][S.nations[n].tax]*admin(S,n);
  return{ gold:c.pop*.08*(.35+c.comm/100)*od*tax*M(S,n,'comm')*L*(1+tv(S,i,'royal',.1,.2,.35)+tv(S,i,'port',.15,.3,.5)+tv(S,i,'silk',.2,.35,.55)+tv(S,i,'artisan',0,.1,.2)), grain:c.pop*.7*(.4+c.agri/100)*GRAIN[s]*od*M(S,n,'agri')*L*(1+tv(S,i,'grain',.2,.45,.8)),
    iron:c.craft*.0433*(.3+.45*DATA.cities[i].vein)*M(S,n,'iron')*(1+tv(S,i,'mine',.5,1,1.8)) } }
// 유지비: 병사 1,000명에 달마다 드는 금과 군량(UP은 병종별 배수). 전쟁 중에는 20% 더 들고, 병력이 상한을 넘으면 넘친 만큼은 두 배로 든다
const UPG=.7,UPR=2.6,UP={inf:[1,1],arc:[1,1],cav:[1.7,1.5],nav:[1.2,1]};
const upUnit=(S,n,u)=>{ const h=u==='cav'?N[n].mods.herd||1:1,w=enemies(S,n).length?1.2:1; return{gold:UPG*UP[u][0]*h*w*(using(S,n,'ramie')?.9:1),grain:UPR*UP[u][1]*h*w*(using(S,n,'salt')?.92:1)} };
function upkeep(S,n,o=own(S,n)){ const r={gold:0,grain:0},all=army(S,n),ov=1+Math.max(0,all-armyCap(S,n))/(all||1); for(const u of U){const k=upUnit(S,n,u),q=sum(o.map(i=>S.cities[i].t[u]))/1000*ov;r.gold+=k.gold*q;r.grain+=k.grain*q} return r }
// 병사 상한: 성마다 인구의 일정 비율. 큰 성일수록, 농업·상업·공업이 자랄수록 비율이 높고 민심이 낮으면 줄어든다. 나라의 상한은 그 합이다
const SIZES=[[250,'도성',1.2],[150,'대성',1.1],[80,'중성',1],[0,'소성',.9]],sizeOf=(S,i)=>SIZES.find(z=>S.cities[i].pop>=z[0]);
const levyRate=(S,i)=>{ const c=S.cities[i]; return(.045+.024*(c.agri+c.comm+c.craft)/300)*sizeOf(S,i)[2]*(.6+.4*Math.min(1,c.order/60))*(N[c.o]?.mods.levy||1) };
const cityCap=(S,i)=>Math.round(S.cities[i].pop*levyRate(S,i)*10)*100,armyCap=(S,n)=>sum(own(S,n).map(i=>cityCap(S,i)));
function budget(S,n,s=month(S)-1){ const o=own(S,n), r={gold:0,grain:0,iron:0,trib:0,ironGold:0,upGold:0,upGrain:0,customs:0};
  for(const i of o){ const c=cityIncome(S,i,s); r.gold+=c.gold;r.grain+=c.grain;r.iron+=c.iron; }
  const up=upkeep(S,n);r.upGold=up.gold;r.upGrain=up.grain;
  if(M(S,n,'ironSell'))r.ironGold=r.iron*.5;
  if(n===S.me){ if(using(S,n,'iron'))r.iron+=14; if(using(S,n,'sea'))r.grain+=14 }
  for(const m of partners(S,n))r.customs+=customs(S,m)*(n===S.me?1:2.6)*(n===S.me?1:M(S,n,'price')); // AI는 물건을 직접 팔지 않고 관세로 갈음
  for(const m of alive(S))if(m!==n){ const p=pact(S,n,m); if(p.trib===m)r.trib+=tribute(S,m); if(p.trib===n)r.trib-=tribute(S,n) }
  r.net={gold:Math.round(r.gold+r.ironGold+r.customs+r.trib-r.upGold),grain:Math.round(r.grain-r.upGrain),iron:Math.round(r.iron)}; return r }
const customs=(S,m)=>(8+Math.min(own(S,m).length,20))/3; // 교역국에서 들어오는 관세(달마다)
const tribute=(S,n)=>.12*sum(own(S,n).map(i=>cityIncome(S,i).gold));
const maxAide=(S,n)=>1+Math.floor(own(S,n).length/6)+Math.floor(rl(S,n,'taehak'))+Math.floor(rl(S,n,'u_sil'))+[0,0,0,1,2][cultureLv(S,n)];
function refresh(S,n){ for(const id of active(S,n))S.off[id].done=0; S.nations[n].aide=maxAide(S,n); S.nations[n].dip={}; count(S,n); S.nations[n].cap2={}; S.nations[n].mkt=0; for(const i of own(S,n)){if(S.cities[i].yard){S.cities[i].ships=ships(S,i)+S.cities[i].yard;S.cities[i].yard=0}S.cities[i].fresh={inf:0,arc:0,cav:0,nav:0};S.cities[i].rec=0;S.cities[i].did={}} }

// ---- 내정 ----
const workCost=(S,n,w)=>Math.round(DATA.works[w].gold*(using(S,n,'tea')?.9:1));
const WK={agri:'pol',comm:'pol',craft:'pol',cul:'int',wall:'lead',order:'cha',train:'lead'}; // 일마다 쓰는 능력
const eff=v=>.65+v/143;
function workGain(S,i,w,v=50){ const c=S.cities[i],n=c.o; let g=(w==='order'?9:w==='train'?12:w==='wall'?7:w==='cul'?2.2:4.2)*eff(v);
  if(w!=='order'&&w!=='train')g*=clamp(1.25-c[w]/(w==='wall'?150:105),.25,1.1)*DATA.grade[DATA.cities[i].apt[w]].mul; g*=M(S,n,'grow'); if(w==='craft')g*=1+.25*rl(S,n,'gongbang'); if(w==='cul')g*=M(S,n,'culw');
  return Math.max(1,Math.min(Math.round(g),capOf(i,w)-Math.floor(c[w]))) }
function work(S,i,w){ const c=S.cities[i],a=S.nations[c.o],g=workCost(S,c.o,w); if(a.cmd<1)return'움직일 장수가 없습니다'; if(a.gold<g)return'금이 부족합니다'; if(c[w]>=capOf(i,w))return'이 성에서 키울 수 있는 한계입니다'; if(c.did[w])return'이 성에서는 이번 달에 이미 했습니다';
  const o=take(S,c.o,WK[w]),v=workGain(S,i,w,o.v); a.gold-=g;const L0=tLv(S,i);c[w]+=v;c.did[w]=1;const L1=tLv(S,i);if(L1>L0)log(S,`${DATA.cities[i].name}이(가) ${DATA.traits[tr(i)].name} ${L1}단계로 발전했다.`,c.o===S.me?'up':'',[c.o]); return{v,who:o.name,up:L1>L0?L1:0} }
// ---- 묶음 내정 ---- 장수 한 명이 묶음 전체에 방침을 시행한다. 성이 둘 이상이면 성마다 효과와 비용이 6할
const SHARE=.6;
function groups(S,n,mode){ const o=own(S,n),src=mode==='kind'?Object.entries(DATA.kinds).map(([k,t])=>[k,o.filter(i=>t.includes(tr(i)))]):Object.entries(DATA.regions).map(([k,l])=>[k,l.filter(i=>S.cities[i].o===n)]); return src.filter(g=>g[1].length).map(([id,cities])=>({id,cities})).sort((a,b)=>sum(b.cities.map(i=>S.cities[i].pop))-sum(a.cities.map(i=>S.cities[i].pop))) }
const polOf=(S,n,id)=>S.nations[n].pol?.[id]||'trait';
function polPlan(S,n,g,keep=0){ const p0=polOf(S,n,g.id); let left=p0==='rec'?armyCap(S,n)-army(S,n):0; const p=p0,a=S.nations[n],k=g.cities.length>1?SHARE:1,items=[]; if(p==='none')return{p,items,gold:0,iron:0,key:null};
  for(const i of g.cities){ const c=S.cities[i],ok=w=>!c.did[w]&&c[w]<capOf(i,w); let w=p; if(c.order<45&&ok('order')&&p!=='rec'&&p!=='ship')w='order'; else if(p==='trait'){w=DATA.traits[tr(i)].key;if(!ok(w))w=['agri','comm','craft','cul'].filter(ok).sort((x,y)=>c[x]/capOf(i,x)-c[y]/capOf(i,y))[0]} else if(p==='bal')w=['agri','comm','craft','cul'].filter(ok).sort((x,y)=>c[x]/capOf(i,x)-c[y]/capOf(i,y))[0]; else if(p==='def')w=!ok('train')||ok('wall')&&c.wall<capOf(i,'wall')*.85&&c.wall-20<c.train?'wall':'train';
    if(p==='ship'){ const k=shipCost(S,n),q=shipMax(S,i); if(isPort(i)&&c.craft>=YARD&&!c.did.ship)items.push({i,w:'ship',v:q,gold:q*k.gold,iron:q*k.iron}); continue }
    if(p==='rec'){ if(c.did.rec)continue; const T=total(c.t)||1,want={inf:.5,arc:.3,cav:N[n].mods.cavCost?.5:.2},u=Object.keys(want).sort((x,y)=>c.t[x]/T/want[x]-c.t[y]/T/want[y])[0],q=Math.floor(Math.min(left,recruitMax(S,i)*SHARE)/100)*100,uc=unitCost(S,n,u,i); if(q>=100)left-=q,items.push({i,w:'rec',u,v:q,gold:Math.round(uc.gold*q/1000),iron:Math.round(uc.iron*q/1000)}) }
    else if(w&&ok(w))items.push({i,w,gold:Math.round(workCost(S,n,w)*k)}) }
  const key=p==='rec'?'cha':p==='ship'?'pol':items.length?WK[items.map(x=>x.w).sort((x,y)=>items.filter(o=>o.w===y).length-items.filter(o=>o.w===x).length)[0]]:null; let gold=a.gold-keep,iron=a.iron; const out=[]; for(const x of items.sort((x,y)=>S.cities[y.i].pop-S.cities[x.i].pop))if(x.gold<=gold&&(x.iron||0)<=iron){gold-=x.gold;iron-=x.iron||0;out.push(x)}
  const id=key?best(S,n,key):null; for(const x of out)if(x.w!=='rec'&&x.w!=='ship')x.v=Math.max(1,Math.round(workGain(S,x.i,x.w,stat(S,id,WK[x.w]))*k)); return{p,items:out,short:items.length-out.length,gold:sum(out.map(x=>x.gold)),iron:sum(out.map(x=>x.iron||0)),key,who:id} }
function polRun(S,n,g,keep=0){ const a=S.nations[n]; if(a.cmd<1)return'움직일 장수가 없습니다'; const P=polPlan(S,n,g,keep); if(!P.items.length)return P.short?'금이나 철이 모자랍니다':'이 묶음에서 이번 달에 할 일이 없습니다'; const o=take(S,n,P.key);
  for(const x of P.items){ if(x.w==='rec'){recruit(S,x.i,x.u,x.v,true);continue} if(x.w==='ship'){shipyard(S,x.i,x.v,true);continue} const c=S.cities[x.i],L=tLv(S,x.i); a.gold-=x.gold;c[x.w]=Math.min(capOf(x.i,x.w),c[x.w]+x.v);c.did[x.w]=1; if(tLv(S,x.i)>L)log(S,`${DATA.cities[x.i].name}이(가) ${DATA.traits[tr(x.i)].name} ${L+1}단계로 발전했다.`,'up',[n]) }
  return{who:o.name,n:P.items.length,gold:P.gold,rec:P.p==='rec'?sum(P.items.map(x=>x.v)):0} }
function polAll(S,n,keep=150){ const r=[]; for(const g of groups(S,n,S.nations[n].grp)){ if(S.nations[n].cmd<1)break; const x=polRun(S,n,g,keep); if(typeof x!=='string')r.push({id:g.id,...x}) } return r }
const unitCost=(S,n,u,i)=>({gold:DATA.units[u].gold*(u==='cav'&&i?1-tv(S,i,'horse',.2,.35,.5):1)*(u==='cav'?(N[n].mods.cavCost||1)*(using(S,n,'horse')?.75:1):1),iron:DATA.units[u].iron*(i?1-tv(S,i,'mine',0,.3,.6):1)});
const recruitMonth=(S,i)=>{ const c=S.cities[i]; return cityCap(S,i)*.08*(.4+c.order/140)*M(S,c.o,'recruit')*(1+tv(S,i,'front',0,.2,.4)+tv(S,i,'settle',.1,.25,.4)) }; // 한 달에 모을 수 있는 수
const recruitMax=(S,i)=>{ const c=S.cities[i]; return Math.max(0,Math.floor(Math.min(recruitMonth(S,i)-c.rec,armyCap(S,c.o)-army(S,c.o))/100)*100) };
function recruit(S,i,u,q,led=false){ const c=S.cities[i],a=S.nations[c.o],k=unitCost(S,c.o,u,i); if(!led&&a.cmd<1)return'움직일 장수가 없습니다'; if(c.did.rec)return'이 성에서는 이번 달에 이미 징병했습니다'; q=Math.min(q,recruitMax(S,i)); if(q<100)return army(S,c.o)+100>armyCap(S,c.o)?'병사가 상한에 이르렀습니다':'더 징병할 수 없습니다';
  if(a.gold<k.gold*q/1000)return'금이 부족합니다'; if(a.iron<k.iron*q/1000)return'철이 부족합니다';
  const T=total(c.t);c.train=(c.train*T+15*q)/(T+q);c.did.rec=1;if(!led)take(S,c.o,'cha');a.gold=Math.round(a.gold-k.gold*q/1000);a.iron=Math.round(a.iron-k.iron*q/1000);c.t[u]+=q;c.fresh[u]+=q;c.rec+=q;c.pop-=q/1000;c.order=clamp(c.order-q/c.pop/2.2,0,100); return q }
// 국책 칸: 모든 성의 농업·상업·공업·문화를 더한 내정 합계가 오르면 늘어난다. 합계가 줄어도 시행 중인 국책은 남는다
const SLOTS=[0,0,900,1400,2000,2700,3500,4400,5400,6500,7800,9200],STACK=3;
const devSum=(S,n)=>Math.floor(sum(own(S,n).map(i=>{const c=S.cities[i];return c.agri+c.comm+c.craft+c.cul}))),slots=(S,n)=>{const d=devSum(S,n);return SLOTS.filter(x=>x<=d).length},nextSlot=(S,n)=>{const d=devSum(S,n);return SLOTS.find(x=>x>d)};
const reformCost=(S,n,c=S.nations[n].ref.length)=>Math.round((260+130*c)*(N[n].mods.reform||1));
const reformList=n=>({...DATA.reforms,['u_'+n]:DATA.unique[n]});
// out을 주면 그 국책을 거두고 그 칸에 새로 시행한다. 거두면 모든 성의 민심이 2 떨어진다
function repeal(S,n,r){ const a=S.nations[n],i=a.ref.lastIndexOf(r); if(i<0)return'시행하지 않은 국책입니다'; a.ref.splice(i,1); for(const c of own(S,n))S.cities[c].order=clamp(S.cities[c].order-2,0,100); return true }
function reform(S,n,r,out){ const a=S.nations[n],k=reformCost(S,n,a.ref.length-(out?1:0)); if(a.ref.filter(x=>x===r).length-(out===r?1:0)>=STACK)return`같은 국책은 ${STACK}번까지 겹칠 수 있습니다`; if(!out&&a.ref.length>=slots(S,n))return'국책 칸이 모자랍니다'; if(out&&!a.ref.includes(out))return'시행하지 않은 국책입니다'; if(a.cmd<1)return'움직일 장수가 없습니다'; if(a.gold<k)return'금이 부족합니다'; a.once??=[...a.ref]; if(out)repeal(S,n,out); take(S,n,'pol');a.gold-=k;const once=a.once??=[...a.ref],first=!once.includes(r); if(first)once.push(r); a.ref.push(r);
  if(first&&(r==='bul'||r==='u_sil'))for(const i of own(S,n))S.cities[i].order=clamp(S.cities[i].order+10,0,100);
  log(S,`${N[n].name}이(가) 국책 '${reformList(n)[r].name}'을(를) ${out?`'${reformList(n)[out].name}' 대신 `:''}시행했다.`,'',[n]); return true }

// ---- 군사 ----
// ---- 배 ---- 바닷길로 군사를 보내려면 떠나는 항구에 배가 있어야 한다. 한 척에 100명, 수군은 저마다 제 배를 탄다
const LOAD=100,YARD=25,isPort=i=>adj[i].some(e=>e.sea);
const ships=(S,i)=>S.cities[i].ships??=isPort(i)?10+(DATA.cities[i].trait==='naval'?25:DATA.cities[i].trait==='port'?15:0)+(N[DATA.cities[i].o]?.mods.sea?15:0):0;
const shipNeed=t=>Math.ceil(Math.max(0,total(t)-(t.nav||0))/LOAD);
const shipCost=(S,n)=>({gold:N[n].mods.sea?2:3,iron:1});
const shipMax=(S,i)=>Math.floor((10+S.cities[i].craft*.4)*(DATA.cities[i].trait==='naval'?1.5:1));
function shipyard(S,i,q,led=false){ const c=S.cities[i],a=S.nations[c.o],k=shipCost(S,c.o); if(!isPort(i))return'바닷길이 없는 성에서는 배를 짓지 못합니다'; if(c.craft<YARD)return`조선소를 열려면 공업이 ${YARD} 이상이어야 합니다`; if(c.did.ship)return'이 성에서는 이번 달에 이미 배를 짓고 있습니다'; if(!led&&a.cmd<1)return'움직일 장수가 없습니다'; q=Math.min(Math.floor(q),shipMax(S,i)); if(q<1||a.gold<q*k.gold||a.iron<q*k.iron)return'금이나 철이 모자랍니다'; if(!led)take(S,c.o,'pol'); a.gold-=q*k.gold;a.iron-=q*k.iron;ships(S,i);c.yard=(c.yard||0)+q;c.did.ship=1; return q }
function fit(S,i,t){ // 실을 수 있는 만큼만 태운다
  const m=ships(S,i)*LOAD,q=total(t)-(t.nav||0); if(q>m)for(const u of U)if(u!=='nav')t[u]=Math.floor((t[u]||0)*m/q/100)*100; return t }
const avail=(S,i)=>{ const c=S.cities[i],r={}; for(const u of U)r[u]=Math.max(0,c.t[u]-c.fresh[u]); return r };
function move(S,a,b,t){ const A=S.cities[a],B=S.cities[b]; if(adj[a].find(e=>e.to===b)?.sea){t=fit(S,a,{...t});const q=shipNeed(t);ships(S,b);A.ships-=q;B.ships+=q} const T=total(B.t),Q=sum(U.map(u=>Math.min(t[u]||0,A.t[u]-A.fresh[u]))); if(!Q)return; B.train=(B.train*T+A.train*Q)/(T+Q);A.did.move=1; for(const u of U){const q=Math.min(t[u]||0,A.t[u]-A.fresh[u]);A.t[u]-=q;B.t[u]+=q;B.fresh[u]+=q} }
const unitPow=(S,n,u,ter)=>DATA.units[u].base*DATA.terrain[ter][u]*M(S,n,u);
const power=(S,n,t,ter)=>sum(U.map(u=>t[u]*unitPow(S,n,u,ter)));
const cityPow=(S,i,t)=>{const T=total(t)||1;return 1+tv(S,i,'front',.05,.1,.16)+(t.cav/T)*tv(S,i,'horse',.05,.1,.18)*1.5+(t.nav/T)*tv(S,i,'naval',.1,.2,.35)};
const wallMul=(S,i)=>M(S,S.cities[i].o,'wall')*(1+tv(S,i,'fort',.15,.35,.6));
const quickPow=(S,i)=>{ const c=S.cities[i]; return power(S,c.o,c.t,DATA.cities[i].terrain)*cityPow(S,i,c.t)*(1+c.wall/110*wallMul(S,i))*M(S,c.o,'defend')*trm(c.train)+aidFor(S,i) };
const trm=t=>.9+t/400; // 훈련도: 0이면 -10%, 100이면 +15%
// 원군: 이웃한 아군 성에서 12%, 동맹 성에서 18%가 온다
function aidFor(S,i){ const n=S.cities[i].o; if(!n)return 0; let q=0; for(const e of adj[i]){ const m=S.cities[e.to].o; if(m===n)q+=total(S.cities[e.to].t)*.12*(tv(S,e.to,'fort',0,0,1)?2:1); else if(m&&pact(S,n,m).ally)q+=total(S.cities[e.to].t)*.18*(N[m].mods.aid||1) } return Math.round(q/100)*100 }

const TAC={ charge:{name:'돌격',w:{inf:1,arc:.5,cav:1.5,nav:.9},beats:'volley'}, volley:{name:'사격',w:{inf:.6,arc:1.6,cav:.6,nav:1.1},beats:'phalanx'}, phalanx:{name:'방진',w:{inf:1.4,arc:.8,cav:.5,nav:.8},beats:'charge'} };
const SA={ assault:{name:'총공격',desc:'성벽을 넘어 병력을 친다. 야습에 강하고 수성 사격에 약하다'}, engine:{name:'공성 병기',desc:'성벽을 허문다. 보수에 막히고 야습에 약하다'}, surround:{name:'포위',desc:'피해를 줄이며 적 사기를 말린다. 보급을 더 쓴다. 백성이 가장 많이 죽는다'} };
const SD={ shoot:{name:'수성 사격',desc:'성벽에서 쏜다. 총공격에 강하다'}, repair:{name:'성벽 보수',desc:'성벽을 고치고 공성 병기를 막는다'}, sortie:{name:'야습',desc:'공성 병기와 포위를 깨뜨린다. 총공격에 약하다'} };
function makeBattle(S,o){ // o:{att,from,to,t,sea}
  const c=S.cities[o.to],def=c.o,ter=DATA.cities[o.to].terrain,w=season(S)===3;
  let sup=9+(M(S,o.att,'supply')?2:0)+Math.floor(3*rl(S,o.att,'yeokcham'))-(o.sea?1:0)-(w&&!M(S,o.att,'supply')&&!using(S,o.att,'fur')?3:0);
  const navs=clamp((o.t.nav||0)/Math.max(1,total(o.t)*.25),0,1);
  const dl=def?active(S,def).filter(i=>S.off[i].hurt<=S.turn).sort((x,y)=>stat(S,y,'lead')-stat(S,x,'lead'))[Math.floor(rnd(S)*2)]||null:null;
  return{ ...o,def,ter,wm:wallMul(S,o.to),duel:!!(o.lead&&dl),hurt:[],round:1,phase:null,wall:c.wall,wall0:c.wall,sup,sup0:sup,loot:0,seaMul:o.sea&&!M(S,o.att,'sea')&&!tv(S,o.from,'naval',0,1,1)?.72+.28*navs:1,
    A:{t:{...o.t},t0:{...o.t},mor:82,sp:true,off:o.lead||null,cp:surge(S,o.att,o.to)*cityPow(S,o.from,o.t)*(N[o.att].mods.attack||1),tr:S.cities[o.from].train}, D:{t:{...c.t},t0:{...c.t},mor:66+c.order/6,sp:true,off:dl,cp:cityPow(S,o.to,c.t),tr:c.train}, aid:aidFor(S,o.to), aid0:0, over:null, plan:null, msgs:[] } }
function sidePow(S,B,k){ const s=B[k],n=k==='A'?B.att:B.def; let p=0; for(const u of U)p+=s.t[u]*unitPow(S,n,u,B.ter)*(B.phase==='siege'?(k==='A'?{inf:1,arc:1,cav:.55,nav:.9}:{inf:1.05,arc:1.2,cav:.6,nav:.9})[u]:1);
  if(k==='D'){p=(p+B.aid)*M(S,n,'defend')} else {p*=B.seaMul*(1+.12*rl(S,n,'u_gog'))} return p*(.55+.45*s.mor/100)*(.82+(s.off?stat(S,s.off,'lead'):45)/333)*trm(s.tr)*s.cp }
function wpow(S,B,k,tac){ const s=B[k],n=k==='A'?B.att:B.def; let a=0,b=0; for(const u of U){const q=s.t[u]*unitPow(S,n,u,B.ter);a+=q*TAC[tac].w[u];b+=q} return sidePow(S,B,k)*(b?a/b:0) }
function setPhase(S,B,f){ B.phase=f; if(B.aid0===0)B.aid0=B.aid; if(B.live){if(!B.A.sq)B.sup+=2;lineup(S,B)} plan(S,B) }

// ---- 전장 ---- 직접 지휘하는 전투(B.live)는 실제 땅을 옮긴 육각형 9x5칸에서 벌어진다. 칸 하나가 약 300m. 홀수 세로줄은 반 칸 내려간다.
// x 0~5는 성 밖(공격군이 왼쪽), 6은 성벽(가운데 줄이 성문), 7~8은 성안. 다른 나라끼리의 전투는 칸 없이 계산한다
const KF=1.32,KS=1.1; // 칸 전투의 피해를 칸 없는 전투와 맞추는 값
const GW=9,GH=5,WX=6,RH=2.8,CW=RH*Math.sqrt(3)/2,UM=110; // RH, CW: 3D 장면에서 칸의 세로, 가로 간격, UM: 장면 단위 하나의 미터
const UT={ inf:{sp:2,rg:1}, arc:{sp:2,rg:3}, cav:{sp:4,rg:1}, nav:{sp:4,rg:2} };
const ut=(n,u)=>({name:DATA.units[u].name,df:1,at:1,...UT[u],...(DATA.nations[n]?.unit?.[u]||{})});
const GROUND={ p:{name:'들'}, g:{name:'풀밭'}, d:{name:'맨땅'}, f:{name:'숲',desc:'화살 피해 -35%, 기병 공격 -35%, 가까이 오기 전에는 들키지 않는다'}, b:{name:'습지',desc:'공격 -15%, 받는 피해 +20%'}, s:{name:'여울',desc:'공격 -15%, 받는 피해 +20%'}, w:{name:'깊은 물',desc:'수군만 들어간다'}, i:{name:'얼어붙은 강',desc:'건널 수 있다. 공격 -10%'}, W:{name:'성벽',desc:'사거리 +1, 성벽이 높을수록 피해가 적다'}, G:{name:'성문',desc:'성벽과 같다'}, C:{name:'성안',desc:'예비대. 다음 달리기로 성벽에 오른다'} };
const COST={ inf:{f:2,b:2,s:2}, arc:{f:2,b:2,s:2}, cav:{f:3,b:3,s:2,i:2}, nav:{p:2,g:2,d:2,f:3,b:1,s:1,w:1,i:2} };
const cost=(u,c)=>c.c==='w'&&u!=='nav'?99:(COST[u][c.c]||1)+(c.s===2?(u==='cav'||u==='nav'?99:1):c.s===1&&(u==='cav'||u==='nav')?1:0);
const landC={}; const atb=s=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a};
function land(id){ // 성 둘레의 실제 땅. h(동,북): 높이(m), c(동,북): 땅 덮임. 좌표는 장면 단위
  const a=typeof TERRAIN==='undefined'?null:TERRAIN[id]; if(!a)return null; if(landC[id])return landC[id]; const b=atb(a[4]),N=64,F=44,o=N*N*1.5,fs=650/UM;
  const g=(of,n,lo,st,x,y)=>{x=clamp(x,0,n-1.001);y=clamp(y,0,n-1.001);const i=x|0,j=y|0,u=x-i,v=y-j,q=of+j*n+i;return lo+st*((b[q]*(1-u)+b[q+1]*u)*(1-v)+(b[q+n]*(1-u)+b[q+n+1]*u)*v)},t=(of,n,x,y)=>{const q=clamp(Math.round(y),0,n-1)*n+clamp(Math.round(x),0,n-1);return b[of+(q>>1)]>>(q&1?4:0)&15};
  const nh=(e,n)=>g(0,N,a[0],a[1],e+31.5,31.5-n),fh=(e,n)=>g(o,F,a[2],a[3],e/fs+21.5,21.5-n/fs);
  return landC[id]={ h:(e,n)=>{const d=Math.max(Math.abs(e),Math.abs(n));if(d<26)return nh(e,n);if(d>31)return fh(e,n);const k=(d-26)/5;return nh(e,n)*(1-k)+fh(e,n)*k}, c:(e,n)=>Math.max(Math.abs(e),Math.abs(n))<31.5?t(N*N,N,e+31.5,31.5-n):t(o+F*F,F,e/fs+21.5,21.5-n/fs) } }
const castleR=id=>{const d=DATA.cities[id],cn=d.o==='wei'||d.o==='song',x=(5.2+5*clamp(d.pop/260,.15,1))*(d.terrain==='mountain'?.9:1);return{x,z:x*(cn?.82:.72)}}; // castle.js의 성 크기와 같다
const cellAt=(x,y,rz)=>[(y-2+(x&1)/2)*RH,rz+2.3+(WX-1-x)*CW]; // 칸 → 장면 좌표(x,z). 성은 원점, +z가 공격해 오는 쪽
const turnE=(o,x,z)=>[-o[1]*x+o[0]*z,o[0]*x+o[1]*z]; // 장면 좌표 → 동, 북
const at=(B,x,y)=>B.f.c[y*GW+x], inG=(x,y)=>x>=0&&y>=0&&x<GW&&y<GH, dist=(a,b)=>{const q=a.x-b.x,s=a.y-(a.x>>1)-b.y+(b.x>>1);return Math.max(Math.abs(q),Math.abs(s),Math.abs(q+s))}, N6=x=>x&1?[[0,-1],[0,1],[-1,0],[1,0],[-1,1],[1,1]]:[[0,-1],[0,1],[-1,0],[1,0],[-1,-1],[1,-1]];
function survey(L,o,rz,ice){ // 한 방향으로 펼친 전장
  const c=[]; for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){ if(x>=WX){c.push({c:x>WX?'C':y===2?'G':'W',s:0,h:0});continue} const[X,Z]=cellAt(x,y,rz),q={},hs=[]; let hm=0; for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const[e,n]=turnE(o,X+i*.5,Z+j*.5),k=L.c(e,n),h=L.h(e,n);q[k]=(q[k]||0)+.04;hs.push(h);hm+=h/25} const r=Math.max(...hs)-Math.min(...hs);
    const w=q[5]||0; let k=w>.5?(ice?'i':'w'):w>.2?(ice?'i':'s'):(q[6]||0)>.35?'b':(q[1]||0)>.48?'f':(q[4]||0)>.5?'d':(q[0]||0)+(q[2]||0)>.5?'g':'p'; c.push({c:k,s:k==='w'||k==='i'?0:r>85?2:r>34?1:0,h:Math.round(hm)}) } return c }
function makeField(S,B){ const d=DATA.cities[B.to],a=DATA.cities[B.from],L=land(B.to),rz=castleR(B.to).z,ice=[12,1,2].includes(month(S))&&d.lat>=38.5&&d.terrain!=='coast'; let best=null; const b0=Math.atan2(a.lat-d.lat,(a.lon-d.lon)*.8);
  if(L)for(let i=0;i<16;i++){ const t=i*Math.PI/8,o=[Math.cos(t),Math.sin(t)],c=survey(L,o,rz,ice),da=Math.abs(Math.atan2(Math.sin(t-b0),Math.cos(t-b0))),v=da*1.7+Math.max(0,9-c.filter((q,j)=>j%GW<WX&&('fbswi'.includes(q.c)||q.s)).length)*.28+.75*sum(c.map((q,j)=>j%GW>=WX?0:(q.c==='w'?1:q.s===2?.8:q.c==='b'?.3:0)*(j%GW===2||j%GW===3?.7:1))); if(!best||v<best.v)best={v,o,c} } // 쳐들어온 쪽에 가깝고 싸울 만한 방향
  else{ best={o:[0,-1],c:[]}; const T={mountain:'ffgp',river:'ppgs',coast:'ppgp',steppe:'gggd',plain:'pppg'}[B.ter]; let h=7; for(const k of B.to)h=(h*31+k.charCodeAt(0))%9973; for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){h=(h*171+11213)%53125;best.c.push(x>=WX?{c:x>WX?'C':y===2?'G':'W',s:0,h:0}:{c:T[h%4],s:B.ter==='mountain'&&h%3===0?1:0,h:h%40})} }
  const c=best.c,ease=q=>{if(q.c==='w')q.c='s';if(q.s===2)q.s=1}; // 진을 칠 자리와 길은 반드시 있게 한다: 나루와 고갯길
  for(const xs of[[0,1],[4,5]]){ const z=c.filter((q,j)=>xs.includes(j%GW)).sort((p,q)=>p.h-q.h); while(z.filter(q=>q.c!=='w'&&q.s<2).length<7)ease(z.find(q=>q.c==='w'||q.s===2)) }
  { const D=Array(45).fill(1e9),P=[],Q=[]; for(let y=0;y<GH;y++)if(cost('cav',c[y*GW+1])<99){D[y*GW+1]=0;Q.push(y*GW+1)} while(Q.length){Q.sort((i,j)=>D[i]-D[j]);const i=Q.shift();for(const[u,v]of N6(i%GW)){const x=i%GW+u,y=(i/GW|0)+v,j=y*GW+x;if(!inG(x,y)||x>=WX)continue;const w=D[i]+(cost('cav',c[j])>=99?8:cost('cav',c[j]));if(w<D[j]){D[j]=w;P[j]=i;Q.push(j)}}} let e=[0,1,2,3,4].map(y=>y*GW+5).sort((i,j)=>D[i]-D[j])[0]; while(e!==undefined){if(cost('cav',c[e])>=99)ease(c[e]);e=P[e]} }
  const g=Math.round(L?L.h(0,0):0),wh=sum(c.filter((q,j)=>j%GW===5).map(q=>q.h))/GH; for(const q of c)if('WGC'.includes(q.c))q.h=Math.round(Math.max(g,wh)+(q.c==='C'?0:30)); return{o:best.o,rz,c,real:!!L} }
const cellName=q=>({0:'',1:q.c==='f'?'비탈진 ':'비탈진 ',2:'험한 '}[q.s])+GROUND[q.c].name;
// ---- 부대 ----
function squads(B,k){ const c={};for(const u of U)c[u]=B[k].t[u]+(k==='D'&&u==='inf'?B.aid:0); const L=U.filter(u=>c[u]>0),n={};for(const u of L)n[u]=1; for(let i=L.length;i<6&&L.length;i++){const u=L.reduce((a,b)=>c[b]/n[b]>c[a]/n[a]?b:a);n[u]++} const o=[];for(const u of L){let r=c[u];for(let i=0;i<n[u];i++){const q=i===n[u]-1?r:Math.round(c[u]/n[u]);r-=q;o.push({id:o.length,u,n:q,n0:q,x:0,y:0})}} return o }
const live=(B,k)=>B[k].sq.filter(s=>s.n>0), oth=k=>k==='A'?'D':'A', natOf=(B,k)=>k==='A'?B.att:B.def, on=(B,x,y)=>[...B.A.sq,...B.D.sq].find(s=>s.n>0&&s.x===x&&s.y===y);
const FORMS={ even:{name:'균형진',r:[1,1,1,1,1]}, crane:{name:'학익진',r:[2.4,1,0,1,2.4]}, wedge:{name:'어린진',r:[0,1.4,2.6,1.4,0]}, north:{name:'왼쪽 집중',r:[2.4,2.2,1,0,0]}, south:{name:'오른쪽 집중',r:[0,0,1,2.2,2.4]} };
const zone=(B,k)=>B.phase==='field'?(k==='A'?[0,1]:[4,5]):k==='A'?[0,1,2]:[6,7,8];
function arrange(S,B,k,form){ const L=B[k].sq,Z=zone(B,k),fr=k==='A'?Math.max(...Z):Math.min(...Z),R=FORMS[form].r,used=new Set; for(const s of L)s.x=-9; const sc=(u,x,y)=>{const c=at(B,x,y),f=x===fr,wall=x>=WX;let v=R[y];if(cost(u,c)>=99)return -99;if(wall)return v*.6+(u==='cav'?(f?-3:1):f?(u==='arc'?3:2.4):0)-(x===8?.5:0);v+=u==='arc'?(f?-1.4:1)+c.h/80:u==='inf'?(f?1.4:-.2):u==='cav'?(f?.6:0)+(y===0||y===4?1.2:0)-(cost(u,c)-1)*.7:(c.c==='w'||c.c==='s'?2:0);return v+(c.c==='f'&&u!=='cav'?.4:0)-(c.c==='b'||c.c==='s'&&u!=='nav'?1.2:0)};
  for(const s of[...L].sort((a,b)=>'cianv'.indexOf(a.u[0])-'cianv'.indexOf(b.u[0]))){ if(s.n<=0)continue; let b=null,m=-1e9; for(const x of Z)for(let y=0;y<GH;y++){const j=y*GW+x;if(used.has(j))continue;const v=sc(s.u,x,y)-L.filter(o=>o.x===x&&o.y===y).length;if(v>m){m=v;b=[x,y,j]}} [s.x,s.y]=b;used.add(b[2]);s.px=s.x;s.py=s.y } B[k].form=form; look(S,B) }
function look(S,B){ for(const k of['A','D'])for(const s of live(B,k))s.seen=!!s.sc||live(B,oth(k)).some(o=>dist(s,o)<=(at(B,s.x,s.y).c==='f'?1:3)) } // 보이는 부대: 정탐했거나 가까이 있다. 숲에서는 바로 옆에서만
const scout=(S,B)=>{for(const k of['A','D'])for(const s of live(B,k))s.sc=rnd(S)<insight(S,B,oth(k))*(at(B,s.x,s.y).c==='f'?.25:.8)};
function lineup(S,B){ // 국면이 열릴 때 부대를 세운다
  B.f??=makeField(S,B); const first=!B.A.sq; if(first)for(const k of['A','D'])B[k].sq=squads(B,k);
  B.free={A:first,D:true};B.moved={}; for(const k of['A','D'])if(B.free[k])arrange(S,B,k,wp(S,{even:3,crane:2,wedge:2,north:1.5,south:1.5})); for(const k of['A','D'])for(const s of B[k].sq){s.px=s.x;s.py=s.y} scout(S,B);look(S,B) }
// 이번 합에 갈 수 있는 칸. 적과 맞닿은 부대는 한 칸만(기병은 두 칸), 적 옆에 이르면 멈춘다
function reach(S,B,k,s){ const U1=ut(natOf(B,k),s.u),foes=live(B,oth(k)),ok=x=>k==='A'?x<WX:B.phase==='field'?x<WX:x>=WX,zoc=(x,y)=>foes.some(f=>f.seen&&(f.x<WX)===(x<WX)&&dist(f,{x,y})===1),D={[s.py*GW+s.px]:0},Q=[[s.px,s.py,0]],hold=zoc(s.px,s.py); const sp=hold?(s.u==='cav'?2:1):U1.sp;
  while(Q.length){ Q.sort((a,b)=>a[2]-b[2]); const[x,y,d]=Q.shift(); if(d>D[y*GW+x]||d>0&&zoc(x,y))continue; for(const[u,v]of N6(x)){const X=x+u,Y=y+v,j=Y*GW+X;if(!inG(X,Y)||!ok(X))continue;const c=cost(s.u,at(B,X,Y));if(c>=99||foes.some(f=>f.n>0&&f.x===X&&f.y===Y))continue;const n=d+c;if((n<=sp||d===0)&&n<(D[j]??99)){D[j]=n;Q.push([X,Y,n])}} }
  for(const o of live(B,k))if(o!==s)delete D[o.y*GW+o.x]; return D }
function moveSq(S,B,k,i,x,y){ const s=B[k].sq[i]; if(!s||s.n<=0||!inG(x,y))return false;
  if(B.free[k]){ if(!zone(B,k).includes(x)||cost(s.u,at(B,x,y))>=99)return false; const o=live(B,k).find(q=>q!==s&&q.x===x&&q.y===y); if(o){if(cost(o.u,at(B,s.x,s.y))>=99)return false;o.x=o.px=s.x;o.y=o.py=s.y} s.x=s.px=x;s.y=s.py=y;B[k].form=null }
  else{ if(!(y*GW+x in reach(S,B,k,s)))return false; s.x=x;s.y=y } look(S,B); return true }
// ---- 부딪치기 ----
const rangeOf=(S,B,k,s,t)=>{const g=ut(natOf(B,k),s.u).rg;return g>1?g+(s.x===WX||t&&at(B,s.x,s.y).h-at(B,t.x,t.y).h>25?1:0):g};
function hitMul(S,B,k,s,t,tac){ // 자리와 거리에 따른 위력. 0이면 닿지 않는다
  const d=dist(s,t),r=rangeOf(S,B,k,s,t); if(d>r)return 0; const a=at(B,s.x,s.y),b=at(B,t.x,t.y),n=ut(natOf(B,k),s.u); let m=n.at/ut(natOf(B,oth(k)),t.u).df; const far=d>1;
  if(b.c==='f')m*=far||s.u==='cav'?.65:.92; if(a.c==='f'&&s.u==='cav')m*=.75; if(a.c==='b'||a.c==='s'&&s.u!=='nav')m*=.85; if(a.c==='i')m*=.9; if((b.c==='b'||b.c==='s')&&t.u!=='nav')m*=1.2; if(b.s===2)m*=.9;
  if(a.x!==b.x||1){const h=a.h-b.h;if(s.x<WX&&t.x<WX)m*=h>60?1.2:h>25?1.12:h<-60?.85:h<-25?.9:1} if(s.u==='arc'&&!far&&t.u!=='arc')m*=.6; if(s.u==='cav'&&tac==='charge'&&dist(s,{x:s.px,y:s.py})>=2)m*=1.2; if(t.x>WX)m*=.5; return m }
const aims=(S,B,k,s,tac)=>live(B,oth(k)).map(t=>({t,m:hitMul(S,B,k,s,t,tac)})).filter(o=>o.m>0).sort((a,b)=>b.m*Math.min(1,b.t.n/s.n+.4)-a.m*Math.min(1,a.t.n/s.n+.4));
const sw={A:{inf:1,arc:1,cav:.55,nav:.9},D:{inf:1.05,arc:1.2,cav:.6,nav:.9}};
function squadPow(S,B,k){ const n=natOf(B,k),L=live(B,k),w=L.map(s=>s.n*unitPow(S,n,s.u,B.ter)*(B.phase==='siege'?sw[k][s.u]:1)),T=sum(w)||1,P=sidePow(S,B,k);const o={};L.forEach((s,i)=>o[s.id]=w[i]*P/T);return o }
function rush(S,B,k){ // 돌격과 총공격: 닿는 적이 없는 부대는 남은 힘만큼 다가간다
  for(const s of live(B,k)){ if(s.u==='arc'||aims(S,B,k,s).length||s.x!==s.px||s.y!==s.py)continue; const F=B.phase==='siege'?[0,1,2,3,4].map(y=>({x:WX,y})):live(B,oth(k)),R=reach(S,B,k,s),g=(x,y)=>Math.min(...F.map(f=>dist(f,{x,y})))+Math.abs(y-s.y)*.1; let b=null,m=g(s.x,s.y); for(const j in R){const x=j%GW,y=j/GW|0,v=g(x,y)+R[j]*.01;if(v<m-.2){m=v;b=[x,y]}} if(b)[s.x,s.y]=b } look(S,B) }
function engage(S,B,k,tac,o2){ // 한 편의 부대마다 때릴 상대를 정한다. e: 싸움에 든 힘
  const P=squadPow(S,B,k),hits=[]; let e=0; for(const s of live(B,k)){ let A=aims(S,B,k,s,tac),q=1; const melee=s.u==='inf'||s.u==='cav'||s.u==='nav';
    if(B.phase==='field')q=TAC[tac].w[s.u]; else if(k==='A'){ if(tac==='assault'&&melee){ if(s.x!==WX-1)A=A.filter(a=>dist(s,a.t)>1); else if(!A.some(a=>dist(s,a.t)===1)){A=live(B,'D').map(t=>({t,m:1})).sort((a,b)=>dist(s,a.t)-dist(s,b.t));q=1.5}else q=1.25 } else if(tac==='surround'){if(!A.length)A=live(B,'D').map(t=>({t,m:.8})).sort((a,b)=>dist(s,a.t)-dist(s,b.t))} else if(melee)A=A.filter(a=>dist(s,a.t)>1) }
    else{ if(tac==='sortie'){if(!A.length)A=live(B,'A').filter(t=>dist(s,t)<=5).map(t=>({t,m:.9})).sort((a,b)=>dist(s,a.t)-dist(s,b.t))} else q=1.15 }
    if(!A.length)continue; const{t,m}=A[0],w=P[s.id]*q*m; e+=w; hits.push({k,i:s.id,j:t.id,w,x:s.x,y:s.y,tx:t.x,ty:t.y,u:s.u,far:dist(s,t)>1&&ut(natOf(B,k),s.u).rg>1}) } return{e,hits} }
function wound(S,B,k,hits,q){ // q명의 피해를 맞은 부대에 나눈다
  const T=sum(hits.map(h=>h.w)); if(!T||q<=0)return 0; const L={};for(const h of hits)L[h.j]=(L[h.j]||0)+h.w/T*q; let los=0,extra=0; for(const j in L){const s=B[k].sq[j],d=Math.min(s.n,Math.round(L[j]));s.n-=d;los+=d;extra+=L[j]-d;if(s.n<Math.max(20,s.n0*.1)){los+=s.n;s.n=0;B[k].mor-=3;(B.last0??=[]).push({k,i:s.id,u:s.u})}} const R=live(B,k),n=sum(R.map(s=>s.n)); if(extra>1&&n)for(const s of R){const d=Math.min(s.n,Math.round(extra*.35*s.n/n));s.n-=d;los+=d}
  for(const u of U){const n=sum(live(B,k).filter(s=>s.u===u).map(s=>s.n));if(k==='D'&&u==='inf'){const o=B.D.t.inf+B.aid;B.D.t.inf=Math.round(n*(o?B.D.t.inf/o:1));B.aid=n-B.D.t.inf}else B[k].t[u]=n} return los }
// 부대마다 가장 나은 칸으로 옮긴다(상대편과 부관이 쓴다)
function aiMove(S,B,k,tac){ B.moved[k]=1; const o=oth(k),att=k==='A',sg=B.phase==='siege'; for(const s of live(B,k).sort((a,b)=>UT[b.u].sp-UT[a.u].sp)){ const F=live(B,o).filter(f=>f.seen),R=reach(S,B,k,s),x0=s.x,y0=s.y; let b=[x0,y0],m=-1e9; for(const j in{...R,[y0*GW+x0]:0}){ s.x=j%GW;s.y=j/GW|0; const A=F.map(t=>hitMul(S,B,k,s,t,'charge')).sort((p,q)=>q-p),c=at(B,s.x,s.y); let v=(A[0]||0)*1.6+(A[1]||0)*.1+rnd(S)*.08;
      if(!sg){ v-=sum(F.map(f=>{const d=dist(f,s),r=UT[f.u].rg;return(d<=r?.22:d<=r+UT[f.u].sp?.05:0)*(s.u==='arc'&&d===1?2.5:1)}))*(c.c==='f'?.6:1); if(!A[0])v-=(att?.3:.16)*Math.min(9,...F.map(f=>dist(f,s)),...(F.length?[]:[Math.abs(5-s.x)])); if(c.c==='b'||c.c==='s'&&s.u!=='nav')v-=.25; if(c.c==='f')v+=.12 }
      else if(att)v+=s.u==='arc'?-Math.abs(s.x-4)*.35:-Math.abs(s.x-(s.u==='cav'?4:5))*.5; else{const near=live(B,'A').filter(f=>Math.abs(f.y-s.y)<=1&&f.x>2).length;v+=s.x===WX?(s.u==='cav'?-1:1.2+near*.5+(s.y===2?.2:0)):0} if(v>m){m=v;b=[s.x,s.y]} } [s.x,s.y]=b; look(S,B) } }
const wantField=(S,B)=>{ B.phase='field'; const r=sidePow(S,B,'D')/Math.max(1,sidePow(S,B,'A')); B.phase=null; return r>1.15-(B.wall<35?.3:0)&&rnd(S)<.75 };
function plan(S,B){ // 두 편의 다음 전술을 미리 정한다. 화면은 상대 것을 7할 확률로 바르게 알려 준다
  const f=k=>{ const o={}; for(const t in TAC)o[t]=Math.pow(wpow(S,B,k,t),2.2)+1; return wp(S,o) };
  if(B.phase==='field')B.plan={a:f('A'),d:f('D')};
  else{ const weak=sidePow(S,B,'A')/Math.max(1,sidePow(S,B,'D')); B.plan={ a:wp(S,B.wall>45?{engine:5,assault:weak>2?4:1.5,surround:2}:{engine:1,assault:5,surround:2}), d:wp(S,{shoot:5,repair:B.wall<B.wall0*.6?3:1.5,sortie:3}) } }
  const opts=k=>B.phase==='field'?Object.keys(TAC):Object.keys(k==='a'?SA:SD);
  B.hint={a:rnd(S)<insight(S,B,'D')?B.plan.a:pick(S,opts('a').filter(x=>x!==B.plan.a)),d:rnd(S)<insight(S,B,'A')?B.plan.d:pick(S,opts('d').filter(x=>x!==B.plan.d))} }
const insight=(S,B,k)=>.55+.0038*(B[k].off?stat(S,B[k].off,'int'):40); // 장수의 지략이 높을수록 정탐이 정확하다
const duelP=(S,B,k)=>{const o=k==='A'?'D':'A';return clamp(.5+(stat(S,B[k].off,'war')-stat(S,B[o].off,'war'))/70,.06,.94)};
function duel(S,B,k){ // 일기토: k편이 건다. 야전에서 한 번만
  const w=rnd(S)<duelP(S,B,k)?k:k==='A'?'D':'A',l=w==='A'?'D':'A';B.duel=false;B[l].mor=clamp(B[l].mor-20,0,100);B[w].mor=clamp(B[w].mor+10,0,100);B.hurt.push([B[l].off,4]);const m=[`일기토! ${offName(B[w].off)}이(가) ${offName(B[l].off)}을(를) 꺾었다. 진 쪽의 사기가 크게 떨어졌다`];B.msgs.push({r:B.round,m});if(B.A.mor<28)finish(S,B,'d','공격군이 무너졌다'); return w }
const wp=(S,o)=>{ let r=rnd(S)*sum(Object.values(o)); for(const k in o)if((r-=o[k])<=0)return k; return Object.keys(o)[0] };
const canSp=(S,B,k)=>{ const n=k==='A'?B.att:B.def; return !!n&&B[k].sp&&(N[n].special.phase==='any'||B.phase==='field') };
function hurt(B,k,q){ const s=B[k],T=total(s.t)+(k==='D'?B.aid:0); if(T<=0)return 0; const f=clamp(q/T,0,1); for(const u of U)s.t[u]=Math.round(s.t[u]*(1-f)); if(k==='D')B.aid=Math.round(B.aid*(1-f)); return Math.round(q>T?T:q) }
function step(S,B,at,dt,aS=false,dS=false){ // 한 합
  if(at==='retreat')return finish(S,B,'d','공격군이 물러났다');
  const ph=B.phase; if(B.live){for(const k of['A','D'])if(!B.moved[k]&&natOf(B,k)!==S.me)aiMove(S,B,k);B.free={};B.last0=[];if(at==='charge'||at==='assault')rush(S,B,'A');if(dt==='charge')rush(S,B,'D')} let ha=null,hd=null,am=1,dm=1; const m=[], sa=aS&&canSp(S,B,'A')?N[B.att].special:null, sd=dS&&canSp(S,B,'D')?N[B.def].special:null;
  const act=(s,k,t)=>{ B[k].sp=false; const o=k==='A'?'D':'A'; let mul=1; if(!s.tac||s.tac===t||B.phase==='siege')mul=s.mul; if(s.morale)B[o].mor-=s.morale; if(s.selfMorale)B[k].mor=Math.min(100,B[k].mor+s.selfMorale); if(s.loot)B.loot+=k==='A'?s.loot:0; m.push(`${N[k==='A'?B.att:B.def].name}의 ${s.name}!`); return mul };
  if(sa)am*=act(sa,'A',at); if(sd)dm*=act(sd,'D',dt);
  const r=()=>.88+rnd(S)*.24; let da,dd,res=0;
  if(B.phase==='field'){
    if(TAC[at].beats===dt){am*=1.35;dm*=.8;res=1}else if(TAC[dt].beats===at){dm*=1.35;am*=.8;res=-1}
    if(res<0&&sa?.safe){am/=.8;dm/=1.35;res=0} if(res>0&&sd?.safe){dm/=.8;am/=1.35;res=0}
    if(B.live){ha=engage(S,B,'A',at);hd=engage(S,B,'D',dt)} dd=(ha?ha.e*KF:wpow(S,B,'A',at))*.085*am*r(); da=(hd?hd.e*KF:wpow(S,B,'D',dt))*.085*dm*r();
    m.unshift(`${TAC[at].name} 대 ${TAC[dt].name}: ${res>0?'공격군이 상성에서 앞섰다':res<0?'방어군이 상성에서 앞섰다':'팽팽하다'}`);
  } else {
    let pa=sidePow(S,B,'A'),pd=sidePow(S,B,'D'),nr=1; const qa=pa,qd=pd; if(B.live){ha=engage(S,B,'A',at);hd=engage(S,B,'D',dt);pa=ha.e*KS;pd=hd.e*KS;const P=squadPow(S,B,'A');nr=clamp(sum(live(B,'A').filter(s=>s.x>=3).map(s=>P[s.id]))/Math.max(1,qa)*1.5,0,1)} const wf=1+B.wall/75*B.wm,sg=M(S,B.att,'siege'); dd=0;da=0;
    if(at==='assault'){dd=pa*.12/wf*sg;da=pd*.1*(1+B.wall/200)}
    if(at==='engine'){const w=Math.min(B.wall,(11+7*clamp(qa/Math.max(qd,1)-1,0,2))*nr*sg*am*(dt==='repair'?.35:dt==='sortie'?.4:1));B.wall-=w;dd=pa*.025/Math.sqrt(wf);da=pd*.05;m.push(`성벽 -${Math.round(w)}`)}
    B.dead=Math.min(.1,(B.dead||0)+DEAD[at]*(1.4-.8*Math.min(1,B.wall/100)));
    if(at==='surround'){dd=pa*.012;da=pd*.022;B.D.mor-=7*nr;B.sup-=.7}
    if(dt==='shoot'){da*=at==='assault'?1.3:1.1;if(at==='assault')res=-1}
    if(dt==='repair'){B.wall=Math.min(B.wall0,B.wall+5);da*=.6;if(at==='engine')res=-1}
    if(dt==='sortie'){ if(at==='assault'){dd*=1.5;da*=.75;res=1}else{da+=pd*.07;dd+=pa*.03;res=-1} }
    dd*=am*r();da*=dm*r();
    m.unshift(`${SA[at].name} 대 ${SD[dt].name}: ${res>0?'공격군이 허를 찔렀다':res<0?'방어군이 잘 막았다':'맞부딪쳤다'}`);
  }
  const T0a=total(B.A.t),T0d=total(B.D.t)+B.aid, la=hd?wound(S,B,'A',hd.hits,da):hurt(B,'A',da),ld=ha?wound(S,B,'D',ha.hits,dd):hurt(B,'D',dd);
  B.A.mor=clamp(B.A.mor-la/Math.max(1,T0a)*115-(res<0?6:0)+(res>0?4:0),0,100); B.D.mor=clamp(B.D.mor-ld/Math.max(1,T0d)*115-(res>0?6:0)+(res<0?4:0),0,100);
  B.sup-=1; if(B.sup<=0){B.A.mor-=13;m.push('공격군의 군량이 바닥났다')}
  B.last={la,ld,res,hits:ha?[...ha.hits,...hd.hits]:null}; if(B.last0?.length)m.push(B.last0.map(q=>`${natOf(B,q.k)?N[natOf(B,q.k)].name:'토착 세력'} ${ut(natOf(B,q.k),q.u).name} 부대가 흩어졌다`).join(', ')); m.push(`손실: 공격 ${la.toLocaleString()} · 방어 ${ld.toLocaleString()}`); B.msgs.push({r:B.round,m}); B.round++;
  const At=total(B.A.t),Dt=total(B.D.t)+B.aid,A0=total(B.A.t0),D0=total(B.D.t0)+B.aid0;
  if(B.A.mor<28||At<A0*.18)return finish(S,B,'d','공격군이 무너졌다');
  if(B.phase==='field'){ if(B.D.mor<32||Dt<D0*.2||B.round>(B.live?10:6)){ B.phase='siege'; B.D.mor=clamp(B.D.mor+18,40,80); B.msgs.push({r:B.round,m:['방어군이 성 안으로 물러났다. 공성전이 시작된다']}); if(Dt<D0*.12)return finish(S,B,'a','성이 떨어졌다') } }
  else if(B.D.mor<24||Dt<D0*.1||Dt<150)return finish(S,B,'a','성이 떨어졌다');
  if(B.round>(B.live?28:22))return finish(S,B,'d','공격군이 지쳐 물러났다');
  if(B.live){ if(B.phase!==ph)lineup(S,B); else{B.moved={};for(const k of['A','D'])for(const s of B[k].sq){s.px=s.x;s.py=s.y} scout(S,B);look(S,B);for(const k of['A','D'])if(natOf(B,k)!==S.me)aiMove(S,B,k)} }
  plan(S,B) }
function finish(S,B,win,why){ B.over={win,why}; }
const aiSp=(S,B,k)=>canSp(S,B,k)&&(B.round>=2||B[k].mor<60)&&rnd(S)<.45;
function autoStep(S,B,side){ // side의 전술은 자동. 없으면 둘 다
  if(!B.phase)setPhase(S,B,wantField(S,B)?'field':'siege'); if(B.live)for(const k of['A','D'])if(!B.moved[k])aiMove(S,B,k); if(B.duel&&B.phase==='field'&&rnd(S)<.2){const p=duelP(S,B,'A');if(p>.62)duel(S,B,'A');else if(p<.38)duel(S,B,'D');if(B.over)return} step(S,B,B.plan.a,B.plan.d,aiSp(S,B,'A'),aiSp(S,B,'D')) }
function autoBattle(S,B){ while(!B.over)autoStep(S,B); return B }
function winProb(S,o,n=30){ const s={...S,rng:(S.rng^0x5bd1e995)|0}; let w=0; for(let i=0;i<n;i++)if(autoBattle(s,makeBattle(s,o)).over.win==='a')w++; return w/n }
function startAttack(S,o){ const A=S.cities[o.from]; A.did.atk=1; const w=take(S,o.att,'lead',true); o={...o,lead:w.id,t:{...o.t}}; if(o.sea){fit(S,o.from,o.t);o.ships=shipNeed(o.t);A.ships-=o.ships} for(const u of U){o.t[u]=Math.min(o.t[u]||0,A.t[u]-A.fresh[u]);A.t[u]-=o.t[u]} return makeBattle(S,o) }
// 피난: 전투가 벌어진 성의 백성 일부가 길로 이어진 가까운 성으로 간다(야전 4%, 공성 8%, 함락 13%). 제 나라 성을 먼저 찾고, 공격한 나라와 싸우는 상대의 성으로는 가지 않는다
// 공성전의 백성 사망: 한 합마다 총공격 0.6%, 공성 병기 0.4%, 포위(굶주림과 돌림병) 0.8%. 성벽이 낮을수록 늘고 합쳐서 10%까지. 함락되면 3%, 약탈하는 나라에는 5%가 더 죽는다
const DEAD={assault:.006,engine:.004,surround:.008};
function toll(S,B){ const c=S.cities[B.to],won=B.over.win==='a',p=(B.dead||0)+(won&&(B.dead||B.phase==='siege')?(N[B.att].mods.loot>1?.05:.03):0); if(p<=0)return 0; const q=c.pop*p; c.pop-=q; if(!won)c.order=clamp(c.order-p*80,0,100);
  log(S,`${DATA.cities[B.to].name} 공성전으로 백성 ${Math.round(q*10)*100}명이 목숨을 잃었다.`,'war',[B.att,B.def].filter(Boolean)); return q }
function flee(S,B){ const i=B.to,c=S.cities[i],won=B.over.win==='a',rate=won?.13:B.phase==='siege'||B.wall<B.wall0?.08:.04,foe=o=>o===B.att||B.def&&o&&o!==B.def&&atWar(S,o,B.def);
  let to=adj[i].filter(e=>!foe(S.cities[e.to].o)&&S.cities[e.to].o===B.def); if(!to.length)to=adj[i].filter(e=>!foe(S.cities[e.to].o)); if(!to.length)return null;
  const q=c.pop*rate,w=to.map(e=>S.cities[e.to].pop*(e.sea?.4:1)*(.5+S.cities[e.to].order/100)),W=sum(w),out=[]; c.pop-=q; S.ref??=[];
  to.forEach((e,k)=>{ const p=q*w[k]/W,d=S.cities[e.to]; if(p<.05)return; d.order=clamp(d.order-Math.min(4,p/d.pop*40),0,100); d.pop+=p; const r=S.ref.find(r=>r.a===i&&r.b===e.to); if(r){r.q+=p;r.t=S.turn}else S.ref.push({a:i,b:e.to,q:p,t:S.turn}); out.push({i:e.to,q:p}) });
  out.sort((x,y)=>y.q-x.q); log(S,`전란을 피해 ${DATA.cities[i].name} 백성 ${Math.round(q*10)*100}명이 ${out.slice(0,2).map(o=>DATA.cities[o.i].name).join(', ')}${out.length>2?` 등 ${out.length}곳`:''}(으)로 피난했다.`,'war',[...new Set([B.att,B.def,...out.map(o=>S.cities[o.i].o)])].filter(Boolean)); return{q,out} }
const refugees=(S,i)=>sum((S.ref||[]).filter(r=>r.b===i).map(r=>r.q));
// 반년 동안 싸움이 없고 고향의 민심이 45를 넘으면 달마다 남은 사람의 6%가 돌아간다. 3년이 지나면 그곳에 눌러산다
function comeHome(S){ S.ref=(S.ref||[]).filter(r=>{ const a=S.cities[r.a],b=S.cities[r.b],d=S.turn-r.t; if(d>36||r.q<.1)return false; if(d>=6&&a.order>45&&!(a.o&&b.o&&a.o!==b.o&&atWar(S,a.o,b.o))){const q=Math.min(r.q*.06,b.pop*.1);r.q-=q;b.pop-=q;a.pop+=q} return true }) }
function applyBattle(S,B){ // 결과를 나라에 반영
  const lose=B[B.over.win==='a'?'D':'A'].off; if(B[B.over.win==='a'?'A':'D'].off)S.off[B[B.over.win==='a'?'A':'D'].off].xp+=3; const fate=fates(S,B);
  const c=S.cities[B.to],nm=DATA.cities[B.to].name,an=N[B.att].name,dn=B.def?N[B.def].name:nm+' 토착 세력',lossA=total(B.A.t0)-total(B.A.t),lossD=total(B.D.t0)-total(B.D.t); let loot=B.loot;
  c.wall=Math.round(B.wall);
  if(B.def){ const p=pact(S,B.att,B.def); p.score=p.score||{}; p.score[B.att]=(p.score[B.att]||0)+(B.over.win==='a'?25:0)+lossD/900; p.score[B.def]=(p.score[B.def]||0)+(B.over.win==='d'?6:0)+lossA/900 }
  if(B.over.win==='a'){
    const back=B.def?adj[B.to].map(e=>e.to).filter(i=>S.cities[i].o===B.def).sort((x,y)=>S.cities[y].wall-S.cities[x].wall)[0]:null;
    if(back)for(const u of U){const q=Math.round(B.D.t[u]*.55);S.cities[back].t[u]+=q}
    loot+=c.pop*.45*(.4+c.comm/100)*(N[B.att].mods.loot||1); if(B.def)loot=Math.min(loot,S.nations[B.def].gold*.6+60);
    if(isPort(B.to))c.ships=Math.round(ships(S,B.to)*.5+(B.ships||0)*.9); c.o=B.att; for(const u of U){c.t[u]=Math.round(B.A.t[u]*.97);c.fresh[u]=c.t[u]} c.order=B.def?32:40; c.rec=99999;c.did={};c.train=B.A.tr;if(lose&&S.off[lose].n===B.def&&B.def&&!isKing(S,lose)&&rnd(S)<.12){S.off[lose].n=B.att;S.off[lose].done=1;log(S,`${offName(lose)}이(가) 사로잡혀 ${an}을(를) 섬기게 되었다.`,'big',[B.att,B.def])}
    for(const k of['agri','comm','craft','cul'])c[k]=Math.max(4,c[k]*.9);
    log(S,`${an}이(가) ${dn}의 ${nm}을(를) 점령했다.`,'war',[B.att,B.def]);
    if(B.def){const p=pact(S,B.att,B.def);p.took=p.took||{};p.took[B.att]=(p.took[B.att]||0)+1}
    if(B.def)checkDead(S,B.def,B.att);
  } else { const f=S.cities[B.from]; const keep=B.over.why.includes('무너')?.7:.92; if(f.o===B.att&&B.ships)f.ships=ships(S,B.from)+Math.round(B.ships*(keep<.8?.6:.85)); if(f.o===B.att)for(const u of U){const q=Math.round(B.A.t[u]*keep);f.t[u]+=q;f.fresh[u]+=q} for(const u of U)c.t[u]=B.D.t[u];
    log(S,`${dn}이(가) ${nm}에서 ${an}의 공격을 막아 냈다.`,'war',[B.att,B.def]) }
  const dead=toll(S,B),ref=flee(S,B); loot=Math.round(loot); S.nations[B.att].gold+=loot; if(B.def)S.nations[B.def].gold=Math.max(0,S.nations[B.def].gold-loot);
  if(B.def)addRel(S,B.att,B.def,-6);
  pc={}; return{lossA,lossD,loot,ref,dead,fate} }
function checkDead(S,n,by){ const o=own(S,n); if(o.length){ if(S.cities[S.nations[n].cap].o!==n){ S.nations[n].cap=o.sort((a,b)=>S.cities[b].pop-S.cities[a].pop)[0]; for(const i of o)S.cities[i].order=clamp(S.cities[i].order-8,0,100); log(S,`${N[n].name}이(가) 도읍을 ${DATA.cities[S.nations[n].cap].name}(으)로 옮겼다.`,'big',[n]) } return }
  S.nations[n].alive=false; if(by)for(const i in S.off)if(S.off[i].n===n)S.off[i].n=by; for(const m of NI)if(m!==n)S.pact[key(n,m)]={}; log(S,`${N[n].name}이(가) 멸망했다.`,'big',[n,by]); if(n===S.me)S.over={type:'lose',text:'나라가 멸망했습니다.'} }

// ---- 외교 ----
const might=(S,n)=>army(S,n)+sum(own(S,n).map(i=>S.cities[i].pop))*25;
const atWar=(S,a,b)=>pact(S,a,b).war!==undefined;
const enemies=(S,n)=>alive(S).filter(m=>m!==n&&atWar(S,n,m));
const truce=(S,a,b)=>(pact(S,a,b).truce||0)>S.turn;
const ACT={ envoy:{name:'사신 파견',gold:60,desc:'예물을 보내 관계를 올린다'}, trade:{name:'교역 협정',gold:40,desc:'교역로를 열어 물건을 사고판다'}, ally:{name:'동맹',gold:80,desc:'서로의 전쟁에 원군을 보낸다'}, marry:{name:'혼인 동맹',gold:220,desc:'관계를 크게 올리고 4년 동안 싸우지 않는다'},
  submit:{name:'조공을 바친다',gold:50,desc:'금 수입 12%를 바치고 5년 동안 보호받는다'}, demand:{name:'조공 요구',gold:30,desc:'금 수입 12%를 받는다. 거절하면 관계가 나빠진다'}, peace:{name:'화친',gold:100,desc:'전쟁을 끝내고 2년 동안 싸우지 않는다'}, call:{name:'참전 요청',gold:60,desc:'나와 싸우는 적에게 선전포고하게 한다'},
  sow:{name:'이간',gold:90,desc:'이 나라와 다른 나라의 사이를 벌린다'}, breakup:{name:'협정 파기',gold:0,desc:'동맹·교역·조공을 끊는다'}, war:{name:'선전포고',gold:0,desc:'전쟁을 시작한다. 상대의 동맹도 참전할 수 있다'} };
function can(S,a,b,x){ const p=pact(S,a,b),w=atWar(S,a,b); if(!S.nations[b].alive)return'멸망한 나라입니다'; if(S.nations[a].cmd<1)return'움직일 장수가 없습니다'; if(S.nations[a].gold<ACT[x].gold)return'금이 부족합니다'; if(S.nations[a].dip?.[b+x])return'이번 달에 이미 했습니다';
  if(x==='envoy'||x==='sow')return x==='envoy'&&rel(S,a,b)>=100?'이미 더 바랄 것 없는 사이입니다':true;
  if(x==='peace')return w||'전쟁 중이 아닙니다'; if(w)return'전쟁 중입니다';
  if(x==='trade')return !p.trade||'이미 교역 중입니다'; if(x==='ally')return !p.ally||'이미 동맹입니다'; if(x==='marry')return !p.marry||'이미 혼인했습니다';
  if(x==='submit'||x==='demand')return !p.trib||'이미 조공 관계입니다'; if(x==='call')return !p.ally?'동맹이 아닙니다':enemies(S,a).some(m=>m!==b&&!atWar(S,b,m)&&!truce(S,b,m)&&!pact(S,b,m).ally)||'함께 싸울 적이 없습니다';
  if(x==='breakup')return !!(p.ally||p.trade||p.trib)||'맺은 협정이 없습니다'; if(x==='war')return p.ally?'동맹을 먼저 파기해야 합니다':truce(S,a,b)?`${p.truce-S.turn}달 동안 싸우지 않기로 했습니다`:true }
function chance(S,a,b,x,cha=50){ // b가 받아들일 확률. 사신의 매력이 더해진다
  const r=rel(S,a,b),ratio=might(S,a)/Math.max(1,might(S,b)),common=enemies(S,a).some(m=>m!==b&&atWar(S,b,m)),A=M(S,a,'allyAcc'),T=M(S,a,'tradeAcc'); let v=1;
  if(x==='trade')v=(r+22+T)/60; if(x==='ally')v=(r-38+A+(common?25:0)+(alive(S).some(m=>m!==a&&m!==b&&rel(S,a,m)<-30&&rel(S,b,m)<-30)?12:0))/50; if(x==='marry')v=(r-25)/50;
  if(x==='submit')v=(r+70)/100; if(x==='demand')v=(ratio-2)*.16+(r+M(S,a,'tributeAcc'))/140;
  if(x==='call')v=(r-15)/80; if(x==='peace'){ const p=pact(S,a,b),s=p.score||{},d=(s[a]||0)-(s[b]||0),len=(S.turn-p.war)/3; v=.12+len*.035+(p.took?.[b]||0)*.1+d/90+(ratio-1)*.08+(enemies(S,b).length-1)*.12 }
  return v<=0?0:clamp(v*(.75+cha/200),0,.97) }
const sowP=v=>.35+v/200;
function doAct(S,a,b,x,arg){ const ok=can(S,a,b,x); if(ok!==true)return{ok:false,text:ok}; const na=N[a].name,nb=N[b].name,p=pact(S,a,b),w=take(S,a,x==='sow'?'int':'cha'); (S.nations[a].dip??={})[b+x]=1;S.nations[a].gold-=ACT[x].gold;
  if(x==='envoy'){ const v=Math.round(7*eff(w.v)*M(S,a,'envoy')*(atWar(S,a,b)?.5:1)); addRel(S,a,b,v); return{ok:true,text:`${nb}와(과)의 관계 +${v}`} }
  if(x==='sow'){ const v=rnd(S)<sowP(w.v); if(v){addRel(S,b,arg,-16);return{ok:true,text:`${nb}와(과) ${N[arg].name}의 사이가 벌어졌다 (-16)`}} addRel(S,a,b,-10); return{ok:false,text:`계략이 들통났다. ${nb}와(과)의 관계 -10`} }
  if(x==='breakup'){ breakPacts(S,a,b); return{ok:true,text:`${nb}와(과)의 협정을 끊었다`} }
  if(x==='war')return{ok:true,war:true,text:`${nb}에 선전포고했다`,gen:declare(S,a,b)};
  if(rnd(S)<chance(S,a,b,x,w.v)){ agree(S,a,b,x); return{ok:true,text:x==='call'?`${nb}이(가) 참전했다`:`${nb}이(가) 받아들였다`} }
  addRel(S,a,b,x==='demand'?-14:-2); return{ok:false,text:`${nb}이(가) 거절했다`} }
function agree(S,a,b,x){ const p=pact(S,a,b),na=N[a].name,nb=N[b].name;
  if(x==='trade'){p.trade=1;addRel(S,a,b,5);log(S,`${na}와(과) ${nb}이(가) 교역로를 열었다.`,'dip',[a,b])}
  if(x==='ally'){p.ally=1;addRel(S,a,b,10);log(S,`${na}와(과) ${nb}이(가) 동맹을 맺었다.`,'dip',[a,b])}
  if(x==='marry'){p.marry=1;p.truce=S.turn+48;addRel(S,a,b,25);log(S,`${na}와(과) ${nb} 왕실이 혼인했다.`,'dip',[a,b])}
  if(x==='submit'){p.trib=a;p.truce=S.turn+60;addRel(S,a,b,22);log(S,`${na}이(가) ${nb}에 조공하기로 했다.`,'dip',[a,b])}
  if(x==='demand'){p.trib=b;p.truce=S.turn+60;log(S,`${nb}이(가) ${na}에 조공하기로 했다.`,'dip',[a,b])}
  if(x==='peace'){delete p.war;delete p.score;delete p.took;p.truce=S.turn+24;addRel(S,a,b,12);log(S,`${na}와(과) ${nb}이(가) 화친했다.`,'dip',[a,b])}
  if(x==='call'){const m=enemies(S,a).find(m=>m!==b&&!atWar(S,b,m)&&!truce(S,b,m)&&!pact(S,b,m).ally);if(m)setWar(S,b,m)} }
function breakPacts(S,a,b){ const p=pact(S,a,b); if(p.ally){for(const i of own(S,a))S.cities[i].order=clamp(S.cities[i].order-5,0,100);for(const m of alive(S))if(m!==a&&m!==b)addRel(S,a,m,-6);addRel(S,a,b,-35);p.truce=Math.max(p.truce||0,S.turn+6)}else addRel(S,a,b,-15); if(p.trib)p.truce=S.turn+3; delete p.ally;delete p.trade;delete p.trib; log(S,`${N[a].name}이(가) ${N[b].name}와(과)의 협정을 깼다.`,'dip',[a,b]) }
function setWar(S,a,b){ const p=pact(S,a,b); if(p.war!==undefined)return; p.war=S.turn;p.score={};delete p.trade;delete p.ally;delete p.trib;addRel(S,a,b,-25); log(S,`${N[a].name}이(가) ${N[b].name}에 선전포고했다.`,'war',[a,b]) }
function* declare(S,a,b){ setWar(S,a,b);
  for(const m of alive(S)){ if(m===a||m===b||!pact(S,b,m).ally||atWar(S,a,m)||pact(S,a,m).ally||truce(S,a,m))continue; // 공격당한 쪽의 동맹
    if(m===S.me){ const y=yield{type:'ask',from:b,kind:'join',foe:a}; if(y)setWar(S,m,a);else{addRel(S,m,b,-25);delete pact(S,b,m).ally;log(S,`${N[m].name}이(가) 동맹의 부름을 외면했다.`,'dip',[m,b])} }
    else if(rnd(S)<clamp(.45+rel(S,b,m)/160,.2,.95))setWar(S,m,a); } }

// ---- 역사의 흐름 ----
const mi=([y,m])=>(y-440)*12+m-1, isMe=(S,n)=>n===S.me&&!S.autoMe;
const camps=(S,n)=>DATA.campaigns.filter(c=>c.n===n&&S.turn>=mi(c.from)&&S.turn<=mi(c.to));
const due=(S,i)=>{ let o=DATA.cities[i].o; for(const c of DATA.campaigns)if(S.turn>=mi(c.from)&&c.take.includes(i))o=c.n; return o }; // 지금 이 성을 실제로 가졌던 나라
// 역사 속 원정군의 기세. 컴퓨터끼리는 기한이 다가올수록 세지고, 플레이어를 칠 때는 조금만 세진다
const surge=(S,n,to)=>{ if(isMe(S,n))return 1; const c=camps(S,n).find(c=>c.take.includes(to)); if(!c)return 1; return isMe(S,S.cities[to].o)?1.12:1.5+2.5*(S.turn-mi(c.from))/(mi(c.to)-mi(c.from)) };
const greed=S=>own(S,S.me).filter(i=>due(S,i)!==S.me).length; // 플레이어가 역사보다 넓힌 성의 수. 많을수록 견제가 세진다
const drift=(S,n,to)=>{ const d=S.cities[to].o; if(due(S,to)===n)return 1; if(d&&isMe(S,d))return Math.min(1,{easy:.03,normal:.07,hard:.35}[S.level]*(1+greed(S)*.5)); return d?.02:.004 }; // 역사에 없던 점령은 드물게만
const muster=(S,n)=>{ const c=DATA.campaigns.filter(c=>c.n===n&&S.turn>=mi(c.from)-9&&S.turn<=mi(c.to)&&(!c.foe||S.nations[c.foe].alive)),t=c.flatMap(c=>c.take).filter(i=>S.cities[i].o!==n); if(!t.length)return[]; const l=own(S,n).filter(i=>adj[i].some(e=>t.includes(e.to))); return l.sort((a,b)=>total(S.cities[b].t)-total(S.cities[a].t)).slice(0,Math.max(2,Math.ceil(t.length*.8))) }; // 원정 아홉 달 전부터 군사를 모을 성
const troopCap=(S,n)=>{ let t=0; for(const i of CI)if(DATA.cities[i].o===n)t+=sum(U.map(u=>DATA.cities[i].t[u])); return t*(1.1+.9*S.turn/LAST)*lvl(S,n)*(isMe(S,S.me)&&atWar(S,n,S.me)?1.25:1) };
function* campaign(S,n){ for(const c of camps(S,n)){ const f=c.foe,first=S.turn===mi(c.from); if(f&&!S.nations[f].alive)continue;
    if(first){ if(f){ const p=pact(S,n,f),held=c.take.length&&!c.take.some(i=>S.cities[i].o===f); if(held)continue;
        if(isMe(S,f)&&(p.ally||truce(S,n,f)||p.trib===f||rel(S,n,f)>25)){log(S,`${N[n].name}이(가) ${N[f].name}을(를) 치려다 뜻을 거두었다. 역사가 달라졌다.`,'up',[n,f]);continue}
        if(!isMe(S,f)){p.truce=0;if(p.ally||p.trib)breakPacts(S,n,f);p.truce=0} else yield{type:'news',title:'역사의 갈림길',text:`${c.t}. 국경의 성을 살피십시오.`,n};
        log(S,c.t+'.','big',[n,f]); if(p.war===undefined)yield* declare(S,n,f) } else if(c.take.some(i=>!S.cities[i].o))log(S,c.t+'.','big',[n]) }
    else if(S.turn===mi(c.to)&&f&&atWar(S,n,f)){ if(isMe(S,f)){if(yield{type:'ask',from:n,kind:'peace'})agree(S,n,f,'peace')}else agree(S,n,f,'peace') } } }

// ---- AI ----
const AMB={gog:1.1,bae:.3,sil:.5,gay:.35,wae:.35,wei:1.25,song:.25,rou:.9};
const neigh=(S,n)=>{ const r=new Set; for(const i of own(S,n))for(const e of adj[i]){const m=S.cities[e.to].o;if(m&&m!==n)r.add(m)} return r };
function* aiTurn(S,n){ const a=S.nations[n]; yield* campaign(S,n); let o=own(S,n); const nb=neigh(S,n), now=camps(S,n).filter(c=>c.take.some(i=>S.cities[i].o!==n&&(!S.cities[i].o||atWar(S,n,S.cities[i].o))));
  // 외교
  if(rnd(S)<.14){ const es=enemies(S,n),war=es.find(m=>rnd(S)<.5&&(S.turn-pact(S,n,m).war>15));
    if(war&&a.gold>=100){ const s=pact(S,n,war).score||{},d=(s[n]||0)-(s[war]||0),len=(S.turn-pact(S,n,war).war)/3; if(rnd(S)<.2+len*.025+(pact(S,n,war).took?.[n]||0)*.12-d/200+(es.length-1)*.15){ if(war===S.me){a.gold-=20; if(yield{type:'ask',from:n,kind:'peace'})agree(S,n,war,'peace')} else doAct(S,n,war,'peace') } }
    else { const c=alive(S).filter(m=>m!==n&&!atWar(S,n,m)&&(rel(S,n,m)>-35||es.length>1)).sort((x,y)=>rel(S,n,y)-rel(S,n,x)+(rnd(S)-.5)*50)[0];
      if(c){ let x='envoy'; const p=pact(S,n,c); if(!p.trade&&chance(S,n,c,'trade')>.5)x='trade'; else if(!p.ally&&chance(S,n,c,'ally')>.5&&NI.filter(m=>m!==n&&pact(S,n,m).ally).length<2)x='ally'; else if(n==='wei'&&!p.trib&&chance(S,n,c,'demand')>.35&&rnd(S)<.3)x='demand';
        if(can(S,n,c,x)===true){ if(c===S.me&&x!=='envoy'){ take(S,n,'cha'); if(yield{type:'ask',from:n,kind:x})agree(S,n,c,x);else addRel(S,n,c,x==='demand'?-12:-3) } else doAct(S,n,c,x) } } } }
  // 선전포고
  if(!enemies(S,n).some(m=>nb.has(m))&&S.turn>9&&rnd(S)<.025*AMB[n]*(S.level==='hard'?1.3:S.level==='easy'?.7:1)){
    const c=[...nb].filter(m=>rnd(S)<(isMe(S,m)?Math.min(1,{easy:.15,normal:.3,hard:.8}[S.level]+greed(S)*.1):.12)&&!pact(S,n,m).ally&&!truce(S,n,m)&&rel(S,n,m)<12&&might(S,n)/might(S,m)>(rel(S,n,m)<-45?.75:1.05)).sort((x,y)=>rel(S,n,x)-rel(S,n,y))[0]; if(c){ if(c===S.me)yield{type:'news',title:'선전포고',text:`${N[n].name}이(가) 전쟁을 선포했습니다. 국경의 성을 살피십시오.`,n}; yield* declare(S,n,c) } }
  // 배: 바다 건너에 남의 성이 있는 항구마다 형편껏 짓는다
  for(const i of o)if(a.gold>140&&a.iron>20&&S.cities[i].craft>=15&&isPort(i)&&ships(S,i)+(S.cities[i].yard||0)<Math.min(90,total(S.cities[i].t)/LOAD+10)&&adj[i].some(e=>e.sea&&S.cities[e.to].o!==n)){const q=Math.min(12,shipMax(S,i)),k=shipCost(S,n);a.gold-=q*k.gold;a.iron-=q*k.iron;S.cities[i].yard=q}
  // 공격
  let hits=0; const maxHit=now.length&&rnd(S)<.8?2:rnd(S)<.36?(o.length>12?2:1):0, foes=new Set(enemies(S,n));
  const cand=[]; for(const i of maxHit?o:[])for(const e of adj[i]){ const d=S.cities[e.to].o; if(S.cities[i].did.atk||d===n||(d&&!foes.has(d))||rnd(S)>drift(S,n,e.to))continue; const av=avail(S,i),t={}; for(const u of U)t[u]=Math.floor(av[u]*.85/100)*100; if(e.sea)fit(S,i,t); if(total(t)<1500||e.sea&&!N[n].mods.sea&&total(t)<4000)continue; cand.push({from:i,to:e.to,sea:e.sea,t,r:power(S,n,t,DATA.cities[e.to].terrain)*(N[n].mods.attack||1)*surge(S,n,e.to)*(e.sea&&!N[n].mods.sea?.8:1)/Math.max(1,quickPow(S,e.to))+(N[n].goal.own.includes(e.to)?.2:0)}) }
  cand.sort((x,y)=>y.r-x.r);
  for(const c of cand.slice(0,4)){ if(hits>=maxHit||a.cmd<1||(c.r<.75&&surge(S,n,c.to)<=1.2)||a.grain<total(c.t)*.008)break; if(rnd(S)>.7)continue; const o2={att:n,from:c.from,to:c.to,sea:c.sea,t:c.t}; if(S.cities[c.from].o!==n||S.cities[c.to].o===n||winProb(S,o2,8)<(surge(S,n,c.to)>1.2?.5:.75))continue;
    hits++; const B=startAttack(S,o2); if(B.def===S.me)yield{type:'battle',B};else autoBattle(S,B); applyBattle(S,B); if(S.over)return }
  // 병력 이동: 전선이 아닌 성의 병력을 전선 쪽으로
  o=own(S,n); const hot=i=>adj[i].some(e=>{const m=S.cities[e.to].o;return m&&m!==n&&(atWar(S,n,m)||rel(S,n,m)<-20)}), rally=muster(S,n), front=rally.length?rally:o.filter(hot);
  if(front.length){ const dist={},q=[...front]; front.forEach(i=>dist[i]=0); while(q.length){const i=q.shift();for(const e of adj[i])if(S.cities[e.to].o===n&&dist[e.to]===undefined){dist[e.to]=dist[i]+1;q.push(e.to)}}
    for(const i of o)if(dist[i]>0&&total(S.cities[i].t)>2200){ const to=adj[i].filter(e=>S.cities[e.to].o===n&&dist[e.to]<dist[i]).sort((x,y)=>total(S.cities[x.to].t)-total(S.cities[y.to].t))[0]; const av=avail(S,i); if(to){const t={};for(const u of U)t[u]=Math.floor(av[u]*(rally.length?.7:.4)/100)*100;move(S,i,to.to,t)} } }
  aiHome(S,n,front);
}
function aiHome(S,n,front=[]){ // 내정 명령 자동 집행. 위임에도 쓴다
  const a=S.nations[n],me=n===S.me&&!S.autoMe; let guard=30,did=[]; const bg=budget(S,n,0),year4=sum(GRAIN.map((_,k)=>budget(S,n,k).net.grain));
  if(!me&&a.ref.length<slots(S,n)&&a.gold>reformCost(S,n)*1.25&&rnd(S)<.2){ const l=Object.keys(reformList(n)).filter(r=>!a.ref.includes(r)); if(l.length)reform(S,n,a.ref.includes('u_'+n)?pick(S,l):'u_'+n) }
  if(!me&&a.grain<700&&a.gold>250)market(S,n,Math.min(500,(a.gold-150)*2)); if(!me&&a.grain>4000)market(S,n,-500);
  while(a.cmd>0&&a.gold>60&&guard-->0){ const o=own(S,n); const low=o.filter(i=>S.cities[i].order<42&&!S.cities[i].did.order).sort((x,y)=>S.cities[x].order-S.cities[y].order)[0]; let i,w;
    if(low&&rnd(S)<.75){i=low;w='order'}
    else if(!me&&front.length&&rnd(S)<(enemies(S,n).length?.6:.35)&&army(S,n)<Math.min(troopCap(S,n),armyCap(S,n)-300)&&bg.net.gold>-4+(a.gold>1500?-70:0)&&year4>-50-Math.max(0,a.gold-500)*1.2){ i=front.filter(i=>recruitMax(S,i)>=300&&!S.cities[i].did.rec).sort((x,y)=>total(S.cities[x].t)/S.cities[x].pop-total(S.cities[y].t)/S.cities[y].pop)[0]; if(!i){if(rnd(S)<.5)continue;front=[];continue} const mods=N[n].mods; const u=wp(S,{inf:4*(mods.inf||1),arc:3*(mods.arc||1),cav:2*((mods.cav||1)**6),nav:DATA.cities[i].terrain==='river'||DATA.cities[i].terrain==='coast'?1.2:0}),k=unitCost(S,n,u,i); const q=Math.floor(Math.min(recruitMax(S,i),a.gold*.7/k.gold*1000,a.iron/k.iron*1000)/100)*100; if(q<300||typeof recruit(S,i,u,q)==='string'){if(rnd(S)<.5)continue;w='craft'}else continue }
    else { w=wp(S,{agri:year4<0?8:2.5,comm:bg.net.gold<20?5:3,craft:2,cul:1.6*(N[n].mods.culw||1),wall:!me&&front.length?1.2:.4,train:front.length?1.4:.5}); const q=o.filter(i=>!S.cities[i].did[w]&&S.cities[i][w]<capOf(i,w)-1); if(!q.length)continue; i=(w==='train'&&front.length&&q.some(i=>front.includes(i))?q.filter(i=>front.includes(i)):q).map(i=>({i,v:workGain(S,i,w)*(w==='train'?total(S.cities[i].t)/100:S.cities[i].pop)*(DATA.traits[tr(i)].key===w?1.3:1)*(.7+rnd(S)*.6)})).sort((x,y)=>y.v-x.v)[0].i }
    const v=work(S,i,w); if(v.v)did.push(`${DATA.cities[i].name} ${DATA.works[w].name} +${v.v}`) }
  return did }

// ---- 한 철 넘기기 ----
function* endTurn(S){
  const me=S.nations[S.me]; let auto=null;
  if(me.auto)auto=autoSell(S,S.me);
  for(const n of NI){ if((n===S.me&&!S.autoMe)||!S.nations[n].alive)continue; yield* aiTurn(S,n); if(S.over)return }
  const report={trade:me.tradeGold,auto};
  for(const n of alive(S)){ const a=S.nations[n],b=budget(S,n); if(n===S.me)report.b=b; a.gold+=b.net.gold;a.grain+=b.net.grain;a.iron+=b.net.iron; a.iron=Math.min(a.iron,3000); if(n!==S.me&&a.gold>3000)a.gold=Math.round(3000+(a.gold-3000)*.93);
    let bad='',sh=0; if(a.grain<0){bad='군량';sh=Math.min(1,-a.grain/(b.upGrain||1));a.grain=0} if(a.gold<0){bad=bad?'금과 군량':'금';sh=Math.min(1,sh+Math.min(1,-a.gold/(b.upGold||1)));a.gold=0} // 창고 한도를 넘는 군량은 썩는다
    const cap=2500+own(S,n).length*400; if(a.grain>cap)a.grain=Math.round(cap+(a.grain-cap)*.9);
    if(bad){ for(const i of own(S,n)){const c=S.cities[i];for(const u of U)c.t[u]=Math.round(c.t[u]*(1-.02-.06*sh));c.train=Math.max(0,c.train-1-4*sh);c.order=clamp(c.order-.8-1.4*sh,0,100)} if(n===S.me)log(S,`${bad}이(가) 바닥나 유지비를 다 내지 못했다. 병사 ${Math.round(2+6*sh)}%가 흩어지고 훈련도와 민심이 떨어졌다.`,'bad',[n]) }
    const od=(M(S,n,'order')+[1,0,-1.6][a.tax]-Math.max(0,own(S,n).length-20)*.05)/3, cu=(.2*rl(S,n,'u_song')+.2*rl(S,n,'u_wei')+(using(S,n,'book')?.25:0)+(using(S,n,'buddha')?.1:0))/3, gs=using(S,n,'ginseng')?1.5:1, roy=natSum(S,n,'royal',.3,.6,1)/3;
    for(const i of own(S,n)){ const c=S.cities[i]; c.order=clamp(c.order+od+roy+nearSum(S,i,'holy',.5,1,1.5)/3+(c.order<50?.33:c.order>78?-.33:0),0,100); c.pop=Math.min(c.pop*(1+.00117*gs*(1+tv(S,i,'settle',1,2,3))*(c.order/60)),DATA.cities[i].pop*2.2); c.cul=Math.max(c.cul,Math.min(c.cul+cu+(nearSum(S,i,'scholar',.3,.6,1)+nearSum(S,i,'holy',0,0,.3))/3,capOf(i,'cul'))); if(c.wall<40)c.wall+=.17 }
    if(using(S,n,'jade'))for(const m of partners(S,n))addRel(S,n,m,.17);
    for(const g in DATA.goods){ if(n===S.me&&using(S,n,g))a.stock[g]-=1/3; a.stock[g]=Math.min(30,(a.stock[g]||0)+prod(S,n,g)/3); if(a.sat[g])a.sat[g]=Math.max(0,a.sat[g]-.55) } a.tradeGold=0 }
  // 반란과 문화 감화
  for(const i of CI){ const c=S.cities[i]; if(!c.o||c.order>=22||i===S.nations[c.o].cap||rnd(S)>.05)continue; const old=c.o,nm=DATA.cities[i].name;
    const m=adj[i].map(e=>S.cities[e.to].o).filter(x=>x&&x!==old).sort((x,y)=>culture(S,y)-culture(S,x))[0];
    if(m&&culture(S,m)>culture(S,old)+8){ c.o=m;c.order=55;for(const u of U)c.t[u]=Math.round(c.t[u]*.5);addRel(S,m,old,-15);log(S,`${nm} 백성이 ${N[m].name}의 문화를 흠모하여 ${N[old].name}을(를) 떠나 귀부했다.`,'big',[m,old]) }
    else { c.o=null;c.order=60;for(const u of U)c.t[u]=Math.round(c.t[u]*.6);log(S,`${nm}에서 반란이 일어나 ${N[old].name}에서 떨어져 나갔다.`,'big',[old]) }
    checkDead(S,old); if(S.over)return }
  // 관계의 흐름
  for(const k in S.rel){ const[a,b]=k.split('-'),p=S.pact[k]; if(!S.nations[a].alive||!S.nations[b].alive)continue; let v=0; if(p.ally)v+=.4; if(p.trade)v+=.4; if(p.marry)v+=.2; if(neigh(S,a).has(b)&&!p.ally)v-=.35; if(p.trib)v-=.15; for(const n of[a,b])if(own(S,n).length>26)v-=.3; // 너무 큰 나라는 모두가 경계한다
    const r=S.rel[k]; v-=r*.006; S.rel[k]=clamp(r+v/3,-100,100) }
  comeHome(S); S.turn++; pc={};
  for(const[y,n,r0]of DATA.rulers)if(month(S)===1&&year(S)===y&&S.nations[n].alive){const r=gone(S,n,r0)?heir(S,n):r0,a=S.nations[n];if(a.ruler===r||a.ruler==='새 임금'&&r===a.ruler)continue;a.ruler=r;log(S,`${N[n].name}에서 ${r}이(가) 즉위했다.`,'',[n])}
  {const k=S.log.length;arrive(S);for(const l of S.log.slice(k))l.nw=1} // 새 장수 소식은 그달에 바로 알린다
  for(const n of alive(S))refresh(S,n);
  yield{type:'report',report};
  for(const[ix,e]of DATA.events.entries()){ if(e.y!==year(S)||(e.m||e.s*3+2)!==month(S)||!S.nations[e.n].alive||S.done['e'+ix])continue; S.done['e'+ix]=1; const c=e.n===S.me?yield{type:'event',e}:Math.floor(rnd(S)*e.c.length); effect(S,e.n,e.c[c][1]); log(S,`${N[e.n].name} · ${e.t}: ${e.c[c][0]}`,'ev',[e.n]) }
  const g=goal(S,S.me); if(g.done&&!S.done.goal){S.done.goal=S.turn;yield{type:'win',text:N[S.me].goal.text}}
  if(!S.done.cul&&culture(S,S.me)>=80&&partners(S,S.me).length>=4){S.done.cul=S.turn;yield{type:'win',text:'문화 대국: 나라 문화 80, 네 나라와 교역'}}
  if(!S.done.uni&&own(S,S.me).length>=60){S.done.uni=S.turn;yield{type:'win',text:'천하 제패: 60개 성을 거느린다'}}
  if(S.turn>=LAST&&!S.over)S.over={type:'end',text:'480년. 40년의 치세가 끝났습니다.'} }
function effect(S,n,f){ const a=S.nations[n]; for(const k of['gold','grain','iron'])if(f[k])a[k]=Math.max(0,a[k]+f[k]); if(f.order)for(const i of own(S,n))S.cities[i].order=clamp(S.cities[i].order+f.order,0,100); if(f.rel)for(const m in f.rel)if(S.nations[m].alive)addRel(S,n,m,f.rel[m]);
  const at=i=>S.cities[i].o===n?S.cities[i]:S.cities[capital(S,n)]; if(f.pop)at(f.pop[0]).pop+=f.pop[1]; if(f.wall){const c=at(f.wall[0]);c.wall=Math.min(120,c.wall+f.wall[1])} if(f.troops){const c=at(f.troops[0]);for(const u of U)c.t[u]=Math.round(c.t[u]*(1+f.troops[1]))} if(f.recruit)at(f.recruit[0]).t[f.recruit[1]]+=f.recruit[2] }
function goal(S,n){ const g=N[n].goal,l=[]; for(const i of g.own)l.push([DATA.cities[i].name,S.cities[i].o===n]); if(g.cities)l.push([`성 ${own(S,n).length}/${g.cities}`,own(S,n).length>=g.cities]); if(g.trades)l.push([`교역국 ${partners(S,n).length}/${g.trades}`,partners(S,n).length>=g.trades]); if(g.gold)l.push([`금 ${S.nations[n].gold}/${g.gold}`,S.nations[n].gold>=g.gold]); return{list:l,done:l.every(x=>x[1])} }
const score=(S,n)=>Math.round(own(S,n).length*20+sum(own(S,n).map(i=>S.cities[i].pop))/8+culture(S,n)*6+army(S,n)/1500+partners(S,n).length*25);

return{isPort,ships,shipNeed,shipCost,shipMax,shipyard,LOAD,YARD,fit,groups,polOf,polPlan,polRun,polAll,moveSq,FORMS,GROUND,GW,GH,WX,CW,RH,UM,dist,ut,cost,land,castleR,cellAt,turnE,cellName,zone,reach,openField:(S,B)=>B.f??=makeField(S,B),aims,hitMul,rangeOf,live,on,look,at,arrange,aiMove,camps,due,mi,troopCap,tr,tLv,tv,capOf,cityPow,wallMul,josa,setWho,active,free,isKing,die,rise,best,take,stat,offName,offInfo,tour,search,study,insight,duelP,duel,customs,eff,WK,sowP,migrate,month,GRAIN,maxAide,count,N,NI,CI,U,SEASON,LAST,TAC,SA,SD,ACT,adj,clamp,sum,rnd,key,year,season,dateText,pact,rel,own,total,army,alive,has,newGame,M,culture,cultureLv,admin,crisis,grainRate,marketMax,market,capital,opened,prod,using,partners,capacity,sellPrice,buyPrice,offers,sell,buy,autoSell,cityIncome,budget,workCost,workGain,work,unitCost,recruitMax,recruitMonth,armyCap,cityCap,levyRate,sizeOf,upkeep,upUnit,refugees,recruit,reformCost,reformList,repeal,slots,nextSlot,devSum,STACK,rl,reform,avail,move,aidFor,makeBattle,setPhase,wantField,canSp,step,autoStep,autoBattle,aiSp,winProb,startAttack,applyBattle,might,atWar,enemies,truce,can,chance,doAct,agree,declare,aiHome,endTurn,effect,goal,score,sidePow};
})();
if (typeof module!=='undefined') module.exports=G;
