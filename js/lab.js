// The three close-up rigs use local coordinates facing the viewer (+Z).
function lobbyFighter(i,x,z,scale,yaw,time){
  const t=calm?0:time,phase=t*(2.31-i*.24)+i*2.16;
  const breath=.028*Math.sin(phase),sway=.041*Math.sin(phase*.57);
  const gesture=Math.pow(Math.max(0,Math.sin(t*1.28+i*2.2)),4);
  const tilt=.036*Math.sin(phase*.84),look=.19*Math.sin(phase*.61)+.16*gesture;
  const part=(key,a,b,d,turn=0,pitch=0,roll=0,size=1,height=size)=>{
    const [dx,,dz]=rot([a,0,d],[yaw,0,0]);
    put(key,x+dx*scale,b*scale,z-dz*scale,scale*size,WH,yaw+turn,0,pitch,roll,height*scale);
  };
  for(const side of [-1,1])part('lobbyLeg',side*.208,0,side*.054,side*.18);
  part('jacket'+i,sway,breath,0,0,0,-sway*.21);
  const nod=.048*Math.sin(phase)+gesture*(i===2?.24:-.095);
  const neck=[sway,1.335+breath,0];
  part('portrait'+i,...neck,look,nod,tilt);
  const eyes=rot([0,.312,0],[look,nod,tilt]);
  const blink=calm?1:1-.966*Math.pow(Math.max(0,Math.cos(t*(1.86+i*.24)+i*2)),240);
  part('lobbyEyes',...neck.map((n,j)=>n+eyes[j]),look,nod,tilt,1,blink);
  for(const side of [-1,1]){
    const sword=i===0&&side===1,gun=i===1&&side===-1;
    const lift=gun?.42+gesture*.14:sword?.17+.32*gesture:i===2?.29+.34*gesture*(side===1?1:.3):.02;
    const shoulder=sway+side*.403,angle=.14+.035*Math.sin(phase+side);
    const y=1.093+breath+lift*.24;
    part('lobbyArm',shoulder,y,0,0,-lift*.88,side*angle);
    const hand=[shoulder+side*.074,y-.347+lift*.52,.267+lift*.17];
    part('lobbyFist',...hand,0,.29-lift*1.7);
    if(sword)part('lobbySword',...hand,0,.14,-.38+.22*gesture);
    if(i===2)part('lobbyTorch',...hand,side*.09,.35-lift*1.25,0,.86);
    if(gun)part('culverin',sway-.181,breath+.123+gesture*.067,-.046,Math.PI-.179,.13+gesture*.16,0,.811);
  }
  spr(-7,x,.018,z,.64*scale,.48*scale,[.09,.07,.14],.56);
}
const lab={page:'model',index:0,angle:0,spin:true,slow:false,repeat:false,age:0};
const catalog=[
  ['队长','炮手','喷火兵','步兵','医疗兵','弩手','榴弹兵','重炮兵','火焰兵','电弧兵','机枪兵','战斗摩托','重炮战车','悬浮炮艇','紫影怪','赤角怪','巨兽','爆破怪','喷吐怪','飞行怪','盾兵',...bosses.map(b=>b[0])],
  [...Object.keys(WP),...Object.keys(rigs)],['armor','rocket','grenade']
];
const pages=['model','sound','impact'];
function drawLab(t){
  const i=lab.index;
  if(lab.page==='impact'){
    put('flat',0,0,16,40,WH,0,-1,0,0,1,36);
    spr(-6,0,.045,0,2.27,2.27,[1,.8,.42],.62);
    drawRounds();drawParticles();return;
  }
  put('dais',0,0,0);
  if(lab.page==='sound'){
    const key=catalog[1][i];
    if(rigs[key])drawRig(key,0,0,key==='skiff'?.63:0,.82,Math.PI*.71);
    else{
      const name='g_'+key,mesh=MESH[name];
      // Align the barrel's midpoint with the platter, independent of grip offset.
      if(!mesh.display){
        let lo=Infinity,hi=-Infinity;
        for(let j=2;j<mesh.length;j+=10){lo=Math.min(lo,mesh[j]);hi=Math.max(hi,mesh[j])}
        mesh.display={mid:(hi+lo)/2,scale:Math.min(3.6,2.44/(hi-lo))};
      }
      const {mid,scale}=mesh.display;
      put(name,-mid*scale,1.12-1.09*scale,0,scale,WH,Math.PI*.5);
    }
  }else if(i<3)lobbyFighter(i,0,0,1,0,t);
  else if(i<11)man(0,0,t,0,Math.PI,false,1,0,null,{role:i-3,gun:['pistol','pistol','rail','grenade','rocket','flame','arc','mg'][i-3]});
  else if(i<14)drawRig(Object.keys(rigs)[i-11],0,0,i===13?.67:0,.85,Math.PI);
  else if(i<21){
    const k=i-14,s=k===2?.76:1.04,h=k===5?.6:0;
    put(['foe','dash','big','bomb','spit','flyer','foe'][k],0,h,0,s);
    if(k!==5)legs(0,.57*s,0,s,s,KIND[k],Math.PI,0,t,0,.14,'fthigh','fshin');
    if(k===6)put('guardPlate',0,0,0,s);
  }else return drawBoss({kind:i-21,x:0,z:0,t,phase:t*1.6,call:-2,recoil:-2,lift:0,s:[.425,.39,.49,.53][i-21]});
}
function labPlay(){
  unlock();
  lab.age=0;lab.running=true;S.reports={};S.fx=[];S.shots=[];S.boomUntil=0;
  const key=catalog[pages.indexOf(lab.page)][lab.index],r=rigs[key];
  lab.key=key;lab.gun=r?.w||key;
  if(lab.page==='impact'){
    const speed=r?.speed||(key==='grenade'?36:48);
    S.shots.push({w:lab.gun,vehicle:r?key:null,x:0,z:-17,start:-17,max:0,speed,y:1.4});
  }
  labReport();
}
function labReport(){
  const r=rigs[lab.key];
  gunSound(lab.gun,0,1,lab.key,r?.period);
}
function updateLab(dt){
  if(lab.page==='model'){if(lab.spin&&!lab.drag)lab.angle+=dt*.61;return}
  if(!lab.running)return;
  const d=dt*(lab.page==='impact'&&lab.slow?.35:1);
  lab.age+=d;
  if(lab.page==='sound'){
    if(lab.repeat||lab.age<1.6)labReport();else lab.running=false;
    return;
  }
  fxStep(d);
  const shot=S.shots[0];
  if(shot&&(shot.z+=d*shot.speed)>=0){
    shot.z=0;shellImpact(shot);
    if(shot.vehicle!=='armor')explosionSound();
    S.shots=[];
  }
  if(lab.age>2.22){if(lab.repeat)labPlay();else lab.running=false}
}
function labToggle(){
  $('spin').textContent=lab.spin?'暂停旋转':'自动旋转';
  $('repeat').setAttribute('aria-pressed',lab.repeat);
  $('slow').setAttribute('aria-pressed',lab.slow);
  $('labMute').textContent=save.mute?'开启声音':'静音';
}
function chooseLab(index){
  lab.index=index;lab.angle=0;lab.running=false;lab.drag=null;
  const row=catalog[pages.indexOf(lab.page)];
  [...$('choices').children].forEach((b,j)=>b.setAttribute('aria-pressed',index===j));
  $('labTitle').textContent=lab.page==='model'?row[index]:(rigs[row[index]]?.name||WP[row[index]].n);
  if(lab.page!=='model')labPlay();
}
function labPage(page){
  lab.page=page;lab.repeat=false;lab.slow=false;lab.spin=!calm;lab.drag=null;
  const model=page==='model',impact=page==='impact';
  $('spin').hidden=$('resetAngle').hidden=!model;
  $('repeat').hidden=$('again').hidden=$('labMute').hidden=model;
  $('slow').hidden=!impact;
  $('again').textContent=impact?'发射一次':'重新试听';
  $('labHint').textContent=model?'左右拖动查看模型':impact?'独立落点 · 无敌人干扰':'点击武器试听开火声';
  [...$('labTabs').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.page===page));
  const list=$('choices');list.replaceChildren();
  catalog[pages.indexOf(page)].forEach((key,i)=>{
    const b=document.createElement('button');
    b.textContent=model?key:rigs[key]?.name||WP[key].n;
    b.onclick=()=>chooseLab(i);list.append(b);
  });
  list.scrollTop=0;labToggle();chooseLab(0);
}
$('debug').onclick=()=>{
  silenceMusic();newGame(1);mode='lab';show('');$('top').hidden=true;
  $('lab').hidden=false;labPage('model');
};
$('labBack').onclick=()=>{lab.running=false;$('lab').hidden=true;home()};
$('labTabs').onclick=e=>{if(e.target.dataset.page)labPage(e.target.dataset.page)};
$('again').onclick=labPlay;
$('labMute').onclick=()=>{save.mute=!save.mute;store();labToggle();if(!save.mute)labPlay()};
$('spin').onclick=()=>{lab.spin=!lab.spin;labToggle()};
$('resetAngle').onclick=()=>{lab.angle=0;lab.spin=false;labToggle()};
$('repeat').onclick=()=>{lab.repeat=!lab.repeat;labToggle();if(lab.repeat&&!lab.running)labPlay()};
$('slow').onclick=()=>{lab.slow=!lab.slow;labToggle();if(!lab.running)labPlay()};
$('c').addEventListener('pointerdown',e=>{
  if(mode!=='lab'||lab.page!=='model')return;
  lab.drag={id:e.pointerId,x:e.clientX};lab.spin=false;labToggle();e.target.setPointerCapture(e.pointerId);
});
$('c').addEventListener('pointermove',e=>{
  if(lab.drag?.id!==e.pointerId)return;
  lab.angle+=(e.clientX-lab.drag.x)*.014;lab.drag.x=e.clientX;
});
$('c').addEventListener('lostpointercapture',()=>lab.drag=null);
addEventListener('keydown',e=>{if(e.key==='Escape'&&mode==='lab')$('labBack').click()});
