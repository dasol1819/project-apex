// An instrument-only renderer for devices without WebGL. The terrain sampler,
// camera pose, native integrator and flight controls are shared with the 3D view.
import * as T from './vendor/three.module.js';
import {heightAt} from './terrain.js';
const near=1;
function clip(vertices){
 const visible=[];
 let a=vertices.at(-1);
 for(const b of vertices){
  if((a.z< -near)!==(b.z< -near)){
   const f=(-near-a.z)/(b.z-a.z);
   visible.push({x:a.x+f*(b.x-a.x),y:a.y+f*(b.y-a.y),z:-near});
  }
  if(b.z< -near)visible.push(b);
  a=b;
 }
 return visible;
}
export function createInstrumentView(canvas){
 const c=canvas.getContext('2d',{alpha:false});
 if(!c)throw new Error('계기 비행 화면을 열 수 없습니다.');
 let w,h,dpr,focal,matrix;
 const project=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(matrix);
 function shape(vertices,fill,edge=''){
  if(vertices.every(p=>p.z>=-near))return;
  const pts=vertices.some(p=>p.z>=-near)?clip(vertices):vertices;
  if(pts.length<3)return;
  c.beginPath();
  for(const p of pts)c.lineTo(w/2-focal*p.x/p.z,h/2+focal*p.y/p.z);
  c.closePath();c.fillStyle=fill;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=1;c.stroke();}
 }
 // Exact horizon in camera coordinates, including inverted and vertical flight.
 function horizon(camera){
  const up=new T.Vector3(0,1,0).transformDirection(matrix);
  const tilt=Math.atan2(up.x,up.y),extent=Math.hypot(w,h)*2;
  const y=T.MathUtils.clamp(-focal*up.z/Math.max(1e-5,Math.hypot(up.x,up.y)),-extent,extent);
  c.save();c.translate(w/2,h/2);c.rotate(tilt);
  const layer=c.createLinearGradient(0,y-h*1.1,0,y+h);
  layer.addColorStop(0,'#102b53');layer.addColorStop(.32,'#578fb8');layer.addColorStop(.49,'#c1dce1');
  layer.addColorStop(.515,'#f9e9bf');layer.addColorStop(.525,'#8cacb6');layer.addColorStop(.73,'#37637c');layer.addColorStop(1,'#153649');
  c.fillStyle=layer;c.fillRect(-extent,-extent,extent*2,extent*2);
  c.fillStyle='#f8f7d5a8';c.fillRect(-extent,y,extent*2,1.5);c.restore();
 }
 function ground(camera,land){
  const step=620,rows=17,x0=Math.floor(camera.position.x/step)*step,z0=Math.floor(camera.position.z/step)*step;
  const height=land?heightAt:()=>0;
  const grid=[],cells=[];
  for(let j=-rows;j<=rows;j++){
   const row=[];
   for(let i=-rows;i<=rows;i++){
    const x=x0+i*step,z=z0+j*step;
    row.push(project(x,height(x,z),z));
   }
   grid.push(row);
  }
  for(let j=0;j<2*rows;j++)for(let i=0;i<2*rows;i++){
   const a=grid[j][i],b=grid[j][i+1],d=grid[j+1][i],e=grid[j+1][i+1];
   if(Math.min(a.z,b.z,d.z,e.z)>-near)continue;
   const r=Math.hypot(x0+(i-rows+.5)*step-camera.position.x,z0+(j-rows+.5)*step-camera.position.z);
   if(r>step*rows)continue;
   cells.push({r,pts:[a,b,e,d],odd:(i+j+(x0+z0)/step)&1});
  }
  if(land)cells.sort((a,b)=>b.r-a.r);
  for(const cell of cells){
   c.globalAlpha=Math.min(1,(step*rows-cell.r)/3300);
   shape(cell.pts,land?(cell.odd?'#536e66':'#567268'):(cell.odd?'#26546a':'#28576d'),'#a6d6d321');
  }
  c.globalAlpha=1;
 }
 function airfield(base,land){
  const slab=(x,z,width,length,fill,dy=.3)=>{
   const y=base.y+dy,l=base.x+x-width/2,r=l+width,a=base.z+z-length/2,b=a+length;
   shape([project(l,y,a),project(r,y,a),project(r,y,b),project(l,y,b)],fill);
  };
  if(!land){slab(0,0,2580,5780,'#6c998d',0);slab(0,0,2400,5600,'#526e5e',.1);}
  slab(0,0,92,4240,'#84908b');slab(0,0,64,4200,'#343f49');
  slab(130,0,26,3850,'#48525a');
  for(let i=-3;i<=3;i++)slab(81,i*540,100,24,'#48525a');
  for(const side of [-1,1]){
   slab(side*30,0,.9,4120,'#edf4e8');slab(0,side*2050,60,5,'#edf4e8');
   for(let j=0;j<6;j++)for(const end of [-1,1])slab(side*(6+j*3.6),end*1970,2,42,'#edf4e8');
   for(let j=-20;j<=20;j++)slab(side*35,j*100,1.7,4,'#ffe6a7');
  }
  for(let i=-24;i<=24;i++)slab(0,i*78,1.5,34,'#e3eee7');
 }
 return {
  resize(width,height,scale){w=width;h=height;dpr=scale;canvas.width=w*dpr;canvas.height=h*dpr;},
  draw(camera,options){
   c.setTransform(dpr,0,0,dpr,0,0);matrix=camera.matrixWorldInverse;
   focal=h*.5*camera.projectionMatrix.elements[5];
   const land=options.map==='stalingrad';
   horizon(camera);ground(camera,land);airfield(options.base,land);
  }
 };
}
