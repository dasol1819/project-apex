// Rebuild public/flight.wasm before running. No browser test shortcuts here.
import assert from 'node:assert/strict';
import {CupRun,raceSetup,standings,rivalPose,scorePass,tracks,targets} from '../web/league-core.js';
import {makeCareer,careerKey,readCareer} from '../web/league-career.js';
import {spawnPractice} from '../web/practice-core.js';
import {heightAt,setTerrainMap} from '../public/terrain.js';
import {setAirbasesEnabled} from '../public/airbase-data.js';
import {basesForMap,mapCode} from '../public/map-data.js';
import fs from 'node:fs';

const setup=(tier=0,round=0,type=16)=>raceSetup(type,tier,round,basesForMap(tracks[round].map)[0]);
const sample=(p,crashed=false)=>{
 const s=new Float64Array(104);
 s[0]=p.x;s[1]=p.y;s[2]=p.z;s[13]=230;s[33]=+crashed;return s;
};
const tickGate=(r,kind='normal')=>{
 const g=r.next,aim=kind==='gold'&&g.gold?g.gold:g;
 r.tick(sample({...aim,x:aim.x+(kind==='miss'?g.radius*4:0)}),9);
};
const race=new CupRun(setup());
assert.equal(race.activate(),false);
race.tick(sample(race.next),1);assert.equal(race.elapsed,0);
assert.equal(race.speed(3),0);assert.equal(race.speed(.1),1);
assert.equal(race.activate(),true);assert.equal(race.activate(),false);
assert.equal(race.speed(.01),.5);
race.cooldown=60; // Isolate the chain award from the drafting check below.
for(let i=0;i<3;i++)tickGate(race,'gold');
assert.equal(race.charges,1);
assert.equal(race.gold,1);assert.equal(race.delta,-2.5);
tickGate(race,'miss');assert.equal(race.chain,0);assert.equal(race.delta,6.5);
while(!race.done)tickGate(race);
assert.equal(race.passes,8);assert.equal(race.failed,'');assert.equal(race.clock,87.5);
assert.equal(race.place,1);
const first=race.plan.route[0];
assert.equal(scorePass(first,first.x+first.radius,first.y),0);
assert.equal(scorePass(first,first.x+first.radius+.1,first.y),9);
race.reset(sample(race.plan));race.speed(3);
for(let i=1;i<=250;i++){
 const p=rivalPose(race.rivals[0],i/120);
 race.tick(sample({...p,z:p.z+80}),1/120);
}
assert.equal(race.charges,2);assert.ok(race.cooldown>5);
while(!race.done)tickGate(race,'miss');
assert.ok(race.failed);assert.equal(race.passes,0);
race.reset(sample(race.plan));race.speed(3);race.tick(sample(race.plan,true),1/120);
assert.ok(race.done&&race.failed);
race.reset(sample(race.plan));race.speed(3);race.tick(sample(race.plan),race.timeLimit+1);
assert.equal(race.failed,'제한 시간 초과');
const board=standings([[10,11,15,18,17],[15,10,17,16,20]]);
assert.deepEqual(board.map(r=>r.id),[1,0,2,3,4]);
assert.equal(board[0].total,21);
// Every displayed target includes the last winning hundredth, never the next one.
const historyExamples=[
 [[104,100,101,103,109],[102,108,99,105,101]],
 [[106,105,109,103,107],[105,108,101,109,103]],
 [[100,105,107,110,115],[105,98,106,107,110]],
 [[120,104,103,102,108],[121,108,104,103,102]],
 [[90,100,110,120,130],[90,130,120,110,100]]
];
assert.deepEqual(targets([],race.rivals),[]);
let cutoffs=0;
for(const history of historyExamples){
 const rank=t=>standings([...history,[t,...race.rivals.map(r=>Math.round(r.final*100)/100)]]).findIndex(r=>r.id===0)+1;
 for(const {place,limit} of targets(history,race.rivals)){
  assert.ok(rank(limit??999)<=place);
  if(limit!==null){assert.ok(rank(limit+.01)>place);cutoffs++;}
 }
}
assert.ok(cutoffs>=2);
const mock={getItem(k){return this[k];},setItem(k,v){this[k]=v;}};
mock[careerKey]='{missing';assert.equal(readCareer(mock).level,0);
mock[careerKey]=JSON.stringify({xp:-2,active:{id:'none',tier:1,type:20,rounds:[]}});
assert.equal(readCareer(mock).active,null);
let career=makeCareer(mock);
assert.equal(career.start(16,1),null);
const season=career.start(16,0);
for(let i=0;i<3;i++){
 const run=new CupRun({...setup(0,i),id:season.id});
 assert.equal(career.finish(run),null);
 run.speed(3);
 while(!run.done)tickGate(run);
 run.failed='no';assert.equal(career.finish(run),null);run.failed='';
 const result=career.finish(run);
 assert.equal(result.place,1);assert.equal(result.final,i===2);
 assert.equal(career.finish(run),null);
 career=makeCareer(mock);
 assert.equal(career.data.active?.rounds.length??3,i+1);
}
assert.equal(career.data.xp,505);assert.equal(career.data.wins,1);
assert.equal(career.data.cups,1);assert.equal(career.data.starts,3);
assert.equal(career.data.level,1);assert.equal(career.data.last.rounds.length,3);
const stale=career.start(0,1);makeCareer(mock).start(16,1);
const old=new CupRun({...setup(1,0,0),id:stale.id});
old.speed(3);while(!old.done)tickGate(old);
assert.equal(career.finish(old),null);assert.equal(career.data.active.type,16);
const lesson={done:true,setup:{course:'landing'},invalid:true};
assert.equal(career.practice(lesson),undefined);
lesson.invalid=false;assert.equal(career.practice(lesson).xp,45);
assert.equal(career.practice(lesson),undefined);
assert.equal(career.mission().xp,80);
assert.equal(career.match('DRAW').xp,85);
assert.equal(career.match('VICTORY').xp,120);
assert.equal(career.match('DEFEAT').xp,65);
const unavailable=makeCareer({getItem(){throw Error();},setItem(){throw Error();}});
for(let i=0;i<10;i++)unavailable.match('VICTORY');
assert.equal(unavailable.local,false);assert.equal(unavailable.data.level,2);
assert.equal(unavailable.start(3,2).tier,2);
console.log('Scoring, focus, drafting, penalties, ties, careers, storage, promotions and retries passed.');

