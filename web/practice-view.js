import {readPlan} from './practice-book.js?v=1';
import {installBook} from './practice-book-view.js?v=1';
import * as T from './vendor/three.module.js';
import {courses,flightPlan,getBest,formatTime} from './practice-core.js?v=book1';
import {AIRCRAFT} from './aircraft-catalog.js';
import {basesForMap} from './map-data.js';
import {distanceValue,speedValue,altitudeValue,verticalValue} from './display-units.js';

const $=id=>document.getElementById(id);
const distance=(d,u)=>distanceValue(d,u.distanceUnit).toFixed(1)+' '+u.distanceUnit;
const altitude=(h,u)=>Math.round(altitudeValue(h,u.altitudeUnit)).toLocaleString('en-US')+' '+u.altitudeUnit;
const speed=(v,u)=>Math.round(speedValue(v,u.speedUnit))+' '+u.speedUnit;
const point=new T.Vector3(),local=new T.Vector3();
const twoPi=Math.PI*2;

export function installPractice({storage,defaults,launch,isLite,units}){
 const dialog=$('practice-dialog'),types=$('practice-type'),region=$('practice-map'),wind=$('practice-weather'),difficulty=$('practice-difficulty');
 for(const a of AIRCRAFT)types.add(new Option(a.name+' · '+a.nickname,a.id));
 const height=$('practice-height'),pace=$('practice-pace'),track=$('practice-track'),ghost=$('practice-ghost');
 let course='free',pending=false,previous;
 try{previous=JSON.parse(storage?.getItem('apex.school.v1'));}catch{}
 function setup(){
  return {type:+types.value,map:region.value,weather:+wind.value,assist:$('practice-assist').value==='on',base:basesForMap(region.value)[0],difficulty:difficulty.value,track:track.value,height:+height.value,pace:pace.value,ghost:ghost.checked,course};
 }
 const refreshBook=installBook({storage,units,setup,apply});
 let shared=readPlan(location.search);
 function apply(s){
  course=s.course;types.value=s.type;region.value=s.map;wind.value=s.weather;
  if(course==='free'){height.value=s.height;pace.value=s.pace;}
  if(course==='slalom'){track.value=s.track;difficulty.value=s.difficulty;}
  if(course==='landing')$('practice-assist').value=s.assist?'on':'off';
  preview();
 }
 function preview(){
  const bomber=AIRCRAFT[+types.value].bomber;
  if(bomber&&course==='runway')course='free';
  for(const b of dialog.querySelectorAll('[data-course]')){
   b.disabled=b.dataset.course==='runway'&&!!bomber;
   b.setAttribute('aria-pressed',String(b.dataset.course===course));
  }
  $('practice-limit').hidden=!bomber;
  $('practice-assist-row').hidden=course!=='landing';
  const s=setup(),p=flightPlan(s),timed=course==='slalom',best=timed&&getBest(storage,s),u=units();
  $('practice-difficulty-row').hidden=$('practice-track-row').hidden=$('ghost-row').hidden=!timed;
  $('practice-height-row').hidden=$('practice-pace-row').hidden=course!=='free';
  for(const o of height.options)o.textContent=altitude(+o.value,u);
  for(const o of pace.options)o.textContent=speed(flightPlan({...s,course:'free',pace:o.value}).speed,u)+' TAS';
  $('course-title').textContent=courses[course][0];
  $('course-copy').textContent=courses[course][1];
  $('course-where').textContent=region.value==='ocean'?'BLUE WATER':'STALINGRAD';
  $('course-marker').textContent=p.ground?'RWY 36':altitude(p.y,u)+'  /  '+speed(p.speed,u)+(p.free?' TAS':' GS');
  $('course-best').textContent=timed?(best?'개인 최고  '+formatTime(best.time)+(best.trace&&ghost.checked?' · 경로 표시 중':''):'이 조건의 첫 기록에 도전하세요.'):'';
  $('practice-renderer').textContent=isLite()?'경량 계기 비행 · 3D 모드는 WebGL 2 필요':'3D 비행 · '+AIRCRAFT[s.type].name;
  drawPlan($('course-plot'),s,p);refreshBook();
 }
 function open(){
  if(dialog.open||pending)return;
  const d=defaults();
  const select=(el,val,fallback)=>{el.value=String(val);if(!el.value)el.value=String(fallback);};
  select(types,d.explicitType??previous?.type,d.type);
  select(region,d.explicitMap??previous?.map,d.map);
  select(wind,previous?.weather,d.weather);
  select(difficulty,previous?.difficulty,'normal');
  select(track,previous?.track,'classic');select(height,previous?.height,2100);select(pace,previous?.pace,'normal');
  ghost.checked=previous?.ghost!==false;
  $('practice-assist').value=previous?.assist===false?'off':'on';
  course=Object.hasOwn(courses,previous?.course)?previous.course:'free';
  if(shared){
   apply(shared);shared=null;
   $('plan-note').textContent='링크에 저장된 연습 조건을 불러왔어요.';
  }else preview();
  dialog.showModal();dialog.scrollTop=0;
  dialog.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
 }
 for(const b of dialog.querySelectorAll('[data-course]'))b.onclick=()=>{course=b.dataset.course;preview();};
 for(const field of [types,region,wind,difficulty,height,pace,track,ghost,$('practice-assist')])field.onchange=preview;
 $('practice-form').onsubmit=async event=>{
  event.preventDefault();if(pending)return;
  pending=true;const s=setup();$('practice-fly').disabled=true;
  try{
   previous={course:s.course,assist:s.assist,type:s.type,map:s.map,weather:s.weather,difficulty:s.difficulty,height:s.height,pace:s.pace,track:s.track,ghost:s.ghost};
   try{storage?.setItem('apex.school.v1',JSON.stringify(previous));}catch{}
   dialog.close();await launch(s);
  }finally{pending=false;$('practice-fly').disabled=false;}
 };
 $('practice-close').onclick=()=>dialog.close();
 for(const b of document.querySelectorAll('[data-open-practice]'))b.onclick=open;
 return {open,enable(){for(const b of document.querySelectorAll('[data-open-practice]'))b.disabled=false;}};
}

