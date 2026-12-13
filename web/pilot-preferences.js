const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));
const number=(v,d,lo=0,hi=1)=>Number.isFinite(v)?clamp(v,lo,hi):d;
const key='apex.pilot.v1';
export function preferences(value={}){
 const v=value||{};
 return {precision:Math.round(number(v.precision,35,20,70)),sensitivity:number(v.sensitivity,.7,.3),volume:number(v.volume,.35),humidity:number(v.humidity,.65,.2,.95),
  adaptive:['30','45','60'].includes(v.adaptive)?v.adaptive:'0',showFps:v.showFps===true,
  muted:v.muted===true, invertMouse:v.invertMouse===true,invertStick:v.invertStick===true,
  keys:v.keys==='turn'?'turn':'roll',pointer:v.pointer==='drag'?'drag':'capture',
  stickSize:Math.round(number(v.stickSize,100,85,145)),hand:v.hand==='right'?'right':'left',
  rate:number(v.rate,1,.5,2),pad:v.pad!==false};
}
export function loadPreferences(storage){
 try{return preferences(JSON.parse(storage?.getItem(key)||'{}'));}catch{return preferences();}
}
export function savePreferences(storage,settings){
 try{storage?.setItem(key,JSON.stringify(preferences(settings)));}catch{}
}
export function connectedPad(navigator){
 try{return Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected)||null;}catch{return null;}
}
export function padThrottle(pad){
 const value=b=>clamp((number(b?.value,0)-.04)/.96,0,1);
 return value(pad?.buttons[7])-value(pad?.buttons[6]);
}
export class PadButtons{
 constructor(){this.clear();}
 clear(){this.index=-1;this.held=0;}
 sample(pad){
  if(!pad){this.clear();return 0;}
  let held=0;
  for(let i=0;i<Math.min(pad.buttons.length,17);i++)if(pad.buttons[i]?.pressed)held|=1<<i;
  const edges=this.index===pad.index?held&~this.held:0;
  this.index=pad.index;this.held=held;
  return edges;
 }
}
