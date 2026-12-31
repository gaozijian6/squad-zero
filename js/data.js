const $=i=>document.getElementById(i),TAU=Math.PI*2;
const R=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const LANE=5,FAR=88,SPEED=9.5,GAP=27,LEVELS=1000,PER=20;
const KEY='lantern-march-v2';

/* ================= 场景配色：基础版统一用朴素白，每章只换路沿的点缀色 ================= */
const SCENE={sky:'#cfe2f7',fog:'#eef3f9',floor:'#ffffff',roadA:'#e2e6eb',roadB:'#c3cad4',sun:'#fffaf2'};
const EDGE=['#2f7fe6','#13a89a','#f08a24','#7a5be0','#e2506e','#1f9fc9','#d9a514','#5c6f8c'];
const chap=l=>Math.floor((l-1)/PER);
const chapName=c=>'第 '+(c+1)+' 章';

/* ================= 存档、升级 ================= */
let save={max:1,oil:0,up:[0,0,0],mute:false,music:true,stars:'',eq:'pistol',wlv:{},fail:[0,0]};
const take=d=>{if(d&&Array.isArray(d.up)&&d.up.length===3)save={...save,...d}};
try{take(JSON.parse(localStorage.getItem(KEY)))}catch(e){}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}};
const UPS=[['队员','开局人数 +2'],['火力','子弹威力 +12%'],['射速','射速 +8%']];
const cost=i=>Math.round(30*Math.pow(1.4,save.up[i]));
const starOf=l=>+(save.stars[l-1]||0);
function setStar(l,n){const a=save.stars.padEnd(l,'0').split('');a[l-1]=Math.max(n,+a[l-1]);save.stars=a.join('')}


/* ================= 武器 =================
   lv 解锁关卡；dps 总伤害倍率；bps 子弹数量倍率（决定打门涨得多快）；pel 一次几颗；range 射程；splash 爆炸半径 */
const WP={
  pistol:{n:'手枪',lv:1,dps:1,bps:1,c:[1,.62,.12],d:'均衡可靠'},
  mg:{n:'机关枪',lv:1,dps:1.2,bps:1.8,c:[1,.8,.2],d:'子弹最多，打门涨得最快'},
  shotgun:{n:'霰弹枪',lv:3,dps:1.75,bps:1.5,pel:3,range:36,c:[1,.42,.16],d:'近距离扇形爆发'},
  rocket:{n:'火箭筒',lv:6,dps:.85,bps:.4,splash:2.6,c:[1,.4,.1],d:'爆炸波及一片'},
  frost:{n:'冰冻枪',lv:12,dps:1,bps:1.1,slow:1,c:[.35,.85,1],d:'命中后大幅减速'},
  arc:{n:'电弧枪',lv:20,dps:.95,bps:.9,chain:2,c:[.72,.5,1],d:'闪电跳向附近敌人'}};
const wlvOf=k=>save.wlv[k]||0,wcost=k=>Math.round(45*Math.pow(1.45,wlvOf(k)));
const typeOf=l=>l%10===0?'大首领':l%10===5?'怪潮':l%10===7?'补给':'';
/* 中途三选一强化 */
const PERKS=[
  ['连发弹匣','射速 +20%',()=>S.rate*=1.2],['重型弹头','威力 +25%',()=>S.pow*=1.25],['增援抵达','人数 +30%，至少 6 人',()=>S.n+=Math.max(6,Math.round(S.n*.3))],
  ['弱点打击','20% 几率造成 2.5 倍伤害',()=>S.crit=.2],['连锁爆裂','击倒敌人时引发小爆炸',()=>S.burst=1],['破门专家','每颗子弹打门 +2',()=>S.gp=2],
  ['备用护盾','护盾冷却减半',()=>{S.shCd=.5;S.shT=0}],['空袭频道','空袭充能快 60%',()=>S.enK=1.6],['战地医疗','所有人员损失 -30%',()=>S.armor=.7],['武器改装','当前武器升 1 级',()=>S.wl=Math.min(3,S.wl+1)]];

