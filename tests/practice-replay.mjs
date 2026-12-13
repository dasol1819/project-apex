import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PracticeFlight,flightPlan,spawnPractice,recordKey,getBest,ghostAt,tracks} from '../web/practice-core.js';
import {PracticeRewind} from '../web/practice-rewind.js';
import {FlightHistory} from '../web/pilot-frame.js';
import {routeLayout,sampleIndex,nearestWaypoint} from '../web/flight-route.js';
import {PathHold} from '../web/pilot-path.js';
import {heightAt,setTerrainMap} from '../public/terrain.js';
import {setAirbasesEnabled} from '../public/airbase-data.js';
import {mapCode,basesForMap} from '../public/map-data.js';
import {createPCControls} from '../web/pc-controls.js';
import {preferences} from '../web/pilot-preferences.js';

const testModule=new WebAssembly.Module(readFileSync('public/flight.wasm'));
const sim=new WebAssembly.Instance(testModule,{env:{pow:Math.pow,atan2:Math.atan2,asin:Math.asin,external_terrain:heightAt}}).exports;
const state=()=>new Float64Array(sim.memory.buffer,sim.get_state(),104);
const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
const allWeather=process.argv.includes('--all-weather');
const extended=allWeather||process.argv.includes('--extended'),dt=1/120;
const results={identicalRestores:0,worstCrosswind:0,worstGust:0,windRuns:0,courseFinishes:0,retriedCourses:0,freeStarts:0};
function begin(type,course,options={}){
 const setup={type,course,difficulty:'normal',weather:0,map:'ocean',...options};
 const {weather,map}=setup;
 setTerrainMap(map);setAirbasesEnabled(map==='ocean');
 setup.base=basesForMap(map)[0];
 const f=new PracticeFlight(setup,storage);
 sim.set_aircraft_type(type);sim.set_map(mapCode(map));spawnPractice(sim,f.plan);
 sim.set_weather(...[[0,0],[8,.35],[14,3]][weather]);sim.set_pilot_override(0);sim.set_pilot_axis_override(0);
 sim.set_instructor_response(1);sim.set_pilot_g_command(0);f.reset(state());
 return f;
}
function step(f,dx,dy,dz,throttle=f.plan.throttle){
 sim.set_aim_direction(dx,dy,dz,1);
 sim.set_controls(0,0,0,throttle,+f.plan.gear,0,0,1);
 sim.step(dt);f.tick(state(),dt);
}
// Initial samples must reflect the new weather even before the first step.
for(const weather of [2,0,1,0]){
 const f=begin(0,'free',{weather,pace:'slow',height:800});
 assert.ok(Math.abs(state()[13]-f.plan.speed)<.05);
}
const t=new PracticeRewind(3),mem=new WebAssembly.Memory({initial:2,maximum:3}),bytes=new Uint8Array(mem.buffer);
bytes[43]=91;bytes[5555]=21;
const fr=t.capture(mem,0,()=>0),pin=t.capture(mem,0,()=>({v:100}),true);
assert.equal(t.bytes,8192);
bytes[43]=0;bytes[5555]=7;bytes[120000]=87;
for(let i=1;i<=20;i++)t.capture(mem,i,()=>i);
assert.equal(t.frames.length,4);
assert.equal(t.find(1),null);assert.equal(t.restore(mem,fr),null);
assert.equal(t.restore(new WebAssembly.Memory({initial:2}),pin),null);
assert.equal(t.restore(mem,pin).v,100);
assert.equal(bytes[43],91);assert.equal(bytes[5555],21);assert.equal(bytes[120000],0);
assert.equal(t.frames.length,1);
mem.grow(1);assert.equal(t.restore(mem,pin),null);
t.reset();assert.equal(t.mark,null);assert.equal(t.bytes,0);
const start=t.capture(mem,0,()=>0);
new Uint8Array(mem.buffer)[43]=4;const saved=t.capture(mem,2,()=>2,true);
t.restore(mem,start);new Uint8Array(mem.buffer)[43]=8;
t.capture(mem,1,()=>1);t.capture(mem,2,()=>22);
assert.equal(t.restore(mem,saved),2);
assert.equal(t.find(1),null);assert.equal(t.find(2),saved);
assert.equal(new Uint8Array(mem.buffer)[43],4);
assert.equal(t.restore(mem,saved),2);assert.equal(t.frames.length,1);
const tiny=new PracticeRewind(2,1);
assert.equal(tiny.capture(mem,0,()=>0),null);assert.ok(tiny.disabled);

