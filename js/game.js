/* ================= 关卡生成与规则（不含任何绘制） ================= */
let S=null,mode='home';
const rng=a=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
// 走到第 L 关时，正常玩家每项升级大约能到的级数；敌人强度以它为基准
const expUp=L=>Math.log(1+(40*(L-1)+5*(L-1)*(L-1))/225)/Math.log(1.4);
/* ---------- 多路战场 ----------
   路面分成 N 条道，小队每次只占一条，子弹基本只打本道。每一排各条道内容不同，提前看得见，玩家自己规划路线。
   没打掉的怪会从旁边漏过去，在终点集结反扑；全部消灭才算过关 */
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
  const [tv,th]=tuneOf(L),r=rng(L*7919+13+tv*104729),k=expUp(L),big=L%10===0,type=typeOf(L),K=knobs(L),segs=script(L,r,K,type),N=lanesOf(L),lw=[0,0,4.6,3.5,3.0,2.7][N];
  const help=save.fail[0]===L?Math.min(.24,save.fail[1]*.06):0;                                  // 连续失败时的战术支援：每次敌人血量 -6%，最多 -24%
  S={L,r,K,segs,big,type,help,N,lw,hw:N*lw/2,raw:0,leak:[],leaked:0,total:0,walls:[],groups:[],i:0,next:14,dist:0,len:segs.reduce((a,s)=>a+LEN[s],0)+70,want:6+2*k,sp:K.speed,
    ep:(1+.12*k)*(1+.08*k),hard:K.hp*th*(1-help),
    n:6+save.up[0]*2,px:0,tx:0,vx:0,pow:1+save.up[1]*.12,rate:1+save.up[2]*.08,
    w:save.eq,wl:1,crit:0,burst:0,gp:1,armor:1,enK:1,en:0,shCd:1,shT:0,shield:0,strike:[],gold:0,perks:[],
    cd:0,shots:[],foes:[],gates:[],chests:[],rolls:[],coins:[],drops:[],fx:[],txt:[],boss:null,final:0,t:0,intro:1.7,shake:0,kills:0,over:0,won:false};
  S.base=S.pow*S.rate;S.px=S.tx=S.raw=laneX(Math.floor(N/2));
}
const stepLane=d=>{if(S&&mode==='play')S.raw=laneX(clamp(laneAt(S.raw)+d,0,S.N-1))};
/* ---------- 数值 ---------- */
// 血量以预期人数为基准；队伍明显超出预期时敌人也跟着变硬，避免一枪一个
const HP=()=>{const E=S.want,n=Math.max(E,S.n);return Math.pow(E,.35)*Math.pow(n,.65)*4*S.ep*S.hard};
// 每次齐射的弹道数。门从出现那一刻起就能打，每命中一颗子弹数字 +1
const RCAP=1.25,streams=n=>clamp(Math.ceil(n/5),1,6);
const FIRE=3;   // 一扇门大约会吃到多少秒的火力（由自动试玩统计得出）
const dpsMul=()=>WP[S.w].dps*(1+.25*(S.wl-1))*(1+.06*wlvOf(S.w));
const spread=()=>Math.min(S.lw*.4,.31*Math.sqrt(Math.min(S.n,50)));
// 一群怪的威胁值：大约需要多少人才能在它们冲到面前之前清掉
const threat=gr=>{let h=0;for(const f of gr.a)if(f.hp>0)h+=f.hp;return Math.ceil(h/(S.pow*S.rate*dpsMul()*4*2.4))};

