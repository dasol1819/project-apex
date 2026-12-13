import * as T from './vendor/three.module.js';
import {pilots,rivalPose} from './league-core.js?v=gp1';

// A small world-space sport plane mesh for each pace pilot. Both renderers
// project the same banked hull, swept wings and curved vapour trail.
const vertices=[
 [0,0,-11],[0,2,-2],[-1.55,0,-2],[1.55,0,-2],[0,-1.2,-2],
 [-1.15,0,8],[1.15,0,8],[0,1.2,7],[0,-.75,8],
 [-10,-.15,4],[10,-.15,4],[-10,-.15,6],[10,-.15,6],
 [-4,.65,9],[4,.65,9],[0,4.6,8],[0,.7,4],[0,1.85,-4.8]
];
const triangles=[
 [0,1,2,1],[0,1,3,0],[0,4,2,2],[0,4,3,2],[2,1,7,0],[2,7,5,1],[3,1,7,0],
 [3,6,7,1],[4,2,5,2],[4,3,6,2],[4,5,8,2],[4,6,8,2],[5,7,6,3],[5,6,8,3],
 [2,9,5,0],[5,9,11,1],[3,10,6,0],[6,10,12,1],[16,5,13,1],[16,6,14,1],
 [15,16,7,1],[15,7,8,2],[0,17,2,3],[0,17,3,3],[17,1,2,3],[17,1,3,3]
];
const v=new T.Vector3(),rot=new T.Euler(),mat=new T.Matrix4();
const TAU=2*Math.PI;
function screen(x,y,z,w,h){
 v.set(x,y,z).applyMatrix4(mat);
 return v.z>=0&&v.z<=1?[(v.x+1)*w*.5,(1-v.y)*h*.5,v.z]:null;
}
function line(c,xy,col,width){
 c.beginPath();let pen=false;
 for(const p of xy){if(!p){pen=false;continue;}if(pen)c.lineTo(p[0],p[1]);else c.moveTo(p[0],p[1]);pen=true;}
 c.strokeStyle=col;c.lineWidth=width;c.stroke();
}
function label(c,x,y,text,color){
 const width=c.measureText(text).width+14;
 c.fillStyle='rgba(6,19,33,.85)';c.fillRect(x-width/2,y-11,width,21);
 c.fillStyle=color;c.fillText(text,x,y);
}
function drawPlane(c,pose,run,w,h){
 const id=pose.id,pilot=pilots[id],center=screen(pose.x,pose.y,pose.z,w,h);
 if(!center||pose.finished||center[0]<-100||center[0]>w+100||center[1]<-100||center[1]>h+100)return;
 const [x,y]=center,dist=Math.hypot(pose.x-run.prev[0],pose.y-run.prev[1],pose.z-run.prev[2]);
 if(dist>4600||dist<5)return;
 if(dist<2100){
  const tail=[];
  for(let i=0;i<10;i++){
   const t=run.elapsed-.09*i;
   const a=t<0?{...run.rivals[id-1].nodes[0],z:run.rivals[id-1].nodes[0].z-t*150}:rivalPose(run.rivals[id-1],t);
   tail.push(screen(a.x,a.y,a.z,w,h));
  }
  line(c,tail,pilot.color+'88',Math.max(1,Math.min(5,700/dist)));
  rot.set(pose.pitch,pose.yaw,pose.bank,'YXZ');
  const points=vertices.map(p=>{
   v.fromArray(p).applyEuler(rot);
   return screen(pose.x+v.x,pose.y+v.y,pose.z+v.z,w,h);
  });
  const faces=[];
  for(const [a,b,d,k] of triangles){
   const u=points[a],v=points[b],q=points[d];
   if(u&&v&&q)faces.push({u,v,q,k,depth:u[2]+v[2]+q[2]});
  }
  const colors=['#edf8fc',pilot.color,'#566984','#142c42'];
  c.lineWidth=.6;
  for(const {u,v,q,k} of faces.sort((a,b)=>b.depth-a.depth)){
   c.beginPath();c.moveTo(u[0],u[1]);c.lineTo(v[0],v[1]);c.lineTo(q[0],q[1]);c.closePath();
   c.strokeStyle=c.fillStyle=colors[k];c.fill();c.stroke();
  }
 }
 c.fillStyle=pilot.color;c.beginPath();c.arc(x,y,2.25,0,TAU);c.fill();
 if(dist<1250&&x>28&&x<w-28&&y>32)label(c,x,y-Math.min(44,16+1450/dist),pilot.name,pilot.color);
}
export function drawCup(c,run,camera,w,h){
 if(run.done||!run.next)return;
 mat.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
 c.save();c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.shadowBlur=0;
 c.font='bold '+(w<640?10:12)+'px system-ui';
 const ordinal=run.splits.length;
 function ring(g,gold,active){
  if(!g)return;
  const col=gold?'#ffcb5b':active?'#7bf5fa':'#d2e6ff8e',pts=[];
  for(let j=0;j<=64;j++){
   const a=TAU*j/64;
   pts.push(screen(g.x+Math.cos(a)*g.radius,g.y+Math.sin(a)*g.radius,g.z,w,h));
  }
  if(!active)c.setLineDash([6,7]);
  line(c,pts,'#081c2b9f',active?7:4);line(c,pts,col,active?4:2);
  c.setLineDash([]);
  if(!active)return;
  const p=screen(g.x,g.y,g.z,w,h);
  if(p&&p[0]>24&&p[0]<w-24&&p[1]>18&&p[1]<h-15){
   const top=pts[48],y=top?top[1]-15:p[1]-26;
   if(y>35)label(c,p[0],y,gold?'−2.5 s':ordinal+1===run.plan.route.length?'FINISH':'G'+String(ordinal+1).padStart(2,'0'),col);
  }else if(!gold){
   const q=v.set(g.x,g.y,g.z).applyMatrix4(camera.matrixWorldInverse);
   const dx=q.x||.001,dy=-q.y,angle=Math.atan2(dy,dx);
   const k=Math.min((w*.5-42)/Math.max(.001,Math.abs(dx)),Math.max(32,h*.5-86)/Math.max(.001,Math.abs(dy)));
   c.save();c.translate(w*.5+k*dx,h*.5+k*dy);c.rotate(angle);
   c.fillStyle=col;c.strokeStyle='#0b2b41';c.lineWidth=2;
   c.beginPath();c.moveTo(14,0);c.lineTo(-9,-9);c.lineTo(-4,0);c.lineTo(-9,9);c.closePath();c.fill();c.stroke();c.restore();
  }
 }
 ring(run.plan.route[ordinal+1],false,false);
 ring(run.next,false,true);ring(run.next.gold,true,true);
 for(const pose of run.live.slice().sort((a,b)=>a.z-b.z))drawPlane(c,pose,run,w,h);
 c.restore();
}
export function cupMap(c,run,mx,mz){
 c.save();
 line(c,run.plan.route.map(g=>[mx(g.x),mz(g.z)]),'#9fede8',1.4);
 for(const [j,g] of run.plan.route.entries()){
  c.fillStyle=g===run.next?'#ffc453':j<run.splits.length?'#689aa1':'#d1f8ff';
  c.beginPath();c.arc(mx(g.x),mz(g.z),g===run.next?4:2,0,TAU);c.fill();
 }
 for(const p of run.live){
  c.fillStyle=pilots[p.id].color;c.beginPath();c.arc(mx(p.x),mz(p.z),3,0,TAU);c.fill();
 }
 c.restore();
}
