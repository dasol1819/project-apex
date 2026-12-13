// x east, -z north. Fit the flown path with the same scale on both axes.
// In oblique view the vertical coordinates retain the same metre scale.
export function routeLayout(track,w,h,oblique=false){
 const x0=track[0][0],z0=track[0][2];
 const base=Math.min(...track.map(p=>p[1]));
 const a=oblique?-.66:0,cos=Math.cos(a),sin=Math.sin(a);
 const raw=([x,y,z])=>{
  const east=x-x0,south=z-z0;
  const along=east*sin+south*cos;
  return [east*cos-south*sin,oblique?along*.55-(y-base)*Math.sqrt(1-.55**2):along];
 };
 const line=track.map(raw),extent=oblique?line.concat(track.map(p=>raw([p[0],base,p[2]]))):line;
 const xs=extent.map(p=>p[0]),ys=extent.map(p=>p[1]);
 const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys);
 const scale=Math.min(Math.max(1,w-58)/Math.max(80,r-l),Math.max(1,h-52)/Math.max(80,b-t));
 const fit=([x,y])=>[w/2+(x-(l+r)/2)*scale,h/2+(y-(t+b)/2)*scale];
 return {points:line.map(fit),project:p=>fit(raw(p)),scale,base,a};
}
export function nearestWaypoint(points,x,y,current){
 let result=0,best=Infinity;
 for(let j=0;j<points.length;j++){
  const p=points[j],d=(p[0]-x)**2+(p[1]-y)**2;
  if(d<best||d===best&&Math.abs(current-j)<Math.abs(current-result)){best=d;result=j;}
 }
 return result;
}
export function sampleIndex(rows,time){
 let lo=0,hi=rows.length-1;
 while(lo<hi){const mid=(lo+hi)>>1;if(rows[mid][0]<time)lo=mid+1;else hi=mid;}
 return lo>0&&time-rows[lo-1][0]<rows[lo][0]-time?lo-1:lo;
}
export function drawRoute(canvas,track,rows,i,oblique,flight){
 const w=canvas.clientWidth,h=canvas.clientHeight;
 if(!w||!h||!track.length)return [];
 const dpr=Math.min(window.devicePixelRatio||1,2);
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
 const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);
 const {points,project,scale,base,a}=routeLayout(track,w,h,oblique);
 const line=(list,colour,width=1)=>{
  if(list.length<2)return;
  c.beginPath();for(const p of list)c.lineTo(...p);
  c.lineWidth=width;c.strokeStyle=colour;c.lineJoin='round';c.stroke();
 };
 const dot=(p,r,fill)=>{c.beginPath();c.arc(...p,r,0,Math.PI*2);c.fillStyle=fill;c.fill();};
 const grid='#7096aa23';
 for(let x=w/2%30;x<w;x+=30)line([[x,0],[x,h]],grid);
 for(let y=h/2%30;y<h;y+=30)line([[0,y],[w,y]],grid);
 const p=track[i],pos=points[i];
 if(oblique){
  const floor=track.map(q=>project([q[0],base,q[2]]));
  c.beginPath();for(const point of points)c.lineTo(...point);
  for(let j=floor.length-1;j>=0;j--)c.lineTo(...floor[j]);
  c.fillStyle='#75d9dc16';c.fill();
  line(floor,'#6b9ca77a');
  line([pos,floor[i]],'#ffd18a9a',1.5);
  dot(floor[i],3,'#81a7b8');
 }
 const field=flight?.setup.base;
 if(field&&!oblique){
  const r=delta=>project([field.x,field.y,field.z+delta]);
  line([r(-2100),r(2100)],'#95acbc57',Math.min(25,Math.max(5,scale*64)));
  c.setLineDash([5,4]);line([r(-2100),r(2100)],'#dbe4ea9e');c.setLineDash([]);
 }
 line(points,'#7893ab9b',2.25);line(points.slice(0,i+1),'#7ce2dc',2.6);
 dot(points[0],4,'#8ffff0');
 for(const [n,ts] of (flight?.splits||[]).entries()){
  if(ts<rows[0][0]||ts>rows.at(-1)[0])continue;
  const at=points[sampleIndex(rows,ts)];dot(at,4,'#061a26');dot(at,2.6,'#ffda98');
  c.fillStyle='#fce6bf';c.font='12px system-ui';c.fillText(n+1,at[0]+7,at[1]+4);
 }
 const heading=p[3]+a;
 c.save();c.translate(...pos);
 c.rotate(oblique?Math.atan2(Math.sin(heading),Math.cos(heading)*.55):heading);
 c.beginPath();
 for(const q of [[0,-14],[2,-5],[12,3],[12,5],[2,3],[2,8],[5,11],[-5,11],[-2,8],[-2,3],[-12,5],[-12,3],[-2,-5]])c.lineTo(...q);
 c.closePath();c.strokeStyle='#102430';c.lineWidth=3;c.stroke();c.fillStyle='#ffce7b';c.fill();c.restore();
 c.font='bold 12px system-ui';c.fillStyle='#bbe0ec';
 c.fillText(oblique?'3D':'N',13,19);
 const metres=10**Math.floor(Math.log10(62/scale));
 const distance=[5,2,1].find(n=>metres*scale*n<=65)*metres;
 const sx=12,sy=h-13;
 line([[sx,sy-4],[sx,sy],[sx+distance*scale,sy],[sx+distance*scale,sy-4]],'#a0bece',1.3);
 c.fillText(distance>=1000?distance/1000+' km':distance+' m',sx,sy-8);
 c.textAlign='right';c.fillText(String((Math.round(p[3]*180/Math.PI)%360+360)%360).padStart(3,'0')+'°',w-12,19);
 return points;
}