/* ---------- 出怪 ---------- */
// 一扇门占一条道；amp 不为 0 时在相邻两条道之间移动。op：+ × ÷，rate / pow 为增益门
const door=(z,i,op,v,o)=>S.gates.push({z,x:laneX(i),x0:laneX(i),w:S.lw/2-.08,op,v,got:0,hit:0,amp:0,ph:0,...o});
// 种类：0 独眼怪 1 冲刺兽 2 岩甲怪 3 自爆怪 4 炮手怪
const foe=(x,z,hp,k=0,gr)=>{const f={x:clamp(x,-S.hw+.4,S.hw-.4),z,hp,max:hp,k,r:[.55,.5,1.15,.6,.7][k],hit:0,w:R(0,6),slow:0,cd:1.2,ammo:3};S.foes.push(f);S.total++;if(gr)gr.a.push(f);return f};
// 一条道上的一群怪
function pack(i,z,share,hard){
  const r=S.r,L=S.L,q=S.K.dense,h=HP()*share,x=laneX(i),j=S.lw*.23,T=[0,0,...(L>=2?[1]:[]),...(L>=4?[3]:[]),...(L>=8?[2]:[]),...(L>=11?[4]:[])],k=hard?2:T[Math.floor(r()*T.length)],gr={x,a:[]};S.groups.push(gr);
  if(k===2){foe(x,z+3,h*.75,2,gr);foe(x-j,z,h*.12,0,gr);foe(x+j,z,h*.12,0,gr);return}
  const n=Math.round((k===4?3:5)*q);for(let m=0;m<n;m++)foe(x+(m%2?j:-j)*(.8+r()*.4),z+m*1.9/q,h/n,k===3?(m%3===1?3:0):k===4?(m===1?4:0):k,gr);
}
const trail=(i,z,n=6)=>{for(let k=0;k<n;k++)S.coins.push({x:laneX(i),z:z+k*1.7})};
const weapons=()=>Object.keys(WP).filter(k=>k!=='pistol'&&WP[k].lv<=S.L);
const pod=(i,z,share,k)=>S.chests.push({x:laneX(i),z,hp:HP()*share,max:HP()*share,hit:0,kind:k||(o=>o[Math.floor(S.r()*o.length)])(weapons())});
const values=()=>{const E=S.want,D=S.K.D,off=Math.round(streams(E)*4*Math.min(RCAP,1+.08*expUp(S.L))*FIRE*Math.min(.8,.3+D*.03));
  return{good:m=>Math.round((E*.45+3)*m)-off,bad:m=>-Math.min(Math.round(E*.6),Math.round((E*.35+2)*m)+off)}};
