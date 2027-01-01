/* ================= 关卡生成与规则（不含任何绘制） ================= */
let S=null,mode='home';
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// 走到第 L 关时，正常玩家每项升级大约能到的级数；敌人强度以它为基准
const expUp=L=>Math.log(1+(40*(L-1)+5*(L-1)*(L-1))/225)/Math.log(1.4);
// 横向分区仅用于布置敌群和机关。
const lanesOf=L=>L<8?2:L<25?3:L<60?4:5;
const laneX=i=>(i-(S.N-1)/2)*S.lw,laneAt=x=>clamp(Math.round(x/S.lw+(S.N-1)/2),0,S.N-1);
function script(L,r,K,type){
  if(L===1)return['row','row','pods','row','rest','row'];
  const out=['row','row','pods'],n=2+Math.min(4,Math.floor(L/12));
  for(let i=0;i<n;i++){out.push(L>=3&&i%2===0?'fork':'row');if(type==='怪潮')out.push('horde');if(type==='补给'&&i%2)out.push('pods');if(i===0)out.push('perk')}
  out.push('rest','row');if(L>=20)out.push('perk');out.push(L>=6?'fork':'row','pods',type==='怪潮'?'horde':'row');
  return out;
}
const LEN={perk:0,rest:20,row:29,horde:30,pods:27,fork:68};
function newGame(L){
  const [tv,th]=tuneOf(L),r=rng(L*7919+13+tv*104729),k=expUp(L),big=L%10===0,type=typeOf(L),K=knobs(L),segs=script(L,r,K,type),N=lanesOf(L),lw=[0,0,6.4,4.3,3.3,2.7][N];
  const help=save.fail[0]===L?Math.min(.24,save.fail[1]*.06):0;                                  // 连续失败时的战术支援：每次敌人血量 -6%，最多 -24%
  S={L,r,K,segs,big,type,help,N,lw,hw:N*lw/2,keys:new Set(),wounded:0,healAt:0,kits:[],specialists:[],kitIndex:0,pending:[],hitsTaken:0,total:0,groups:[],i:0,next:0,dist:0,len:segs.reduce((a,s)=>a+LEN[s],0)+ENTRY-21,want:6+2*k,sp:K.speed,
    ep:(1+.12*k)*(1+.08*k),hard:K.hp*th*(1-help),
    n:6+save.up[0]*2,px:0,tx:0,vx:0,pow:1+save.up[1]*.12,rate:1+save.up[2]*.08,
    w:save.eq,wl:1,crit:0,burst:0,armor:1,punch:0,teamIndex:(L-1)%4,gold:0,perks:[],
    cd:0,shots:[],arrivals:[],vehicles:[],foes:[],gates:[],chests:[],rolls:[],coins:[],drops:[],fx:[],txt:[],boss:null,final:0,t:0,intro:INTRO,shake:0,kills:0,over:0,won:false};
  S.base=S.pow*S.rate;
  crowd(0);
}
const CROWD=80,DOTS=Array.from({length:CROWD},(_,i)=>{const r=Math.sqrt(i+.3),a=i*2.4;return[Math.cos(a)*r,Math.sin(a)*r*1.12]});
// 画面上的小人各自有位置。人数变多时，由现有的小人一分为二，再慢慢挤向外圈
function crowd(dt){
  const V=S.vis||(S.vis=[]),want=Math.min(S.n,CROWD);
  if(!V.length&&want)for(let i=0;i<want;i++)V.push({x:DOTS[i][0]*.48,z:DOTS[i][1]*.48,age:9,pop:0});
  if(V.length>want){V.length=want}
  S.split=(S.split||0)-dt;
  if(V.length<want&&S.split<=0){
    S.split=.2;const m=V.length,k=Math.min(want-m,Math.max(1,Math.ceil(m*.6)));   // 一轮一轮地分裂
    for(let i=0;i<k;i++){const p=V[(m-1-i+m)%m],a=Math.atan2(p.z,p.x)+R(-.7,.7);p.pop=1;p.a=a;V.push({x:p.x,z:p.z,age:0,pop:1,a,dx:Math.cos(a),dz:Math.sin(a)})}
  }
  if(S.n>(S.ln??S.n)&&V.length>=CROWD)for(const v of V)v.pop=Math.max(v.pop,.8);     // 已满员时整队鼓动一下
  S.ln=S.n;
  const gap=Math.min(.73,2.7/Math.sqrt(Math.max(1,V.length))),R0=gap*Math.sqrt(V.length)+.01,kx=Math.min(1,2.5/R0);
  V.forEach((v,i)=>{
    v.age+=dt;v.fire=Math.max(0,(v.fire||0)-dt);v.pop=Math.max(0,v.pop-dt*1.9);
    if(v.age<.34){const f=dt*1.9;v.x+=v.dx*f;v.z+=v.dz*f}                             // 先从母体里挤出来
    else{const f=1-Math.exp(-dt*(v.age<1.5?3.2:8));v.x+=(DOTS[i][0]*gap*kx-v.x)*f;v.z+=(DOTS[i][1]*gap-v.z)*f}
    v.x=clamp(v.x,.34-S.hw-S.px,S.hw-.34-S.px);
  });
  S.nv=S.nv===undefined?S.n:S.nv+(S.n-S.nv)*(1-Math.exp(-dt*11));if(Math.abs(S.nv-S.n)<.6)S.nv=S.n;
}
// A slot keeps its own equipment when the squad changes its standard weapon.
const reinforcements=['flame','rocket','grenade','mg','rail','frost','arc','shotgun'];
const crews={rocket:4,flame:5,arc:6,mg:7,rail:2,grenade:3};
const teams=['rocket','arc','flame','mg'];
const teamNames={rocket:'重炮兵',flame:'喷火兵',arc:'电弧兵',mg:'机枪兵'};
const regularRoles=[0,0,1,3,2,0,0,0];
const roleOf=i=>S?.specialists[i]??(i<4?i:(crews[S?.kits[i]]??regularRoles[(i-4)%regularRoles.length]));
function joinTeam(w){
  const first=Math.min(S.n,CROWD-3);
  S.n=Math.min(9999,S.n+3);
  for(let i=first;i<first+3;i++){
    S.kits[i]=w;S.specialists[i]=crews[w];
    if(S.vis[i]){S.vis[i].pop=1;S.vis[i].ready=S.t}
  }
}
const weaponOf=i=>S.kits[i]||S.w;
function equipRecruits(start,count){
  const end=Math.min(S.n,CROWD);
  for(let j=0;j<Math.min(count,end);j++){
    const slot=(start+j)%end;
    if(S.specialists[slot]!=null){S.kitIndex++;continue}
    S.kits[slot]=reinforcements[S.kitIndex++%reinforcements.length];
    const v=S.vis[slot];
    if(v){v.pop=1;v.ready=S.t}
  }
}
const steer=x=>S.tx=clamp(x,.48-S.hw,S.hw-.48);
const core=.42;
const crateRadius=()=>Math.min(1.08,S.lw*.36);
const dangerWidth=d=>d.width??Math.min(4.6,S.lw)*(d.beam?.45:.44);
/* ---------- 数值 ---------- */
// 血量以预期人数为基准；队伍明显超出预期时敌人也跟着变硬，避免一枪一个
const HP=()=>{const E=S.want,n=Math.max(E,S.n);return Math.pow(E,.35)*Math.pow(n,.65)*4*S.ep*S.hard};
const RCAP=1.25,streams=n=>clamp(Math.ceil(n/5),1,6);
const weaponPower=w=>WP[w].dps*(1+.25*(S.wl-1))*(1+.06*wlvOf(w));
const dpsMul=()=>S.vis.reduce((sum,v,i)=>sum+weaponPower(weaponOf(i)),0)/Math.max(1,S.vis.length);
const spread=()=>Math.min(2.5,.31*Math.sqrt(Math.min(S.n,80)));
// 一群怪的威胁值：大约需要多少人才能在它们冲到面前之前清掉
const threat=gr=>{let h=0;for(const f of gr.a)if(f.hp>0)h+=f.hp;return Math.ceil(h/(S.pow*S.rate*dpsMul()*4*2.4))};

