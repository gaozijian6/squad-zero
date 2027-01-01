// Run with node tests/game.cjs. Use the actual game rules without a WebGL context.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const noop=()=>{};
let tankSounds=0;
const ctx=vm.createContext({tankBlastSound:()=>tankSounds++,explosionSound:noop,gunSound:noop,snd:noop,hiss:noop,cue:noop,ending:noop,hitSounds:noop,
  HIT:{foe:{n:0},chest:{n:0}}});
for(const file of ['data','game']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js',file+'.js'),'utf8'),ctx);
}
const game=vm.runInContext(`({
  reset(){mode='play';newGame(1);S.intro=0;S.cd=100;S.next=100;return S},
  step,steer,foe,door,contact,spawn,hurt,INTRO,SPEED,
  fire(x=0){S.shots.push({x,z:0,speed:70,vx:0,max:36,d:10,w:'pistol'})}
})`,ctx);

for(const fps of [25,60,120]){
  const s=game.reset();
  game.steer(.73);
  for(let i=0;i<fps;i++)game.step(1/fps);
  assert.ok(Math.abs(s.px-.73)<.001);
  s.keys.add('KeyA');
  for(let i=0;i<fps/5;i++)game.step(1/fps);
  s.keys.clear();
  game.step(.04);
  assert.ok(Math.abs(s.px+1.27)<.001);
  game.steer(100);
  for(let i=0;i<fps;i++)game.step(1/fps);
  assert.ok(s.px<s.hw);
}
assert.ok(game.contact(-2,-2,4,4,.3)<.5);
assert.equal(game.contact(1,-2,0,4,.3),Infinity);
const far=()=>game.foe(0,2.9,5);
let s=game.reset();
const back=far(),front=game.foe(0,1.6,5);
game.fire();game.step(.04);
assert.ok(front.hp<=0);
assert.equal(back.hp,5);
assert.equal(s.kills,1);
assert.ok(!s.fx.some(f=>f.k==='goo'));
assert.ok(s.hw>=6.4);

s=game.reset();
game.door(1.1,.5,'+',1);
const gate=s.gates[0],enemy=far();
game.fire();game.step(.04);
assert.equal(gate.v,1);
assert.ok(enemy.hp<=0);

s=game.reset();
s.chests.push({x:0,z:-2,hp:1,hit:0});
game.step(.04);
assert.equal(s.n,6);
s=game.reset();
game.foe(1.2,1,10);
for(let i=0;i<6;i++)game.step(.04);
assert.equal(s.n,6);
console.log('Movement, first contact, gate, near miss and rear collision checks passed.');

for(const fps of [25,60,120]){
  const tick=seconds=>{for(let i=0;i<Math.round(seconds*fps);i++)game.step(1/fps)};
  for(const action of ['stay','dodge','shoot']){
    const player=game.reset();
    const attacker=game.foe(3.8,7,5);
    for(let i=0;i<fps*2&&!attacker.attack;i++)game.step(1/fps);
    assert.ok(attacker.attack);
    assert.equal(player.n,6);
    if(action==='dodge')game.steer(-3);
    if(action==="shoot")game.fire(attacker.x);
    tick(.85);
    assert.equal(player.n,action==='stay'?5:6,action);
    if(action==='stay'){
      tick(2);
      assert.ok(player.n<5);
      assert.ok(attacker.z>0);
    }
    if(action==='shoot')assert.equal(player.kills,1);
  }
}
console.log('Pursuit, repeated attacks, dodge and interruption passed.');

