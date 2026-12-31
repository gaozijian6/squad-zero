// 武器图标（自绘）
const GUNSVG={
  pistol:'<path d="M14 9h34v8H30l-3 4h-6l-3 8H9l4-14z"/><path class="a" d="M42 9h6v8h-6z"/>',
  mg:'<path d="M4 11h42v8H30v8h-7l-2-8H12l-6 6H3z"/><path d="M46 13h15v4H46z"/><circle class="a" cx="33" cy="23" r="6"/>',
  shotgun:'<path d="M3 14l12-4h20v10H18L5 25z"/><path d="M35 9h26v5H35zM35 16h26v5H35z"/><path class="a" d="M36 21h12v4H36z"/>',
  rocket:'<path d="M6 9h38v12H6zM18 21h6v8h-6z"/><path class="a" d="M44 7l16 8-16 8z"/><path d="M1 7h5v16H1z"/>',
  frost:'<path d="M5 12h36v8H26l-3 8h-7l2-8H5z"/><path class="a" d="M22 4h14v8H22z"/><path d="M41 14h20v4H41z"/>',
  arc:'<path d="M5 12h30v9H24l-3 7h-7l2-7H5z"/><path class="a" d="M37 7h4v18h-4zM45 9h4v14h-4zM53 11h4v10h-4z"/><path d="M35 14h26v4H35z"/>'};
/* ================= 界面 ================= */
let okFn=null,page=0,selL=1;
const show=id=>{for(const v of['home','map','panel','perk'])$(v).hidden=v!==id;hud()};
function home(){mode='home';S=null;selL=save.max;$('go').textContent='开始第 '+save.max+' 关';const T=tierOf(save.max);$('where').innerHTML=`${chapName(chap(save.max))}${typeOf(save.max)?'，'+typeOf(save.max):''}，难度 <b style="background:${T[2]}">${diffOf(save.max).toFixed(1)} ${T[1]}</b>`;show('home')}
function openMap(c=chap(save.max)){
  if(mode!=='map')S=null;mode='map';page=clamp(c,0,LEVELS/PER-1);selL=page*PER+1;const a=page*PER+1;
  $('cn').textContent=chapName(page);$('cr').textContent=`第 ${a} 至 ${a+PER-1} 关，${page+1}/${LEVELS/PER} 章`;$('prev').disabled=!page;$('next').disabled=page===LEVELS/PER-1;
  $('nodes').innerHTML=Array.from({length:PER},(_,i)=>{const l=a+i,b=l%10===0,s=starOf(l);
    return`<button data-l="${l}" style="--t:${tierOf(l)[2]}" class="${l===save.max?'now':b?'boss':''}" ${l>save.max?'disabled':''} aria-label="第 ${l} 关${s?'，'+s+' 星':''}，难度 ${diffOf(l).toFixed(1)}">${l}<u>${diffOf(l).toFixed(1)}</u><small>${s?'★'.repeat(s)+'☆'.repeat(3-s):typeOf(l)||(l>save.max?'未解锁':'☆☆☆')}</small></button>`}).join('');
  show('map');
}
function panel(ti,tx,ok,st,up){
  mode='panel';$('ti').textContent=ti;$('tx').textContent=tx;$('ok').textContent=ok[0];okFn=ok[1];
  $('stars').hidden=!st;$('stars').textContent='★'.repeat(st)+'☆'.repeat(3-st);$('ups').hidden=$('tabs').hidden=!up;if(up)tab=up===true?'up':up;drawUps();show('panel');
}
const icon=k=>`<svg class="gun" viewBox="0 0 64 32">${GUNSVG[k]}</svg>`;
// tab：'up' 队伍升级，'arms' 武器库
let tab='up';
const drawUps=()=>{$('tabs').innerHTML=[['up','队伍'],['arms','武器库']].map(([k,n])=>`<button data-t="${k}" aria-pressed="${k===tab}">${n}</button>`).join('');
  $('ups').innerHTML=tab==='up'?UPS.map((u,i)=>`<button id="u${i}" ${save.oil<cost(i)?'disabled':''}><span><b>${u[0]} ${save.up[i]} 级</b>${u[1]}</span><b>${big(cost(i))} 金币</b></button>`).join('')
  :Object.entries(WP).map(([k,w])=>{const lock=w.lv>save.max;return`<div class="arm ${save.eq===k?'on':''}"><button data-eq="${k}" ${lock?'disabled':''} aria-label="选用${w.n}">${icon(k)}<span><b>${w.n}${lock?'':' '+(wlvOf(k)+1)+' 级'}</b>${lock?'第 '+w.lv+' 关解锁':w.d}</span></button>${lock?'':`<button class="lvl" data-w="${k}" ${save.oil<wcost(k)?'disabled':''}>+6%<br>${big(wcost(k))} 金币</button>`}</div>`}).join('')};