// Profile of the actual route, displayed left to right in travel order.
function drawPlan(canvas,s,p){
 const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
 c.clearRect(0,0,w,h);
 c.strokeStyle='#85b8cc25';c.lineWidth=1;c.beginPath();
 for(let x=0;x<w;x+=33){c.moveTo(x,0);c.lineTo(x,h);}
 for(let y=8;y<h;y+=33){c.moveTo(0,y);c.lineTo(w,y);}
 c.stroke();
 const runway=p.approach||p.ground;
 if(runway){
  c.fillStyle='#607c89';c.fillRect(20,197,w-40,2);
  c.fillStyle='#ddba78';c.fillRect(p.ground?30:466,192,164,8);
 }
 const line=p.route.length?[[38,135],...p.route.map((g,i)=>[102+i*74,135-(g.y-p.y)*.24-(g.x-p.x)*.038])]:
  p.approach?[[45,45],[210,102],[352,152],[466,190],[597,190]]:
  p.ground?[[45,190],[170,190],[273,137],[428,65],[599,65]]:[[45,151],[150,105],[270,83],[382,109],[495,126],[610,85]];
 c.lineWidth=4;c.strokeStyle='#82dfeb';c.beginPath();
 for(const [x,y] of line)c.lineTo(x,y);
 c.stroke();
 for(const [i,[x,y]] of line.entries())if(i&&(p.route.length||i===line.length-1)){
  c.beginPath();c.arc(x,y,10,0,twoPi);c.fillStyle='#102637';c.fill();c.strokeStyle=i===line.length-1?'#ffd189':'#9cedf7';c.stroke();
 }
 c.save();c.translate(...line[0]);c.rotate(Math.atan2(line[1][1]-line[0][1],line[1][0]-line[0][0]));
 c.fillStyle='#f1faff';c.beginPath();for(const v of [[30,0],[1,-6],[-10,-26],[-15,-26],[-12,-5],[-25,-3],[-29,-10],[-32,-10],[-32,10],[-29,10],[-25,3],[-12,5],[-15,26],[-10,26],[1,6]])c.lineTo(...v);c.fill();c.restore();
}

