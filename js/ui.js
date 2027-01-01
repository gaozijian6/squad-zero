// 武器图标（自绘）
const GUNSVG={
  flame:'<rect x="5" y="4" width="12" height="25" rx="5"/><path d="M18 12h26v7H30l-4 9h-6z"/><path class="a" d="M44 16Q46 7 61 4L56 13L63 14Q57 28 44 16"/>',
  grenade:'<path d="M3 14l14-5h38v12H26l-4 8h-7v-9H3z"/><circle class="a" cx="35" cy="19" r="10"/><path d="M55 7h6v16h-6z"/>',
  rail:'<path d="M2 12h30v9H21l-4 7h-6l2-8H2zM32 9h30v4H32zM32 18h30v4H32z"/><path class="a" d="M30 14h30v3H30zM19 4h16v6H19z"/>',
  pistol:'<path d="M14 9h34v8H30l-3 4h-6l-3 8H9l4-14z"/><path class="a" d="M42 9h6v8h-6z"/>',
  mg:'<path d="M4 11h42v8H30v8h-7l-2-8H12l-6 6H3z"/><path d="M46 13h15v4H46z"/><circle class="a" cx="33" cy="23" r="6"/>',
  shotgun:'<path d="M3 14l12-4h20v10H18L5 25z"/><path d="M35 9h26v5H35zM35 16h26v5H35z"/><path class="a" d="M36 21h12v4H36z"/>',
  rocket:'<path d="M6 9h38v12H6zM18 21h6v8h-6z"/><path class="a" d="M44 7l16 8-16 8z"/><path d="M1 7h5v16H1z"/>',
  frost:'<path d="M5 12h36v8H26l-3 8h-7l2-8H5z"/><path class="a" d="M22 4h14v8H22z"/><path d="M41 14h20v4H41z"/>',
  arc:'<path d="M5 12h30v9H24l-3 7h-7l2-7H5z"/><path class="a" d="M37 7h4v18h-4zM45 9h4v14h-4zM53 11h4v10h-4z"/><path d="M35 14h26v4H35z"/>'};
/* ================= 界面 ================= */
let okFn=null,page=0,selL=1;
const show=id=>{for(const v of['home','map','panel','practice'])$(v).hidden=v!==id;hud()};
function home(){mode='home';S=null;selL=save.max;$('go').textContent='开始第 '+save.max+' 关';const T=tierOf(save.max);$('where').innerHTML=`${chapName(chap(save.max))}${typeOf(save.max)?'，'+typeOf(save.max):''}，左右移动 · 自动射击，难度 <b style="background:${T[2]}">${diffOf(save.max).toFixed(1)} ${T[1]}</b>`;show('home');if(save.music){unlock();music()}syncLobbySound()}
function openMap(c=chap(save.max)){
  if(mode!=='map')S=null;mode='map';page=clamp(c,0,LEVELS/PER-1);selL=page*PER+1;const a=page*PER+1;
  $('cn').textContent=chapName(page);$('cr').textContent=`第 ${a} 至 ${a+PER-1} 关，${page+1}/${LEVELS/PER} 章`;$('prev').disabled=!page;$('next').disabled=page===LEVELS/PER-1;
  $('nodes').innerHTML=Array.from({length:PER},(_,i)=>{const l=a+i,b=l%10===0,s=starOf(l);
    return`<button data-l="${l}" style="--t:${tierOf(l)[2]}" class="${l===save.max?'now':b?'boss':''}" ${l>save.max?'disabled':''} aria-label="第 ${l} 关${s?'，'+s+' 星':''}，难度 ${diffOf(l).toFixed(1)}">${l}<u>${diffOf(l).toFixed(1)}</u><small>${s?'★'.repeat(s)+'☆'.repeat(3-s):typeOf(l)||(l>save.max?'未解锁':'☆☆☆')}</small></button>`}).join('');
  show('map');
}
function panel(ti,tx,ok,st,up){
  $('pmap').textContent=S?.practice?'更换首领':'关卡地图';
  mode='panel';$('ti').textContent=ti;$('tx').textContent=tx;$('ok').textContent=ok[0];okFn=ok[1];
  $('stars').hidden=!st;$('stars').textContent='★'.repeat(st)+'☆'.repeat(3-st);$('ups').hidden=$('tabs').hidden=!up;if(up)tab=up===true?'up':up;drawUps();show('panel');
}
const icon=k=>`<svg class="gun" viewBox="0 0 64 32">${GUNSVG[k]}</svg>`;
// tab：'up' 队伍升级，'arms' 武器库
let tab='up';
const drawUps=()=>{$('tabs').innerHTML=[['up','队伍'],['arms','武器库']].map(([k,n])=>`<button data-t="${k}" aria-pressed="${k===tab}">${n}</button>`).join('');
  $('ups').innerHTML=tab==='up'?UPS.map((u,i)=>`<button id="u${i}" ${save.oil<cost(i)?'disabled':''}><span><b>${u[0]} ${save.up[i]} 级</b>${u[1]}</span><b>${big(cost(i))} 金币</b></button>`).join('')
  :Object.entries(WP).map(([k,w])=>{const lock=w.lv>save.max;return`<div class="arm ${save.eq===k?'on':''}"><button data-eq="${k}" ${lock?'disabled':''} aria-label="选用${w.n}">${icon(k)}<span><b>${w.n}${lock?'':' '+(wlvOf(k)+1)+' 级'}</b>${lock?'第 '+w.lv+' 关解锁':w.d+' · 破舱 '+w.punch}</span></button>${lock?'':`<button class="lvl" data-w="${k}" ${save.oil<wcost(k)?'disabled':''}>+6%<br>${big(wcost(k))} 金币</button>`}</div>`}).join('')};