for(const fps of [25,60,120]){
  const run=game.reset();
  for(let k=0;k<7;k++)game.foe(0,29,100,k);
  game.foe(0,3,100,0);
  for(let i=0;i<fps;i++)game.step(1/fps);
  assert.ok(Math.abs(run.dist-game.SPEED)<1e-6);
  for(const f of run.foes.slice(0,7))assert.ok(Math.abs(f.z+run.dist-29)<1e-6);
  const guard=run.foes[6];
  game.hurt(guard,10);assert.equal(guard.hp,95.5);
  game.hurt(guard,10);assert.equal(guard.hp,85.5);
}
const opening=game.reset();
opening.intro=game.INTRO;opening.next=0;
for(let i=0;i<27;i++)game.step(1/60);
assert.ok(opening.foes[0].z<20);
assert.ok(opening.foes.length>=14);
assert.ok(new Set(opening.foes.map(f=>f.k)).size>=4);
console.log('Pacing, first wave and shield break passed.');

const defense=game.reset();
defense.i=1;
game.spawn('row');
defense.cd=100;
for(let i=0;i<80;i++)game.step(.025);
const fixed=defense.gates[0],enemyZ=defense.foes[0].z;
const position=[fixed.x,fixed.z];
game.steer(fixed.x);
for(let i=0;i<20;i++)game.step(.025);
assert.equal(fixed.x,position[0]);
assert.ok(Math.abs(fixed.z-position[1]+game.SPEED*.5)<1e-6);
assert.ok(defense.foes[0].z<enemyZ);
while(defense.t<fixed.until)game.step(.025);
assert.ok(fixed.used);
assert.ok(!defense.gates.includes(fixed));
console.log('Stationary defense and moving gate passed.');

const results=[];
ctx.ending=win=>results.push(win);
const finalWave=game.reset();
finalWave.final=1;
game.foe(0,2,5);
game.foe(0,3,5);
game.fire();game.step(.04);
assert.deepEqual(results,[]);
game.fire();game.step(.04);
assert.equal(finalWave.won,true);
assert.deepEqual(results,[true]);
ctx.panel=noop;ctx.ac=null;
for(let i=0;i<46;i++)game.step(.04);
assert.deepEqual(results,[true]);
console.log('Victory plays once on the last hit, before the result panel.');

const battle=vm.runInContext('({boss,lose,bossStep})',ctx);
for(const [kind,move] of ['pounce','beam','bomb','call'].entries()){
  const run=game.reset();run.final=1;run.i=run.segs.length;
  battle.boss(kind);
  const b=run.boss;
  b.z=12;b.cd=0;
  game.step(.01);
  assert.equal(b.action.move,move);
  if(kind===0)game.steer(3.8);
  for(let t=0;t<116;t++)game.step(.01);
  if(kind===0){
    assert.ok(b.z<3);
    assert.equal(run.n,6);
    for(let t=0;t<125;t++)game.step(.01);
    assert.equal(b.z,12);
  }
  if(kind===1)assert.ok(run.n<6);
  if(kind===2)assert.equal(run.drops.length,1);
  if(kind===3)assert.equal(run.foes.length,3);
}
const squad=game.reset();
battle.lose(2,0);
for(let i=0;i<125;i++)game.step(.025);
assert.equal(squad.n,5);
assert.equal(squad.wounded,1);
console.log('Boss patterns, evasion, recovery and medic checks passed.');


const specialists=game.reset();
game.foe(0,15,100);
specialists.cd=0;
game.step(.01);
assert.equal(specialists.shots[0].special,'sniper');
for(let i=0;i<13;i++)game.step(.01);
assert.ok(specialists.shots.some(s=>s.special==='grenade'));
console.log('Specialist fire passed.');

const continuous=game.reset();
continuous.keys.add('KeyD');
continuous.segs=['perk','perk','row'];
continuous.wl=3;
continuous.next=continuous.cd=0;
game.step(.02);
assert.equal(continuous.perks.length,1);
assert.ok(continuous.shots.length&&continuous.px>0);
const afterFirst=continuous.px;
game.step(.02);
assert.ok(continuous.px>afterFirst);
assert.equal(new Set(continuous.perks).size,2);
assert.ok(!continuous.perks.includes(9));
assert.ok(continuous.perkUntil>continuous.t);
console.log('Automatic upgrades preserve movement and fire.');

