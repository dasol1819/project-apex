// Monitor delivered frames, including the frame cap. Short stalls must not
// trigger a resize. A stable recovery takes longer than a scale reduction.
export class FlightPerformance {
 constructor(){this.reset();}
 reset(){this.fps=0;this.scale=1;this.idle();}
 idle(){this.n=this.elapsed=this.slow=this.fast=0;}
 sample(dt,active,target=0){
  if(!active||!(dt>0&&dt<.5)){this.idle();return false;}
  this.elapsed+=dt;this.n++;
  if(this.elapsed<1)return false;
  this.fps=this.n/this.elapsed;this.n=this.elapsed=0;
  if(!target)return false;
  this.slow=this.fps<target*.88?this.slow+1:0;
  this.fast=this.fps>=Math.min(57,target*1.16)?this.fast+1:0;
  const before=this.scale;
  if(this.slow>=2)this.scale=Math.max(.6,this.scale-.1);
  if(this.fast>=5)this.scale=Math.min(1,this.scale+.05);
  this.scale=Math.round(this.scale*100)/100;
  if(this.scale!==before){this.idle();return true;}
  return false;
 }
}

// A ring buffer bounds memory even during long sessions. No player identity,
// combat events, targets or network writes. Clear the buffer on a new flight.
export class FlightHistory {
 constructor(capacity=721){this.data=new Array(capacity);this.reset();}
 reset(){this.cursor=0;this.count=0;this.next=0;this.last=-1;this.frozen=false;}
 add(s,throttle){
  if(s[32]<this.last-1e-6)this.reset();
  if(this.frozen)return;
  this.last=s[32];
  if(this.last+1e-6<this.next&&!s[33])return;
  this.next=(Math.floor((this.last+1e-6)*4)+1)/4;
  this.data[this.cursor]=[s[32],s[1],s[13],s[4],s[18],s[29]*180/Math.PI,throttle*100,s[31]];
  this.cursor=(this.cursor+1)%this.data.length;
  this.count=Math.min(this.count+1,this.data.length);this.frozen=!!s[33];
 }
 rows(){
  return Array.from({length:this.count},(_,i)=>this.data[(this.cursor-this.count+i+this.data.length)%this.data.length]);
 }
}