/* ---------- 出怪 ---------- */
// 一扇门占一条道；op：+ × ÷，rate / pow 为增益门
const door=(z,i,op,v,o)=>S.gates.push({z,x:laneX(i),w:Math.min(1.68,S.lw*.42),op,v,...o});
// 种类：0 独眼怪 1 冲刺兽 2 岩甲怪 3 自爆怪 4 炮手怪 5 飞翼怪 6 盾卫
const foe=(x,z,hp,k=0,gr)=>{const f={ox:x,oz:z,x:clamp(x,-S.hw+.4,S.hw-.4),z,hp,max:hp,k,r:[.55,.5,1.15,.6,.7,.58,.75][k],hit:0,w:R(0,6),slow:0,cd:1.2,ammo:3};S.foes.push(f);S.total++;if(gr)gr.a.push(f);return f};
// 一条道上的一群怪
function pack(i,z,share,hard){
  const r=S.r,L=S.L,q=S.K.dense,h=HP()*share,x=laneX(i),j=Math.min(4.6,S.lw)*.23,T=[0,0,...(L>=2?[1]:[]),...(L>=4?[3]:[]),...(L>=8?[2]:[]),...(L>=11?[4]:[])],k=hard?2:T[Math.floor(r()*T.length)],gr={x,a:[]};S.groups.push(gr);
  if(k===2){
    foe(x,z+3,h*.66,2,gr);
    for(let row=0;row<4;row++)for(const side of [-1,1])
      foe(x+side*j,z+row*2.1,h*.34/8,row===2?1:0,gr);
    return;
  }
  // Stagger dense ranks without adding health or changing approach speed.
  const columns=S.lw>=4?3:2;
  const n=Math.round((k===4?9:14)*q);
  const lineup=S.i===1?[0,1,5,0,0,1,0,5,0,0,1,3,0,5,1]:[
    [6,0,1,0,5],[1,5,0,3,1],[5,0,3,1,0],[0,3,1,3,5],[6,4,0]
  ][k===0?(S.i+S.groups.length)%3:k];
  for(let m=0;m<n;m++){
    const type=lineup[m%lineup.length];
    const row=Math.floor(m/columns),col=m%columns;
    const spacing=columns===3?1.32:1.23;
    const offset=(col-(columns-1)/2)*spacing+(row%2?1:-1)*.15;
    foe(x+offset+(r()-.5)*.13,z+row*(columns===3?2.14:1.74)+col*.38,h/n,type,gr);
  }
}
const trail=(i,z,n=6)=>{for(let k=0;k<n;k++)S.coins.push({x:laneX(i),z:z+k*1.7})};
const weapons=()=>Object.keys(WP).filter(k=>k!=='pistol'&&WP[k].lv<=S.L);
// Supply counters use integer direct-hit points, independent of monster HP.
function pod(i,z,kind){
  if(!kind){
    const options=weapons().filter(w=>w!==S.w);
    kind=options[Math.floor(S.r()*options.length)]||'mg';
  }
  const team=kind==='team'?teams[S.teamIndex++%teams.length]:null;
  const count=kind==='men'?Math.max(5,Math.min(40,Math.round(reinforcement()*.7))):0;
  S.chests.push({x:laneX(i),z,kind,team,count,hit:0});
}
function deployPod(c){
  const cost=S.n<10?8:S.n<20?15:S.n<35?25:S.n<60?50:100;
  c.hp=c.max=cost;
}
// Keep later waves and rewards on the same, gradually flattening curve.
const reinforcement=()=>3+.45*Math.min(80,S.want)+.055*Math.max(0,S.want-80);
const values=()=>({
  good:m=>Math.round(reinforcement()*m),
  bad:m=>-Math.min(Math.round(S.want*.6),Math.round(reinforcement()*m),48)
});
const grow=m=>S.want+=reinforcement()*m;
const shuffle=n=>{const a=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.floor(S.r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
// Convert wave spacing to spawn times. Gates travel the remaining distance at enemy speed.
function spawn(kind){
  const props=['gates','chests','coins','rolls'];
  const starts=props.map(key=>S[key].length);
  buildWave(kind);
  props.forEach((key,i)=>{
    const depth={chests:17,coins:1.6,rolls:2.5}[key];
    const duration={gates:3.1,chests:4.8,coins:.72,rolls:1.4}[key];
    for(const item of S[key].splice(starts[i])){
      item.until=S.t+item.z/S.sp;
      item.duration=duration;
      item.z=key==='gates'?S.sp*duration:depth;
      S.pending.push({key,item,at:item.until-duration});
    }
  });
}
function buildWave(kind){
  const z=S.i===1?ENTRY:FAR,r=S.r,N=S.N,K=S.K,V=values(),o=shuffle(N);
  if(kind==='perk'){grantPerk();return}
  if(kind==='rest'){
    if(S.L===1)pack(.5,z+14,.28);
    const side=o[0]%2?1:-1;
    for(let j=0;j<=10;j++)S.coins.push({x:side*S.hw*.58*Math.sin(j*Math.PI/10),z:z+j*1.8});
    pod(side>0?0:N-1,z+9,'men');
    door(z+9,(N-1)/2+side*N*.29,r()<.5?'rate':'pow',20);
    S.ep*=1.12;return
  }
  if(kind==='pods'){pod(o[0],z);if(N>2)pod(o[1],z+4,'men');pack(o[N-1],z,.5);if(N>4)pack(o[2],z+5,.4);if(N>3)trail(o[N-2],z);grow(.25);return}
  if(kind==='horde'){for(let i=0;i<N;i++)if(i!==o[0])pack(i,z+(i%2)*8,.42);door(z+6,o[0],'+',V.good(1));grow(.9);return}
  if(kind==='row'){ // 一排：一扇门，若干道怪，其余是金币、滚刺或空道
    // Teach aiming first, then lead the player across the road to a reward.
    if(S.L===1&&S.i===1){
      pack(.5,z,.36);
      // Two flanks stay outside the pickup lanes, then close in at melee range.
      const flankHP=HP()*.09/12;
      for(const side of [-1,1])for(let row=0;row<6;row++){
        foe(side*(3.67+(row%2)*1.17),z+row*1.82+side*.42,flankHP,[0,1,5,0,3,1][row]);
      }
      door(z+12,.15,'+',3);
      pod(.85,z+20,'bike');
      for(let j=1;j<6;j++)S.coins.push({x:laneX(.15)*j/6,z:z+j*2});
      grow(.95);return
    }
    const g=o[0],u=r(),m=clamp(Math.round((N-1)*(.5+.03*K.D)),1,N-1);
    if(S.i===1)pod(o[1],z+21,['bike','armor','skiff'][(S.L-1)%3]);
    if(S.i===2)pod(g,z+14,'team');
    if(S.L===1&&S.i===4)pod(g,z+12,'armor');
    if(S.i===S.segs.length)pod(g,z+13,S.L===1?'skiff':['armor','skiff','bike'][(S.L-1)%3]);
    if(S.i===1&&S.L<=10)door(z+5,g,'+',3),grow(.95);
    else if(u<K.risk*.55&&S.L>2)door(z+4,g,'+',V.bad(1.1)),grow(.3);                                   // 负数门需要绕开
    else if(u>.86&&S.L>3){door(z+6,Math.min(g,N-2)+.5,'+',V.good(1.2));grow(.9)}
    else{const guard=r()<.12+.03*K.D;door(z+(guard?10:[0,5,11][Math.floor(r()*3)]),N===2&&!guard?g+(g?-1:1)*(.18+.16*Math.sin(S.i*2)):g,...(r()<.17?['×',2]:['+',V.good(guard?1.4:1.05)]));if(guard)pack(g,z-2,.45,S.L>=8&&r()<.4);grow(.95)}
    for(let i=1;i<N;i++){if(i<=m)pack(o[i],z+(i%3)*4,.62-.05*N,S.L>=8&&r()<K.mix*.25);else if(S.L>=14&&r()<.4)S.rolls.push({x:laneX(o[i]),z:z+4});else if(r()<.7)trail(o[i],z)}
    return;
  }
  // 连续组合段，允许随时横移。
  const R3=[
    (i,q)=>{pack(i,z+4+q,.4);door(z+20+q,i,'×',2);pack(i,z+30+q,.4)},                              // 高风险高回报
    (i,q)=>{trail(i,z+2,5);door(z+17+q,i,'+',V.good(.7));trail(i,z+28,5)},                         // 安全但收益小
    (i,q)=>{pack(i,z+3+q,.5,S.L>=8);door(z+28+q,i,'+',V.good(1.7))},                               // 硬仗换大门
    (i,q)=>{pod(i,z+6+q,r()<.4?'men':'team');pack(i,z+24+q,.45);trail(i,z+33,3)},                   // 抢装备
    (i,q)=>{door(z+8+q,i,'+',V.good(.9));door(z+24+q,i,r()<.5?'÷':'+',0);const d=S.gates[S.gates.length-1];d.v=d.op==='÷'?2:V.bad(1);trail(i,z+12,4)}]; // 先甜后苦
  const pick=shuffle(5).slice(0,N);if(N<4&&!pick.some(p=>p===0||p===2))pick[0]=2;
  const g0=S.gates.length;for(let i=0;i<N;i++)R3[pick[i]](i,(i%2)*6);grow(1.15);
  // 相邻两条道的门前后错开至少 9 个单位，不让门挤成一排
  const gs=S.gates.slice(g0),ln=q=>Math.round(q.x/S.lw+(N-1)/2);
  for(let k=0;k<8;k++)for(const a of gs)for(const b of gs)if(a!==b&&Math.abs(ln(a)-ln(b))<=1&&Math.abs(a.z-b.z)<9){const m=ln(a)>ln(b)?a:b;m.z=(m===a?b:a).z+9}
}
const bosses=[
  ['晶冠裂爪',['pounce','pounce','bomb']],
  ['极光飞翼',['beam','bomb','beam']],
  ['铁钳重炮',['bomb','pounce','bomb']],
  ['深潮母巢',['call','beam','call','bomb']]
];
function boss(kind=S.big?(S.L/10-1)%4:(S.L-1)%4){
  const [name,moves]=bosses[kind];
  const hp=Math.max(HP()*(S.big?9:6.5),S.n*S.pow*S.rate*dpsMul()*(S.big?28:19));
  S.boss={name,kind,pattern:S.big?[...moves,'pounce','beam']:moves,turn:0,walk:0,lift:0,
    x:0,z:FAR,hp,max:hp,hit:0,cd:1.9,t:0,phase:0,call:-2,recoil:-2,slow:0,s:S.big?1.08:.92};
  if(S.practice){
    S.practiceKind=kind;
    S.boss.hp=S.boss.max=Math.max(hp,S.n*S.pow*S.rate*dpsMul()*40);
    S.boss.z=18;S.boss.cd=.85;
  }
  snd(90,.8,'sawtooth',.08,45);
}

/* ---------- 特效数据 ---------- */
function say(s,x,z,c,b=1){S.txt.push({s,x,z,c,t:0,b})}
const GOO=[[.5,.24,.78],[.95,.42,.12],[.33,.44,.5],[.9,.2,.2],[.2,.6,.42],[.1,.77,.9],[.85,.55,.12]];
const puff=(k,x,z,y,s,c,l,o)=>{if(S.fx.length<260||o?.tank)S.fx.push({k,x,z,y,s,c,l,t:0,vx:0,vy:k==='smoke'?1.4:0,vz:0,...o})};
function boom(x,z,c,s){puff('flash',x,z,.9*s,1.3*s,[1,.62,.2],.16);puff('ring',x,z,0,1.7*s,c,.4);for(let i=0;i<3;i++)puff('smoke',x+R(-.4,.4)*s,z+R(-.3,.3)*s,R(.4,1)*s,.7*s,[.62,.63,.68],R(.4,.7))}
function burst(x,z,c,n=8,y=.6){for(let i=0;i<n&&S.fx.length<220;i++)S.fx.push({x,z,y:y+R(-.3,.5),vx:R(-5,5),vy:R(2,8),vz:R(-4,4),c,t:0,l:R(.35,.7)})}
const INK=[.86,.2,.18],IRON=[.2,.22,.28],GOLD=[1,.86,.3],CREAM=[1,.95,.85],CYAN=[.3,.85,1];

/* ---------- 伤害 ---------- */
function lose(k,x,own){
  if(!own){S.hitsTaken++;k*=S.armor}
  k=Math.min(S.n,Math.max(1,Math.round(k)));S.n-=k;S.kits.length=Math.min(S.kits.length,S.n);S.specialists.length=Math.min(S.specialists.length,S.n);
  if(!own&&S.n>=2){
    if(!S.wounded)S.healAt=S.t+3;
    S.wounded+=k;
  }
  if(S.n<2)S.wounded=0;
  S.shake=.3;const m=!own&&S.txt.find(t=>t.k&&t.t<.35);if(m){m.k+=k;m.s='−'+m.k}else{say('−'+k,x,0,[1,.72,.64]);S.txt[S.txt.length-1].k=own?0:k}burst(x,.5,CREAM,6);snd(180,.15,'square',.05,70);
  if(S.n<=0&&!S.over){S.over=1.2;S.won=false}
}
function hurt(f,d,cap=1){
  if(f.hp<=0)return;
  if(f.k===6&&!f.broken){
    f.broken=true;cue('break');d*=.45;burst(f.x,f.z,GOLD,6);
  }
  f.hit=.09;f.hp-=Math.min(d,f.max*cap);if(f.hp>0)return;
  S.combo=S.t<(S.comboUntil||0)?S.combo+1:1;
  S.comboUntil=S.t+1.4;
  if(S.combo%5===0){
    S.txt=S.txt.filter(t=>!t.s.endsWith('连击'));
    say(S.combo+'连击',S.px,7,GOLD,.66);
    snd(495,.13,'sine',.045,742);
  }
  S.kills++;burst(f.x,f.z,GOO[f.k],f.k===2?18:8);boom(f.x,f.z,GOO[f.k],f.k===2?1.9:1);if(f.k===2)S.shake=.16;
  if(f.k===3)blast(f.x,f.z,2.15,f.max*.88);else if(S.burst)blast(f.x,f.z,1.6,f.max*.3,1);
}
// One emitter per shell. The renderer expands it into short-lived fire and embers.
const TANK_PLUME_TIME=.92;
function shellImpact(s){
  if(s.w!=='rocket'&&s.w!=='grenade')return;
  if(s.vehicle==='armor'){
    tankBlastSound();
    puff('impact',s.x,s.z,.08,2.6,GOLD,TANK_PLUME_TIME,{tank:true,seed:Math.random()*6.28});
    return;
  }
  const size=s.w==='rocket'?1:.83;
  puff('impact',s.x,s.z,.08,size,GOLD,.72,{seed:Math.random()*6.28});
}
function blast(x,z,rad,d,quiet,tank=false){
  if(!tank){boom(x,z,[1,.5,.18],rad*.8);explosionSound()}if(!quiet){S.shake=Math.max(S.shake,.14);hiss(.28,.077,730,'bandpass')}
  for(const f of S.foes)if(f.hp>0&&Math.hypot(f.x-x,f.z-z)<rad+f.r)hurt(f,d,.75);
  if(S.boss&&Math.hypot(S.boss.x-x,S.boss.z-z)<rad+2.4)S.boss.hp-=d*.4;
}
function grantPerk(){
  const pool=PERKS.map((_,i)=>i).filter(i=>!S.perks.includes(i)&&!(i===9&&S.wl>=3));
  // Preserve the three draws used by the original wave generator.
  const draw=S.r();S.r();S.r();
  if(!pool.length)return;
  const id=pool[Math.floor(draw*pool.length)];
  S.perks.push(id);
  PERKS[id][2]();
  S.notice=PERKS[id].slice(0,2).join(' · ');
  S.perkUntil=S.t+1.65;
  cue('power');
}

/* ---------- 每帧推进 ---------- */
function openChest(c){
  if(c.dead)return;
  c.dead=1;burst(c.x,c.z,GOLD,12);burst(c.x,c.z,[.95,.97,1],12);boom(c.x,c.z,CYAN,1.7);cue('crate');
  if(rigs[c.kind]){
    S.arrivals.push({rig:c.kind,x:c.x,z:c.z,start:S.t,duration:.56,count:0});
    S.notice=rigs[c.kind].name+' 出动';
  }else if(c.kind==='men'||c.kind==='team'){
    const total=c.team?3:c.count,figures=Math.min(6,total);
    for(let i=0;i<figures;i++){
      S.arrivals.push({x:c.x,z:c.z,team:c.team,fan:i-(figures-1)/2,
        count:Math.floor(total/figures)+(i<total%figures?1:0),
        start:S.t+i*.044,duration:.46});
    }
    S.notice=c.team?teamNames[c.team]+' × 3 增援':'增援 +'+total+' 人';
  }else if(c.kind===S.w){
    S.wl=Math.min(3,S.wl+1);if(S.wl===3)S.pow*=1.1;
    S.notice=WP[S.w].n+'升级';
  }else{
    S.w=c.kind;S.notice='换装 · '+WP[S.w].n;
  }
  S.arrivals.sort((a,b)=>a.start+a.duration-b.start-b.duration);
  S.perkUntil=S.t+1.55;
  if(!rigs[c.kind]&&!c.team&&c.kind!=='men')puff('ring',S.px,0,0,2.5,CYAN,.42);
}
// Follow a moving formation even if the player swipes while recruits are airborne.
function arrivalPose(a,ahead=0){
  const u=clamp((S.t-a.start)/a.duration,0,1),arc=4*u*(1-u);
  if(a.rig){
    const dock=parking(a.rig);
    return {x:mix(a.x,dock.x,ease(u)),z:mix(a.z,dock.z,ease(u)),y:1.72*(1-u)+arc*1.38,u};
  }
  const index=(S.n+ahead)%CROWD;
  const gap=Math.min(.73,2.7/Math.sqrt(Math.min(CROWD,S.n+ahead+a.count)));
  const dx=clamp(DOTS[index][0]*gap,.34-S.hw-S.px,S.hw-.34-S.px);
  const dz=DOTS[index][1]*gap;
  return {x:mix(a.x,S.px+dx,u)+a.fan*arc*.66,z:mix(a.z,dz,u),
    y:1.72*(1-u)+arc*2.15,u,index,dx,dz};
}
function landRecruits(){
  while(S.arrivals.length&&S.t>=S.arrivals[0].start+S.arrivals[0].duration-1e-8){
    const a=S.arrivals.shift(),{index,dx,dz}=arrivalPose(a);
    if(a.rig){
      const old=S.vehicles.find(v=>v.kind===a.rig);
      if(old)old.power+=.35;
      else S.vehicles.push({kind:a.rig,ready:S.t,power:1,side:1,flash:0});
      const dock=parking(a.rig);
      puff('ring',dock.x,dock.z,0,1.8,GOLD,.36);
      continue;
    }
    if(a.team){
      S.kits[index]=a.team;S.specialists[index]=crews[a.team];
    }
    S.n=Math.min(9999,S.n+a.count);
    if(index<=S.vis.length)S.vis[index]={x:dx,z:dz,age:1,pop:.76,ready:S.t};
    puff('ring',S.px+dx,dz,0,1.05,CYAN,.24);
    burst(S.px+dx,dz,CYAN,5,.32);
  }
}
// Wing positions and gun hardpoints are shared between simulation and rendering.
const rigs={
  bike:{name:'战斗摩托',w:'mg',period:.105,side:-1,barrel:1.66,height:.98,offset:.41,speed:78},
  armor:{name:'重炮战车',w:'rocket',period:1.12,side:1,barrel:2.18,height:1.31,offset:0,speed:47},
  skiff:{name:'悬浮炮艇',w:'rail',period:.64,side:0,barrel:1.32,height:2.28,offset:.74,speed:108}
};
function parking(kind){
  const side=rigs[kind].side;
  const span=mode==='review'?3.86:Math.min(3.44,1.89+Math.sqrt(Math.min(S.n,CROWD))*.32);
  const x=clamp(S.px+side*span,1.08-S.hw,S.hw-1.08);
  // Pull ahead of the infantry near the guardrails.
  const edge=side?clamp(1-(x-S.px)*side/span,0,1):0;
  return {x,z:side?.28+edge*2.66:3.56};
}
function vehicleFire(){
  for(const v of S.vehicles){
    const r=rigs[v.kind];
    const dock=parking(v.kind),z=dock.z+r.barrel;
    gunSound(r.w,dock.x-S.px,1,v.kind,r.period);
    if(S.t<v.ready)continue;
    const period=r.period/Math.min(S.rate,RCAP);
    v.ready=Math.max(S.t+period*.5,(v.ready??S.t)+period);
    v.flash=S.t+.075;v.side*=-1;
    const d=(4+.28*Math.min(S.n,80))*S.pow*r.period*v.power;
    S.shots.push({x:dock.x+v.side*r.offset,y:r.height,z,start:z,vx:0,speed:r.speed,
      d,w:r.w,max:z+21,vehicle:v.kind});
  }
}
// Local muzzle offsets follow the weapon meshes. Shots never inherit squad velocity.
const barrels={pistol:.89,mg:1.32,shotgun:1.23,rocket:1.21,flame:1.16,rail:1.46,grenade:.96,frost:1.06,arc:1.24};
function muzzle(v,w,role){
  const scale=.98*(v.age<.6?mix(.4,1,v.age/.6):1)*(1+.45*v.pop*Math.sin(v.pop*Math.PI));
  const cannon=role===4&&w==='rocket';
  return {x:S.px+v.x+(cannon?.34:w==='rocket'?.16:.1)*scale,
    z:v.z+(cannon?1.68:barrels[w])*scale,y:cannon?1.53:w==='rocket'?1.31:1.08};

}
// Relative segment against a moving disc. Return first contact in [0,1].
function contact(x,z,dx,dz,r){
  const c=x*x+z*z-r*r;
  if(c<=0)return 0;
  const b=x*dx+z*dz,a=dx*dx+dz*dz,h=b*b-a*c;
  return b>=0||h<0?Infinity:c/(-b+Math.sqrt(h));
}
function shoot(){
  vehicleFire();
  const m=S.vis.length,k=streams(S.n),rate=Math.min(S.rate,RCAP);
  const groups={};
  const combat=S.boss?.z<21||S.foes.some(f=>f.z<20);
  for(let i=0;i<m;i++){
    const v=S.vis[i],w=weaponOf(i),W=WP[w],role=roleOf(i);
    const group=groups[w]??={count:0,x:0};
    group.count++;group.x+=v.x;
    // Stagger individual reloads and preserve total damage as the crowd grows.
    const interval=clamp(m/(4*rate*k*W.bps),.08,w==='flame'?.14:w==='rocket'?1.6:1);
    v.ready??=S.t+interval*((i-2+m)%m)/m;
    if(S.t+1e-8<v.ready)continue;
    v.ready=Math.max(S.t+interval*.5,v.ready+interval);
    let special='';
    if(combat&&S.t>=(v.skillAt||0)){
      if(role===2){special='sniper';v.skillAt=S.t+1.65}
      if(role===3){special='grenade';v.skillAt=S.t+2.35}
    }
    const gun=special==='grenade'?'grenade':special?'rail':w;
    const G=WP[gun],{x,y,z}=muzzle(v,gun,role);
    const speed={rail:110,grenade:36,flame:28,rocket:48}[gun]||70;
    const d=4*S.n/m*S.pow*S.rate*interval*weaponPower(w);
    v.fire=.065;v.fired=gun;
    const pellets=G.pel||1;
    for(let j=0;j<pellets;j++){
      S.shots.push({x,y,z,start:z,vx:0,speed:speed-j*8,d:d*(special==='sniper'?2.2:special?1.15:1)/pellets,
        w:gun,max:G.range?z+G.range:Math.max(21,z+21),special});
    }
    if(special&&!groups[gun])groups[gun]={count:1,x:v.x};
  }
  for(const [gun,group] of Object.entries(groups)){
    gunSound(gun,group.x/group.count,group.count);
  }
}
// Each enemy locks a ground position, winds up, lunges once, then recovers.
const TURN_DISTANCE=5.8;
function advanceFoe(f,dt,mv){
  const tick=dt*(f.slow>0?.45:1);
  f.slow-=dt;f.hit-=dt;
  if(f.attack){
    const a=f.attack;
    a.t+=tick;
    const u=clamp((a.t-a.wait)/.15,0,1);
    const back=clamp((a.t-a.wait-.15)/.32,0,1);
    const reach=u*(1-back);
    f.x=mix(a.from,a.x,reach);
    f.z=mix(a.z,.55+f.r*.5,reach)+Math.sin(Math.min(1,a.t/a.wait)*Math.PI)*.32;
    if(u===1&&!a.struck){a.struck=true;a.impact=true}
    if(back===1){f.attack=null;f.rest=.55}
    return;
  }
  if(f.k===4&&f.z<=17&&f.ammo>0){
    f.cd-=tick;
    if(f.cd<=0){
      f.cd=1.7;f.ammo--;
      S.drops.push({x:S.px,t:0,fx:f.x,fz:f.z});
      snd(240,.16,'triangle',.07,520);
    }
    return;
  }
  // Three front positions. Other monsters queue behind them until a spot opens.
  const slot=f.slot??0;
  const side=[0,-1,1][slot%3];
  const base=clamp(S.px,1.65-S.hw,S.hw-1.65);
  const target=side?base+side*1.18:S.px;
  const stand=2.2+f.r+Math.floor(slot/3)*1.45,dx=target-f.x;
  f.rest=Math.max(0,(f.rest||0)-tick);
  // One shared approach speed. In the stationary boss arena adds still walk in.
  const travel=S.final?S.sp*dt:mv;
  f.z=Math.max(Math.min(stand,f.z),f.z-travel*(f.slow>0?.45:1));
  if(f.z<TURN_DISTANCE&&slot<3){
    const movement=(f.k===5?6:4.6)*tick*ease((TURN_DISTANCE-f.z)/1.1);
    f.x+=clamp(dx,-movement,movement);
  }
  if(f.slot<3&&f.z<=stand&&Math.abs(f.x-S.px)<1.35&&!f.rest&&S.t>=(S.nextAttack||0)){
    S.nextAttack=S.t+.3;
    f.attack={t:0,wait:[.58,.4,.85,.8,.58,.46,.77][f.k],from:f.x,z:f.z,x:S.px,r:[1,.85,1.55,1.85,1,1.18,1.4][f.k]};
  }
}
function step(dt){
  if(dt<=0)return;
  if(S.intro>0){S.intro-=dt;return}
  S.t+=dt;S.shake=Math.max(0,S.shake-dt);
  if(S.over){S.over-=dt;fxStep(dt*.6);if(S.over<=0)finish();return}
  if(S.wounded&&S.n>=2&&S.t>=S.healAt&&S.vis.some((_,i)=>roleOf(i)===1)){
    const healed=Math.min(S.wounded,Math.ceil(S.n*.045),9999-S.n);
    S.n+=healed;S.wounded-=healed;S.healAt=S.t+4;
    if(healed){say('+'+healed,S.px,1,[.3,1,.64]);puff('ring',S.px,0,0,2,[.2,1,.54],.4);snd(410,.13,'sine',.065,720)}
  }
  const mv=S.final?0:S.sp*dt;S.dist+=mv;
  const dir=Number(S.keys.has('KeyD')||S.keys.has('ArrowRight'))-Number(S.keys.has('KeyA')||S.keys.has('ArrowLeft'));
  if(dir)steer(S.px+dir*10*dt);
  const ox=S.px;
  S.px+=clamp((S.tx-S.px)*(dir?1:1-Math.exp(-18*dt)),-dt*19,dt*19);
  S.vx+=((S.px-ox)/dt-S.vx)*(1-Math.exp(-12*dt));
  if(dir)S.tx=S.px;
  landRecruits();
  if(S.i<S.segs.length){S.next-=mv;if(S.next<=0){const k=S.segs[S.i++];spawn(k);S.next+=(LEN[k]??GAP)-(S.i===1?FAR-ENTRY:0)}}
  else if(!S.final&&!S.pending.length&&!S.arrivals.length&&!S.foes.length&&!S.gates.length&&!S.chests.length&&!S.rolls.length){S.final=1;boss()}
  for(let i=S.pending.length-1;i>=0;i--){
    const {at,key,item}=S.pending[i];
    if(S.t>=at){
      if(key==='gates')item.z=(item.until-S.t+dt)*S.sp;
      if(key==='chests')deployPod(item);
      S[key].push(item);S.pending.splice(i,1);
    }
  }
  S.cd-=dt;crowd(dt);if(S.cd<=0)shoot();
  const B=S.boss;
  // Advance targets once, retaining both endpoints for collision tests.
  for(const a of [S.foes,S.chests])for(const f of a){f.ox=f.x;f.oz=f.z}
  for(const c of S.chests){
    c.hit-=dt;
    if(c.duration)c.z=3+14*clamp((c.until-S.t)/c.duration,0,1);
  }
  for(const q of S.gates){
    if(q.until!=null)q.z=Math.max(0,(q.until-S.t)*S.sp);
  }
  // Keep each attacker in its column while it winds up and recovers.
  const close=S.foes.filter(f=>f.z<TURN_DISTANCE&&!(f.k===4&&f.ammo>0));
  close.sort((a,b)=>(a.slot??1000)-(b.slot??1000)||a.z-b.z);
  const occupied=new Set(close.filter(f=>f.attack).map(f=>f.slot));
  let free=0;
  for(const f of close)if(!f.attack){
    while(occupied.has(free))free++;
    f.slot=free++;
  }
  for(const f of S.foes){
    if(f.burn>0){
      hurt(f,f.heat*Math.min(dt,f.burn));f.burn-=dt;
      if(Math.random()<dt*14)puff('flash',f.x,f.z,1,.56,[1,.31,.03],.12);
    }
    if(f.hp>0)advanceFoe(f,dt,mv);
  }
  if(B){B.ox=B.x;B.oz=B.z;bossStep(B,dt)}
  for(const s of S.shots){
    const W=WP[s.w],dz=s.speed*dt;
    const end=Math.min(1,(s.max-s.z)/dz);
    let best=null,first=Infinity,ty;
    function test(a,type,r){
      if(a.dead||a.hp<=0||a.oz<-.5)return;
      const x=s.x-a.ox,z=s.z-a.oz,u=a.ox-a.x,v=dz-a.z+a.oz;
      if(z+v < -r || z>r)return;
      const t=contact(x,z,u,v,r);
      if(t<0||t>end||t>=first)return;
      first=t;best=a;ty=type;
    }
    for(const f of S.foes)test(f,0,f.r+.13);
    for(const c of S.chests)test(c,1,crateRadius()+.12);
    if(B)test(B,2,2.6*B.s);
    s.z+=dz*Math.min(first,end);
    if(s.vehicle!=='armor'&&(s.w==='grenade'||s.w==='rocket')&&Math.random()<dt*22)puff('smoke',s.x,s.z-1.2,1,.3,[.75,.76,.8],.35);
    if(!best){if(s.z>=s.max||Math.abs(s.x)>S.hw+.4){s.dead=1;shellImpact(s);if(s.w==='rocket'&&s.vehicle!=='armor')explosionSound();if(s.w==='grenade')blast(s.x,s.z,2.5,s.d*.7,1)}continue}
    const bz=s.z;
    shellImpact(s);
    if(ty===1&&s.vehicle!=='armor'&&(s.w==='rocket'||s.w==='grenade'))explosionSound();
    s.dead=1;best.hit=.09;HIT[ty===0?(best.k===2?'brute':'foe'):['','chest','boss'][ty]].n++;
    const hz=bz,col=W.c;puff('flash',s.x,hz,1.05,.55,col,.11);
    if(S.fx.length<200)S.fx.push({x:s.x,z:hz,y:1,s:.13,vx:R(-3,3),vy:R(2,5),vz:-3,c:ty===0?GOO[best.k]:GOLD,t:0,l:.32});
    if(ty===1){
      best.hp=Math.max(0,best.hp-W.punch-S.punch);
      if(!best.hp)openChest(best);
      continue;
    }
    const d=s.d*(S.crit&&Math.random()<S.crit?2.5:1);
    if(ty===0){
      hurt(best,d);
      if(s.w==='rail'){
        let next=null;
        for(const f of S.foes)if(f!==best&&f.hp>0&&f.z>best.z&&f.z-best.z<8&&Math.abs(f.x-s.x)<=f.r+.13&&(!next||f.z<next.z))next=f;
        if(next){puff('flash',s.x,next.z,1,.6,CYAN,.1);puff('tracer',s.x,bz,1,1,CYAN,.1,{x2:s.x,z2:next.z});hurt(next,d*.65)}
      }
      if(s.w==='flame'&&best.hp>0){best.heat=(best.heat||0)*Math.max(0,best.burn||0)/.72+d*.65/.72;best.burn=.72}
      if(W.slow)best.slow=1.4;
      if(W.chain){let a=best;const seen=[best];for(let i=0;i<W.chain;i++){let n=null,nd=5;for(const f of S.foes){const q=Math.hypot(f.x-a.x,f.z-a.z);if(f.hp>0&&q<nd&&!seen.includes(f)){n=f;nd=q}}if(!n)break;puff('bolt',a.x,a.z,1.1,1,W.c,.13,{x2:n.x,z2:n.z});hurt(n,d*.6);seen.push(n);a=n}}
    }else best.hp-=d;
    if(ty===2){
      if(W.slow)B.slow=1;
      if(B.t-B.recoil>.36)B.recoil=B.t;
    }
    if(s.w==='grenade')blast(s.x,bz,2.5,d*.7,1);
    else if(W.splash)blast(s.x,bz-.2,W.splash,d*.55,1,s.vehicle==='armor');
  }
  S.shots=S.shots.filter(s=>!s.dead);hitSounds(dt);
  if(B&&B.hp<=0){burst(B.x,B.z,[.65,.15,.27],70,3);for(let i=0;i<5;i++)boom(B.x+R(-2,2),B.z+R(-2,2),[.7,.18,.3],2.4);burst(B.x,B.z,GOLD,40,3);S.boss=null;S.drops=[];S.shake=.5;S.lcd=.3}
  const w=spread()+.35;

  // Resolve after shooting. Killing an attacker during its wind-up cancels the blow.
  for(const f of S.foes)if(f.hp>0&&f.attack?.impact){
    const a=f.attack;
    a.impact=false;
    const bomb=f.k===3;
    burst(a.x,.45,bomb?INK:IRON,7);
    puff('ring',a.x,.3,0,a.r*1.25,INK,.23);
    if(Math.abs(S.px-a.x)<=a.r){
      const fraction=[.045,.035,.1,.13,.05,.04,.075][f.k];
      lose(Math.min(S.n*fraction,Math.max(1,f.hp/(4*S.base))),a.x);
    }
    if(bomb){boom(f.x,f.z,INK,1.5);f.hp=0}
    if(S.over)return;
  }
  S.foes=S.foes.filter(f=>f.hp>0);
  if(S.final&&!S.boss&&!S.foes.length){
    S.over=1.8;S.won=true;
    ending(true);
    return;
  }
  S.groups=S.groups.filter(q=>q.a.some(f=>f.hp>0&&f.z>0));
  S.chests=S.chests.filter(c=>!c.dead&&S.t<c.until);
  for(const c of S.coins)if(Math.abs(c.x-S.px)<w+.5){
    c.dead=1;S.gold++;puff('flash',c.x,c.z,.9,.5,GOLD,.15);
    snd(620+(S.gold%8)*30,.10,'sine',.026,920);
  }
  S.coins=S.coins.filter(c=>!c.dead&&S.t<c.until);
  for(const c of S.rolls)if(S.t>=c.until&&Math.abs(c.x-S.px)<Math.min(4.6,S.lw)*.42+core){
    lose(S.n*.22+1,c.x);if(S.over)return;
  }
  S.rolls=S.rolls.filter(c=>S.t<c.until);
  for(const q of S.gates){
    if(S.t>=q.until&&!q.dead){
      q.dead=1;
      if(Math.abs(S.px-q.x)>q.w-.2)continue;
      q.used=1;
      if(q.op==='rate'||q.op==='pow'){S[q.op]*=1+q.v/100;equipRecruits(S.kitIndex%Math.min(CROWD,S.n),2);say((q.op==='rate'?'射速+':'威力+')+q.v+'%',S.px,3,GOLD,.8);puff('ring',S.px,.5,0,3,GOLD,.5);cue('power');continue}
      const o=S.n,v=q.op==='×'?o*q.v:q.op==='÷'?Math.ceil(o/q.v):o+q.v,d=Math.min(9999,v)-o;
      if(d<0)lose(-d,S.px,true);else{S.n=o+d;if(d>0)equipRecruits(o<CROWD?o:S.kitIndex%CROWD,Math.min(8,Math.ceil(d*.6)));say('+'+d,S.px,0,[1,1,1],1.2);burst(S.px,1,[.6,1,.95],16,1.5);puff('ring',S.px,.5,0,3,[.2,.9,.85],.5);cue('gate')}
      if(S.over)return}
  }
  S.gates=S.gates.filter(q=>!q.dead);

  for(const d of S.drops){d.t+=dt;if(d.t<1.15)continue;d.dead=1;
    if(d.melee){
      puff('ring',d.x,0,0,d.width*1.35,INK,.35);
      burst(d.x,.5,IRON,18);snd(156,.24,'sine',.14,42);
    }else if(d.beam){for(let z=0;z<34;z+=4)puff('flash',d.x,z,.8,1.6,[1,.35,.3],.25);hiss(.25,.18,700);snd(520,.3,'sawtooth',.07,110);S.shake=Math.max(S.shake,.15)}
    else{burst(d.x,0,IRON,12,.2);boom(d.x,0,[.95,.45,.15],1.7);S.shake=Math.max(S.shake,.12);snd(120,.15,'sine',.09,50)}
    if(Math.abs(d.x-S.px)<dangerWidth(d)){lose(S.n*(d.melee?.16:d.boss?.11:.07)+1,d.x);if(S.over)return}}
  S.drops=S.drops.filter(d=>!d.dead);fxStep(dt);
}
// Horizontal movement, attack anticipation and recovery share one clock.
const ease=u=>{u=clamp(u,0,1);return u*u*(3-2*u)};
function bossStep(b,dt){
  const speed=b.slow>0?.75:1;
  b.t+=dt;b.slow-=dt;b.hit-=dt;
  const rage=b.hp/b.max<.35;
  const tick=dt*speed*(rage?1.22:1);
  b.cd-=tick;
  if(!b.action){
    b.z=Math.max(12,b.z-tick*13);
    if(b.z<=12&&b.cd<=0){
      const moves=b.pattern;
      const move=moves[b.turn++%moves.length];
      const x=S.px;
      b.action={move,start:b.t,x,ox:b.x,oz:b.z};
      if(move==='call'){
        b.call=b.t;
      }else{
        const count=move==='bomb'?(rage?3:2):1;
        for(let i=0;i<count;i++){
          const target=i===0?x:clamp(x+(x>0?-1:1)*i*2.25,-S.hw+.5,S.hw-.5);
          S.drops.push({x:target,t:-dt-i*.31,beam:move==='beam',melee:move==='pounce',
            width:move==='bomb'?1.13:move==='beam'?1.45:1.7,fx:b.x,fz:b.z,boss:true});
        }
      }
    }
  }
  const a=b.action;
  b.phase+=tick*(b.z>12?8:a?2.5:4.3);
  if(!a)return;
  const age=b.t-a.start;
  if(a.move==='pounce'){
    const flight=clamp((age-.59)/.56,0,1);
    const retreat=ease((age-1.46)/.92),reach=ease(flight)*(1-retreat);
    b.z=mix(a.oz,2.75,reach)+.62*Math.sin(Math.PI*ease(age/.59));
    b.x=mix(a.ox,a.x,reach);
    b.lift=1.85*Math.sin(Math.PI*flight)+.36*Math.sin(Math.PI*retreat);
  }else if(a.move==='call'&&age>=.76&&!a.cast){
    a.cast=true;
    puff('ring',b.x,b.z,0,3.5,CYAN,.52);
    for(const [i,k] of (rage?[5,6,1,3]:[5,6,1]).entries())
      foe((i-1)*(S.hw*.45),b.z-1+i*.8,HP()*.075,k);
  }
  const duration=a.move==='pounce'?2.38:a.move==='bomb'?2.1:1.65;
  if(age>=duration){
    b.action=null;b.lift=0;
    b.cd=Math.max(.28,S.K.boss*.47-(rage?.24:0));
  }
}
function fxStep(dt){
  for(const p of S.fx){p.t+=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.k)continue;p.vy-=18*dt;if(p.y<.12&&Math.abs(p.x)<S.hw+.5){p.y=.12;p.vy*=-.4}}
  S.fx=S.fx.filter(p=>p.t<p.l);for(const t of S.txt)t.t+=dt;S.txt=S.txt.filter(t=>t.t<1.1);
}
function finish(){
  if(S.practice){
    const kind=S.practiceKind;
    panel(S.won?'练习胜利':'再试一次',bosses[kind][0]+' · 受击 '+S.hitsTaken+' 次 · 剩余 '+S.n+' 人',
      ['再战一次',()=>practice(kind)],0,'');
    if(!S.won)ending(false);
    return;
  }
  const L=S.L,first=S.won&&L===save.max;let o,st=0,extra='';
  if(S.won){st=1+(S.hitsTaken<=S.total*.12?1:0)+(S.n>=S.want*.6?1:0);o=Math.round((30+10*L)*(first?1:.35)*(S.type==='补给'?1.3:1)*(.8+S.K.D*.05));setStar(L,st);
    if(first&&save.max<LEVELS){save.max++;const u=Object.values(WP).find(w=>w.lv===save.max&&w.lv>1);if(lanesOf(save.max)>lanesOf(L))extra=`前方战场更宽了。`;if(u)extra+=`解锁新武器：${u.n}，${u.d}。`}}
  else{o=Math.round((30+10*L)*.2*clamp(S.dist/S.len,.15,1));save.fail=save.fail[0]===L?[L,save.fail[1]+1]:[L,1]}
  if(S.won&&save.fail[0]===L)save.fail=[0,0];
  o+=Math.round(S.gold*(1+L*.12));save.oil+=o;store();if(ac&&!save.mute)for(let i=0;i<st;i++)setTimeout(()=>snd([660,830,990][i],.4,'triangle',.12),250+i*260);
  panel(S.won?'第 '+L+' 关通过':'挑战失败',S.won?`剩余 ${S.n} 人，击倒 ${S.kills} 个敌人，受到 ${S.hitsTaken} 次攻击，获得 ${o} 金币。${extra}`:`守住 ${Math.round(clamp(S.dist/S.len,0,1)*100)}%，获得 ${o} 金币。${save.fail[1]>1?'战术支援已生效：下次敌人血量 -'+Math.min(24,save.fail[1]*6)+'%。':'升级队伍或换把武器再来。'}`,
    S.won&&L<LEVELS?['第 '+(L+1)+' 关',()=>play(L+1)]:['再来一次',()=>play(L)],st,'up');
  if(!S.won)ending(false);
}