/* ================= 难度系数 =================
   D(L) = [1 + 9·ln(1 + L/25)/ln 41] × 波形，范围 1～10
   前面的对数项负责长期上升（前期升得快、后期放缓）；波形让每 10 关形成一个锯齿：
   刚换段时放松，第 5 关怪潮小高峰，第 7 关补给喘息，第 10 关大首领是最高峰 */
const WAVE=[1.2,.84,.92,.98,1.02,1.1,.94,.82,1.03,1.1]; // 下标 = 关卡尾号
const diffOf=L=>clamp((1+9*Math.log(1+L/25)/Math.log(41))*WAVE[L%10],1,10);
const TIER=[[2.5,'轻松','#35b36b'],[4.5,'普通','#2f7fe6'],[6.5,'困难','#f08a24'],[8.5,'很难','#e0452f'],[11,'极限','#8b3fd6']];
const tierOf=L=>TIER.find(t=>diffOf(L)<t[0]);
/* 系数拆成五个旋钮，关卡生成只看它们，不直接看关卡号 */
const knobs=L=>{const D=diffOf(L);return{D,
  hp:.8+.1*D,               // 敌人总血量 ÷ 队伍在这段路上能打出的伤害
  dense:1+.055*D,              // 敌人数量
  risk:.18+.055*D,             // 出现"带陷阱的门"的概率
  mix:.12+.075*D,              // 出现复合敌阵的概率
  speed:9+.13*D,               // 前进速度
  boss:2.25-.115*D}};          // 首领出招间隔（秒）
/* 逐关微调：1000 关都由"普通玩家"机器人实测过，使通关率贴合难度系数。
   每关一个字符：布局编号（0～2）× 血量倍率（12 档，0.55～1.65） */
const TUNE=";;;;;;;9;;7;;;;8;;;;;;;;5;;;;P;;;;;:2;F5;;;;8;:G;F;;;G:P;;;;;S85O;;;FS:;8;C4;8D8M;;SRD;;:AD6;:8;0;FB6RD6FSS4S;:7;D6JJABEG:R49P;;;9;FSB>;;PFG5RG97:;FN8;;8KQGPGF:FEA>5:;N:5:;D87Q;;G49C;;;:G5S5::PP9F;D:;9P94GGGG;GMS;@8:GD8R3;;R0G:8F7P588B:;CC8;68B5PF::<F:68FSSM6DA9E;NAP6BD:57EB;76D7@:17C:7P:B7<M556;Q9:5;:M5;:F72DC:884;GPS;8PSP:;4AF:C4A9R;F5:E7FP;;S:F88SM76GR:DL8484C585?6FN8;BD;97PR9E655E755;A85NRD;15P871BPF5NB6G6DFP5557:?3448GG3E889379P58GB8DOM8BCC:8?:P854GF64A:58NO:@585044D69:55F2LPDPD74L;855;:@BN57DMMD8;A3;?B8:7:FBPF9;FP:CA5=9N4A;FG7758A5;5:B5L7R8;4487P6A47B56M;C85;7E5L8DB9:22;M58:864A7PE<A865>>F4N8J8KE@Q87AL2D:2E8D820OGB>ND@55N5776558:7858C@A67M63OF4F22FDD>8CM@N5D570NPR74L5Q73;N5AFCB698P;OK7R5DM89?DN257383M5AE8AE?N@A;82J545CBPCAP3KC95H654A:75L5599>25O7@L5BE9FBO5AD<B;65K9F7JO8D661855M9FGANI5F5NJNGPB8DM6KN<D8O:;8P64P;N0DDMGM2KEGE:8DADBM90MNLPE45;P9APND57BEF650:3APA?8AK6D5SN?PF6N@NBRD64MAAB5826A4:66I6M5@7>F2N>GDF9759913:25>A9=A@G?J8A>J8K;C4M2AMKF9M72MJCG8L@@B8KEKB15510;1E8<5E3L9A8564L:D76";
const tuneOf=L=>{const c=TUNE.charCodeAt(L-1);if(!(c>=48))return[0,1];const v=c-48;return[Math.floor(v/12),+(.55+(v%12)*.1).toFixed(2)]};