const grow=m=>S.want=S.want*(1+.45*m)+3*m;
const shuffle=n=>{const a=Array.from({length:n},(_,i)=>i);for(let i=n-1;i>0;i--){const j=Math.floor(S.r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
function spawn(kind){
  const z=FAR,r=S.r,N=S.N,K=S.K,V=values(),o=shuffle(N);
  if(kind==='perk'){const p=PERKS.map((_,i)=>i).filter(i=>!S.perks.includes(i)&&!(i===9&&S.wl>2));S.choose=Array.from({length:3},()=>p.splice(Math.floor(r()*p.length),1)[0]);return}
  if(kind==='rest'){const a=o[0];trail(a,z,5);trail(o[1],z+9,5);door(z+6,o[N>2?2:1],r()<.5?'rate':'pow',20);S.ep*=1.12;return}
  if(kind==='pods'){pod(o[0],z,.6);if(N>2)pod(o[1],z+4,.6,'men');pack(o[N-1],z,.5);if(N>4)pack(o[2],z+5,.4);if(N>3)trail(o[N-2],z);grow(.25);return}
  if(kind==='horde'){for(let i=0;i<N;i++)if(i!==o[0])pack(i,z+(i%2)*8,.42);door(z+6,o[0],'+',V.good(1));grow(.9);return}
  if(kind==='row'){ // 一排：一扇门，若干道怪，其余是金币、滚刺或空道
    const g=o[0],u=r(),m=clamp(Math.round((N-1)*(.5+.03*K.D)),1,N-1);
    if(u<K.risk*.55&&S.L>2)door(z+4,g,'+',V.bad(1.1)),grow(.3);                                   // 负数门：打成正数，或者绕开
    else if(u>.86&&S.L>3){const a=Math.min(g,N-2);door(z+6,a,'+',V.good(1.2),{x0:(laneX(a)+laneX(a+1))/2,amp:S.lw/2,ph:r()*6});grow(.9)} // 在两条道之间移动
    else{const guard=r()<.12+.03*K.D;door(z+(guard?10:[0,5,11][Math.floor(r()*3)]),g,...(r()<.17?['×',2]:['+',V.good(guard?1.4:1.05)]));if(guard)pack(g,z-2,.45,S.L>=8&&r()<.4);grow(.95)}
    for(let i=1;i<N;i++){if(i<=m)pack(o[i],z+(i%3)*4,.62-.05*N,S.L>=8&&r()<K.mix*.25);else if(S.L>=14&&r()<.4)S.rolls.push({x:laneX(o[i]),z:z+4});else if(r()<.7)trail(o[i],z)}
    return;
  }
  // 岔路：隔离墙把各条道分开，进去就不能换道。每条道是一套不同的组合，要在入口前比较清楚
  for(let b=1;b<N;b++)S.walls.push({z:z-2,len:46,x:(b-N/2)*S.lw,b});
  const R3=[
    (i,q)=>{pack(i,z+4+q,.4);door(z+20+q,i,'×',2);pack(i,z+30+q,.4)},                              // 高风险高回报
    (i,q)=>{trail(i,z+2,5);door(z+17+q,i,'+',V.good(.7));trail(i,z+28,5)},                         // 安全但收益小
    (i,q)=>{pack(i,z+3+q,.5,S.L>=8);door(z+28+q,i,'+',V.good(1.7))},                               // 硬仗换大门
    (i,q)=>{pod(i,z+6+q,.55,r()<.4?'men':0);pack(i,z+24+q,.45);trail(i,z+33,3)},                   // 抢装备
    (i,q)=>{door(z+8+q,i,'+',V.good(.9));door(z+24+q,i,r()<.5?'÷':'+',0);const d=S.gates[S.gates.length-1];d.v=d.op==='÷'?2:V.bad(1);trail(i,z+12,4)}]; // 先甜后苦
  const pick=shuffle(5).slice(0,N);if(N<4&&!pick.some(p=>p===0||p===2))pick[0]=2;
  const g0=S.gates.length;for(let i=0;i<N;i++)R3[pick[i]](i,(i%2)*6);grow(1.15);
  // 相邻两条道的门前后错开至少 9 个单位，不让门挤成一排
  const gs=S.gates.slice(g0),ln=q=>Math.round(q.x/S.lw+(N-1)/2);
  for(let k=0;k<8;k++)for(const a of gs)for(const b of gs)if(a!==b&&Math.abs(ln(a)-ln(b))<=1&&Math.abs(a.z-b.z)<9){const m=ln(a)>ln(b)?a:b;m.z=(m===a?b:a).z+9}
}
// 首领三种招式：0 投弹 1 光束扫道 2 召唤
function boss(){const hp=HP()*(S.big?9:6.5);S.boss={x:0,z:FAR,hp,max:hp,hit:0,cd:2.2,add:5,t:0,slow:0,s:S.big?1.25:.9,kind:S.big?3:S.L%3};snd(90,.8,'sawtooth',.1,45)}

/* ---------- 特效数据 ---------- */
function say(s,x,z,c,b=1){S.txt.push({s,x,z,c,t:0,b})}
const GOO=[[.5,.24,.78],[.95,.42,.12],[.33,.44,.5],[.9,.2,.2],[.2,.6,.42]];
const puff=(k,x,z,y,s,c,l,o)=>{if(S.fx.length<260)S.fx.push({k,x,z,y,s,c,l,t:0,vx:0,vy:k==='smoke'?1.4:0,vz:0,...o})};
function boom(x,z,c,s){puff('flash',x,z,.9*s,1.3*s,[1,.62,.2],.16);puff('ring',x,z,0,1.7*s,c,.4);puff('goo',x,z,0,.85*s,c.map(v=>v*.8),5);for(let i=0;i<3;i++)puff('smoke',x+R(-.4,.4)*s,z+R(-.3,.3)*s,R(.4,1)*s,.7*s,[.62,.63,.68],R(.4,.7))}
function burst(x,z,c,n=8,y=.6){for(let i=0;i<n&&S.fx.length<220;i++)S.fx.push({x,z,y:y+R(-.3,.5),vx:R(-5,5),vy:R(2,8),vz:R(-4,4),c,t:0,l:R(.35,.7)})}
const INK=[.86,.2,.18],IRON=[.2,.22,.28],GOLD=[1,.86,.3],CREAM=[1,.95,.85],CYAN=[.3,.85,1];

/* ---------- 伤害 ---------- */
function lose(k,x,own){
  if(!own){if(S.shield>0){puff('flash',x,1,1.2,1.4,CYAN,.2);snd(700,.12,'triangle',.08,1100);return}k*=S.armor}
  k=Math.min(S.n,Math.max(1,Math.round(k)));S.n-=k;S.shake=.3;const m=!own&&S.txt.find(t=>t.k&&t.t<.35);if(m){m.k+=k;m.s='−'+m.k}else{say('−'+k,x,0,[1,.72,.64]);S.txt[S.txt.length-1].k=own?0:k}burst(x,.5,CREAM,6);snd(180,.15,'square',.05,70);
  if(S.n<=0&&!S.over){S.over=1.2;S.won=false;ending(false)}
}
function hurt(f,d,cap=.4){ // 单发最多打掉四成血，所以任何敌人至少要挨 3 枪
  if(f.hp<=0)return;f.hit=.09;f.hp-=Math.min(d,f.max*cap);if(f.hp>0)return;
  S.kills++;S.en=Math.min(100,S.en+[5,5,16,6,10][f.k]*S.enK);burst(f.x,f.z,GOO[f.k],f.k===2?18:8);boom(f.x,f.z,GOO[f.k],f.k===2?1.9:1);if(f.k===2)S.shake=.16;snd(R(240,320),.09,'sine',.05,90);
  if(f.k===3)blast(f.x,f.z,2.9,f.max*1.2);else if(S.burst)blast(f.x,f.z,1.6,f.max*.3,1);
}
function blast(x,z,rad,d,quiet){
  boom(x,z,[1,.5,.18],rad*.8);if(!quiet){S.shake=Math.max(S.shake,.14);hiss(.3,.2,260,'lowpass');snd(150,.25,'sine',.16,45)}
  for(const f of S.foes)if(f.hp>0&&Math.hypot(f.x-x,f.z-z)<rad+f.r)hurt(f,d,.75);
  for(const c of S.chests)if(Math.hypot(c.x-x,c.z-z)<rad+1)c.hp-=d*.5;
  if(S.boss&&Math.hypot(S.boss.x-x,S.boss.z-z)<rad+2.4)S.boss.hp-=d*.4;
}
function useStrike(){if(mode!=='play'||S.en<100||S.over||S.intro>0)return;S.en=0;for(let i=0;i<7;i++)S.strike.push({x:laneX([0,2,1,3,4,1,2][i]%S.N),z:14+i*5.5,t:-i*.13});snd(880,.5,'sawtooth',.05,220);say('空袭',S.px,4,GOLD)}
function useShield(){if(mode!=='play'||S.shT>0||S.over||S.intro>0)return;S.shT=20*S.shCd;S.shield=4;snd(420,.4,'triangle',.12,980);puff('ring',S.px,.5,0,3.4,CYAN,.5)}
function pickPerk(i){const p=S.choose[i];S.choose=null;S.perks.push(p);PERKS[p][2]();snd(560,.25,'triangle',.12,1120)}

/* ---------- 每帧推进 ---------- */
function openChest(c){
  c.dead=1;burst(c.x,c.z,GOLD,12);burst(c.x,c.z,[.95,.97,1],12);boom(c.x,c.z,CYAN,1.7);snd(520,.25,'triangle',.1,1100);
  if(c.kind==='men'){const k=Math.max(5,Math.round(S.want*.3));S.n+=k;say('+'+k,S.px,2,[1,1,1],1.2)}
  else if(c.kind===S.w){S.wl=Math.min(3,S.wl+1);S.pow*=S.wl>2?1.1:1;say(WP[S.w].n+'升级',S.px,5,GOLD,.75)}
  else{S.w=c.kind;say(WP[S.w].n,S.px,5,GOLD,.85)}
}
function shoot(){
  // 小人轮流开火：每颗子弹从开火者自己的枪口出发，所以前后左右错开
  const W=WP[S.w],k=streams(S.n),pel=W.pel||1,m=S.vis?.length?Math.min(S.vis.length,S.n):Math.min(S.n,CROWD);
  const d=S.n*S.pow*Math.max(1,S.rate/RCAP)/k*dpsMul()/W.bps;
  S.fi=((S.fi||0)+Math.max(1,Math.round(m*.382)))%m;if(S.fi===S.f0)S.fi=(S.fi+1)%m;S.f0=S.fi;
  const v=S.vis?.[S.fi],q=v||{x:DOTS[S.fi][0]*.3,z:DOTS[S.fi][1]*.3};if(v)v.fire=.07;
  for(let i=0;i<pel;i++)S.shots.push({x:S.px+q.x+.09,z:q.z+.95,vx:pel>1?(i-(pel-1)/2)*4.2+R(-.6,.6):0,d,w:S.w,max:W.range||FAR+3,z0:Math.min(0,q.z+.95)});
  S.cd+=pel/(4*Math.min(S.rate,RCAP)*k*W.bps);
  if(S.fs<=0){S.fs=S.w==='rocket'?.16:.085;
    if(S.w==='rocket'){hiss(.2,.07,900);snd(210,.18,'triangle',.05,90)}else if(S.w==='shotgun'){hiss(.07,.07,1300);snd(260,.06,'triangle',.03,120)}else if(S.w==='frost')snd(R(1000,1150),.06,'sine',.022,1500);else if(S.w==='arc')snd(R(500,900),.06,'sawtooth',.012,1400);else snd(R(600,720),.04,'triangle',.018,400)}
}
function step(dt){
  if(S.choose)return;
  if(S.intro>0){S.intro-=dt;return}
  S.t+=dt;S.shake=Math.max(0,S.shake-dt);S.shield=Math.max(0,S.shield-dt);S.shT=Math.max(0,S.shT-dt);
  if(S.over){S.over-=dt;fxStep(dt*.6);if(S.over<=0)finish();return}
  const mv=S.final?0:S.sp*dt;S.dist+=mv;
  // 换道：目标是手指所在的那条道；有隔离墙时不能穿过去
  {const cur=laneAt(S.px),to=laneAt(S.raw),d=Math.sign(to-cur),b=d>0?cur+1:cur;S.block=d!==0&&S.walls.some(w=>w.b===b&&w.z<1.6&&w.z+w.len>-1.6);S.lane=S.block?cur:to;S.tx=laneX(S.lane)}
  const ox=S.px;S.px+=(S.tx-S.px)*Math.min(1,dt*13);S.vx+=((S.px-ox)/dt-S.vx)*Math.min(1,dt*10);
  if(S.i<S.segs.length){S.next-=mv;if(S.next<=0){const k=S.segs[S.i++];spawn(k);S.next+=LEN[k]??GAP}}
  else if(!S.final&&!S.foes.length&&!S.gates.length&&!S.chests.length&&!S.rolls.length){S.final=1;S.leakN=S.leak.length;boss()}
  // 终点：漏掉的怪分批反扑
  if(S.final&&S.leak.length&&(S.lcd=(S.lcd??1.5)-dt)<=0){S.lcd=1.9;const gr={a:[]};S.groups.push(gr);for(const f of S.leak.splice(0,4)){const q=foe(laneX(Math.floor(Math.random()*S.N))+R(-.5,.5),62+R(0,5),f.max*.4,f.k,gr);S.total--;q.ammo=1}}
  S.cd-=dt;S.fs=(S.fs||0)-dt;while(S.cd<=0)shoot();
  const B=S.boss;
  for(const s of S.shots){
    const z0=s.z0??s.z-mv-.02,W=WP[s.w];s.z0=undefined;s.z+=(s.w==='rocket'?48:70)*dt;s.x+=s.vx*dt; // 目标也在靠近，扫掠范围要把它算进去
    if(s.w==='rocket'&&Math.random()<dt*22)puff('smoke',s.x,s.z-1.2,1,.3,[.75,.76,.8],.35);
    if(s.z>s.max||Math.abs(s.x)>S.hw+.4){s.dead=1;continue}
    let best=null,bz=1e9,ty;
    for(const f of S.foes)if(f.hp>0&&f.z<bz&&f.z>=z0-1&&f.z<=s.z+.6&&Math.abs(f.x-s.x)<f.r+.12){best=f;bz=f.z;ty=0}
    for(const c of S.chests)if(c.z<bz&&c.z>=z0-1&&c.z<=s.z+.6&&Math.abs(c.x-s.x)<S.lw*.45){best=c;bz=c.z;ty=1}
    for(const q of S.gates)if(!q.dead&&q.op==='+'&&q.z<bz&&q.z>=z0&&q.z<=s.z&&Math.abs(s.x-q.x)<=q.w){best=q;bz=q.z;ty=2}
    if(B&&B.z<bz&&B.z<=s.z+1&&Math.abs(B.x-s.x)<2.9*B.s){best=B;bz=B.z;ty=3}
    if(!best)continue;
    s.dead=1;best.hit=.09;HIT[ty===0?(best.k===2?'brute':'foe'):['','chest','gate','boss'][ty]].n++;
    const hz=bz-(ty===3?1.6*B.s:.55),col=ty===2?[.5,.95,1]:W.c;puff('flash',s.x,hz,1.05,.55,col,.11);
    if(S.fx.length<200)S.fx.push({x:s.x,z:hz,y:1,s:.13,vx:R(-3,3),vy:R(2,5),vz:-3,c:ty===0?GOO[best.k]:ty===2?[.8,1,1]:GOLD,t:0,l:.32});
    if(ty===2){best.v+=S.gp;best.got+=S.gp;HIT.gate.v=best.v;continue}
    const d=s.d*(S.crit&&Math.random()<S.crit?2.5:1);
    if(ty===0){
      hurt(best,d,W.splash?.6:.4);best.z+=best.k===2?.03:.12;
      if(W.slow)best.slow=1.4;
      if(W.chain){let a=best;const seen=[best];for(let i=0;i<W.chain;i++){let n=null,nd=5;for(const f of S.foes){const q=Math.hypot(f.x-a.x,f.z-a.z);if(f.hp>0&&q<nd&&!seen.includes(f)){n=f;nd=q}}if(!n)break;puff('bolt',a.x,a.z,1.1,1,W.c,.13,{x2:n.x,z2:n.z});hurt(n,d*.6);seen.push(n);a=n}}
    }else best.hp-=d;
    if(ty===3&&W.slow)B.slow=1;
    if(W.splash)blast(s.x,bz-.2,W.splash,d*.55,1),S.fs<.1&&hiss(.18,.12,320,'lowpass');
  }
  S.shots=S.shots.filter(s=>!s.dead);hitSounds(dt);
  for(const b of S.strike){b.t+=dt;if(b.t>=.55&&!b.dead){b.dead=1;blast(b.x,b.z,4,HP()*.3);if(B)B.hp-=B.max*.025}}S.strike=S.strike.filter(b=>!b.dead);
  for(const c of S.chests)if(c.hp<=0&&!c.dead)openChest(c);
  if(B&&B.hp<=0){burst(B.x,B.z,[.65,.15,.27],70,3);for(let i=0;i<5;i++)boom(B.x+R(-2,2),B.z+R(-2,2),[.7,.18,.3],2.4);burst(B.x,B.z,GOLD,40,3);S.boss=null;S.drops=[];S.shake=.5;S.lcd=.3}
  if(S.final&&!S.boss&&!S.foes.length&&!S.leak.length){S.over=1.8;S.won=true;ending(true);return}   // 所有怪物清光才算赢
  const w=spread()+.35;
  for(const f of S.foes){
    const sl=f.slow>0?.3:1;f.slow-=dt;f.hit-=dt;
    if(f.k===4&&f.z<34&&f.ammo>0){f.cd-=dt*sl;if(f.cd<=0){f.cd=1.7;f.ammo--;S.drops.push({x:laneX(laneAt(S.px)),t:0,fx:f.x,fz:f.z});snd(240,.16,'triangle',.07,520)}f.z-=mv*.08}      // 炮手停在远处开炮，打完再冲
    else f.z-=mv*(sl<1?.62:1)+[4,10,2.4,5,6][f.k]*sl*dt;
    if(S.final){if(f.z<30)f.x+=clamp(S.px-f.x,-1,1)*dt*(f.z<6?9:3)*sl;if(f.hp>0&&f.z<.6)f.z=.6}      // 终点决战时才会追着小队跑，平时各走各的道
    if(f.hp>0&&f.z<=.8&&f.z>-1.5&&Math.abs(f.x-S.px)<S.lw*.5){lose(f.hp/(5*S.base)*(f.k===3?1.6:1),f.x);burst(f.x,1,GOO[f.k],7);boom(f.x,1,GOO[f.k],f.k===3?2:.9);f.hp=0;if(S.over)return}
  }
  for(const f of S.foes)if(f.hp>0&&f.z<=-6&&!S.final){S.leak.push({k:f.k,max:f.max});S.leaked++}
  S.foes=S.foes.filter(f=>f.hp>0&&f.z>-6);S.groups=S.groups.filter(q=>q.a.some(f=>f.hp>0&&f.z>0));
  for(const q of S.walls)q.z-=mv;S.walls=S.walls.filter(q=>q.z+q.len>-10);
  for(const c of S.chests){c.z-=mv;c.hit-=dt;if(!c.dead&&c.z<.8&&Math.abs(c.x-S.px)<S.lw*.5){c.dead=1;burst(c.x,1,[.9,.93,.97],12);lose(S.n*.15,c.x);if(S.over)return}}
  S.chests=S.chests.filter(c=>!c.dead&&c.z>-8);
  for(const c of S.coins){c.z-=mv;if(c.z<1&&c.z>-1.5&&Math.abs(c.x-S.px)<w+.5){c.dead=1;S.gold++;puff('flash',c.x,.6,.9,.5,GOLD,.15);snd(980+(S.gold%8)*70,.09,'triangle',.06,1500)}}
  S.coins=S.coins.filter(c=>!c.dead&&c.z>-8);
  for(const c of S.rolls){c.z-=mv+3*dt;if(!c.dead&&c.z<.9&&c.z>-.6&&Math.abs(c.x-S.px)<S.lw*.5){c.dead=1;lose(S.n*.22+1,c.x);if(S.over)return}}
  S.rolls=S.rolls.filter(c=>c.z>-8);
  for(const q of S.gates){
    q.z-=mv;q.hit-=dt;if(q.amp)q.x=q.x0+Math.sin(S.t*1.15+q.ph)*q.amp;
    if(q.z<=0&&!q.dead){q.dead=1;if(Math.abs(S.px-q.x)>q.w)continue;q.used=1;
      if(q.op==='rate'||q.op==='pow'){S[q.op]*=1+q.v/100;say((q.op==='rate'?'射速+':'威力+')+q.v+'%',S.px,3,GOLD,.8);puff('ring',S.px,.5,0,3,GOLD,.5);snd(520,.3,'triangle',.12,1040);continue}
      const o=S.n,v=q.op==='×'?o*q.v:q.op==='÷'?Math.ceil(o/q.v):o+q.v,d=Math.min(9999,v)-o;
      if(d<0)lose(-d,S.px,true);else{S.n=o+d;say('+'+d,S.px,0,[1,1,1],1.2);burst(S.px,1,[.6,1,.95],16,1.5);puff('ring',S.px,.5,0,3,[.2,.9,.85],.5);snd(440,.2,'triangle',.1,880)}
      if(S.over)return}
  }
  S.gates=S.gates.filter(q=>q.z>-8);
  if(B)bossStep(B,dt);if(S.over)return;
  for(const d of S.drops){d.t+=dt;if(d.t<1.15)continue;d.dead=1;
    if(d.beam){for(let z=0;z<34;z+=4)puff('flash',d.x,z,.8,1.6,[1,.35,.3],.25);hiss(.25,.18,700);snd(520,.3,'sawtooth',.07,110);S.shake=Math.max(S.shake,.15)}
    else{burst(d.x,0,IRON,12,.2);boom(d.x,0,[.95,.45,.15],1.7);S.shake=Math.max(S.shake,.12);snd(120,.15,'sine',.09,50)}
    if(Math.abs(d.x-S.px)<S.lw*.5){lose(S.n*(d.fz&&!d.beam?.07:.11)+1,d.x);if(S.over)return}}
  S.drops=S.drops.filter(d=>!d.dead);fxStep(dt,mv);
}
const shuffleR=n=>Array.from({length:n},(_,i)=>[Math.random(),i]).sort((a,b)=>a[0]-b[0]).map(a=>a[1]);
function bossStep(B,dt){
  B.slow-=dt;const k=B.slow>0?.75:1;B.t+=dt;B.hit-=dt;if(B.z>36)B.z-=30*dt;else if(B.t>22)B.z-=2.8*dt*k;B.x=Math.sin(B.t*.7)*(S.hw-3);
  if(B.z<=36){B.cd-=dt*k;B.add-=dt*k;const rage=B.hp<B.max*.35?1.35:1;
    if(B.cd<=0){
      B.cd=S.K.boss/rage;const beam=B.kind===1||B.kind===3&&Math.random()<.4;
      // 瞄准小队所在的道；难度越高，同时封锁的道越多，但总会留一条安全的道
      const cur=laneAt(S.px),others=shuffleR(S.N).filter(i=>i!==cur),extra=Math.min(S.N-2,S.K.D>7?3:S.K.D>4?2:S.K.D>1.8?1:0);if(beam)B.cd*=1.35;
      for(const[i,k]of[cur,...others.slice(0,Math.floor(Math.random()*(extra+1)))].entries())S.drops.push({x:laneX(k),t:-i*.12,beam:beam?1:0})}
    if(B.add<=0){B.add=B.kind===2?3.4:5;const n=B.kind===2?4:3;for(let i=0;i<n;i++)foe(laneX(Math.floor(Math.random()*S.N)),B.z-2+R(0,3),HP()*.11,B.kind>=2&&i===0&&S.L>3?3:S.L>20?i%2:0)}}
  if(B.z<3){S.shield=0;S.armor=1;lose(S.n,S.px)}
}
function fxStep(dt,mv=0){
  for(const p of S.fx){p.t+=dt;p.z-=mv;if(p.k==='bolt')p.z2-=mv;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;if(p.k)continue;p.vy-=18*dt;if(p.y<.12&&Math.abs(p.x)<S.hw+.5){p.y=.12;p.vy*=-.4}}
  S.fx=S.fx.filter(p=>p.t<p.l);for(const t of S.txt)t.t+=dt;S.txt=S.txt.filter(t=>t.t<1.1);
}
function finish(){
  const L=S.L,first=S.won&&L===save.max;let o,st=0,extra='';
  if(S.won){st=1+(S.leaked<=S.total*.25?1:0)+(S.n>=S.want*.6?1:0);o=Math.round((30+10*L)*(first?1:.35)*(S.type==='补给'?1.3:1)*(.8+S.K.D*.05));setStar(L,st);
    if(first&&save.max<LEVELS){save.max++;const u=Object.values(WP).find(w=>w.lv===save.max&&w.lv>1);if(lanesOf(save.max)>lanesOf(L))extra=`前方变成 ${lanesOf(save.max)} 条路了。`;if(u)extra+=`解锁新武器：${u.n}，${u.d}。`}}
  else{o=Math.round((30+10*L)*.2*clamp(S.dist/S.len,.15,1));save.fail=save.fail[0]===L?[L,save.fail[1]+1]:[L,1]}
  if(S.won&&save.fail[0]===L)save.fail=[0,0];
  o+=Math.round(S.gold*(1+L*.12));save.oil+=o;store();if(ac&&!save.mute)for(let i=0;i<st;i++)setTimeout(()=>snd([660,830,990][i],.4,'triangle',.12),250+i*260);
  panel(S.won?'第 '+L+' 关通过':'挑战失败',S.won?`剩余 ${S.n} 人，击倒 ${S.kills} 个敌人，途中漏掉 ${S.leaked} 个，获得 ${o} 金币。${extra}`:`走完 ${Math.round(clamp(S.dist/S.len,0,1)*100)}%，获得 ${o} 金币。${save.fail[1]>1?'战术支援已生效：下次敌人血量 -'+Math.min(24,save.fail[1]*6)+'%。':'升级队伍或换把武器再来。'}`,
    S.won&&L<LEVELS?['第 '+(L+1)+' 关',()=>play(L+1)]:['再来一次',()=>play(L)],st,'up');
}