const wasm=new WebAssembly.Module(fs.readFileSync('public/flight.wasm')),dt=1/120;
const sim=new WebAssembly.Instance(wasm,{env:{pow:Math.pow,atan2:Math.atan2,asin:Math.asin,external_terrain:heightAt}}).exports;
const state=()=>new Float64Array(sim.memory.buffer,sim.get_state(),104);
const positions=Array.from({length:3},()=>[0,0,0,0,0]);
let runs=0,cleared=0;
const gold=process.argv.includes('--gold');
for(let tier=0;tier<3;tier++)for(let type=0;type<17;type++)for(let round=0;round<3;round++){
 if(gold&&tier!==2)continue;
 const r=new CupRun(setup(tier,round,type)),map=r.setup.map;
 const straight=r.plan.route.filter(g=>scorePass(g,r.plan.x,r.plan.y)<=0);
 assert.ok(straight.length<r.minPass,'Holding the initial position should not finish a race');
 for(const rival of r.rivals){
  let delta=0;
  for(const [i,p] of rival.nodes.slice(1).entries()){
   const pose=rivalPose(rival,p.time);
   assert.ok(Math.hypot(p.x-pose.x,p.y-pose.y,p.z-pose.z)<1e-5);
   delta+=scorePass(r.plan.route[i],p.x,p.y);
   assert.equal(pose.score,delta);
  }
  assert.equal(rival.final,rival.time+delta);
 }
 setTerrainMap(map);setAirbasesEnabled(map==='ocean');
 sim.set_aircraft_type(type);sim.set_map(mapCode(map));spawnPractice(sim,r.plan);
 sim.set_pilot_override(0);sim.set_pilot_axis_override(0);sim.set_instructor_response(1);sim.set_pilot_g_command(0);
 r.reset(state());r.speed(3);
 for(let k=0;k<240*120&&!r.done;k++){
  const s=state(),g=(gold&&r.next.gold)||r.next,dx=g.x-s[0],dz=g.z-s[2],dy=g.y-s[1],d=Math.max(350,Math.hypot(dx,dy,dz));
  sim.set_aim_direction(dx/d,dy/d+.025,Math.min(-.91,dz/d),1);
  sim.set_controls(0,0,0,Math.min(1,r.plan.throttle*(gold?1.15:1)),+r.plan.gear,0,0,1);sim.step(dt);r.tick(state(),dt);
 }
 assert.ok(r.done&&!r.failed&&r.passes>=r.minPass,JSON.stringify([tier,type,round,r.failed,r.passes]));
 assert.ok(r.times.every(t=>t>0&&t<999));assert.equal(r.marks.length,9+round);
 positions[tier][r.place-1]++;runs++;
 if(r.passes===r.marks.length)cleared++;
}
assert.equal(runs,gold?51:153);
console.log(JSON.stringify({runs,cleared,positions}));
