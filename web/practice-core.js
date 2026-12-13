// Shared by the main scene and the light instrument view. Distances in metres,
// times in simulation seconds. Practice never starts a match or issues rewards.
export const courses = {
 free:    ['자유 비행', '공중에서 출발해 조종 감각을 익히세요. 시간 제한 없이 비행할 수 있어요.'],
 runway:  ['활주로 이륙', '정지 상태에서 출발합니다. 고도를 150 m까지 올린 뒤 3초간 유지하세요.'],
 landing: ['착륙 연습', '활주로 정면에서 출발합니다. 중심선을 따라 착륙한 뒤 활주로 위에서 정지하세요.'],
 slalom:  ['링 타임어택', '하늘색 링 8개를 차례로 통과하세요. 한 번 놓친 링은 돌아와서 다시 통과할 수 있어요.']
};
export function flightPlan({course,type,base,difficulty='normal'}) {
 const prop=type===9,heavy=type===7||type===8;
 const approach=course==='landing',taxi=course==='runway';
 const speed=taxi?0:approach?(prop?42:heavy?105:115):(prop?68:heavy?185:210);
 const x=base.x,z=base.z+(approach?6500:taxi?1400:0);
 const y=base.y+(approach?260:taxi?0:course==='slalom'?1350:2100);
 const route=[],hard=difficulty==='hard';
 if(course==='slalom'){
  const scale=prop?.45:1,wide=heavy?.64:1;
  const path=[[0,0],[100,20],[490,135],[810,260],[420,210],[-320,40],[-540,-85],[0,0]];
  const radius=(hard?135:235)*(prop?.62:1);
  for(const [i,[side,climb]] of path.entries()){
   route.push({x:x+side*scale*wide*(hard?1.3:1),y:y+climb*scale*wide,
    z:z-scale*(1750+i*2900),radius});
  }
 }
 return {x,y,z,speed,route,ground:taxi,approach,gear:taxi||approach||prop,
  throttle:taxi?0:approach?.22:prop?.78:heavy?.74:.53,
  pitch:taxi?0:approach?.041:heavy?.04:prop?.025:.022};
}
export function spawnPractice(sim,plan){
 if(plan.ground)sim.reset_sortie_spawn(0,0,0);
 else{
  sim.reset_spawn(1);
  const a=plan.pitch/2;
  sim.debug_set_state(plan.x,plan.y,plan.z,0,plan.approach?-plan.speed*.048:0,-plan.speed,Math.sin(a),0,0,Math.cos(a));
 }
}
export function recordKey({course,map,type,difficulty,weather}){
 return ['apex.practice.v1',course,map,type,course==='slalom'?difficulty:'standard',weather].join('.');
}
export function getBest(storage,setup){
 try{
  const r=JSON.parse(storage?.getItem(recordKey(setup))||'null');
  if(r&&Number.isFinite(r.time)&&r.time>0&&Array.isArray(r.splits)&&r.splits.length===8&&
    r.splits.every((v,i)=>Number.isFinite(v)&&v>(i?r.splits[i-1]:0))&&r.splits[7]===r.time)return r;
 }catch{}
 return null;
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
export class PracticeFlight {
 constructor(setup,storage){
  this.setup=setup;this.storage=storage;this.plan=flightPlan(setup);
  this.best=getBest(storage,setup);this.reset([this.plan.x,this.plan.y,this.plan.z]);
 }
 reset(state){
  this.elapsed=this.distance=this.topSpeed=this.maxHeight=this.hold=this.groundSpeed=0;
  this.prev=[state[0],state[1],state[2]];
  this.reference=this.best;this.splits=[];this.contact=null;this.done=false;this.record=false;this.saved=false;
  this.missed=false;this.invalid=false;this.delta=null;this.splitAt=-10;this.slow=false;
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
   if(f!==null){
    const time=this.elapsed-(1-f)*dt;
    this.delta=this.best?time-this.best.splits[this.splits.length]:null;
    this.splitAt=time;this.splits.push(time);this.missed=false;
    if(!this.next){
     this.done=true;this.elapsed=time;
     if(!this.invalid&&(!this.best||time<this.best.time)){
      this.best={time,splits:[...this.splits]};this.record=true;
      try{if(this.storage){this.storage.setItem(recordKey(this.setup),JSON.stringify(this.best));this.saved=true;}}catch{}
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