const big=n=>n>=1e8?(n/1e8).toFixed(1)+'亿':n>=1e4?(n/1e4).toFixed(1)+'万':String(Math.ceil(n));
let gkey='';
function hud(){
  const pl=mode==='play'||mode==='pause';
  $('top').hidden=mode==='map';$('lv').textContent=pl?(S.practice?'练习':'第 '+S.L+' 关'):'金币 '+big(save.oil);
  $('pb').hidden=$('pau').hidden=!pl;$('sp').hidden=pl;if(pl)$('pg').style.width=(S.boss?100:clamp(S.dist/S.len*100,0,100))+'%';
  const B=pl&&S.boss;$('bb').hidden=!B;if(B){$('bh').style.width=Math.max(0,B.hp/B.max*100)+'%';$('bn').textContent=(S.big?'★ ':'')+B.name+' '+big(Math.max(0,B.hp))}
  $('gun').hidden=!pl;
  if(pl){
    const mixed=S.kits.some(w=>w!==S.w);
    const key=[S.w,S.wl,S.gold,S.hitsTaken,mixed].join();if(key!==gkey){gkey=key;$('gun').innerHTML=icon(S.w)+`<b>${mixed?'混编 · '+WP[S.w].n:WP[S.w].n}</b><i>${'●'.repeat(S.wl)+'○'.repeat(3-S.wl)}</i><b class="coin">${S.gold}</b>${S.hitsTaken?`<b class="hits">受击 ${S.hitsTaken}</b>`:''}`}
  }
  const notice=$('bonus');
  notice.hidden=mode!=='play'||S.over>0||!(S.t<S.perkUntil);
  if(!notice.hidden){
    const label=S.notice;
    if(notice.textContent!==label)notice.textContent=label;
    notice.style.opacity=Math.min(1,(S.perkUntil-S.t)*4);
  }
  syncLobbySound();
  $('mus').hidden=pl;
  $('wav').style.display=save.mute?'none':'';
}
function play(l){battleStart();if(l>save.max)l=save.max;newGame(l);selL=l;mode='play';show('');document.activeElement?.blur()}
function pause(){if(mode!=='play')return;S.keys.clear();panel('已暂停','左右滑动或按 A / D 移动，避开红圈。对准补给舱射击，数字归零获得增援、武器或载具。手枪每发扣 1，火箭每发扣 6。子弹可以穿过门，门抵达小队时生效。',['继续',()=>{mode='play';show('')}],0,'');mode='pause';hud()}
function practice(kind){
  battleStart();newGame(1);
  S.practice=true;S.i=S.segs.length;S.final=1;
  mode='play';boss(kind);
  show('');document.activeElement?.blur();
}
function showPractice(){
  mode='practice';S=null;
  const hints=['跃起扑击，看到红圈就横移','蓄力后释放光束，躲到红线外','连续炮击，留意第二个落点','召唤护卫，先清理靠近的敌人'];
  const colors=['#cf3158','#1385d8','#e78a19','#9743c9'];
  $('opponents').innerHTML=bosses.map(([name],i)=>
    `<button data-kind="${i}"><i style="background:${colors[i]}"></i><div>${name}<span>${hints[i]}</span></div></button>`).join('');
  show('practice');
}
$('drill').onclick=showPractice;
$('backHome').onclick=home;
$('opponents').onclick=e=>{const b=e.target.closest('button');if(b)practice(+b.dataset.kind)};
$('go').onclick=()=>play(save.max);$('tomap').onclick=()=>openMap();
$('toup').onclick=()=>{panel('升级队伍','金币来自闯关，重玩旧关也能获得一部分。',['开始第 '+save.max+' 关',()=>play(save.max)],0,'up')};
$('toarm').onclick=()=>{panel('武器库','选一把作为开局武器。闯关时打开补给舱还能换枪，同款会升级。',['开始第 '+save.max+' 关',()=>play(save.max)],0,'arms')};
$('tabs').onclick=e=>{const b=e.target.closest('button');if(b){tab=b.dataset.t;drawUps()}};
$('ok').onclick=()=>okFn();$('pmap').onclick=()=>{if(S?.practice)return showPractice();mode='';openMap(S?chap(S.L):undefined)};$('phome').onclick=$('mback').onclick=home;
$('prev').onclick=()=>openMap(page-1);$('next').onclick=()=>openMap(page+1);$('mnow').onclick=()=>openMap();
$('nodes').onclick=e=>{const b=e.target.closest('button');if(b&&!b.disabled)play(+b.dataset.l)};
$('pau').onclick=pause;$('mus').onclick=()=>{
  save.music=!(save.music&&ac?.state==='running');
  if(save.music)unlock();
  music();store();hud();
};
function syncLobbySound(){
  const playing=save.music&&ac?.state==='running';
  $('lobbySound').hidden=mode!=='home'||playing;
  $('mx').style.display=playing?'none':'';
  $('mus').setAttribute('aria-pressed',String(playing));
}
$('lobbySound').onclick=()=>{
  if(!save.music){save.music=true;store()}
  unlock();music();hud();
};
$('snd').onclick=()=>{save.mute=!save.mute;unlock();store();hud()};
$('ups').onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.eq){save.eq=b.dataset.eq;store();unlock();snd(620,.1,'triangle',.1,800);drawUps();return}if(b.dataset.w){const k=b.dataset.w;save.oil-=wcost(k);save.wlv[k]=wlvOf(k)+1}else{const i=+b.id[1];save.oil-=cost(i);save.up[i]++}store();unlock();snd(500,.15,'triangle',.1,900);drawUps();hud()};
const kset=e=>{
  if(mode!=='play'||!['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(e.code))return;
  e.preventDefault();
  S.keys.add(e.code);
};
addEventListener('keyup',e=>S?.keys.delete(e.code));
addEventListener('blur',()=>S?.keys.clear());
addEventListener('keydown',e=>{kset(e);if((e.code==='KeyP'||e.code==='Escape')&&!e.repeat){if(mode==='play')pause();else if(mode==='pause')okFn()}});
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();ac?.suspend()}else ac?.resume()});