export function practiceUI(run,s,units,paused){
 const {course,base,type}=run.setup;
 let title=courses[course][0],value=distance(run.distance,units),note=AIRCRAFT[type].name;
 if(course==='slalom'){
  title=run.done?'완주':('RING '+(run.splits.length+1)+' / 8');
  value=formatTime(run.elapsed);
  if(run.done)note=run.invalid?'연습 기록':run.record?(run.saved?'개인 최고 기록':'세션 최고 기록'):'최고 '+formatTime(run.best.time);
  else if(run.missed)note='링을 놓쳤어요 · 다시 통과';
  else if(run.elapsed-run.splitAt<2)note=run.delta==null?'통과!':(run.delta>0?'+':'')+run.delta.toFixed(2)+'초';
  else note=distance(Math.hypot(s[0]-run.next.x,s[1]-run.next.y,s[2]-run.next.z),units);
 }else if(course==='runway'){
  value=run.done?'이륙 성공':altitude(s[31],units)+' AGL';
  note=run.done?formatTime(run.elapsed):s[34]?'추력을 높이세요':run.hold?'유지 '+Math.ceil(3-run.hold)+'초':'목표 '+altitude(150,units);
 }else if(course==='landing'){
  const offset=s[0]-base.x;
  value=run.done?'착륙 성공':run.contact?(run.contact.onStrip?'감속 후 정지':'활주로 밖 접지'):distance(Math.hypot(offset,s[2]-base.z-2100),units);
  note=run.contact?'지상 '+speed(run.groundSpeed,units):
   Math.abs(offset)<4?'중심선 정렬':(offset>0?'좌측 ':'우측 ')+altitude(Math.abs(offset),units);
 }
 $('practice-tag').textContent=title;
 $('practice-main').textContent=value;
 $('practice-note').textContent=(run.slow?'½× · ':'')+note;
 $('practice-strip').hidden=paused||!!s[33];
 $('practice-strip').classList.toggle('complete',run.done);
 if(paused){
  const stats=$('practice-stats');
  const rows=[['비행 시간',formatTime(run.elapsed)],['이동 거리',distance(run.distance,units)],['최고 속도 · TAS',speed(run.topSpeed,units)],['최고 높이 · AGL',altitude(run.maxHeight,units)]];
  if(run.next||run.splits.length)rows.push(['통과한 링',run.splits.length+' / 8'],['개인 최고',run.best?formatTime(run.best.time):'—']);
  if(run.contact)rows.push(['접지 시 중심선 오차',altitude(Math.abs(run.contact.offset),units)],['접지 시 하강률',verticalValue(run.contact.speed,units.verticalUnit).toFixed(1)+' '+units.verticalUnit]);
  const key=JSON.stringify(rows);
  if(stats.dataset.last!==key){
   stats.dataset.last=key;stats.replaceChildren();
   for(const [label,v] of rows){
    const name=document.createElement('span'),number=document.createElement('b');
    name.textContent=label;number.textContent=v;stats.append(name,number);
   }
  }
  $('practice-slow').textContent=run.slow?'보통 속도로':'0.5배속 연습';
  $('practice-slow').setAttribute('aria-pressed',String(run.slow));
 }
}
export function practiceMap(c,run,mx,mz){
 const route=run.plan.route;if(!route.length)return;
 const ghost=run.ghost;
 if(ghost){
  const path=run.reference.trace;
  c.save();c.strokeStyle='#f1bafa99';c.lineWidth=1;c.beginPath();
  for(let n=0;n<path.length;n+=3)c.lineTo(mx(path[n]),mz(path[n+2]));
  c.stroke();c.fillStyle='#f6b7ff';c.beginPath();c.arc(mx(ghost[0]),mz(ghost[2]),3.5,0,twoPi);c.fill();c.restore();
 }
 c.save();c.strokeStyle='#99e8fa99';c.lineWidth=1.2;c.beginPath();c.moveTo(mx(run.plan.x),mz(run.plan.z));
 for(const g of route)c.lineTo(mx(g.x),mz(g.z));c.stroke();
 for(const [i,g] of route.entries()){
  c.fillStyle=g===run.next?'#ffd47b':i<run.splits.length?'#75b093':'#a0e9ff';
  c.beginPath();c.arc(mx(g.x),mz(g.z),g===run.next?3:1.4,0,twoPi);c.fill();
 }
 c.restore();
}
export function drawCourse(c,run,camera,w,h){
 const landing=run.setup.course==='landing',b=run.setup.base;
 const current=landing&&!run.contact?{x:b.x,y:b.y+5,z:b.z+1920,radius:27}:run.next;
 if(!current||run.done)return;
 c.save();c.lineJoin='round';c.lineCap='round';c.shadowBlur=0;
 const drawRing=(g,active)=>{
  if(!g)return;
  let started=false;
  c.beginPath();
  for(let j=0;j<=64;j++){
   const a=j/64*twoPi;
   point.set(g.x+g.radius*Math.cos(a),g.y+g.radius*Math.sin(a),g.z).project(camera);
   if(point.z<0||point.z>1||!Number.isFinite(point.x+point.y)){started=false;continue;}
   const x=(point.x+1)*w/2,y=(1-point.y)*h/2;
   if(started)c.lineTo(x,y);else c.moveTo(x,y);started=true;
  }
  c.lineWidth=active?7:4;c.strokeStyle=active?'#072735a8':'#11304385';c.stroke();
  c.lineWidth=active?3.5:2;c.strokeStyle=active?'#82f5ff':'#fff4bbcc';c.stroke();
 };
 if(!landing){
  drawRing(run.plan.route[run.splits.length+1],false);drawRing(current,true);
 }
 const rival=run.ghost;
 if(rival){
  point.fromArray(rival).project(camera);
  if(point.z>0&&point.z<1&&Math.abs(point.x)<.94&&Math.abs(point.y)<.85){
   const x=w*(1+point.x)/2,y=h*(1-point.y)/2;
   c.save();c.translate(x,y);c.beginPath();
   for(const p of [[0,-9],[7,0],[0,9],[-7,0]])c.lineTo(...p);
   c.closePath();c.lineWidth=4;c.strokeStyle='#18132c';c.stroke();
   c.lineWidth=2;c.strokeStyle='#ffb5ff';c.stroke();
   c.font='bold 13px system-ui';c.fillStyle='#ffb5ff';c.strokeStyle='#151c32';c.lineWidth=3;c.strokeText('PB',12,4);c.fillText('PB',12,4);c.restore();
  }
 }
 local.set(current.x,current.y,current.z).applyMatrix4(camera.matrixWorldInverse);
 point.copy(local).applyMatrix4(camera.projectionMatrix);
 const x=point.x*w/2,y=-point.y*h/2;
 if(local.z>=0||Math.abs(x)>w*.43||Math.abs(y)>h*.37){
  const a=Math.atan2(-local.y,local.x||.0001);
  c.translate(w*(.5+.36*Math.cos(a)),h*(.5+.30*Math.sin(a)));c.rotate(a);
  c.beginPath();c.moveTo(14,0);c.lineTo(-8,-10);c.lineTo(-3,0);c.lineTo(-8,10);c.closePath();
  c.fillStyle='#ffe595';c.fill();c.strokeStyle='#5c4e2e';c.lineWidth=1;c.stroke();
 }else if(landing&&-local.z>140){
  c.translate(w/2+x,h/2+y);c.strokeStyle='#a7fcff';c.lineWidth=2;c.strokeRect(-12,-6,24,12);
 }
 c.restore();
}