for(const fps of [25,60,120])for(let k=0;k<7;k++){
  const state=game.reset();
  const target=game.foe(-3,21,100,k);
  for(let i=0;i<10*fps&&target.z>=5.8;i++){
    game.steer(i%fps<fps/2?3:0);
    game.step(1/fps);
    if(target.z>=5.8)assert.equal(target.x,-3);
  }
  game.steer(1);
  for(let i=0;i<fps*.5;i++)game.step(1/fps);
  assert.ok(target.x>-3&&target.z<5.8);
}
console.log('Straight approach and late turn passed for all seven enemy types.');

const rules=vm.runInContext('({WP,muzzle,weaponOf,openChest})',ctx);
for(const w of Object.keys(rules.WP)){
  const state=game.reset();
  state.cd=0;state.w=w;
  for(const v of state.vis)v.ready=0;
  game.step(.01);
  const rounds=state.shots.slice();
  assert.equal(rounds.length,state.n*(rules.WP[w].pel||1));
  const lines=rounds.map(r=>r.x);
  for(const v of state.vis)assert.ok(lines.includes(rules.muzzle(v,w).x));
  game.steer(3);
  game.foe(1.7,17,100);
  for(let i=0;i<8;i++)game.step(.01);
  assert.ok(state.px>1);
  assert.deepEqual(rounds.map(r=>r.x),lines);
}
const mixed=game.reset();
game.door(.12,.5,'+',8,{until:.02});
game.step(.025);
assert.equal(mixed.n,14);
assert.ok(['flame','rocket','grenade'].every(w=>mixed.kits.includes(w)));
const kit=rules.weaponOf(6);
rules.openChest({kind:'mg',x:0,z:4});
assert.equal(rules.weaponOf(0),'mg');
assert.equal(rules.weaponOf(6),kit);
game.door(.12,.5,'pow',20,{until:.05});
game.step(.025);
assert.ok(mixed.pow>1&&mixed.kitIndex>5);
assert.equal(rules.weaponOf(8),'grenade');
console.log('All nine muzzle paths, strafing, mixed reinforcements and skill gates passed.');

const supply=vm.runInContext('({pod,deployPod,blast,roleOf,crews})',ctx);
function testPod(kind,points){
  const state=game.reset();
  supply.pod(.5,2,kind);
  const item=state.chests[0];
  supply.deployPod(item);
  item.hp=item.max=points;
  item.until=state.t+6;
  return {state,item};
}
function hitPod(w,count=1){
  for(let i=0;i<count;i++){
    game.fire();
    vm.runInContext('S',ctx).shots.at(-1).w=w;
  }
  game.step(.04);
}
{
  const {state,item}=testPod('men',100);
  supply.blast(0,2,4,500);
  assert.equal(item.hp,100);
  hitPod('pistol',99);
  assert.equal(item.hp,1);
  assert.equal(state.n,6);
  hitPod('pistol',2);
  assert.equal(item.hp,0);
  assert.equal(state.chests.length,0);
  assert.equal(state.n,6);
  assert.ok(state.arrivals.length);
  for(let i=0;i<20;i++)game.step(.04);
  assert.equal(state.n,6+item.count);
  rules.openChest(item);
  assert.equal(state.n,6+item.count);
}
for(const [w,d] of Object.entries({pistol:1,mg:1,shotgun:1,flame:1,grenade:4,rail:5,rocket:6,frost:2,arc:3})){
  const {item}=testPod('mg',100);
  hitPod(w);
  assert.equal(item.hp,100-d);
}
{
  const {state,item}=testPod('mg',6);
  hitPod('rocket');
  assert.equal(state.w,'mg');
  assert.equal(item.dead,1);
}
for(const w of ['rocket','flame','arc','mg']){
  const {state,item}=testPod('team',1);
  item.team=w;
  hitPod('pistol');
  assert.equal(state.arrivals.length,3);
  game.steer(-2);
  for(let i=0;i<10;i++)game.step(.04);
  assert.equal(state.n,6);
  for(let i=0;i<4;i++)game.step(.04);
  assert.equal(state.arrivals.length,0);
  assert.equal(state.n,9);
  for(let i=6;i<9;i++){
    assert.equal(supply.roleOf(i),supply.crews[w]);
    assert.equal(rules.weaponOf(i),w);
  }
}
{
  const {state,item}=testPod('men',100);
  item.until=.035;
  game.step(.04);
  assert.equal(state.n,6);
  assert.equal(state.chests.length,0);
}
for(const [n,hp] of [[6,8],[10,15],[20,25],[35,50],[60,100]]){
  const {state,item}=testPod('men',1);
  state.n=n;
  supply.deployPod(item);
  assert.equal(item.hp,hp);
}
console.log('Supply thresholds, 100 direct hits, weapon points, rewards, expiry and duplicate hits passed.');

