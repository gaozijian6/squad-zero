/* ================= 声音 ================= */
let ac,out,noise;
function snd(f,t=.08,type='triangle',v=.08,to=f){
  if(save.mute||!ac)return;const o=ac.createOscillator(),a=ac.createGain(),n=ac.currentTime;
  o.type=type;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(Math.max(30,to),n+t);
  a.gain.setValueAtTime(v,n);a.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(a).connect(out);o.start(n);o.stop(n+t);
}
function hiss(t,v,f,type='bandpass',n=ac?.currentTime){ // 短噪声，做敲击的质感
  if(save.mute||!ac)return;const b=ac.createBufferSource(),q=ac.createBiquadFilter(),a=ac.createGain();
  b.buffer=noise;q.type=type;q.frequency.value=f;a.gain.setValueAtTime(v,n);a.gain.exponentialRampToValueAtTime(.001,n+t);b.connect(q).connect(a).connect(out);b.start(n,Math.random()*.5,t);
}
let shotBuffer;
function loadShot(ctx){
  const bytes=Uint8Array.from(atob(SHOT_PCM),c=>c.charCodeAt(0));
  const pcm=new DataView(bytes.buffer),buffer=ctx.createBuffer(1,bytes.length/2,22050);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=pcm.getInt16(i*2,true)/32768;
  return buffer;
}
// Lower automatic fire briefly so pickup and ability cues cut through.
let duckUntil=0;
function cue(kind){
  if(!ac||save.mute)return;
  duckUntil=ac.currentTime+.21;
  switch(kind){
    case 'break':
      hiss(.13,.055,1400);snd(460,.12,'sine',.036,630);break;
    case 'power':
      snd(275,.22,'sine',.108,550);snd(550,.24,'sine',.055,825);break;
    case 'crate':
      hiss(.11,.07,920);snd(340,.27,'triangle',.16,1380);break;
    case 'gate':
      snd(330,.21,'sine',.095,495);snd(660,.18,'sine',.046,825);break;
  }
}
// One short report per firing group. Keep continuous fire and explosions independent.
function thump(hz,end,level,duration,t=ac.currentTime){
  const o=ac.createOscillator(),a=ac.createGain();
  o.frequency.setValueAtTime(hz,t);
  o.frequency.exponentialRampToValueAtTime(end,t+duration*.72);
  a.gain.setValueAtTime(0,t);
  a.gain.linearRampToValueAtTime(level,t+.004);
  a.gain.exponentialRampToValueAtTime(.0001,t+duration);
  o.connect(a).connect(out);o.start(t);o.stop(t+duration);
}
// One audio clock per equipped weapon. Look ahead one frame to keep
// transients on the audio timeline even when rendering times fluctuate.
function gunSound(w,x=0,count=1,channel=w,period=1/(4*WP[w].bps)){
  if(!ac||save.mute)return;
  const now=ac.currentTime,clocks=S.reports??={};
  const beat=period/Math.min(S.rate,RCAP);
  const clock=clocks[channel]??={next:now,beat};
  if(clock.beat!==beat){
    clock.next+=beat-clock.beat;
    clock.beat=beat;
  }
  if(clock.next>now+.04)return;
  const t=Math.max(now,clock.next);
  clock.next=t+beat;
  const density=Math.min(1,Math.log2(count)/4);
  const level=(t<duckUntil?.48:1)/Math.sqrt(1+.38*(Object.keys(clocks).filter(k=>clocks[k].next>now).length-1));
  if(w==='flame'){
    const source=ac.createBufferSource(),filter=ac.createBiquadFilter(),gain=ac.createGain();
    source.buffer=noise;filter.type='lowpass';filter.frequency.value=820;
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(.096*level,t+.06);
    gain.gain.linearRampToValueAtTime(0,t+.26);
    source.connect(filter).connect(gain).connect(out);source.start(t,Math.random()*.55,.26);
    return;
  }
  const heavy=w==='grenade'||w==='rocket',rail=w==='rail';
  if(heavy){
    thump(channel==='armor'?154:205,62,.092*level,.16,t);
    hiss(.18,.084*level,600,'lowpass',t);return;
  }
  const when=t;
  const src=ac.createBufferSource(),vol=ac.createGain(),eq=ac.createBiquadFilter();
  eq.type='peaking';eq.frequency.value=1810;eq.Q.value=1.35;eq.gain.value=-5;
  src.buffer=shotBuffer??=loadShot(ac);
  const pitch=rail?.88:w==='shotgun'?.82:w==='mg'?1.07:1;
  src.playbackRate.value=pitch;
  const peak=(rail?.37:.32)*level*(.83+.12*density);
  vol.gain.setValueAtTime(peak,when);
  vol.gain.setValueAtTime(peak,when+.029);
  vol.gain.exponentialRampToValueAtTime(.0001,when+(rail?.22:.16)+.026*density);
  src.connect(eq).connect(vol);
  if(ac.createStereoPanner){
    const pan=ac.createStereoPanner();
    pan.pan.value=Math.max(-.48,Math.min(.48,x*.17+Math.sin(t*beat*12)*density*.23));
    vol.connect(pan).connect(out);
  }else vol.connect(out);
  src.start(when);src.stop(when+.24);
  thump(rail?200:168,69,.156*peak,.105,when);
}
const unlock=()=>{try{
  if(!ac){ac=new AudioContext();
    ac.onstatechange=()=>{
      syncLobbySound();
      if(ac.state==='running')music();
    };
    out=ac.createDynamicsCompressor();const m=ac.createGain();m.gain.value=1.5;out.connect(m).connect(ac.destination);
    noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  if(ac.state!=='running')ac.resume().catch(()=>{})}catch(e){}};
// The music button handles its own click so the first tap cannot unlock and mute at once.
function unlockFromInput(e){
  if(e.target?.closest?.('#mus,#lobbySound'))return;
  if(!ac||ac.state!=='running')unlock();
}
addEventListener('pointerdown',unlockFromInput);
addEventListener('pointerup',unlockFromInput);
addEventListener('keydown',unlockFromInput);
// Group simultaneous hits into a single soft confirmation. Never queue a drumroll.
const HIT={foe:{n:0},brute:{n:0},chest:{n:0},boss:{n:0}};
function hitSounds(dt){
  S.hitWait=Math.max(0,(S.hitWait||0)-dt);
  const kind=HIT.boss.n?'boss':HIT.brute.n?'brute':HIT.foe.n?'foe':HIT.chest.n?'chest':null;
  if(!kind)return;
  for(const h of Object.values(HIT))h.n=0;
  const enemy=kind!=='chest';
  if(save.mute||!ac||(S.hitWait&&(!enemy||S.lastEnemyHit)))return;
  S.lastEnemyHit=enemy;
  S.hitWait=enemy?.11:.17;
  if(enemy){
    const heavy=kind==='boss'||kind==='brute';
    thump(heavy?225:310,heavy?88:124,heavy?.10:.084,.084);
    hiss(.078,.13,heavy?940:1280);
  }else{
    thump(260,162,.044,.065);
    hiss(.055,.064,820);
  }
}
// Independent from the smaller blasts so a nearby grenade cannot suppress the tank.
function tankBlastSound(){
  if(!ac||save.mute)return;
  const t=ac.currentTime;
  duckUntil=t+.27;
  thump(181,39,.225,.52,t);
  thump(103,34,.123,.73,t+.068);
  hiss(.155,.19,1780,'bandpass',t);
  hiss(.57,.57,1050,'lowpass',t+.014);
  hiss(.93,.47,435,'lowpass',t+.073);
  for(let j=0;j<6;j++)hiss(.083,.043,990+170*j,'bandpass',t+.124+j*.069);
}
function explosionSound(){
  if(!ac||save.mute||ac.currentTime<(S.boomUntil||0))return;
  S.boomUntil=ac.currentTime+.24;
  thump(146,43,.11,.245);
  hiss(.28,.135,930,'lowpass');
}
/* ================= 背景音乐：代码作曲，按小节排演奏 ================= */
// 旋律每个字符是一个八分音符：数字/字母 = 小调音阶级数（十六进制），- 延长，. 休止
const SCALE=[0,2,3,5,7,8,10],MAJOR=[0,2,4,5,7,9,11];
const SONG={
  calm:{bpm:72,maj:1,ch:[0,5,3,4,0,2,3,0],mel:['4-----7-','9---7---','7---5---','6---4---','2-----4-','6---4---','5---3---','2-------']},
  run:{bpm:140,ch:[0,0,5,6,0,0,3,4,5,6,0,0,3,3,4,4],mel:['0--02-4-','7---4---','5--57-9-','8---6---','7--79-b-','b-a-9-7-','a--a7-5-','8---b---','c--c9-7-','a--a8-6-','9-7-4-7-','9-------','a-a.a-c-','c---a---','b-b.8-6-','b---8---']},
  boss:{bpm:156,ch:[0,0,5,4,0,0,3,4],mel:['0.0.2.0-','4-2-0---','5.5.7.5-','8-6-4---','7.7.9.7-','b-9-7---','a.a.c.a-','b-8-b---']}};
function kit(c,dst,ns){
  const note=(f,t,len,type,v,cut,at=.008)=>{const o=c.createOscillator(),q=c.createBiquadFilter(),a=c.createGain();o.type=type;o.frequency.value=f;q.type='lowpass';q.frequency.setValueAtTime(cut,t);q.frequency.exponentialRampToValueAtTime(Math.max(120,cut*.4),t+len);
    a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(v,t+at);a.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(q).connect(a).connect(dst);o.start(t);o.stop(t+len+.02)};
  const drum=(t,f,type,v,len)=>{const b=c.createBufferSource(),q=c.createBiquadFilter(),a=c.createGain();b.buffer=ns;q.type=type;q.frequency.value=f;a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0008,t+len);b.connect(q).connect(a).connect(dst);b.start(t,Math.random()*.4,len+.02)};
  const kick=(t,v)=>{const o=c.createOscillator(),a=c.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(46,t+.11);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0008,t+.2);o.connect(a).connect(dst);o.start(t);o.stop(t+.22)};
  const wood=(f,t,v)=>{note(f,t,.42,'sine',v,4000,.003);note(f*3.98,t,.07,'sine',v*.22,6000,.002)};            // 木琴：基音加极短的泛音
  const horn=(f,t,len,v)=>{note(f,t,len,'sawtooth',v,1150,.035);note(f*1.004,t,len,'sawtooth',v*.8,950,.045);note(f,t,len,'triangle',v*.9,1400,.03)}; // 铜管：滤掉尖的高频
  return{note,drum,kick,wood,horn};
}
// 大厅：轻音乐。只有柔和的铺底、慢琶音和很轻的主旋律，没有鼓
function bright({note},hz,G,i,e,t0,root){
  const lo=root>2?-1:0,soft=(f,t,len,v)=>{note(f,t,len,'sine',v,2600,.03);note(f*2,t,len*.5,'sine',v*.14,3000,.02)};
  for(const d of[0,2,4,6])note(hz(root+d,lo),t0,e*9.5,'triangle',d===6?.012:.022,900,e*2.2);          // 缓缓淡入的和弦
  note(hz(root,lo-1),t0,e*8.5,'sine',.045,400,.25);                                                    // 低音只托底
  [0,4,2,7,4,2].forEach((d,k)=>soft(hz(root+d,lo+(k>2?1:0)),t0+(k*1.33)*e,1.5,.02));
  const m=G.mel[i];for(let k=0;k<8;k++){const h=m[k];if(h==='.'||h==='-')continue;let n=1;while(m[k+n]==='-')n++;soft(hz(parseInt(h,16),0),t0+k*e,n*e*1.4+.5,.055)}
}
function playBar(c,dst,ns,t0,kind,bar,key){
  const K=kit(c,dst,ns);
  const G=SONG[kind],i=bar%G.ch.length,e=30/G.bpm,hz=(d,o)=>220*Math.pow(2,((G.maj?MAJOR:SCALE)[((d%7)+7)%7]+12*Math.floor(d/7)+key)/12+o),root=G.ch[i];
  const{note,drum,kick}=K;
  if(G.maj)return bright(K,hz,G,i,e,t0,root,kind,Math.floor(bar/G.ch.length)%2);
  battle(K,hz,G,i,e,t0,root,kind==='boss');
}
// 战斗：低音弦乐十六分急奏 + 战鼓 + 厚铜管，小调
function battle({note,drum,kick,horn},hz,G,i,e,t0,root,hot){
  const lo=root>2?-2:-1,h=e/2;
  const brass=(f,t,len,v)=>{note(f,t,len,'sawtooth',v,2100,.02);note(f*1.006,t,len,'sawtooth',v*.8,1700,.03);note(f/2,t,len,'sawtooth',v*.7,900,.02)};
  const taiko=(t,v)=>{note(98,t,.34,'sine',v,600,.002);note(62,t,.42,'sine',v*.9,300,.002);drum(t,520,'bandpass',v*2.2,.08);note(210,t,.09,'triangle',v*.8,900,.002)};
  // 主旋律：铜管齐奏，低八度加厚
  const m=G.mel[i];for(let k=0;k<8;k++){const c=m[k];if(c==='.'||c==='-')continue;let n=1;while(m[k+n]==='-')n++;brass(hz(parseInt(c,16),0),t0+k*e,n*e*1.02,hot?.12:.13)}
  // 弦乐急奏：根音持续敲击，重音处跳到小三度、五度
  const os=hot?[0,0,7,0,0,1,0,0,7,0,0,1,0,4,2,1]:[0,0,0,4,0,0,2,0,0,0,0,4,0,2,4,2];
  os.forEach((d,k)=>{const a=k%4===0?1:k%2?.55:.72,f=hz(root+d,lo);note(f,t0+k*h,h*.8,'sawtooth',.1*a,1000,.004);note(f*1.008,t0+k*h,h*.8,'sawtooth',.08*a,1100,.004);note(f*2,t0+k*h,h*.7,'sawtooth',.075*a,1900,.004)});
  // 低音与和弦重击
  for(const k of[0,3,6])note(hz(root,lo)/(lo===-1?2:1),t0+k*e,e*(k===6?1.8:2.6),'triangle',.11,420,.006);
  for(const k of hot?[0,3,5]:[0,3])for(const d of[0,4,7])horn(hz(root+d,lo),t0+k*e,e*.8,.055);
  for(const d of[0,2,4])note(hz(root+d,lo+1),t0,e*8.1,'triangle',.028,1200,.08);
  // 战鼓
  (i%4===3?[1,0,.5,0,1,0,.5,.5,1,.5,0,.5,1,.6,.8,1]:[1,0,0,.55,0,0,.9,0,.5,0,.9,0,0,.55,.7,.4]).forEach((v,k)=>v&&taiko(t0+k*h,v*.15));
  for(const k of hot?[0,2,4,6]:[0,3,4])kick(t0+k*e,.24);
  for(const k of[2,6]){drum(t0+k*e,1900,'bandpass',.42,.16);drum(t0+k*e,3600,'highpass',.07,.1);note(175,t0+k*e,.1,'triangle',.14,900,.002)}
  for(let k=0;k<16;k++)drum(t0+k*h,7500,'highpass',k%4===2?.045:hot||k%2===0?.022:.012,.035);
  if(i%4===0)drum(t0,5000,'bandpass',.2,1.3);
  if(i%8===7)for(let k=0;k<8;k++)drum(t0+(4+k/2)*e,2300,'bandpass',.07+k*.025,.07);
}
// 胜负短曲：[第几拍, 音级, 拍长]
function jingle(c,dst,ns,t0,win){
  const{note,drum,kick,wood,horn}=kit(c,dst,ns),sc=win?MAJOR:SCALE,hz=(d,o)=>220*Math.pow(2,(sc[((d%7)+7)%7]+12*Math.floor(d/7))/12+o);
  if(win){const e=.165;
    for(const[k,d,n]of[[0,4,1],[1,6,1],[2,7,2],[4,8,1],[5,6,1],[6,8,2],[8,9,1],[9,8,1],[10,11,9]]){horn(hz(d,0),t0+k*e,n*e*1.05,.1);horn(hz(d-2,0),t0+k*e,n*e*1.05,.05);wood(hz(d,1),t0+k*e,.08)}
    for(const[k,ro,n]of[[0,0,4],[4,4,4],[8,0,2],[10,0,10]])for(const d of[0,2,4])horn(hz(ro+d,-1),t0+k*e,n*e,.035);
    for(const[k,d]of[[0,0],[4,-3],[8,0],[10,0]]){note(hz(d,-2),t0+k*e,.7,'sine',.3,500,.004);kick(t0+k*e,.35)}
    for(let k=0;k<20;k++)drum(t0+k*e/2,2300,'bandpass',.04+k*.007,.06);
    drum(t0+10*e,5200,'bandpass',.26,1.5);[7,9,11,14,16,18].forEach((d,k)=>wood(hz(d,1),t0+(11+k*.7)*e,.06));return 3.7}
  const e=.25;
  for(const[k,d,n]of[[0,4,1.6],[2,3,1.6],[4,2,1.6],[6,1,1],[7,0,6]]){horn(hz(d,0),t0+k*e,n*e*1.15,.085);wood(hz(d,0),t0+k*e,.05)}
  for(const[k,ro,n]of[[0,0,2],[2,-2,2],[4,-4,2],[6,-3,1],[7,0,6]])for(const d of[0,2,4])note(hz(ro+d,-1),t0+k*e,n*e*1.2,'triangle',.045,800,.05);
  for(const k of[0,4,7])note(hz(0,-2),t0+k*e,.8,'sine',.24,300,.004);
  return 3.4;
}
// Dry music, reverb and result cues share one output, independent of effects.
let musicOut,mbus,mt=0,mbar=0,mkind='',jEnd=0,jbus;
// 结局音乐：背景音乐立刻淡出，短曲放完再接回主界面音乐
function initMusicOutput(){
  if(!musicOut){musicOut=ac.createGain();musicOut.connect(ac.destination)}
  if(!mbus){mbus=ac.createGain();mbus.gain.value=0;mbus.connect(musicOut);
    const v=ac.createConvolver(),w=ac.createGain(),n=Math.floor(ac.sampleRate*1.1),b=ac.createBuffer(2,n,ac.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);let y=0;for(let i=0;i<n;i++){y+=((Math.random()*2-1)-y)*.35;d[i]=y*Math.pow(1-i/n,3)}}
    v.buffer=b;w.gain.value=.22;mbus.rev=v;mbus.connect(v).connect(w).connect(musicOut)} // 一点空间混响，听起来不那么干
}
// A single pickup into the first volley, never scheduled by the music loop.
function openingCue(ctx,dest,at){
  const {note}=kit(ctx,dest,null);
  for(const [offset,hz,span] of [[0,329.63,.21],[.105,493.88,.22],[.215,587.33,.23],[.36,739.99,.49]]){
    note(hz,at+offset,span,'triangle',.089,1950,.014);
    note(hz/2,at+offset,span+.05,'sine',.064,960,.018);
  }
  for(const f of [146.83,220,293.66])note(f,at+.36,.53,'triangle',.043,1050,.032);
}
function battleStart(){
  unlock();silenceMusic();
  if(!ac||!save.music)return;
  const start=ac.currentTime+.025;
  openingCue(ac,ac.destination,start);
  duckUntil=start+.8;
}
function ending(win){
  if(!save.music||!ac||ac.state!=='running'){win?snd(400,.8,'triangle',.12,1200):snd(300,.8,'triangle',.12,90);return}
  initMusicOutput();
  if(!jbus){jbus=ac.createGain();jbus.connect(musicOut);jbus.connect(mbus.rev)}
  const t=ac.currentTime;
  // Reopen the output for the result cue only, even before the panel appears.
  for(const [bus,level] of [[mbus,0],[musicOut,1],[jbus,.85]]){
    bus.gain.cancelScheduledValues(t);
    bus.gain.setValueAtTime(level,t);
  }
  jEnd=t+jingle(ac,jbus,noise,t,win);
  mt=jEnd;mkind='';
}
function silenceMusic(){
  if(musicOut){
    const g=musicOut.gain,t=ac.currentTime;
    g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(0,t+.025);
  }
  mt=0;mbar=0;mkind='';jEnd=0;
  if(jbus){jbus.gain.cancelScheduledValues(ac.currentTime);jbus.gain.value=0}
}
function music(){
  if(mode==='play'||mode==='pause'||mode==='lab')return;
  if(!ac||ac.state!=='running')return;
  initMusicOutput();
  musicOut.gain.setTargetAtTime(save.music?1:0,ac.currentTime,.03);
  mbus.gain.setTargetAtTime(ac.currentTime<jEnd-.05?0:.7,ac.currentTime,.12);
  if(!save.music){mt=0;return}
  const k='calm',L=S?S.L:selL;
  if(mt<ac.currentTime){mt=ac.currentTime+.06;if(!mkind)mbar=0}
  while(mt<ac.currentTime+.3){if(k!==mkind){mkind=k;mbar=0}playBar(ac,mbus,noise,mt,k,mbar++,[0,2,-2,3,-3,1,-1,4,-4,-5][chap(L)%10]);mt+=240/SONG[k].bpm}
}
setInterval(music,90);

