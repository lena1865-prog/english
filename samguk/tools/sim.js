// 균형 점검: 아무도 조작하지 않는 40년을 여러 번 돌려 나라별 성 수와 살림을 본다.  node tools/sim.js [횟수] [시작번호]
const G=require('../engine.js'),R=+process.argv[2]||10,OFF=+process.argv[3]||0,tot={},dead={},goal={};
for(let r=0;r<R;r++){ const me=G.NI[(r+OFF)%8],S=G.newGame(me,'normal',(r+OFF)*7919+1); S.autoMe=true;
  const drive=g=>{let x=g.next();while(!x.done){const y=x.value;let a;if(y.type==='battle')G.autoBattle(S,y.B);if(y.type==='ask')a=y.kind!=='demand';if(y.type==='event')a=0;x=g.next(a)}};
  while(!S.over){ if(r===0&&S.turn%40===0){console.log(G.dateText(S));for(const n of G.alive(S)){const b=G.budget(S,n,0).net,b2=G.budget(S,n,2).net,a=S.nations[n];console.log(' ',G.N[n].name.padEnd(4),'성',G.own(S,n).length,'병',G.army(S,n),'금',a.gold,b.gold,'량',a.grain,b.grain,b2.grain,'철',a.iron,b.iron,'문화',G.culture(S,n).toFixed(0),'명령',G.maxCmd(S,n),'교역',G.partners(S,n).length,'전쟁',G.enemies(S,n).length)}}
    drive(G.endTurn(S));
    for(const c of Object.values(S.cities)){if(Object.values(c.t).some(v=>!(v>=0)||!Number.isInteger(v))||!(c.pop>0)||!(c.order>=0))throw Error('상태 이상 '+JSON.stringify(c))} for(const a of Object.values(S.nations))if(!(a.gold>=0)||!(a.grain>=0)||!(a.iron>=0))throw Error('자원 이상'+JSON.stringify(a)) }
  for(const n of G.NI){(tot[n]=tot[n]||[]).push(G.own(S,n).length);if(!S.nations[n].alive)dead[n]=(dead[n]||0)+1;if(G.goal(S,n).done)goal[n]=(goal[n]||0)+1} }
console.log('480년 성 수 (시작 → 매회)');for(const n of G.NI)console.log(G.N[n].name.padEnd(4),Object.values(DATA.cities).filter(c=>c.o===n).length,'→',tot[n].join(' '),'| 멸망',dead[n]||0,'목표',goal[n]||0);
