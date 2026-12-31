/* ================= 声音 ================= */
let ac,out,noise;
function snd(f,t=.08,type='triangle',v=.08,to=f){
  if(save.mute||!ac)return;const o=ac.createOscillator(),a=ac.createGain(),n=ac.currentTime;
  o.type=type;o.frequency.setValueAtTime(f,n);o.frequency.exponentialRampToValueAtTime(Math.max(30,to),n+t);
  a.gain.setValueAtTime(v,n);a.gain.exponentialRampToValueAtTime(.001,n+t);o.connect(a).connect(out);o.start(n);o.stop(n+t);
}
function hiss(t,v,f,type='bandpass'){ // 短噪声，做敲击的质感
  if(save.mute||!ac)return;const b=ac.createBufferSource(),q=ac.createBiquadFilter(),a=ac.createGain(),n=ac.currentTime;
  b.buffer=noise;q.type=type;q.frequency.value=f;a.gain.setValueAtTime(v,n);a.gain.exponentialRampToValueAtTime(.001,n+t);b.connect(q).connect(a).connect(out);b.start(n,Math.random()*.5,t);
}
const unlock=()=>{try{
  if(!ac){ac=new AudioContext();out=ac.createDynamicsCompressor();const m=ac.createGain();m.gain.value=1.5;out.connect(m).connect(ac.destination);
    noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  if(ac.state!=='running')ac.resume().catch(()=>{})}catch(e){}};
addEventListener('pointerdown',unlock);addEventListener('keydown',unlock);
// 命中音：同一瞬间的多次命中合成一声（更响），排队的不会丢
const HIT={foe:{n:0,cd:0},brute:{n:0,cd:0},chest:{n:0,cd:0},boss:{n:0,cd:0},gate:{n:0,cd:0,v:0}};
const HS={
  foe:v=>{hiss(.05,.16*v,1500);snd(R(330,390),.07,'sine',.11*v,170)},
  brute:v=>{hiss(.04,.12*v,4200);snd(R(900,1000),.08,'triangle',.08*v,620)},
  chest:v=>{hiss(.04,.16*v,900);snd(R(230,260),.07,'square',.06*v,150)},
  boss:v=>{hiss(.07,.2*v,600);snd(R(200,230),.1,'sawtooth',.07*v,95)},
  gate:v=>{const g=HIT.gate.v,f=g<0?clamp(420+g*3,240,420):clamp(620+g*5,620,1250);snd(f,.07,'triangle',.12*v,f*1.12);hiss(.02,.06*v,5000)}};
function hitSounds(dt){for(const k in HIT){const h=HIT[k];h.cd-=dt;if(h.n&&h.cd<=0){HS[k](Math.min(1.5,.75+h.n*.09));h.n=0;h.cd=.05}}}

/* ================= 背景音乐：代码作曲，按小节排演奏 ================= */
// 旋律每个字符是一个八分音符：数字/字母 = 小调音阶级数（十六进制），- 延长，. 休止
const SCALE=[0,2,3,5,7,8,10],MAJOR=[0,2,4,5,7,9,11];
const SONG={
  calm:{bpm:104,maj:1,ch:[0,3,0,4,5,3,4,0],mel:['4---7-9-','a---7---','9-7-4---','6---8---','9---7-5-','a-9-7---','8-6-4-6-','7-------']},
  run:{bpm:128,maj:1,ch:[0,3,0,4,0,3,1,4,5,3,0,4,5,3,4,4],mel:['4.457-9-','a-9.7-5-','7.4.2.4-','6-5.4---','4.457-9-','c-a.9.a-','a.8.7.5-','6.8.b---','9-7.9.c-','a-7.5---','9.9.b-9-','8---6.8-','9-7.5.7-','a.a.c-a-','b-8.6.8-','b.b.b---']},
  boss:{bpm:148,ch:[0,0,5,6,0,0,3,6],mel:['7.7.4.7-','9-8.7.4-','9.9.7.5-','8---6.8-','7.7.4.7-','b-9.7---','a.a.7.5-','8.a.8.6-']}};
function kit(c,dst,ns){
  const note=(f,t,len,type,v,cut,at=.008)=>{const o=c.createOscillator(),q=c.createBiquadFilter(),a=c.createGain();o.type=type;o.frequency.value=f;q.type='lowpass';q.frequency.setValueAtTime(cut,t);q.frequency.exponentialRampToValueAtTime(Math.max(120,cut*.4),t+len);
    a.gain.setValueAtTime(.0001,t);a.gain.exponentialRampToValueAtTime(v,t+at);a.gain.exponentialRampToValueAtTime(.0008,t+len);o.connect(q).connect(a).connect(dst);o.start(t);o.stop(t+len+.02)};
  const drum=(t,f,type,v,len)=>{const b=c.createBufferSource(),q=c.createBiquadFilter(),a=c.createGain();b.buffer=ns;q.type=type;q.frequency.value=f;a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0008,t+len);b.connect(q).connect(a).connect(dst);b.start(t,Math.random()*.4,len+.02)};
  const kick=(t,v)=>{const o=c.createOscillator(),a=c.createGain();o.frequency.setValueAtTime(150,t);o.frequency.exponentialRampToValueAtTime(46,t+.11);a.gain.setValueAtTime(v,t);a.gain.exponentialRampToValueAtTime(.0008,t+.2);o.connect(a).connect(dst);o.start(t);o.stop(t+.22)};
  const wood=(f,t,v)=>{note(f,t,.42,'sine',v,4000,.003);note(f*3.98,t,.07,'sine',v*.22,6000,.002)};            // 木琴：基音加极短的泛音
  const horn=(f,t,len,v)=>{note(f,t,len,'sawtooth',v,1150,.035);note(f*1.004,t,len,'sawtooth',v*.8,950,.045);note(f,t,len,'triangle',v*.9,1400,.03)}; // 铜管：滤掉尖的高频
  return{note,drum,kick,wood,horn};
}
// 主界面与闯关：木琴 + 柔和铜管 + 圆低音 + 行进鼓
function bright({note,drum,kick,wood,horn},hz,G,i,e,t0,root,kind,alt){
  const run=kind==='run',lo=root>2?-1:0;
  const m=G.mel[i];for(let k=0;k<8;k++){const h=m[k];if(h==='.'||h==='-')continue;let n=1;while(m[k+n]==='-')n++;const d=parseInt(h,16),t=t0+k*e;
    if(run){if(alt&&i<8){wood(hz(d,1),t,.13);wood(hz(d,0),t,.07)}else{horn(hz(d,0),t,n*e*1.05,.07);wood(hz(d,1),t,.06)}}
    else{wood(hz(d,1),t,.15);note(hz(d,0),t,n*e*1.1,'triangle',.045,1500,.02)}}
  if(!run){
    for(const d of[0,2,4])note(hz(root+d,lo),t0,e*8.3,'triangle',.04,1000,.18);
    for(const k of[0,3,4,6])note(hz(root+(k===6?4:0),lo-1),t0+k*e,e*1.5,'triangle',.17,600,.01);
    for(const[k,d]of[[1,2],[2,4],[5,4],[7,2]])wood(hz(root+d,lo+1),t0+k*e,.035);
    for(let k=0;k<8;k++)drum(t0+k*e,5200,'bandpass',k%2?.045:.02,.05);kick(t0,.16);kick(t0+4*e,.13);drum(t0+2*e,1900,'bandpass',.05,.06);drum(t0+6*e,1900,'bandpass',.05,.06);return}
  // 闯关：弦乐短弓推进
  for(let k=0;k<8;k++){const a=k%4===0?1:k%2?.55:.75;note(hz(root,lo-1),t0+k*e,e*.62,'sawtooth',.13*a,620,.006);note(hz(root+4,lo-1),t0+k*e,e*.5,'sawtooth',.05*a,800,.006);note(hz(root,lo-1)/2,t0+k*e,e*.8,'sine',.12*a,400,.008)}
  for(const k of[0,3])for(const d of[0,2,4])horn(hz(root+d,lo),t0+k*e,e*.9,.018);                                   // 和弦重音
  kick(t0,.42);kick(t0+3*e,.26);kick(t0+4*e,.38);
  const tom=(t,f,v)=>{note(f,t,.22,'sine',v,900,.002);drum(t,420,'lowpass',v*.8,.07)};if(i%2)for(const[k,f]of[[5,150],[6,125],[7,100]])tom(t0+k*e,f,.2);
  // 军鼓十六分行进，重音在二、四拍
  const p=i%4===3?[0,0,1,0,3,0,1,1,0,1,1,0,3,2,2,3]:[0,0,1,0,3,0,0,1,0,0,1,0,3,0,1,1];
  p.forEach((v,k)=>{if(!v)return;const t=t0+k*e/2,g=[0,.05,.11,.21][v];drum(t,2300,'bandpass',g,.05+.03*v);if(v>2)note(185,t,.08,'triangle',.1,900,.002)});
  if(i%8===0)drum(t0,4800,'bandpass',.12,.9);
}
function playBar(c,dst,ns,t0,kind,bar,key){
  const K=kit(c,dst,ns);
  const G=SONG[kind],i=bar%G.ch.length,e=30/G.bpm,hz=(d,o)=>220*Math.pow(2,((G.maj?MAJOR:SCALE)[((d%7)+7)%7]+12*Math.floor(d/7)+key)/12+o),root=G.ch[i];
  const{note,drum,kick}=K;
  if(G.maj)return bright(K,hz,G,i,e,t0,root,kind,Math.floor(bar/G.ch.length)%2);
  // 主旋律
  const m=G.mel[i];for(let k=0;k<8;k++){const h=m[k];if(h==='.'||h==='-')continue;let n=1;while(m[k+n]==='-')n++;const d=parseInt(h,16),t=t0+k*e,l=n*e;
    if(kind==='calm'){note(hz(d,1),t,l*1.5,'sine',.13,5000);note(hz(d,2),t,l*.7,'sine',.03,6000)}
    else{note(hz(d,1),t,l*1.05,'square',.06,kind==='boss'?2600:2200);note(hz(d,1)*1.005,t,l*1.05,'sawtooth',.035,2400)}}
  // 和弦铺底
  for(const d of[0,2,4])note(hz(root+d,root>2?-1:0),t0,e*8.2,'triangle',kind==='calm'?.055:.032,1400,kind==='calm'?.25:.05);
  if(kind==='calm'){note(hz(root,root>2?-2:-1),t0,e*7,'triangle',.13,700,.03);for(let k=0;k<8;k++)note(hz(root+[0,2,4,7,4,2,4,2][k],root>2?0:1),t0+k*e,e*1.6,'triangle',.032,2600);return}
  // 低音、琶音、鼓
  const bo=root>2?-2:-1;
  for(let k=0;k<8;k++){note(hz(root+(k===6?4:k===3&&kind==='boss'?7:0),bo),t0+k*e,e*.85,'sawtooth',.13,kind==='boss'?900:620);
    if(kind==='run')note(hz(root+[0,4,2,7,4,2,7,4][k],root>2?0:1),t0+k*e+e/2,e*.7,'triangle',.035,3000);
    drum(t0+k*e,8000,'highpass',k%2?.05:.028,.04);if(kind==='boss')drum(t0+k*e+e/2,9000,'highpass',.025,.03)}
  for(const k of kind==='boss'?[0,2,3,4,6,7]:[0,2,4,6])kick(t0+k*e,.3);
  for(const k of[2,6]){drum(t0+k*e,1700,'bandpass',.24,.13);note(190,t0+k*e,.09,'triangle',.09,1200,.002)}
  if(i%8===7)for(let k=0;k<4;k++)drum(t0+(6+k/2)*e,2100,'bandpass',.1+k*.04,.08);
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
let mbus,mt=0,mbar=0,mkind='',jEnd=0,jbus;
// 结局音乐：背景音乐立刻淡出，短曲放完再接回主界面音乐
function ending(win){
  if(!save.music||!ac||ac.state!=='running'||!mbus){win?snd(400,.8,'triangle',.12,1200):snd(300,.8,'triangle',.12,90);return}
  if(!jbus){jbus=ac.createGain();jbus.gain.value=.85;jbus.connect(ac.destination);jbus.connect(mbus.rev)}
  const t=ac.currentTime+.05;mbus.gain.cancelScheduledValues(t);mbus.gain.setTargetAtTime(0,t,.05);jEnd=t+jingle(ac,jbus,noise,t,win);mt=jEnd;mkind='';jbus.gain.cancelScheduledValues(t);jbus.gain.setValueAtTime(.85,t);
}
function music(){
  if(!ac||ac.state!=='running')return;
  if(!mbus){mbus=ac.createGain();mbus.gain.value=0;mbus.connect(ac.destination);
    const v=ac.createConvolver(),w=ac.createGain(),n=Math.floor(ac.sampleRate*1.1),b=ac.createBuffer(2,n,ac.sampleRate);for(let c=0;c<2;c++){const d=b.getChannelData(c);let y=0;for(let i=0;i<n;i++){y+=((Math.random()*2-1)-y)*.35;d[i]=y*Math.pow(1-i/n,3)}}
    v.buffer=b;w.gain.value=.22;mbus.rev=v;mbus.connect(v).connect(w).connect(ac.destination)} // 一点空间混响，听起来不那么干
  if(jbus&&(!save.music||mode==='play'&&!S.over))jbus.gain.setTargetAtTime(0,ac.currentTime,.06); // 关音乐或马上开下一关时收掉短曲
  if(jEnd&&(mode==='play'&&!S.over)){jEnd=0;mt=0}
  mbus.gain.setTargetAtTime(!save.music||ac.currentTime<jEnd-.05?0:mode==='pause'?.28:.85,ac.currentTime,.12);
  if(!save.music){mt=0;return}
  const k=S&&(mode==='play'||mode==='pause')?(S.boss?'boss':'run'):'calm',L=S?S.L:selL;
  if(mt<ac.currentTime){mt=ac.currentTime+.06;if(!mkind)mbar=0}
  while(mt<ac.currentTime+.3){if(k!==mkind){mkind=k;mbar=0}playBar(ac,mbus,noise,mt,k,mbar++,[0,2,-2,3,-3,1,-1,4,-4,-5][chap(L)%10]);mt+=240/SONG[k].bpm}
}
setInterval(music,90);

