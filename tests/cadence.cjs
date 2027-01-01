// Exercise the real Web Audio scheduling code with a deliberately uneven frame clock.
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=vm.createContext({addEventListener(){}});
for(const name of ['data','game','audio']){
  const code=fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
  vm.runInContext(name==='audio'?code.split('const unlock=')[0]:code,ctx);
}
const times=[];
const param={setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
const node=()=>({connect(n){return n},start(){},stop(){},gain:param,Q:param,frequency:param,playbackRate:param});
const audio={currentTime:0,createGain:node,createOscillator:node,createBiquadFilter:node,
  createBufferSource:()=>({...node(),start(t){times.push(t)}})};
const {weapons,rigs,fire,begin}=vm.runInContext(`({
 weapons:WP,rigs,fire:gunSound,
 begin(ctx,rate){ac=ctx;shotBuffer={};S={rate};save.mute=false}
})`,ctx);
function check(w,channel,period,rate){
  begin(audio,rate);times.length=0;
  for(let i=0,t=0;t<5;t+=[.01,.037,.022,.016][i++%4]){
    audio.currentTime=t;
    fire(w,0,t<1?1:t<3?6:20,channel,period);
  }
  assert.ok(times.length>=4);
  for(let i=1;i<times.length;i++)
    assert.ok(Math.abs(times[i]-times[i-1]-period/rate)<1e-6,channel);
}
for(const rate of [1,1.25]){
  for(const [w,v] of Object.entries(weapons))check(w,w,1/(4*v.bps),rate);
  for(const [kind,v] of Object.entries(rigs))check(v.w,kind,v.period,rate);
}
console.log('Steady cadence passed for all weapons and vehicles at both rates.');
