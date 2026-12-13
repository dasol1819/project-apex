// Shared by the main scene and the light instrument view. Distances in metres,
// times in simulation seconds. Practice never starts a match or issues rewards.
export const courses = {
 free:    ['자유 비행', '공중에서 출발해 조종 감각을 익히세요. 시간 제한 없이 비행할 수 있어요.'],
 runway:  ['활주로 이륙', '정지 상태에서 출발합니다. 고도를 150 m까지 올린 뒤 3초간 유지하세요.'],
 landing: ['착륙 연습', '활주로 정면에서 출발합니다. 중심선을 따라 착륙한 뒤 활주로 위에서 정지하세요.'],
 slalom:  ['링 타임어택', '하늘색 링 8개를 차례로 통과하세요. 한 번 놓친 링은 돌아와서 다시 통과할 수 있어요.']
};
export const tracks=Object.freeze({
 classic:[[0,0],[100,20],[490,135],[810,260],[420,210],[-320,40],[-540,-85],[0,0]],
 waves:[[0,0],[-180,160],[-500,450],[-380,280],[60,-70],[260,-215],[160,20],[0,340]],
 switchback:[[0,0],[295,50],[525,90],[-45,40],[-580,-40],[-180,0],[480,95],[0,0]]
});
export function flightPlan({course,type,base,weather=0,difficulty='normal',track='classic',height=2100,pace='normal'}) {
 const prop=type===9,heavy=type===7||type===8;
 const approach=course==='landing',taxi=course==='runway';
 const factor=course==='free'?(pace==='quick'?1.22:pace==='slow'?.82:1):1;
 const speed=taxi?0:approach?(prop?42:heavy?105:115):Math.round((prop?68:heavy?185:210)*factor);
 const x=base.x,z=base.z+(approach?6500:taxi?1400:0);
 const y=base.y+(approach?260:taxi?0:course==='slalom'?1350:([800,2100,4500].includes(height)?height:2100));
 const route=[],hard=difficulty==='hard';
 if(course==='slalom'){
  const scale=prop?.45:1,wide=heavy?(track==='switchback'?.42:.64):1;
  const path=Object.hasOwn(tracks,track)?tracks[track]:tracks.classic;
  const radius=(hard?135:235)*(prop?.62:1);
  for(const [i,[side,climb]] of path.entries()){
   route.push({x:x+side*scale*wide*(hard?1.3:1),y:y+climb*scale*wide,
    z:z-scale*(1750+i*2900),radius});
  }
 }
 return {x,y,z,speed,route,weather,free:course==='free',ground:taxi,approach,gear:taxi||approach||prop,
  throttle:taxi?0:approach?.22:prop?.78:heavy?.74:.53,
  pitch:taxi?0:approach?.041:heavy?.04:prop?.025:.022};
}
export function spawnPractice(sim,plan){
 // The native reset calculates the first airspeed sample immediately.
 // Configure this flight's wind before it reads the previous flight's wind.
 sim.set_weather(...([[0,0],[8,.35],[14,3]][plan.weather]||[0,0]));
 if(plan.ground)sim.reset_sortie_spawn(0,0,0);
 else{
  sim.reset_spawn(1);
  const a=plan.pitch/2;
  let speed=plan.speed;
  // Free-flight presets specify TAS. Keep the timed and approach starts
  // at their established ground speed so existing bests stay comparable.
  for(let i=0;i<4;i++){
   sim.debug_set_state(plan.x,plan.y,plan.z,0,plan.approach?-plan.speed*.048:0,-speed,Math.sin(a),0,0,Math.cos(a));
   if(!plan.free||!plan.weather)break;
   const error=plan.speed-new Float64Array(sim.memory.buffer,sim.get_state(),104)[13];
   if(!Number.isFinite(error)||Math.abs(error)<.01)break;
   speed+=error;
  }
 }
}
export function recordKey({course,map,type,difficulty,weather,track}){
 const key=['apex.practice.v1',course,map,type,course==='slalom'?difficulty:'standard',weather].join('.');
 return course==='slalom'&&['waves','switchback'].includes(track)?key+'.'+track:key;
}
export function getBest(storage,setup){
 try{return validatedBest(JSON.parse(storage?.getItem(recordKey(setup))||'null'));}catch{return null;}
}
export function validatedBest(r){
 if(!r||!Number.isFinite(r.time)||r.time<=0||!Array.isArray(r.splits)||r.splits.length!==8||
  !r.splits.every((v,i)=>Number.isFinite(v)&&v>(i?r.splits[i-1]:0))||r.splits[7]!==r.time)return null;
 // Original records carry split times only. A bad path must not erase them.
 const clean={time:r.time,splits:r.splits},track=r.trace;
 if(Array.isArray(track)&&track.length>=6&&track.length<=3610&&track.length%3===0&&
    track.length/3===Math.ceil((r.time-1e-6)*2)+1&&track.every(n=>Number.isFinite(n)&&Math.abs(n)<1e6))clean.trace=track;
 return clean;
}
export function formatTime(seconds){
 const cs=Math.round(Math.max(0,seconds)*100);
 return Math.floor(cs/6000)+':'+String(Math.floor(cs/100)%60).padStart(2,'0')+'.'+String(cs%100).padStart(2,'0');
}
// Intersection of a physics step and a disk. A fly-by beside the ring, a
// stationary sample on its plane or a respawn jump cannot score a checkpoint.
export function crossing(a,b,gate){
 const dz=b[2]-a[2];
 if(!dz)return null;
 const f=(gate.z-a[2])/dz;
 if(f<=0||f>1)return null;
 return Math.hypot(a[0]+f*(b[0]-a[0])-gate.x,a[1]+f*(b[1]-a[1])-gate.y)<=gate.radius?f:null;
}
// Compact half-second samples in world metres with a final point on the disk.
// Race playback uses simulation time, so half speed and frame rate do not
// introduce a time offset between the marker and the current aircraft.
export function ghostAt(record,t){
 if(!record?.trace||t<0||t>record.time)return null;
 const a=record.trace,n=a.length/3-1,i=Math.min(n-1,Math.floor(t*2));
 const span=i+1===n?record.time-i/2:.5;
 const f=Math.max(0,Math.min(1,(t-i/2)/Math.max(1e-6,span)));
 const mix=k=>a[i*3+k]+(a[i*3+3+k]-a[i*3+k])*f;
 return [mix(0),mix(1),mix(2)];
}
export class PracticeFlight {
 constructor(setup,storage){
  this.setup=setup;this.storage=storage;this.plan=flightPlan(setup);
  this.best=getBest(storage,setup);this.reset([this.plan.x,this.plan.y,this.plan.z]);
 }
 reset(state){
  this.elapsed=this.distance=this.topSpeed=this.maxHeight=this.hold=this.groundSpeed=0;
  this.prev=[state[0],state[1],state[2]];
  this.trace=this.plan.route.length?this.prev.map(Math.round):null;
  this.reference=this.best;this.splits=[];this.contact=null;this.done=false;this.record=false;this.saved=false;
  this.missed=false;this.invalid=false;this.rewound=false;this.delta=null;this.splitAt=-10;this.slow=false;
 }
 checkpoint(){
  const {elapsed,distance,topSpeed,maxHeight,hold,groundSpeed,missed,delta,splitAt,prev,splits,contact}=this;
  return {elapsed,distance,topSpeed,maxHeight,hold,groundSpeed,missed,delta,splitAt,
   prev:[...prev],splits:[...splits],contact:contact?{...contact}:null};
 }
 restore(point){
  Object.assign(this,point,{prev:[...point.prev],splits:[...point.splits],contact:point.contact?{...point.contact}:null});
  this.trace=null;this.invalid=true;this.rewound=true;this.done=this.saved=this.record=false;
 }
 get ghost(){
  return this.setup.ghost===false?null:ghostAt(this.reference,this.elapsed);
 }
 sampleTrace(s,dt,t,finish){
  if(!this.trace||this.invalid)return;
  if(t>600){this.trace=null;return;}
  const add=when=>{
   const f=Math.max(0,Math.min(1,1-(this.elapsed-when)/dt));
   for(let k=0;k<3;k++)this.trace.push(Math.round(this.prev[k]+(s[k]-this.prev[k])*f));
  };
  while(this.trace.length/6<=t-(finish?1e-6:0))add(this.trace.length/6);
  if(finish)add(t);
 }
 get next(){return this.plan.route[this.splits.length];}
 tick(s,dt){
  if(this.done||s[33])return;
  const {course,base}=this.setup;
  const p=this.prev,gate=this.next;
  this.distance+=Math.hypot(s[0]-p[0],s[1]-p[1],s[2]-p[2]);
  this.topSpeed=Math.max(this.topSpeed,s[13]);
  this.maxHeight=Math.max(this.maxHeight,s[31]);
  this.elapsed+=dt;
  if(gate){
   const f=crossing(p,s,gate);
   const final=f!==null&&this.splits.length===this.plan.route.length-1;
   this.sampleTrace(s,dt,final?this.elapsed-(1-f)*dt:this.elapsed,final);
   if(f!==null){
    const time=this.elapsed-(1-f)*dt;
    this.delta=this.best?time-this.best.splits[this.splits.length]:null;
    this.splitAt=time;this.splits.push(time);this.missed=false;
    if(!this.next){
     this.done=true;this.elapsed=time;
     if(!this.invalid&&(!this.best||time<this.best.time)){
      this.best={time,splits:[...this.splits]};
      if(this.trace)this.best.trace=this.trace.slice();
      this.record=true;
      try{
       if(this.storage){this.storage.setItem(recordKey(this.setup),JSON.stringify(this.best));this.saved=true;}
      }catch{
       // Preserve the actual record on a device running low on space.
       try{const {time,splits}=this.best;this.storage.setItem(recordKey(this.setup),JSON.stringify({time,splits}));this.saved=true;}catch{}
      }
     }
    }
   }else if((s[2]-gate.z)*(p[2]-gate.z)<=0&&s[2]!==p[2])this.missed=true;
  }
  if(course==='runway'){
   this.hold=!s[34]&&s[31]>=150?this.hold+dt:0;
   this.done=this.hold>=3-1e-8;
  }
  if(course==='landing'){
   const onStrip=Math.abs(s[0]-base.x)<=32&&Math.abs(s[2]-base.z)<=2100;
   if(s[34]&&!this.contact)this.contact={speed:Math.abs(s[36]||s[4]),offset:s[0]-base.x,onStrip};
   if(!s[34]&&s[31]>20)this.contact=null;
   // TAS includes the wind even while the wheels are stationary.
   this.groundSpeed=Math.hypot(s[3],s[5]);
   this.hold=this.contact?.onStrip&&onStrip&&s[34]&&this.groundSpeed<2?this.hold+dt:0;
   this.done=this.hold>=1-1e-8;
  }
  p[0]=s[0];p[1]=s[1];p[2]=s[2];
 }
}
