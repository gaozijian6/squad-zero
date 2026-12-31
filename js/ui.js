/* ================= 界面 ================= */
let okFn=null,page=0,selL=1;
const show=id=>{for(const v of['home','map','panel'])$(v).hidden=v!==id;hud()};
function home(){mode='home';S=null;selL=save.max;$('go').textContent='开始第 '+save.max+' 关';$('where').textContent=chapName(chap(save.max))+'，共 '+LEVELS+' 关';show('home')}
function openMap(c=chap(save.max)){
  if(mode!=='map')S=null;mode='map';page=clamp(c,0,LEVELS/PER-1);selL=page*PER+1;const a=page*PER+1;
  $('cn').textContent=chapName(page);$('cr').textContent=`第 ${a} 至 ${a+PER-1} 关，${page+1}/${LEVELS/PER} 章`;$('prev').disabled=!page;$('next').disabled=page===LEVELS/PER-1;
  $('nodes').innerHTML=Array.from({length:PER},(_,i)=>{const l=a+i,b=l%10===0,s=starOf(l);
    return`<button data-l="${l}" class="${l===save.max?'now':b?'boss':''}" ${l>save.max?'disabled':''} aria-label="第 ${l} 关${s?'，'+s+' 星':''}">${l}<small>${l>save.max?(b?'大首领':'未解锁'):s?'★'.repeat(s)+'☆'.repeat(3-s):b?'大首领':'☆☆☆'}</small></button>`}).join('');
  show('map');
}
function panel(ti,tx,ok,st,up){
  mode='panel';$('ti').textContent=ti;$('tx').textContent=tx;$('ok').textContent=ok[0];okFn=ok[1];
  $('stars').hidden=!st;$('stars').textContent='★'.repeat(st)+'☆'.repeat(3-st);$('ups').hidden=!up;drawUps();show('panel');
}
const drawUps=()=>{$('ups').innerHTML=UPS.map((u,i)=>`<button id="u${i}" ${save.oil<cost(i)?'disabled':''}><span><b>${u[0]} ${save.up[i]} 级</b>${u[1]}</span><b>${big(cost(i))} 金币</b></button>`).join('')};
const big=n=>n>=1e8?(n/1e8).toFixed(1)+'亿':n>=1e4?(n/1e4).toFixed(1)+'万':String(Math.ceil(n));
function hud(){
  const pl=mode==='play'||mode==='pause';
  $('top').hidden=mode==='map';$('lv').textContent=pl?'第 '+S.L+' 关':'金币 '+big(save.oil);
  $('pb').hidden=$('pau').hidden=!pl;$('sp').hidden=pl;if(pl)$('pg').style.width=(S.boss?100:clamp(S.dist/S.len*100,0,100))+'%';
  const B=pl&&S.boss;$('bb').hidden=!B;if(B){$('bh').style.width=Math.max(0,B.hp/B.max*100)+'%';$('bn').textContent=(S.big?'大首领 ':'首领 ')+big(Math.max(0,B.hp))}
  $('wav').style.display=save.mute?'none':'';$('mx').style.display=save.music?'none':'';$('mus').setAttribute('aria-pressed',save.music);
}
function play(l){unlock();if(l>save.max)l=save.max;newGame(l);selL=l;mode='play';show('');document.activeElement?.blur()}
function pause(){if(mode!=='play')return;panel('已暂停','队伍原地待命。',['继续',()=>{mode='play';show('')}],0,false);mode='pause';hud()}
$('go').onclick=()=>play(save.max);$('tomap').onclick=()=>openMap();
$('toup').onclick=()=>{panel('升级队伍','金币来自闯关，重玩旧关也能获得一部分。',['开始第 '+save.max+' 关',()=>play(save.max)],0,true)};
$('ok').onclick=()=>okFn();$('pmap').onclick=()=>{mode='';openMap(S?chap(S.L):undefined)};$('phome').onclick=$('mback').onclick=home;
$('prev').onclick=()=>openMap(page-1);$('next').onclick=()=>openMap(page+1);$('mnow').onclick=()=>openMap();
$('nodes').onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled)play(+b.dataset.l)};
$('pau').onclick=pause;$('mus').onclick=()=>{save.music=!save.music;unlock();store();hud()};$('snd').onclick=()=>{save.mute=!save.mute;unlock();store();hud()};
$('ups').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;const i=+b.id[1];save.oil-=cost(i);save.up[i]++;store();unlock();snd(500,.15,'triangle',.1,900);drawUps();hud()};
const kset=(e,v)=>{if(/^(ArrowLeft|KeyA)$/.test(e.code))keys.l=v;else if(/^(ArrowRight|KeyD)$/.test(e.code))keys.r=v;else return;if(mode==='play')e.preventDefault()};
addEventListener('keydown',e=>{kset(e,true);if((e.code==='KeyP'||e.code==='Escape')&&!e.repeat){if(mode==='play')pause();else if(mode==='pause')okFn()}});
addEventListener('keyup',e=>kset(e,false));addEventListener('blur',()=>{keys.l=keys.r=false});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();ac?.suspend()}else ac?.resume()});

