const $=i=>document.getElementById(i),TAU=Math.PI*2;
const R=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const LANE=5,FAR=88,SPEED=9.5,GAP=27,LEVELS=1000,PER=20;
const KEY='lantern-march-v2';

/* ================= 章节主题：每 20 关换一片海域 ================= */
// 名称, 天顶, 天边(雾), 海面, 深海, 石板A, 石板B, 阳光, 环境光, 路边物, 夜晚
const TH=[
['晚霞长桥','#e8604c','#ffd39a','#2fa09c','#0c5f6c','#f3dfb8','#dcbd8c','#ffd9a8',1,'rock',0],
['晴空长桥','#2f8fe0','#cdeeff','#22b0c4','#0a6f97','#fbf3e2','#d9cdb8','#fff3d6',1.1,'palm',0],
['星夜航道','#0b1638','#35558f','#1c4a7c','#081f45','#8fa0c4','#7083ad','#a9c0ff',.8,'crystal',1],
['冰封雪堤','#6fa9d6','#eef8ff','#5fb3cf','#2a7398','#ffffff','#cfe3f0','#fff6ea',1.1,'crystal',0],
['赤岩火海','#3d1220','#ff7b3d','#e0531f','#7d1810','#8d7470','#6b5552','#ffb287',.85,'rock',1],
['竹影水乡','#5fb99a','#e9f7cf','#3fa184','#145e55','#e6e3c4','#b9c39a','#fff6c9',1,'palm',0],
['金沙古道','#e09a3e','#ffeeb8','#38a8a0','#176c73','#f0cf8a','#d4a55e','#fff0c0',1.05,'rock',0],
['珊瑚浅海','#ff8fa3','#ffe6dc','#35c7bb','#0f8390','#ffe3d6','#f3b7a8','#fff0e0',1.05,'crystal',0],
['风暴前线','#2d3a48','#90a5ae','#3a6770','#152f3a','#b4bcbd','#8b979b','#dfe9f0',.85,'rock',0],
['极光之境','#07273c','#4fd6a8','#19607c','#062a40','#a9c9d8','#7ba4ba','#b8ffe4',.85,'crystal',1]];
const chap=l=>Math.floor((l-1)/PER),theme=l=>TH[chap(l)%TH.length];
const chapName=c=>TH[c%TH.length][0]+(c>=TH.length?' '+['','二','三','四','五'][Math.floor(c/TH.length)]+'巡':'');

/* ================= 存档、升级 ================= */
let save={max:1,oil:0,up:[0,0,0],mute:false,music:true,stars:''};
const take=d=>{if(d&&Array.isArray(d.up)&&d.up.length===3)save={...save,...d}};
try{take(JSON.parse(localStorage.getItem(KEY)))}catch(e){}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}};
const UPS=[['队员','开局人数 +2'],['火力','子弹威力 +12%'],['射速','射速 +8%']];
const cost=i=>Math.round(30*Math.pow(1.4,save.up[i]));
const starOf=l=>+(save.stars[l-1]||0);
function setStar(l,n){const a=save.stars.padEnd(l,'0').split('');a[l-1]=Math.max(n,+a[l-1]);save.stars=a.join('')}