const history=new FlightHistory(5);
for(let j=0;j<13;j++)history.add(Object.assign(Array(104).fill(0),{0:20*j,1:400+j,2:-30*j,32:j/4,33:+(j===12)}),.5);
assert.equal(history.rows().length,5);history.truncate(2.5);
assert.equal(history.rows().length,3);assert.equal(history.track().at(-1)[0],200);assert.ok(!history.frozen);
assert.equal(sampleIndex(history.rows(),2.27),1);assert.equal(sampleIndex(history.rows(),200),2);
for(const view of [true,false]){
 const layout=routeLayout(history.track(),314,150,view);
 assert.ok(layout.points.every(([x,y])=>x>0&&x<314&&y>0&&y<150));
 assert.equal(nearestWaypoint(layout.points,...layout.points[1],0),1);
 assert.ok(routeLayout([[0,0,0]],300,140,view).points[0].every(Number.isFinite));
}
const segment=history.snapshot();
history.truncate(1);assert.equal(history.rows().length,0);
for(let j=0;j<12;j++)history.add(Object.assign(Array(104).fill(0),{32:j}),.8);
history.restore(segment);
assert.deepEqual(history.track(),segment.track);assert.deepEqual(history.rows(),segment.rows);
assert.equal(preferences({precision:4}).precision,20);
const fake={getElementById:()=>null,querySelector:()=>null};
const bindings=createPCControls({window:{addEventListener(){}},document:fake,storage:{getItem:()=>JSON.stringify({pitch_up:'F3',yaw_left:'Numpad0'})}}).bindings;
assert.equal(bindings.fine_control,'');assert.equal(bindings.time_load,'');assert.equal(bindings.pitch_up,'F3');
for(let type=0;type<17;type++){
 const f=begin(type,'slalom',{weather:2});
 const past=new PracticeRewind();let mark,then;
 for(let i=0;i<=4*120;i++){
  const s=state();
  past.capture(sim.memory,s[32],()=>f.checkpoint());
  if(i===120)mark=past.capture(sim.memory,s[32],()=>f.checkpoint(),true);
  if(i===3*120)then=s.slice();
  step(f,.02,.03,-1);
 }
 for(let trial=0;trial<2;trial++){
  f.restore(past.restore(sim.memory,mark));
  assert.ok(f.invalid&&!f.done&&!f.record);
  for(let j=0;j<2*120;j++)step(f,.02,.03,-1);
  assert.deepEqual(state(),then,'full state after restore for type '+type);
  results.identicalRestores++;
 }
}
for(const map of (extended?['ocean','stalingrad']:['ocean']))for(const weather of [1,2]){
 for(const type of (extended?Array.from({length:17},(_,i)=>i):[0,7,9,16])){
  const f=begin(type,'landing',{weather,map}),hold=new PathHold(),base=f.setup.base;
  hold.start(state(),base);
  for(let tick=0;tick<180*120&&state()[1]>base.y+55&&!state()[33];tick++){
   const a=hold.step(state(),dt),h=hold.heading;
   step(f,Math.sin(h)*Math.cos(a),Math.sin(a),-Math.cos(h)*Math.cos(a));
  }
  const end=state(),offset=Math.abs(end[0]-base.x),key=weather===1?'worstCrosswind':'worstGust';
  assert.ok(!end[33]&&end[1]-base.y<=55&&end[2]>base.z+1800&&offset<12,`${map} ${type} ${weather} offset ${offset}`);
  results[key]=Math.max(offset,results[key]);results.windRuns++;
 }
}
function flyCourse(type,options,profile){
 const f=begin(type,'slalom',options);
 let throttle=f.plan.throttle;
 if(type===8)throttle=options.track==='switchback'?.41:.46;
 if(type===0&&options.track==='switchback')throttle=.31;
 const [power=throttle,span=350,offset=.025]=profile;
 for(let i=0;i<240*120&&!f.done&&!f.missed&&!state()[33];i++){
  const p=state(),g=f.next,x=g.x-p[0],z=g.z-p[2],y=g.y-p[1];
  const d=Math.max(span,Math.hypot(x,y,z));
  step(f,x/d,y/d+offset,Math.min(-.91,z/d),power);
 }
 return f;
}
for(const map of (extended?['ocean','stalingrad']:['stalingrad']))for(const weather of (allWeather?[0,1,2]:[0]))
for(const track of Object.keys(tracks))for(const difficulty of ['normal','hard']){
 for(const type of (extended?Array.from({length:17},(_,i)=>i):[16])){
  // Test reachability with ordinary pilot inputs. Retain the strict calm
  // regression. In wind, a missed gate may require a slower approach.
  const options={map,track,difficulty,weather};
  let f=flyCourse(type,options,[]);
  if(weather&&f.missed){
   results.retriedCourses++;
   for(const profile of [[.35],[.32],[.35,500,.015]]){
    f=flyCourse(type,options,profile);
    if(f.done||!f.missed)break;
   }
  }
  assert.ok(f.done&&f.record&&f.saved,`gates ${map} ${track} ${difficulty} wind ${weather} type ${type} passed ${f.splits.length}`);
  const r=getBest(storage,f.setup);
  assert.equal(r.splits.length,8);assert.ok(r.trace?.length>100);
  assert.equal(r.time,f.elapsed);assert.ok(Math.abs(ghostAt(r,r.time)[2]-f.plan.route[7].z)<1);
  assert.equal(ghostAt(r,r.time+1),null);
  f.reset([f.plan.x,f.plan.y,f.plan.z]);assert.ok(f.ghost);
  const key=recordKey(f.setup);
  if(track==='classic')assert.equal(key,recordKey({...f.setup,track:undefined}));
  storage.setItem(key,JSON.stringify({...r,trace:[0,-10,1,2]}));
  assert.equal(getBest(storage,f.setup).trace,undefined);
  results.courseFinishes++;
 }
}
for(const weather of (allWeather?[2,0,1]:[0]))for(const type of (extended?Array.from({length:17},(_,i)=>i):[0,9,16]))for(const height of [800,2100,4500])for(const pace of ['slow','normal','quick']){
 const f=begin(type,'free',{height,pace,weather}),s=state(),hold=new PathHold();
 assert.equal(f.plan.y-f.setup.base.y,height);
 assert.ok(Math.abs(s[13]-f.plan.speed)<.5,`free ${type} weather ${weather} expected ${f.plan.speed} got ${s[13]}`);
 hold.start(s);
 for(let j=0;j<5*120;j++){
  const a=hold.step(state(),dt);step(f,0,Math.sin(a),-Math.cos(a));
 }
 assert.ok(!state()[33]&&state().every(Number.isFinite));results.freeStarts++;
}
console.log(JSON.stringify({result:'PASS',...results}));
