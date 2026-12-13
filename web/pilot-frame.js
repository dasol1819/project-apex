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
 constructor(capacity=721){this.positions=new Array(capacity);this.data=new Array(capacity);this.reset();}
 reset(){this.data.fill(null);this.positions.fill(null);this.cursor=0;this.count=0;this.next=0;this.last=-1;this.frozen=false;}
 add(s,throttle){
  if(s[32]<this.last-1e-6)this.reset();
  if(this.frozen)return;
  this.last=s[32];
  if(this.last+1e-6<this.next&&!s[33])return;
  this.next=(Math.floor((this.last+1e-6)*4)+1)/4;
  this.positions[this.cursor]=[s[0],s[1],s[2],s[28],s[30],s[29]];
  this.data[this.cursor]=[s[32],s[1],s[13],s[4],s[18],s[29]*180/Math.PI,throttle*100,s[31]];
  this.cursor=(this.cursor+1)%this.data.length;
  this.count=Math.min(this.count+1,this.data.length);this.frozen=!!s[33];
 }
 track(){
  return Array.from({length:this.count},(_,i)=>this.positions[(this.cursor-this.count+i+this.data.length)%this.data.length]);
 }
 // Samples are immutable after insertion. A manual pin retains the ordered
 // arrays independently of future ring-buffer overwrites and branch changes.
 snapshot(){return {rows:this.rows(),track:this.track()};}
 restore({rows,track}){
  this.reset();
  for(let i=0;i<rows.length;i++){
   this.data[i]=rows[i];this.positions[i]=track[i];
  }
  this.count=rows.length;this.cursor=this.count%this.data.length;
  this.last=rows.at(-1)?.[0]??-1;this.next=this.last+1e-5;
 }
 truncate(time){
  while(this.count){
   const i=(this.cursor+this.data.length-1)%this.data.length;
   if(this.data[i][0]<=time+1e-5)break;
   this.cursor=i;this.count--;
  }
  this.last=this.count?this.data[(this.cursor+this.data.length-1)%this.data.length][0]:-1;
  this.frozen=false;this.next=this.last+1e-5;
 }
 rows(){
  return Array.from({length:this.count},(_,i)=>this.data[(this.cursor-this.count+i+this.data.length)%this.data.length]);
 }
}
