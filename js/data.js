const $=i=>document.getElementById(i),TAU=Math.PI*2;
const R=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const FAR=34,SPEED=6.4,INTRO=.38,ENTRY=17,GAP=27,LEVELS=1000,PER=20;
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
   lv 解锁关卡；dps 总伤害倍率；bps 子弹数量倍率；pel 一次几颗；range 射程；splash 爆炸半径 */
const WP={
  pistol:{punch:1,n:'手枪',lv:1,dps:1,bps:1,c:[1,.62,.12],d:'均衡可靠'},
  mg:{punch:1,n:'机关枪',lv:1,dps:1.2,bps:1.8,c:[1,.8,.2],d:'高速连射，快速破舱'},
  shotgun:{punch:1,n:'霰弹枪',lv:3,dps:1.75,bps:1.5,pel:3,range:15,c:[1,.42,.16],d:'近距离直线三连击'},
  flame:{punch:1,n:'喷火器',lv:2,dps:1.55,bps:2.4,range:10,c:[1,.32,.03],d:'近距离喷射，持续灼烧'},
  grenade:{punch:4,n:'榴弹炮',lv:4,dps:.92,bps:.55,range:17,c:[1,.65,.1],d:'抛射榴弹，落点群伤'},
  rail:{punch:5,n:'磁轨炮',lv:8,dps:1.45,bps:.65,c:[.36,1,.85],d:'高速穿透同一直线的敌人'},
  rocket:{punch:6,n:'火箭筒',lv:6,dps:.85,bps:.4,splash:2.6,c:[1,.4,.1],d:'爆炸波及一片'},
  frost:{punch:2,n:'冰冻枪',lv:12,dps:1,bps:1.1,slow:1,c:[.35,.85,1],d:'命中后大幅减速'},
  arc:{punch:3,n:'电弧枪',lv:20,dps:.95,bps:.9,chain:2,c:[.72,.5,1],d:'闪电跳向附近敌人'}};
const wlvOf=k=>save.wlv[k]||0,wcost=k=>Math.round(45*Math.pow(1.45,wlvOf(k)));
const typeOf=l=>l%10===0?'大首领':l%10===5?'怪潮':l%10===7?'补给':'';
/* 自动强化 */
const PERKS=[
  ['连发弹匣','射速 +20%',()=>S.rate*=1.2],['重型弹头','威力 +25%',()=>S.pow*=1.25],['增援抵达','人数 +30%，至少 6 人',()=>S.n=Math.min(9999,S.n+Math.max(6,Math.round(S.n*.3)))],
  ['弱点打击','20% 几率造成 2.5 倍伤害',()=>S.crit=.2],['连锁爆裂','击倒敌人时引发小爆炸',()=>S.burst=1],['紧急增援','增加 5 名士兵',()=>S.n=Math.min(9999,S.n+5)],
  ['破舱弹头','每发额外扣 1 点',()=>S.punch++],['重装支援','三名重炮兵入队',()=>joinTeam('rocket')],['战地医疗','所有人员损失 -30%',()=>S.armor=.7],['武器改装','当前武器升 1 级',()=>S.wl=Math.min(3,S.wl+1)]];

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
  hp:.95+.09*D,               // 敌人总血量 ÷ 队伍在这段路上能打出的伤害
  dense:1+.055*D,              // 敌人数量
  risk:.18+.055*D,             // 出现"带陷阱的门"的概率
  mix:.12+.075*D,              // 出现复合敌阵的概率
  speed:SPEED,               // 前进速度
  boss:2.25-.115*D}};          // 首领出招间隔（秒）
/* 逐关微调：1000 关都由"普通玩家"选路机器人实测过，使通关率贴合难度系数。
   每关一个字符：布局编号（0～2）× 血量倍率（12 档，0.55～1.65） */
const TUNE=";;;;5;;;;5;;;;:9;;8;9;;8;;;;;G;25;;;5;D988;:6;;F8::R7:;3;BC7;G;F5;;595F68:38:8:889;G3::987;::84:8E86;8:6C;;8;5::D56:5DD886858878;D886:48DG88C37:::EB86;F8D449:;C;G;867;66B5;::2ED9:585APA586886MCF5D56B58C87488D;58J85@678D88M785887887F598775B78FCC2857:E87:E668A:76E8:67DC55N5985:C7D5698538D95FFD675D9:D659889C8788:R874:5268E68M29:65:8B:956B98877@C2?76@998N63678::F5862A86AB55Q6?@?86558563BA785@:686B953D4768265547D86748A;586>8?388A6=B2842:68655A@ML8543:88>4>355A88586HBD6DQ7B552DMA85:65N@5C447685D56B255689842FA54B3A626:565D455264D5D5758J78575F765K66468357AA:55286P28I753854AA4>555A555852537F58AC34A76558M46@786354858556:6888BEKA465878?63538557A5@258F266369J96424883B358A351K445A@@56B65833385735543984345MA656DL584C695D69524CDNB55:755A6A5@763486856F54748635?7BCB8765M2555466555A248558AD5343AP6;59A145554976B538655C858366556A56443C858886558@555A07E456576D4D9?645797:55154A3:35281F642E?A64@5N4:32A2@4568586P8425B5A6385E22434773555657=3N3662988555565255636555545M48A46555@62854;24>885657:7735A7565AA5356553";
const tuneOf=L=>{const c=TUNE.charCodeAt(L-1);if(!(c>=48))return[0,1];const v=c-48;return[Math.floor(v/12),+(.55+(v%12)*.1).toFixed(2)]};
