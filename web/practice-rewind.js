// In-process snapshots for a single solo flight. The simulator's persistent
// state is in linear memory. Its stack pointer is balanced between calls.
// Compare blocks once per simulation second, retaining unchanged blocks by
// reference. Never accept a snapshot from disk, a URL or another instance.
const WORDS=1024;
export class PracticeRewind {
 constructor(seconds=45,limit=24*1024*1024){
  this.seconds=seconds;this.limit=limit;this.reset();
 }
 reset(){
  this.frames=[];this.mark=null;this.detached=false;this.memory=null;this.buffer=null;
  this.next=0;this.bytes=0;this.refs=new Map();this.disabled=false;
 }
 release(frame){
  if(!frame)return;
  for(const p of frame.blocks.values()){
   const n=this.refs.get(p)-1;
   if(n)this.refs.set(p,n);
   else{this.refs.delete(p);this.bytes-=p.byteLength;}
  }
 }
 capture(memory,time,getContext,pin=false){
  if(this.disabled||!Number.isFinite(time)||time<0||(!pin&&time+1e-6<this.next))return null;
  if(this.buffer&&this.buffer!==memory.buffer)this.reset();
  const data=new Uint32Array(memory.buffer),prior=this.frames.at(-1);
  if(prior&&time<prior.time-1e-6)return null;
  this.memory=memory;this.buffer=memory.buffer;
  const blocks=new Map();
  for(let start=0;start<data.length;start+=WORDS){
   const end=Math.min(data.length,start+WORDS),old=prior?.blocks.get(start);
   let i=start;
   if(old){
    while(i<end&&data[i]===old[i-start])++i;
    if(i===end){blocks.set(start,old);continue;}
    i=start;
   }
   while(i<end&&!data[i])++i;
   if(i!==end)blocks.set(start,data.slice(start,end));
  }
  const frame={time,blocks,context:getContext()};
  for(const p of blocks.values()){
   const n=this.refs.get(p)||0;
   if(!n)this.bytes+=p.byteLength;
   this.refs.set(p,n+1);
  }
  if(pin){this.release(this.mark);this.mark=frame;this.detached=false;}
  else{
   this.frames.push(frame);this.next=Math.floor(time+1e-6)+1;
  }
  while(this.frames.length>1&&(time-this.frames[0].time>this.seconds+1e-5||this.bytes>this.limit))
   this.release(this.frames.shift());
  // A future much larger simulator must remain playable without rewind.
  if(this.bytes>this.limit){this.reset();this.disabled=true;return null;}
  return frame;
 }
 find(time){
  if(!Number.isFinite(time))return null;
  for(let i=this.frames.length-1;i>=0;i--)if(this.frames[i].time<=time+1e-5)return this.frames[i];
  return null;
 }
 back(time){return this.find(Math.max(0,time-10))||this.frames[0]||null;}
 restore(memory,frame){
  if(!frame||memory!==this.memory||memory.buffer!==this.buffer||!(this.mark===frame||this.frames.includes(frame)))return null;
  const data=new Uint32Array(memory.buffer);
  data.fill(0);
  for(const [start,block] of frame.blocks)data.set(block,start);
  // A pin survives a jump to an earlier time. Once we fly another path,
  // never splice that path into the stored one, even at identical times.
  const pin=frame===this.mark;
  if(!pin&&this.mark&&frame.time<=this.mark.time+1e-6)this.detached=true;
  while(this.frames.length){
   const tail=this.frames.at(-1);
   if(!(pin&&this.detached)&&(tail===frame||tail.time<frame.time-1e-6))break;
   this.release(this.frames.pop());
  }
  if(pin)this.detached=false;
  if(!this.frames.length||this.frames.at(-1).time<frame.time-1e-6){
   this.frames.push(frame);
   for(const p of frame.blocks.values())this.refs.set(p,this.refs.get(p)+1);
  }
  this.next=Math.floor(frame.time+1e-6)+1;
  return frame.context;
 }
}
