// Apex Grand Prix. Fixed course geometry and a shared simulation clock for
// the player and four pace pilots. A rival never teleports to catch up.
import {flightPlan} from './practice-core.js?v=grand1';
export const classes=[
 {name:'챌린저',tag:'CHALLENGER',xp:0,scale:1,radius:370,pace:.925},
 {name:'마스터',tag:'MASTER',xp:480,scale:1.1,radius:320,pace:1.005},
 {name:'에이스',tag:'ACE',xp:1200,scale:1.2,radius:275,pace:1.045}
];
export const tracks=[
 {name:'블루 코스트',map:'ocean',wind:0,tag:'BLUE COAST',key:'01',theme:'#6ee6ff',
   line:[[0,0],[330,35],[740,120,-1],[920,150],[430,-35],[-215,-130,1],[-780,-20],[-950,120],[-670,0]]},
 {name:'리버 밸리',map:'stalingrad',wind:1,tag:'RIVER VALLEY',key:'02',theme:'#ffc989',
   line:[[0,0],[-395,205,1],[-825,530],[-765,420],[-135,105,-1],[535,-145],[920,-80],[780,285,1],[230,390],[-485,30]]},
 {name:'호라이즌',map:'ocean',wind:2,tag:'HORIZON',key:'03',theme:'#ba9eff',
   line:[[0,0],[565,85],[830,120,-1],[170,-60],[-680,-85,1],[-620,155],[120,350],[910,190,-1],[840,15],[275,55,1],[-550,80]]}
];
export const pilots=[
 {id:0,name:'나',color:'#9bffdc'}, {id:1,name:'NOVA',color:'#ff7c7e'},
 {id:2,name:'VEGA',color:'#c2a2ff'}, {id:3,name:'LUMEN',color:'#ffc36b'},
 {id:4,name:'KITE',color:'#91d5ff'}
];
export const points=[12,9,7,5,3],missCost=9,goldBonus=2.5;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function racePlan({base,type,round,tier,weather}){
 const track=tracks[round],level=classes[tier],heavy=type===7||type===8,prop=type===9;
 const plan=flightPlan({type,base,course:'slalom',weather});
 const pace=prop ? .39 : heavy ? 1.18 : 1,side=level.scale*(prop ? .43 : heavy ? .5 : 1);
 const gate=level.radius*(prop ? .62 : heavy ? .72 : 1);
 const turn=tier===1?-1:1;
 const route=track.line.map(([x,y,fork],i)=>{
  const g={x:base.x+turn*x*side,y:plan.y+y*side,z:plan.z-(1780+i*2680)*pace,radius:gate};
  if(fork){
   const alt=turn*fork;
   g.gold={x:g.x+alt*gate*1.62,y:g.y+gate*(i%2?-.34:.39),z:g.z,radius:gate*.49};
  }
  return g;
 });
 return {...plan,route,throttle:prop ? .85 : type===8 ? .43 : heavy ? .71 : type===0 ? .48 : .64};
}
export function raceSetup(type,tier,round,base){
 const track=tracks[round];
 return {type,tier,round,course:'cup',map:track.map,base,weather:Math.min(track.wind,tier+1)};
}
export function scorePass(g,x,y){
 if(Math.hypot(x-g.x,y-g.y)<=g.radius)return 0;
 if(g.gold&&Math.hypot(x-g.gold.x,y-g.gold.y)<=g.gold.radius)return -goldBonus;
 return missCost;
}
export function standings(rounds){
 const table=pilots.map(({id})=>({id,total:0,time:0,wins:0,places:[]}));
 for(const times of rounds){
  const order=pilots.map(p=>p.id).sort((a,b)=>times[a]-times[b]||a-b);
  order.forEach((id,i)=>{
   const row=table[id];row.total+=points[i];row.time+=times[id];row.places.push(i+1);
   if(!i)row.wins++;
  });
 }
 return table.sort((a,b)=>b.total-a.total||b.wins-a.wins||a.time-b.time||a.id-b.id);
}
// On the last round the other pilots' fixed times are known. Improving
// our time cannot lower our rank, even at a points or wins tie. Search
// the displayed hundredths, with exactly the same rounding as the results.
export function targets(rounds,rivals){
 if(rounds?.length!==2)return [];
 const others=rivals.map(r=>Math.round(r.final*100)/100);
 function position(cs){
  return standings([...rounds,[cs/100,...others]]).findIndex(r=>r.id===0)+1;
 }
 const best=position(1),worst=position(99900);
 const places=[...new Set([best,3])].filter(p=>p===best||p>best&&p<worst);
 return places.map(place=>{
  if(place>=worst)return {place,limit:null};
  let lo=1,hi=99900;
  while(lo+1<hi){
   const mid=Math.floor((lo+hi)/2);
   if(position(mid)<=place)lo=mid;
   else hi=mid;
  }
  return {place,limit:lo/100};
 });
}
const lerp=(a,b,t)=>a+(b-a)*t;
function hermite(a,b,c,d,t){
 return b+.5*t*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*(b-c)+d-a)));
}
// Adjust pace to the selected aircraft's observed race speeds, so even
// the vintage prop and heavy aircraft can compete in every league.
const cruise=[232,233,228,255,243,251,245,188,186,73,248,240,239,217,211,195,234];
export function buildField(plan,setup){
 const {type,round,tier}=setup,finish=plan.route.at(-1);
 const length=plan.z-finish.z;
 const par=length/(cruise[type]*classes[tier].pace);
 return pilots.slice(1).map(p=>{
  const id=p.id,lane=[0,-1,1,-2,2][id],phase=(id*3+round*5+tier)*1.46;
  const speedRank=[0,1,2,3][(id-1+round*3)%4];
  const time=par*([.993,1.035,1.084,1.14][speedRank]+.013*Math.sin(phase));
  const nodes=[{x:plan.x+lane*33,y:plan.y+(id>2?13:-4),z:plan.z-(id>2?64:105),time:0,score:0}];
  let credit=0;
  for(const [i,g] of plan.route.entries()){
   const chase=g.gold&&(tier===2?(id+i+round)%3!==0:tier===1?(id+i+round)%3===1:(id+i+round)%5===0);
   const aim=chase?g.gold:g;
   const x=aim.x+lane*aim.radius*.17+Math.sin(i+phase)*aim.radius*.12;
   const y=aim.y+Math.cos(phase+i)*aim.radius*.31;
   credit+=scorePass(g,x,y);
   const f=(plan.z-g.z)/length;
   nodes.push({x,y,z:g.z,time:time*(f+.018*Math.sin(f*Math.PI)*Math.sin(f*8+phase)),score:credit});
  }
  return {...p,time,nodes,final:time+credit};
 });
}
export function rivalPose(r,t){
 const nodes=r.nodes,n=nodes.length-1;
 let i=1;while(i<n&&nodes[i].time<t)i++;
 const a=nodes[Math.max(0,i-2)],b=nodes[i-1],c=nodes[i],d=nodes[Math.min(n,i+1)];
 const f=clamp((t-b.time)/(c.time-b.time),0,1);
 const at=(k,u)=>hermite(a[k],b[k],c[k],d[k],u);
 const dz=b.z-c.z,dx=(at('x',f+.01)-at('x',f-.01))*50,dy=(at('y',f+.01)-at('y',f-.01))*50;
 const slope=at('x',f+.1)+at('x',f-.1)-2*at('x',f);
 return {id:r.id,x:at('x',f),y:at('y',f),z:lerp(b.z,c.z,f),yaw:-Math.atan2(dx,dz),
  pitch:Math.atan2(dy,Math.hypot(dz,dx)),bank:clamp(-slope*.082,-1.02,1.02),
  score:t>=c.time?c.score:b.score,finished:t>=r.time};
}
export class CupRun{
 constructor(setup){
  this.setup=setup;this.cup=true;this.plan=racePlan(setup);this.rivals=buildField(this.plan,setup);
  this.targets=targets(setup.history,this.rivals);
  this.timeLimit=Math.max(...this.rivals.map(r=>r.time))*2.2+40;
  this.reset([this.plan.x,this.plan.y,this.plan.z]);
 }
 reset(state){
  this.prev=[state[0],state[1],state[2]];this.elapsed=0;this.splits=[];this.marks=[];this.done=false;
  this.failed='';this.delta=0;this.message='';this.until=0;this.charges=1;this.focus=0;this.chain=0;
  this.countdown=3;this.shadow=0;this.inDraft=false;this.cooldown=0;this.topSpeed=0;
  this.minPass=Math.ceil(this.plan.route.length*.6);this.live=this.rivals.map(r=>rivalPose(r,0));
  this.readyTime=0;this.place=5;this.lead=0;this.slow=false;
 }
 get next(){return this.plan.route[this.splits.length];}
 get passes(){return this.marks.filter(v=>v<=0).length;}
 get gold(){return this.marks.filter(v=>v<0).length;}
 get clock(){return this.elapsed+this.delta;}
 get times(){return [this.clock,...this.rivals.map(r=>r.final)].map(v=>Math.round(v*100)/100);}
 show(text){this.message=text;this.until=this.elapsed+1.8;}
 activate(){
  if(this.done||this.countdown>0||this.focus>0||!this.charges)return false;
  this.charges--;this.focus=2;return true;
 }
 // The player can spend focus to stretch two simulation seconds across
 // four real seconds. All pilots and the race clock slow together.
 speed(dt){
  if(this.countdown>0){this.countdown=Math.max(0,this.countdown-dt);return 0;}
  return this.focus>0 ? .5 : 1;
 }
 sample(s){
  this.live=this.rivals.map(r=>rivalPose(r,this.elapsed));
  const average=(this.plan.z-this.plan.route.at(-1).z)/this.rivals[1].time;
  const relative=this.live.map((p,i)=>p.finished?this.rivals[i].final-this.elapsed:(p.z-s[2])/average+p.score);
  this.place=1+relative.filter(n=>n<this.delta).length;
  this.lead=Math.min(...relative)-this.delta;
  this.inDraft=this.live.some(p=>!p.finished&&s[2]-p.z>20&&s[2]-p.z<540&&Math.hypot(s[0]-p.x,s[1]-p.y)<100);
 }
 tick(s,dt){
  if(this.done||this.countdown>0)return;
  const g=this.next,p=this.prev;
  this.topSpeed=Math.max(this.topSpeed,s[13]);
  this.elapsed+=dt;this.focus=Math.max(0,this.focus-dt);this.cooldown=Math.max(0,this.cooldown-dt);
  if(this.elapsed>=this.readyTime){this.sample(s);this.readyTime=this.elapsed+1/30;}
  if(this.inDraft&&!this.cooldown&&this.charges<2){
   this.shadow+=dt;
   if(this.shadow>=2){this.shadow=0;this.charges++;this.cooldown=6;this.show('후류 비행 · 집중 +1');}
  }else this.shadow=Math.max(0,this.shadow-2*dt);
  if(s[33]||this.elapsed>this.timeLimit){
   this.failed=s[33]?'비행 종료':'제한 시간 초과';this.done=true;return;
  }
  if(p[2]>g.z&&s[2]<=g.z){
   const f=(p[2]-g.z)/(p[2]-s[2]);
   const v=scorePass(g,lerp(p[0],s[0],f),lerp(p[1],s[1],f));
   const t=this.elapsed-dt*(1-f);
   this.splits.push(t);this.marks.push(v);this.delta+=v;
   this.chain=v<=0?this.chain+1:0;
   const extra=this.chain>0&&this.chain%3===0&&this.charges<2;
   if(extra)this.charges++;
   this.show((v===0?'통과':v<0?'골드  −2.5초':'놓침  +9초')+(extra?'  ·  집중 +1':''));
   if(!this.next||this.passes+this.plan.route.length-this.marks.length<this.minPass){
    this.elapsed=t;this.done=true;
    if(this.passes<this.minPass)this.failed='최소 통과 수 미달';
    this.place=standings([this.times]).findIndex(p=>p.id===0)+1;
   }else this.sample(s);
  }
  p[0]=s[0];p[1]=s[1];p[2]=s[2];
 }
}
