/* ================= 关卡与规则 ================= */
let S=null,mode='home';
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// 走到第 L 关时，正常玩家每项升级大约能到的级数；敌人强度以它为基准
const expUp=L=>Math.log(1+(40*(L-1)+5*(L-1)*(L-1))/225)/Math.log(1.4);
function newGame(L){
  const r=rng(L*7919+13),k=expUp(L),big=L%10===0;
  const segs=['gate','mob','gate'];
  const pool=['mob','chest'];if(L>=4)pool.push('rush');if(L>=8)pool.push('brute');if(L>=12)pool.push('roller','roller');if(L>=30)pool.push('mix');
  const n=3+Math.min(4,Math.floor(L/6));
  for(let i=0;i<n;i++){segs.push(pool[Math.floor(r()*pool.length)]);if(i%3!==2)segs.push('gate')}
  segs.push('chest','mob');
  S={L,r,segs,big,i:0,next:14,dist:0,len:segs.length*GAP+70,want:6+2*k,
    ep:(1+.12*k)*(1+.08*k),hard:.68+.1*Math.min(1,(L-1)/10)+.1*L/(L+260)+(big?.06:0),
    n:6+save.up[0]*2,px:0,tx:0,vx:0,pow:1+save.up[1]*.12,rate:1+save.up[2]*.08,
    cd:0,shots:[],foes:[],gates:[],chests:[],rolls:[],drops:[],fx:[],txt:[],boss:null,t:0,intro:1.7,shake:0,kills:0,over:0,won:false};
  S.base=S.pow*S.rate;
}
// 血量以预期人数为基准；队伍明显超出预期时敌人也跟着变硬，避免一枪一个
const HP=()=>{const E=S.want,n=Math.max(E,S.n);return Math.pow(E,.35)*Math.pow(n,.65)*4*S.ep*S.hard};
// 每次齐射的弹道数。门从出现那一刻起就能打，每命中一颗子弹数字 +1
const RCAP=1.25,streams=n=>clamp(Math.ceil(n/5),1,6);
// 按前一段路况估计一扇门大约会吃到多少秒的火力（由自动试玩统计得出）
const FIRE={first:6,gate:2.5,other:2.5};
function gate(z){
  const E=S.want,r=S.r,hits=streams(E)*4*Math.min(RCAP,1+.08*expUp(S.L))*FIRE[S.i<2?'first':S.segs[S.i-2]==='gate'?'gate':'other'],off=Math.round(hits*Math.min(.8,.5+S.L*.02)),add=Math.round(E*.45)+3-off;
  const good=r()<.2?{op:'×',v:2}:{op:'+',v:add},q=r();
  const bad=q<.42?{op:'+',v:-Math.round(E*.35)-2-off}:q<.68?{op:'÷',v:2}:{op:'+',v:Math.round((E*.45+3)*.3)-off};
  S.gates.push({z,s:(r()<.5?[good,bad]:[bad,good]).map(p=>({...p,got:0,hit:0}))});S.want=E*1.45+3;
}
const bullet=()=>S.n*S.pow*Math.max(1,S.rate/RCAP)/streams(S.n);
// 血量下限随出场时的火力走；另外单发伤害最多打掉四成血，所以任何敌人至少要挨 3 枪
const foe=(x,z,hp,k=0)=>(hp=Math.max(hp,bullet()*2.6))&&S.foes.push({x:clamp(x,-4.3,4.3),z,hp,max:hp,k,r:[.55,.5,1.15][k],hit:0,w:R(0,6)});
function spawn(kind){
  const z=FAR,h=HP(),r=S.r,rr=(a,b)=>a+r()*(b-a),c=rr(-2,2);
  if(kind==='gate')return gate(z);
  if(kind==='chest'){const x=r()<.5?-2.6:2.6;S.chests.push({x,z,hp:h*1.05,max:h*1.05,hit:0,kind:r()<.5?'快':'强'});for(let i=0;i<3;i++)foe(-x+rr(-1.3,1.3),z+i*2.4,h*.17);return}
  if(kind==='roller'){const x=r()<.5?-2.5:2.5;S.rolls.push({x,z:z-2},{x:-x,z:z+11});for(let i=0;i<3;i++)foe(-x+rr(-1,1),z+i*2,h*.16);return}
  if(kind==='rush'){for(let i=0;i<8;i++)foe(c+rr(-2.5,2.5),z+i*1.7,h*.16,1);return}
  if(kind==='brute'){foe(-2.2,z,h*.75,2);foe(2.2,z+7,h*.75,2);return}
  if(kind==='mix'){foe(c,z+4,h*.6,2);for(let i=0;i<5;i++)foe(c+rr(-3,3),z+i*1.6,h*.15,i%2);return}
  const K=Math.min(14,7+Math.floor(S.L/8));for(let i=0;i<K;i++)foe(c+rr(-2.6,2.6),z+i*13/K,h*1.5/K);
}
function boss(){const hp=HP()*(S.big?9:6.5);S.boss={x:0,z:FAR,hp,max:hp,hit:0,cd:2.2,add:5,t:0,s:S.big?1.25:.9};snd(90,.8,'sawtooth',.1,45)}
function say(s,x,z,c,b=1){S.txt.push({s,x,z,c,t:0,b})}
function burst(x,z,c,n=8,y=.6){for(let i=0;i<n&&S.fx.length<170;i++)S.fx.push({x,z,y:y+R(-.3,.5),vx:R(-5,5),vy:R(2,8),vz:R(-4,4),c,t:0,l:R(.35,.7)})}
const INK=[.86,.2,.18],IRON=[.2,.22,.28],GOLD=[1,.86,.3],CREAM=[1,.95,.85],RED=[1,.45,.35];
function lose(k,x,own){
  k=Math.min(S.n,Math.max(1,Math.round(k)));S.n-=k;S.shake=.3;const m=!own&&S.txt.find(t=>t.k&&t.t<.35);if(m){m.k+=k;m.s='−'+m.k}else{say('−'+k,x,0,[1,.72,.64]);S.txt[S.txt.length-1].k=own?0:k}burst(x,.5,CREAM,6);snd(180,.15,'square',.05,70);
  if(S.n<=0&&!S.over){S.over=1.2;S.won=false;ending(false)}
}
const spread=()=>Math.min(2.2,.31*Math.sqrt(Math.min(S.n,50)));
const keys={l:false,r:false};
function step(dt){
  if(S.intro>0){S.intro-=dt;return}
  S.t+=dt;S.shake=Math.max(0,S.shake-dt);
  if(S.over){S.over-=dt;fxStep(dt*.6);if(S.over<=0)finish();return}
  const mv=S.boss?0:SPEED*dt;S.dist+=mv;
  if(keys.l)S.tx-=12*dt;if(keys.r)S.tx+=12*dt;
  const lim=LANE-.4-spread()*.5;S.tx=clamp(S.tx,-lim,lim);
  const ox=S.px;S.px+=(S.tx-S.px)*Math.min(1,dt*13);S.vx+=((S.px-ox)/dt-S.vx)*Math.min(1,dt*10);
  if(S.i<S.segs.length){S.next-=mv;if(S.next<=0){spawn(S.segs[S.i++]);S.next+=GAP}}
  else if(!S.boss&&!S.foes.length&&!S.gates.length&&!S.chests.length&&!S.rolls.length)boss();
  // 开火：弹道数量有上限，总伤害按人数折算
  // 小人轮流开火：每颗子弹从开火者自己的枪口出发，所以前后左右错开
  const rate=Math.min(S.rate,RCAP),over=Math.max(1,S.rate/RCAP);
  S.cd-=dt;S.fs=(S.fs||0)-dt;
  while(S.cd<=0){
    const k=streams(S.n),d=S.n*S.pow*over/k,m=S.vis?.length?Math.min(S.vis.length,S.n):Math.min(S.n,CROWD);
    S.fi=((S.fi||0)+Math.max(1,Math.round(m*.382)))%m;if(S.fi===S.f0)S.fi=(S.fi+1)%m;S.f0=S.fi;                // 跳着选，避免总是相邻的人开火
    const v=S.vis?.[S.fi],q=v||{x:DOTS[S.fi][0]*.3,z:DOTS[S.fi][1]*.3};if(v)v.fire=.07;
    const z=q.z+.95;S.shots.push({x:S.px+q.x+.09,z,d,z0:Math.min(0,z)});
    S.cd+=.25/rate/k;if(S.fs<=0){S.fs=.085;snd(R(600,720),.04,'triangle',.016,400)}
  }
  const B=S.boss;
  for(const s of S.shots){
    const z0=s.z0??s.z-mv-.02;s.z0=undefined;s.z+=70*dt; // 目标也在靠近，扫掠范围要把它算进去
    if(s.z>FAR+3){s.dead=1;continue}
    let best=null,bz=1e9,ty;
    for(const f of S.foes)if(f.hp>0&&f.z<bz&&f.z>=z0-1&&f.z<=s.z+.6&&Math.abs(f.x-s.x)<f.r+.12){best=f;bz=f.z;ty=0}
    for(const c of S.chests)if(c.z<bz&&c.z>=z0-1&&c.z<=s.z+.6&&Math.abs(c.x-s.x)<1.3){best=c;bz=c.z;ty=1}
    for(const q of S.gates)if(!q.dead&&q.z<bz&&q.z>=z0&&q.z<=s.z){const h=q.s[s.x<0?0:1];if(h.op==='+'){best=h;bz=q.z;ty=2}}
    if(B&&B.z<bz&&B.z<=s.z+1&&Math.abs(B.x-s.x)<2.9*B.s){best=B;bz=B.z;ty=3}
    if(!best)continue;
    s.dead=1;best.hit=.09;
    HIT[ty===0?(best.k===2?'brute':'foe'):['','chest','gate','boss'][ty]].n++;
    if(S.fx.length<120)S.fx.push({x:s.x,z:bz-(ty===3?2.4*B.s:.5),y:1,vx:R(-2,2),vy:R(1,4),vz:-2,c:GOLD,t:0,l:.2});
    if(ty===2){best.v++;best.got++;HIT.gate.v=best.v;continue}
    best.hp-=ty===0?Math.min(s.d,best.max*.4):s.d;if(ty===0)best.z+=best.k===2?.03:.12; // 中弹微微后退
    if(best.hp<=0){
      if(ty===0){S.kills++;burst(best.x,best.z,INK,best.k===2?18:7);snd(R(240,320),.09,'sine',.05,90)}
      if(ty===1){best.dead=1;burst(best.x,best.z,GOLD,18);snd(520,.25,'triangle',.1,1100);
        if(best.kind==='快'){S.rate*=1.2;say('射速+20%',S.px,5,GOLD,.8)}else{S.pow*=1.2;say('威力+20%',S.px,5,GOLD,.8)}}
      if(ty===3){burst(B.x,B.z,INK,70,3);burst(B.x,B.z,GOLD,40,3);S.boss=null;S.foes=[];S.drops=[];S.over=1.8;S.won=true;S.shake=.5;ending(true);return}
    }
  }
  S.shots=S.shots.filter(s=>!s.dead);hitSounds(dt);
  const w=spread()+.35;
  for(const f of S.foes){
    f.z-=mv+[4,10,2.4][f.k]*dt;f.hit-=dt;if(f.z<28)f.x+=clamp(S.px-f.x,-1,1)*dt*1.6;
    if(f.hp>0&&f.z<=.8&&f.z>-1.5&&Math.abs(f.x-S.px)<w+f.r*.5){lose(f.hp/(5*S.base),f.x);burst(f.x,1,INK,7);f.hp=0;if(S.over)return}
  }
  S.foes=S.foes.filter(f=>f.hp>0&&f.z>-8);
  for(const c of S.chests){c.z-=mv;c.hit-=dt;if(!c.dead&&c.z<.8&&Math.abs(c.x-S.px)<w+.8){c.dead=1;burst(c.x,1,[.7,.42,.23],12);lose(S.n*.15,c.x);if(S.over)return}}
  S.chests=S.chests.filter(c=>!c.dead&&c.z>-8);
  for(const c of S.rolls){c.z-=mv+3*dt;if(!c.dead&&c.z<.9&&c.z>-.6&&Math.abs(c.x-S.px)<w*.7+1.7){c.dead=1;lose(S.n*.22+1,c.x);if(S.over)return}}
  S.rolls=S.rolls.filter(c=>c.z>-8);
  for(const q of S.gates){
    q.z-=mv;q.s[0].hit-=dt;q.s[1].hit-=dt;
    if(q.z<=0&&!q.dead){q.dead=1;const h=q.s[S.px<0?0:1],o=S.n,v=h.op==='×'?o*h.v:h.op==='÷'?Math.ceil(o/h.v):o+h.v,d=Math.min(9999,v)-o;
      if(d<0)lose(-d,S.px,true);else{S.n=o+d;say('+'+d,S.px,0,[1,1,1],1.2);burst(S.px,1,GOLD,14);snd(440,.2,'triangle',.1,880)}
      if(S.over)return}
  }
  S.gates=S.gates.filter(q=>q.z>-8);
  if(B){
    B.t+=dt;B.hit-=dt;if(B.z>36)B.z-=30*dt;else if(B.t>20)B.z-=2.8*dt;B.x=Math.sin(B.t*.7)*2;
    if(B.z<=36){B.cd-=dt;B.add-=dt;
      if(B.cd<=0){B.cd=2.1-1.1*S.L/(S.L+60);S.drops.push({x:S.px,t:0});if(S.L>5)S.drops.push({x:clamp(S.px+(Math.random()<.5?-3.1:3.1),-4.2,4.2),t:-.25})}
      if(B.add<=0){B.add=5;for(let i=0;i<3;i++)foe(B.x+R(-3,3),B.z-2+R(0,3),HP()*.12,S.L>20?i%2:0)}}
    if(B.z<3){lose(S.n,S.px);return}
  }
  for(const d of S.drops){d.t+=dt;if(d.t>=1.15){d.dead=1;burst(d.x,0,IRON,14,.2);snd(120,.15,'sine',.09,50);if(Math.abs(d.x-S.px)<1.25+spread()*.4){lose(S.n*.11+1,d.x);if(S.over)return}}}
  S.drops=S.drops.filter(d=>!d.dead);fxStep(dt);
}
function fxStep(dt){
  for(const p of S.fx){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=18*dt;if(p.y<.12&&Math.abs(p.x)<5.5){p.y=.12;p.vy*=-.4}}
  S.fx=S.fx.filter(p=>p.t<p.l);for(const t of S.txt)t.t+=dt;S.txt=S.txt.filter(t=>t.t<1.1);
}
function finish(){
  const L=S.L,first=S.won&&L===save.max;let o,st=0;
  if(S.won){st=S.n>=S.want*.85?3:S.n>=S.want*.4?2:1;o=Math.round((30+10*L)*(first?1:.35));setStar(L,st);if(first&&save.max<LEVELS)save.max++}
  else o=Math.round((30+10*L)*.2*clamp(S.dist/S.len,.15,1));
  save.oil+=o;store();if(ac&&!save.mute)for(let i=0;i<st;i++)setTimeout(()=>snd([660,830,990][i],.4,'triangle',.12),250+i*260);
  panel(S.won?'第 '+L+' 关通过':'挑战失败',S.won?`剩余 ${S.n} 人，击散 ${S.kills} 个敌人，获得 ${o} 金币。`:`走完 ${Math.round(clamp(S.dist/S.len,0,1)*100)}%，获得 ${o} 金币。升级队伍再来。`,
    S.won&&L<LEVELS?['第 '+(L+1)+' 关',()=>play(L+1)]:['再来一次',()=>play(L)],st,true);
}

