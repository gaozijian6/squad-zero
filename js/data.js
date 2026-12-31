const $=i=>document.getElementById(i),TAU=Math.PI*2;
const R=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const LANE=5,FAR=88,SPEED=9.5,GAP=27,LEVELS=1000,PER=20;
const KEY='lantern-march-v2';

/* ================= 场景配色：基础版统一用朴素白，每章只换路沿的点缀色 ================= */
const SCENE={sky:'#ffffff',fog:'#f3f5f8',floor:'#ffffff',roadA:'#e2e6eb',roadB:'#d8dde4',sun:'#fffaf2'};
const EDGE=['#9fb4cc','#a9c4b4','#d3b9a0','#b9b2d6','#d2aab4','#a3c3cc','#c9c39c','#b3bcc6'];
const chap=l=>Math.floor((l-1)/PER);
const chapName=c=>'第 '+(c+1)+' 章';

/* ================= 存档、升级 ================= */
let save={max:1,oil:0,up:[0,0,0],mute:false,music:true,stars:''};
const take=d=>{if(d&&Array.isArray(d.up)&&d.up.length===3)save={...save,...d}};
try{take(JSON.parse(localStorage.getItem(KEY)))}catch(e){}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}};
const UPS=[['队员','开局人数 +2'],['火力','子弹威力 +12%'],['射速','射速 +8%']];
const cost=i=>Math.round(30*Math.pow(1.4,save.up[i]));
const starOf=l=>+(save.stars[l-1]||0);
function setStar(l,n){const a=save.stars.padEnd(l,'0').split('');a[l-1]=Math.max(n,+a[l-1]);save.stars=a.join('')}