const big=n=>n>=1e8?(n/1e8).toFixed(1)+'亿':n>=1e4?(n/1e4).toFixed(1)+'万':String(Math.ceil(n));
let gkey='';
function hud(){
  const pl=mode==='play'||mode==='pause';
  $('top').hidden=mode==='map';$('lv').textContent=pl?'第 '+S.L+' 关':'金币 '+big(save.oil);
  $('pb').hidden=$('pau').hidden=!pl;$('sp').hidden=pl;if(pl)$('pg').style.width=(S.boss?100:clamp(S.dist/S.len*100,0,100))+'%';
  const B=pl&&S.boss;$('bb').hidden=!B;if(B){$('bh').style.width=Math.max(0,B.hp/B.max*100)+'%';$('bn').textContent=(S.big?'大首领 ':'首领 ')+big(Math.max(0,B.hp))}
  $('skills').hidden=mode!=='play';$('gun').hidden=!pl;
  if(pl){const f=Math.floor(S.en),g=S.shield>0?100:Math.round(100-S.shT/(20*S.shCd)*100);$('sk1').style.setProperty('--p',f);$('sk1').classList.toggle('ok',f>=100);$('sk2').style.setProperty('--p',g);$('sk2').classList.toggle('ok',S.shT<=0);
    const key=S.w+S.wl+S.gold;if(key!==gkey){gkey=key;$('gun').innerHTML=icon(S.w)+`<b>${WP[S.w].n}</b><i>${'●'.repeat(S.wl)+'○'.repeat(3-S.wl)}</i><b class="coin">${S.gold}</b>`}
    if(S.choose&&mode==='play'&&$('perk').hidden){$('cards').innerHTML=S.choose.map((p,i)=>`<button data-p="${i}"><b>${PERKS[p][0]}</b><span>${PERKS[p][1]}</span></button>`).join('');$('perk').hidden=false}}
  $('wav').style.display=save.mute?'none':'';$('mx').style.display=save.music?'none':'';$('mus').setAttribute('aria-pressed',save.music);
}
function play(l){unlock();if(l>save.max)l=save.max;newGame(l);selL=l;mode='play';show('');document.activeElement?.blur()}
function pause(){if(mode!=='play')return;panel('已暂停','空袭：空格键或左下按钮。护盾：E 键或右下按钮。',['继续',()=>{mode='play';show('')}],0,'');mode='pause';hud()}
$('go').onclick=()=>play(save.max);$('tomap').onclick=()=>openMap();
$('toup').onclick=()=>{panel('升级队伍','金币来自闯关，重玩旧关也能获得一部分。',['开始第 '+save.max+' 关',()=>play(save.max)],0,'up')};
$('toarm').onclick=()=>{panel('武器库','选一把作为开局武器。闯关时打开补给舱还能换枪，同款会升级。',['开始第 '+save.max+' 关',()=>play(save.max)],0,'arms')};
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b){tab=b.dataset.t;drawUps()}};
$('ok').onclick=()=>okFn();$('pmap').onclick=()=>{mode='';openMap(S?chap(S.L):undefined)};$('phome').onclick=$('mback').onclick=home;
$('prev').onclick=()=>openMap(page-1);$('next').onclick=()=>openMap(page+1);$('mnow').onclick=()=>openMap();
$('nodes').onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled)play(+b.dataset.l)};
$('pau').onclick=pause;$('sk1').onclick=useStrike;$('sk2').onclick=useShield;$('cards').onclick=e=>{const b=e.target.closest('button');if(b&&S?.choose){pickPerk(+b.dataset.p);$('perk').hidden=true}};$('mus').onclick=()=>{save.music=!save.music;unlock();store();hud()};$('snd').onclick=()=>{save.mute=!save.mute;unlock();store();hud()};
$('ups').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.eq){save.eq=b.dataset.eq;store();unlock();snd(620,.1,'triangle',.1,800);drawUps();return}if(b.dataset.w){const k=b.dataset.w;save.oil-=wcost(k);save.wlv[k]=wlvOf(k)+1}else{const i=+b.id[1];save.oil-=cost(i);save.up[i]++}store();unlock();snd(500,.15,'triangle',.1,900);drawUps();hud()};
const kset=(e,v)=>{if(/^(ArrowLeft|KeyA)$/.test(e.code))keys.l=v;else if(/^(ArrowRight|KeyD)$/.test(e.code))keys.r=v;else return;if(mode==='play')e.preventDefault()};
addEventListener('keydown',e=>{kset(e,true);if(mode==='play'){if(S.choose&&/^Digit[1-3]$/.test(e.code)){pickPerk(+e.code[5]-1);$('perk').hidden=true}else if(e.code==='Space'||e.code==='KeyQ'){e.preventDefault();useStrike()}else if(e.code==='KeyE')useShield()}if((e.code==='KeyP'||e.code==='Escape')&&!e.repeat){if(mode==='play')pause();else if(mode==='pause')okFn()}});
addEventListener('keyup',e=>kset(e,false));addEventListener('blur',()=>{keys.l=keys.r=false});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();ac?.suspend()}else ac?.resume()});

