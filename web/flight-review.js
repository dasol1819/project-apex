import {altitudeValue,verticalValue,speedValue} from './display-units.js';
import {drawRoute,nearestWaypoint,sampleIndex} from './flight-route.js?v=replay2';
import {formatTime} from './practice-core.js?v=replay2';
const $=id=>document.getElementById(id);
const metrics=[
 ['고도', (x,u)=>altitudeValue(x,u.altitudeUnit),u=>u.altitudeUnit,0],
 ['속도 · TAS',(x,u)=>speedValue(x,u.speedUnit),u=>u.speedUnit,0],
 ['수직 속도',(x,u)=>verticalValue(x,u.verticalUnit),u=>u.verticalUnit,1],
 ['하중',x=>x,()=>'G',2],
 ['기울기',x=>x,()=>'°',1],
 ['추력',x=>x,()=>'%',0],
 ['지면 기준 높이',(x,u)=>altitudeValue(x,u.altitudeUnit),u=>u.altitudeUnit,0]
];
export function installReview(history,units,aircraft,getPractice,rewind,restore){
 const dialog=$('review-dialog'),seek=$('review-seek'),chart=$('review-chart'),metric=$('review-metric'),c=chart.getContext('2d');
 const map=$('review-track'),play=$('review-play'),rate=$('review-rate'),jump=$('review-restore');
 let rows=[],values=[],track=[],points=[],min=0,max=0,oblique=false,raf=0,previous=0,cursor=0,frame=null;
 function stop(){
  if(raf)cancelAnimationFrame(raf);
  raf=0;play.textContent='재생';play.setAttribute('aria-pressed','false');
 }
 function advance(now){
  if(!dialog.open||document.hidden||!rows.length){stop();return;}
  cursor+=(now-previous)*.001*Number(rate.value);previous=now;
  const index=sampleIndex(rows,cursor);
  if(index!==+seek.value){seek.value=index;render();}
  if(cursor>=rows.at(-1)[0])stop();else raf=requestAnimationFrame(advance);
 }
 play.onclick=()=>{
  if(raf){stop();return;}
  if(+seek.value===rows.length-1){seek.value=0;render();}
  cursor=rows[+seek.value][0];previous=performance.now();
  play.textContent='정지';play.setAttribute('aria-pressed','true');raf=requestAnimationFrame(advance);
 };
 function skip(seconds){stop();seek.value=sampleIndex(rows,rows[+seek.value][0]+seconds);render();}
 $('review-before').onclick=()=>skip(-5);$('review-after').onclick=()=>skip(5);
 $('review-view').onclick=e=>{
  oblique=!oblique;e.currentTarget.textContent=oblique?'평면 보기':'입체 보기';
  e.currentTarget.setAttribute('aria-pressed',String(oblique));render();
 };
 jump.onclick=()=>{if(frame&&getPractice()){stop();restore(frame);}};
 function selectRoute(e){
  if(!points.length)return;
  stop();const r=map.getBoundingClientRect();seek.value=nearestWaypoint(points,e.clientX-r.left,e.clientY-r.top,+seek.value);render();
 }
 map.onpointerdown=e=>{map.setPointerCapture(e.pointerId);selectRoute(e);};
 map.onpointermove=e=>{if(map.hasPointerCapture(e.pointerId))selectRoute(e);};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 for(const [i,[name]] of metrics.entries())metric.add(new Option(name,i));
 dialog.addEventListener('close',()=>{stop();rows=[];values=[];track=[];points=[];frame=null;});
 function renderSplits(){
  const flight=getPractice(),details=$('review-splits'),table=$('review-laps');
  table.replaceChildren();details.open=false;
  details.hidden=!flight?.splits.length;
  if(details.hidden)return;
  details.querySelector('summary').textContent='링별 통과 기록 · '+flight.splits.length+' / 8'+(flight.invalid?' · 기록 제외':'');
  for(const [i,time] of flight.splits.entries()){
   const tr=table.insertRow(),previous=flight.reference?.splits[i];
   const elapsed=time-(flight.splits[i-1]||0);
   const delta=previous==null?null:Math.round((time-previous)*100)/100;
   for(const value of [i+1,formatTime(elapsed),formatTime(time)])tr.insertCell().textContent=value;
   const cell=tr.insertCell();
   cell.textContent=delta==null?'—':(delta>0?'+':'')+delta.toFixed(2)+'초';
   if(delta)cell.className=delta<0?'ahead':'behind';
  }
 }
 function refresh(){
  const k=+metric.value,u=units();
  values=rows.map(r=>metrics[k][1](r[k+1],u));
  min=Math.min(...values);max=Math.max(...values);
  const unit=metrics[k][2](u),digits=metrics[k][3];
  $('review-min').textContent=min.toFixed(digits)+' '+unit;
  $('review-max').textContent=max.toFixed(digits)+' '+unit;
  render();
 }
 function render(){
  const i=+seek.value,p=rows[i];if(!p)return;
  const u=units(),metricId=+metric.value,flight=getPractice();
  points=drawRoute(map,track,rows,i,oblique,flight);
  frame=flight?rewind.find(p[0]):null;
  jump.hidden=!flight;jump.disabled=!frame;
  jump.textContent=frame?formatTime(frame.time)+' 복원':'복원 구간 밖';
  jump.title='연습 중 최근 45초의 지점을 1초 단위로 복원합니다. 복원하면 이번 기록은 제외됩니다.';
  play.disabled=rows.length<2;
  const start=rows[0][0],end=rows.at(-1)[0],span=Math.max(.001,end-start);
  const w=chart.clientWidth,h=chart.clientHeight;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  chart.width=Math.round(w*dpr);chart.height=Math.round(h*dpr);
  c.setTransform(dpr,0,0,dpr,0,0);
  const width=Math.max(1,w-20);
  const x=j=>10+width*(rows[j][0]-start)/span;
  const y=j=>max===min?h*.5:h-18-(h-36)*(values[j]-min)/(max-min);
  c.strokeStyle='#82b0c036';c.lineWidth=1;c.beginPath();
  for(let j=0;j<=8;j++){c.moveTo(10+width*j/8,0);c.lineTo(10+width*j/8,h);}
  for(let j=0;j<=4;j++){c.moveTo(0,18+(h-36)*j/4);c.lineTo(w,18+(h-36)*j/4);}
  c.stroke();c.beginPath();
  for(let j=0;j<rows.length;j++)c.lineTo(x(j),y(j));
  c.strokeStyle='#7ee3e2';c.lineWidth=2.5;c.lineJoin='round';c.stroke();
  c.lineTo(x(rows.length-1),h);c.lineTo(10,h);c.closePath();
  const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#72e2dc55');grad.addColorStop(1,'#72e2dc08');c.fillStyle=grad;c.fill();
  c.fillStyle='#ffda93';c.fillRect(x(i)-.6,0,1.2,h);c.beginPath();c.arc(x(i),y(i),5,0,2*Math.PI);c.fill();
  $('review-time').textContent=formatTime(p[0]);
  $('review-start').textContent=formatTime(start);$('review-end').textContent=formatTime(end);
  $('review-values').replaceChildren(...metrics.map(([name,convert,unit,digits],j)=>{
   const cell=document.createElement('span'),num=document.createElement('b');
   cell.textContent=name;
   num.textContent=convert(p[j+1],u).toFixed(digits)+' '+unit(u);cell.append(num);
   cell.classList.toggle('selected',metricId===j);return cell;
  }));
  seek.setAttribute('aria-valuetext',formatTime(p[0])+' · '+values[i].toFixed(metrics[metricId][3])+' '+metrics[metricId][2](u));
 }
 function position(e){
  const r=chart.getBoundingClientRect();
  const t=rows[0][0]+Math.min(1,Math.max(0,(e.clientX-r.left-10)/(r.width-20)))*(rows.at(-1)[0]-rows[0][0]);
  stop();seek.value=sampleIndex(rows,t);render();
 }
 chart.onpointerdown=e=>{chart.setPointerCapture(e.pointerId);position(e);};
 chart.onpointermove=e=>{if(chart.hasPointerCapture(e.pointerId))position(e);};
 seek.oninput=()=>{stop();render();};metric.onchange=refresh;
 window.addEventListener('resize',()=>{if(dialog.open)render();});
 for(const b of document.querySelectorAll('[data-flight-review]'))b.onclick=()=>{
  stop();track=history.track();rows=history.rows();if(!rows.length)return;
  $('review-aircraft').textContent=aircraft()+' · 최근 3분';
  seek.max=rows.length-1;seek.value=seek.max;
  renderSplits();dialog.showModal();dialog.scrollTop=0;refresh();
 };
 $('review-export').onclick=()=>{
  const text=['time_s,altitude_m,tas_m_s,vertical_m_s,load_g,bank_deg,throttle_pct,agl_m',...rows.map(row=>row.map(x=>x.toFixed(3)).join(','))].join('\r\n');
  const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=url;a.download='Apex-'+aircraft().replace(/[^a-z0-9-]/gi,'_')+'-'+Date.now()+'.csv';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
 };
}
