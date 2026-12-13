import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PracticeFlight,crossing,getBest,recordKey,formatTime,spawnPractice} from '../web/practice-core.js';
import {FlightHistory,FlightPerformance} from '../web/pilot-frame.js';
import {PathHold} from '../web/pilot-path.js';
import {PadButtons,padThrottle,connectedPad,preferences,savePreferences,loadPreferences} from '../web/pilot-preferences.js';
import {createPCControls} from '../web/pc-controls.js';
import {heightAt,setTerrainMap} from '../public/terrain.js';
import {setAirbasesEnabled} from '../public/airbase-data.js';
import {basesForMap,mapCode} from '../public/map-data.js';
const memory=new Map();
const storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
const config={course:'slalom',map:'ocean',type:0,weather:0,difficulty:'normal',base:basesForMap('ocean')[0]};
const run=new PracticeFlight(config,storage);
const point=(x,y,z)=>{
 const s=Array(104).fill(0);s[0]=x;s[1]=y;s[2]=z;s[13]=165;s[31]=y;return s;
};
const meter=new FlightPerformance();
const frames=(n,dt,target)=>{for(let i=0;i<n;i++)meter.sample(dt,true,target);};
frames(200,1/20,0);assert.equal(meter.scale,1);
frames(24,1/20,45);assert.equal(meter.scale,1);
meter.sample(.2,false,45);frames(24,1/20,45);assert.equal(meter.scale,1);
frames(240,1/20,45);assert.equal(meter.scale,.6);
meter.idle();frames(305,1/60,45);assert.equal(meter.scale,.65);
frames(3000,1/60,45);assert.equal(meter.scale,1);
assert.equal(preferences({adaptive:'999'}).adaptive,'0');
assert.equal(preferences({adaptive:'45',showFps:true}).showFps,true);
const history=new FlightHistory(),snap=point(0,2300,0);
snap[29]=Math.PI/2;snap[18]=1.1;
for(let i=0;i<=240*120;i++){snap[32]=i/120;history.add(snap,.8);}
assert.equal(history.count,721);
assert.equal(history.rows()[0][0],60);
assert.deepEqual(history.rows().at(-1),[240,2300,165,0,1.1,90,80,2300]);
snap[32]=240.1;snap[33]=1;history.add(snap,.9);
snap[32]=243;history.add(snap,.9);
assert.equal(history.rows().at(-1)[0],240.1);
snap[32]=0;snap[33]=0;history.add(snap,.3);
assert.equal(history.count,1);assert.ok(!history.frozen);
const gate={x:0,y:0,z:2,radius:3};
assert.equal(crossing([0,0,1],[0,0,3],gate),.5);
assert.equal(crossing([4,0,1],[4,0,3],gate),null);
assert.equal(crossing([0,0,2],[0,0,3],gate),null);
assert.equal(crossing([0,0,1],[0,0,2],gate),1);
assert.equal(crossing([0,0,3],[0,0,1],gate),.5);
const g=run.next;
run.tick(point(g.x+500,g.y,g.z-1),1);
assert.ok(run.missed);assert.equal(run.splits.length,0);
run.tick(point(g.x,g.y,g.z-10),1);
run.tick(point(g.x,g.y,g.z+10),1);
assert.equal(run.splits.length,1);assert.equal(run.missed,false);
function finish(r,dt=1){
 for(const g of r.plan.route.slice(r.splits.length))r.tick(point(g.x,g.y,g.z-1),dt);
 assert.ok(r.done);assert.equal(r.splits.length,8);
}
finish(run);assert.ok(run.saved);
const record=getBest(storage,config);
assert.equal(record.time,run.elapsed);
const second=new PracticeFlight(config,storage);finish(second,.75);
assert.equal(second.reference.time,record.time);assert.ok(second.best.time<second.reference.time);
storage.setItem(recordKey(config),JSON.stringify(record));
for(const change of [{type:2},{map:'stalingrad'},{weather:1},{difficulty:'hard'}])assert.equal(getBest(storage,{...config,...change}),null);
run.reset([run.plan.x,run.plan.y,run.plan.z]);run.invalid=true;finish(run,.5);
assert.deepEqual(getBest(storage,config),record);assert.equal(run.record,false);
storage.setItem(recordKey(config),'bad');assert.equal(getBest(storage,config),null);
const denied={getItem(){throw Error();},setItem(){throw Error();}};
finish(new PracticeFlight(config,denied));assert.equal(formatTime(59.999),'1:00.00');
const takeoff=new PracticeFlight({...config,course:'runway'});
const sample=point(0,170,0);
for(let i=0;i<359;i++)takeoff.tick(sample,1/120);
assert.ok(!takeoff.done);takeoff.tick(sample,1/120);assert.ok(takeoff.done);
for(const onRunway of [false,true]){
 const final=new PracticeFlight({...config,course:'landing'});
 const p=point(config.base.x+(onRunway?4:110),20,config.base.z);p[13]=1;p[34]=1;p[36]=-2;
 for(let i=0;i<130;i++)final.tick(p,1/120);
 assert.equal(final.done,onRunway);assert.equal(final.contact.speed,2);
}
// A nearly zero airspeed can also mask a moving aircraft in a tailwind.
const moving=point(config.base.x,20,config.base.z);
moving[34]=1;moving[13]=.5;moving[5]=9;
const downwind=new PracticeFlight({...config,course:'landing'});
for(let i=0;i<130;i++)downwind.tick(moving,1/120);
assert.ok(!downwind.done);
assert.equal(preferences({sensitivity:40}).sensitivity,1);
assert.equal(loadPreferences(denied).rate,1);
const prefs=preferences({rate:1.2,keys:'turn',pointer:'drag',invertStick:true,hand:'right',volume:0});
savePreferences(storage,prefs);assert.deepEqual(loadPreferences(storage),prefs);
assert.equal(connectedPad({getGamepads(){throw Error()}}),null);
const pad=new PadButtons(),input={index:1,buttons:[{pressed:true}]};
assert.equal(pad.sample(input),0);input.buttons[0].pressed=false;pad.sample(input);
input.buttons[0].pressed=true;assert.equal(pad.sample(input),1);assert.equal(pad.sample(input),0);
assert.equal(pad.sample(null),0);assert.equal(pad.sample(input),0);
input.buttons[6]={value:.01};input.buttons[7]={value:1};assert.equal(padThrottle(input),1);
const handlers={},commands=[];
const mock={getElementById:()=>null,querySelector:()=>null};
const keys=createPCControls({document:mock,window:{addEventListener:(k,v)=>handlers[k]=v},storage,onCommand:c=>commands.push(c)});
const down=(code,shiftKey=false)=>handlers.keydown({code,shiftKey,preventDefault(){}});
const up=(code,shiftKey=false)=>handlers.keyup({code,shiftKey});
down('ShiftLeft',true);down('KeyW',true);down('KeyG',true);
assert.ok(keys.down('wheel')&&keys.down('throttle_up'));assert.deepEqual(commands,['wing_sweep']);
up('ShiftLeft');assert.ok(!keys.down('wheel')&&keys.down('throttle_up'));
down('KeyA');down('ArrowLeft');up('KeyA');assert.ok(keys.down('roll_left'));
handlers.blur();assert.ok(!keys.down('roll_left')&&!keys.down('throttle_up'));
assert.ok(keys.rebind('roll_left','Numpad1'));assert.ok(keys.rebind('level','ArrowLeft'));
assert.ok(!keys.rebind('roll_left','KeyA'),'default alias must not steal a binding');
const wasm=new WebAssembly.Module(readFileSync('public/flight.wasm'));
const sim=new WebAssembly.Instance(wasm,{env:{pow:Math.pow,atan2:Math.atan2,asin:Math.asin,external_terrain:heightAt}}).exports;
const state=()=>new Float64Array(sim.memory.buffer,sim.get_state(),104);
const dt=1/120;
let departures=0,ringFinishes=0,spawns=0,levels=0,approaches=0,maxDrift=0,maxOffset=0,windStops=0;
setTerrainMap('ocean');setAirbasesEnabled(true);
for(const weather of [1,2]){
 const final=new PracticeFlight({...config,course:'landing',weather});
 sim.set_aircraft_type(16);sim.set_map(mapCode('ocean'));sim.reset_sortie_spawn(0,0,0);
 sim.set_weather(...(weather===1?[8,.35]:[14,3]));
 for(let i=0;i<600;i++){
  sim.set_controls(0,0,0,0,1,0,1,1);sim.step(dt);
  if(i>=460)final.tick(state(),dt);
 }
 assert.ok(state()[13]>5&&final.groundSpeed<.5&&final.done);
 windStops++;
}
for(const map of ['ocean','stalingrad']){
 setTerrainMap(map);setAirbasesEnabled(map==='ocean');
 for(let type=0;type<17;type++)for(const course of ['free','runway','slalom','landing']){
  if((type===7||type===8)&&course==='runway')continue;
  const base=basesForMap(map)[0],flight=new PracticeFlight({...config,map,base,type,course});
  sim.set_aircraft_type(type);sim.set_map(mapCode(map));spawnPractice(sim,flight.plan);sim.set_weather(0,0);
  const s=state(),startHeight=s[1];flight.reset(s);spawns++;
  assert.ok(s.every(Number.isFinite)&&!s[33]);assert.equal(!!s[34],flight.plan.ground);
  assert.ok(Math.abs(s[0]-flight.plan.x)<1&&Math.abs(s[2]-flight.plan.z)<1,`spawn ${type} ${map} ${course}`);
  if(course==='runway'){
   for(let i=0;i<120*85&&!flight.done&&!state()[33];i++){
    const a=state()[13]>(type===9?28:83)?.18:.02;
    sim.set_aim_direction(0,Math.sin(a),-Math.cos(a),1);
    sim.set_controls(0,0,0,1,1,0,0,1);
    sim.step(dt);flight.tick(state(),dt);
   }
   assert.ok(flight.done&&!state()[33],`departure ${type} ${map}`);
   departures++;continue;
  }
  const hold=new PathHold();hold.start(s,flight.plan.approach?base:null);
  const seconds=course==='free'?40:course==='slalom'?16:type===9?135:70;
  for(let tick=0;tick<seconds*120;tick++){
   const v=state(),a=hold.step(v,dt);
   sim.set_pilot_override(0);sim.set_pilot_axis_override(0);sim.set_instructor_response(1);sim.set_pilot_g_command(0);
   sim.set_aim_direction(0,Math.sin(a),-Math.cos(a),1);
   sim.set_controls(0,0,0,flight.plan.throttle,+flight.plan.gear,0,0,1);
   sim.step(dt);flight.tick(state(),dt);
   if(course==='landing'&&state()[1]-base.y<55)break;
  }
  const v=state();
  assert.ok(v.every(Number.isFinite)&&!v[33],`invalid ${type} ${map} ${course}`);
  if(course==='free'){
   const drift=Math.abs(v[1]-startHeight);levels++;maxDrift=Math.max(maxDrift,drift);
   assert.ok(drift<15,`level ${type} ${map} ${drift}`);
  }else if(course==='landing'){
   const offset=Math.abs(v[0]-base.x);
   assert.ok(v[1]-base.y<55&&v[2]>base.z+1800&&v[2]<base.z+4000,`approach ${type} ${map} ${v[1]-base.y} ${v[2]-base.z}`);
   approaches++;maxOffset=Math.max(maxOffset,offset);
  }else assert.ok(flight.splits.length>=1,`first ring ${type} ${map}`);
  hold.cancel();assert.equal(hold.step(v,dt),undefined);
 }
}
// Make sure actual integrated motion can complete the route, including
// the shorter, smaller course for the propeller aircraft.
for(const [type,difficulty] of [[16,'hard'],[9,'normal']]){
 const map='stalingrad',base=basesForMap(map)[0];
 const flight=new PracticeFlight({...config,map,base,type,difficulty});
 sim.set_aircraft_type(type);sim.set_map(mapCode(map));spawnPractice(sim,flight.plan);sim.set_weather(0,0);
 for(let tick=0;tick<120*190&&!flight.done&&!state()[33];tick++){
  const p=state(),g=flight.next,x=g.x-p[0],y=g.y-p[1],z=g.z-p[2],d=Math.hypot(x,y,z);
  sim.set_aim_direction(x/d,y/d+.025,z/d,1);
  sim.set_controls(0,0,0,flight.plan.throttle,+flight.plan.gear,0,0,1);
  sim.step(dt);flight.tick(state(),dt);
 }
 assert.ok(flight.done&&flight.splits.length===8,`course ${type} ${difficulty}`);
 ringFinishes++;
}
console.log(JSON.stringify({result:'PASS',departures,ringFinishes,windStops,spawns,levels,approaches,maxDrift,maxOffset,records:true,controls:true,review:true,adaptive:true}));
