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
let save={max:1,oil:0,up:[0,0,0],mute:false,music:true,stars:'',eq:'pistol',wlv:{}};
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
