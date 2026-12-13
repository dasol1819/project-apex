import {PilotAxisInput} from './pilot-axis-input.js?v=1';
import {connectedPad} from './pilot-preferences.js?v=replay2';
const $=id=>document.getElementById(id);
const percent=n=>Math.round(n*100)+'%';
// A separate input filter prevents a test gesture from moving the aircraft.
export function installStickLab(input,preferences){
 const lab=$('stick-lab'),canvas=$('stick-sample'),ctx=canvas.getContext('2d');
 const trial=new PilotAxisInput(input.settings),dialog=$('settings-dialog'),panel=$('settings-controls');
 const presets={standard:[8,15,100],fine:[10,22,75],direct:[4,11,100]};
 let pointer=null,x=0,y=0,raf=0,last=0,source=null;
 for(const b of lab.querySelectorAll('[data-response]'))b.onclick=()=>{
  const values=presets[b.dataset.response];
  ['stick-deadzone','stick-curve','stick-response'].forEach((name,i)=>{
   const el=$(name);el.value=values[i];el.dispatchEvent(new Event('input',{bubbles:true}));
  });
  trial.reset();
 };
 function point(e){
  const rect=canvas.getBoundingClientRect();
  x=(e.clientX-rect.left-rect.width/2)/(rect.width*.425);
  y=(e.clientY-rect.top-rect.height/2)/(rect.height*.425);
  const amount=Math.max(1,Math.hypot(x,y));x/=amount;y/=amount;
 }
 canvas.onpointerdown=e=>{if(pointer!==null)return;pointer=e.pointerId;canvas.setPointerCapture(pointer);point(e);};
 canvas.onpointermove=e=>{if(pointer===e.pointerId)point(e);};
 canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>{if(e.pointerId===pointer){pointer=null;x=y=0;}};
 function draw(now){
  raf=0;if(!lab.open||!dialog.open||panel.hidden||document.hidden)return;
  const pad=preferences.pad&&connectedPad(navigator);
  const dx=pointer!==null?x:(pad?.axes?.[0]||0),dy=(pointer!==null?y:(pad?.axes?.[1]||0))*(preferences.invertStick?-1:1);
  if(source!==input.settings){trial.configure(input.settings);source=input.settings;}
  const m=trial.sample({touch:[dy,dx,0],dt:Math.min(.1,(now-last)/1000)});last=now;
  const r=124,px=n=>Math.round(150+n*r);
  ctx.clearRect(0,0,300,300);
  function disc(x,y,size,fill,colour){
   ctx.beginPath();ctx.arc(px(x),px(y),size,0,Math.PI*2);
   ctx.fillStyle=fill;ctx.fill();ctx.strokeStyle=colour;ctx.lineWidth=2;ctx.stroke();
  }
  disc(0,0,r,'#102b3b','#6894aa');
  disc(0,0,input.settings.deadZone*r,'#f4a75529','#e6b47c');
  ctx.strokeStyle='#57788c';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(26,150);ctx.lineTo(274,150);ctx.moveTo(150,26);ctx.lineTo(150,274);ctx.stroke();
  disc(dx,dy,13,'transparent','#f2cb8b');
  disc(m.roll,m.pitch,8,'#7fefe4','#d3ffff');
  const mode=pointer!==null?'테스트 입력':pad?'게임패드 연결됨':'원을 드래그하세요';
  if($('stick-device').textContent!==mode)$('stick-device').textContent=mode;
  const values=[dx,dy,m.roll,m.pitch];
  for(let n=0;n<4;n++){
   const el=$('axis-val-'+n),value=percent(values[n]);if(el.textContent!==value)el.textContent=value;
  }
  raf=requestAnimationFrame(draw);
 }
 function active(){
  if(!lab.open||!dialog.open||panel.hidden||document.hidden){
   cancelAnimationFrame(raf);raf=0;trial.reset();pointer=null;x=y=0;
  }else if(!raf){last=performance.now();raf=requestAnimationFrame(draw);}
 }
 lab.addEventListener('toggle',active);
 document.addEventListener('visibilitychange',active);
 const observer=new MutationObserver(active);
 observer.observe(dialog,{attributeFilter:['open']});observer.observe(panel,{attributeFilter:['hidden']});
}