for(const [op,v] of [['+',3],['+',-4],['×',2],['÷',2],['pow',20],['rate',20]]){
  const {state,item}=testPod('team',100);
  game.door(.5,.5,op,v,{until:.1});
  const g=state.gates[0];
  hitPod('rocket');
  assert.equal(item.hp,94);
  assert.equal(g.v,v);
  assert.equal(state.n,6);
}
console.log('All gate types pass shots to the supply behind them.');

const vehicleRules=vm.runInContext('({rigs,parking,vehicleFire})',ctx);
for(const kind of ['bike','armor','skiff']){
  const {state}=testPod(kind,1);
  hitPod('pistol');
  assert.equal(state.vehicles.length,0);
  assert.equal(state.arrivals.length,1);
  game.steer(1.2);
  for(let i=0;i<14;i++)game.step(.04);
  assert.equal(state.vehicles.length,1);
  const v=state.vehicles[0],r=vehicleRules.rigs[kind];
  vehicleRules.vehicleFire();
  const shot=state.shots.at(-1),dock=vehicleRules.parking(kind);
  assert.equal(shot.vehicle,kind);
  assert.equal(shot.x,dock.x+v.side*r.offset);
  assert.equal(shot.start,dock.z+r.barrel);
  const x=shot.x;
  game.steer(-2);
  game.step(.04);
  assert.equal(shot.x,x);
  for(let i=0;i<29;i++)game.step(.04);
  vehicleRules.vehicleFire();
  assert.equal(v.side,1);
  assert.equal(state.shots.at(-1).vx,0);
}
console.log('Vehicle deployment, weapon hardpoints and independent straight fire passed.');

for(const [w,vehicle] of [['rocket','armor'],['rocket'],['grenade'],['pistol']]){
  for(const hit of [true,false]){
    const state=game.reset();
    if(hit)game.foe(0,4,100,0);
    tankSounds=0;
    const round={x:0,z:1,start:1,speed:47,max:6,d:1,w,vehicle};
    state.shots.push(round);
    for(let i=0;i<5;i++)game.step(.03);
    assert.equal(tankSounds,vehicle==='armor'?1:0);
    const impacts=state.fx.filter(f=>f.k==='impact');
    assert.equal(impacts.length,w==='pistol'?0:1);
    if(w==='pistol')continue;
    assert.equal(impacts[0].z,round.z);
    assert.equal(impacts[0].s>1,vehicle==='armor');
    assert.equal(!!impacts[0].tank,vehicle==='armor');
    assert.equal(impacts[0].l>.8,vehicle==='armor');
    assert.equal(round.z<6,hit);
    for(let i=0;i<18;i++)game.step(.04);
    assert.equal(state.fx.includes(impacts[0]),vehicle==='armor');
    for(let i=0;i<5;i++)game.step(.04);
    assert.ok(!state.fx.some(f=>f.k==='impact'));
  }
}
console.log('Shell impacts at contact and range, tank size and particle expiry passed.');
const busy=game.reset();
for(let i=0;i<260;i++)busy.fx.push({k:'flash',t:0,l:.2});
vm.runInContext("shellImpact({w:'rocket',vehicle:'armor',x:0,z:10})",ctx);
assert.ok(busy.fx.some(f=>f.tank));
