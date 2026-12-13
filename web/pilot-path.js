// In-game direction aid. Zero nose elevation is not level flight. Trim the
// aim request using vertical motion and let the native direction solver fly it.
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
export class PathHold{
 constructor(){this.cancel();}
 cancel(){this.active=false;}
 start(state,approach=null){
  this.active=true;this.lateralSum=0;this.heading=state[28];this.approach=approach;this.height=state[1];
  this.pitch=clamp(state[30],-.08,.11);
 }
 step(state,dt){
  if(!this.active||state[33]||state[34]){this.cancel();return;}
  const speed=Math.max(25,Math.hypot(state[3],state[5]));
  if(this.approach){
   // Game runways in both practice maps follow the -Z axis.
   // The ground track can move sideways even at a zero heading.
   const offset=state[0]-this.approach.x;
   this.lateralSum=clamp(this.lateralSum+offset*dt,-750,750);
   const demand=-.32*offset-.40*state[3]-.023*this.lateralSum;
   this.heading=clamp(demand/Math.max(35,state[13]),-.31,.31);
  }
  const error=this.approach?this.approach.y+3+.054*Math.max(0,state[2]-this.approach.z-1680)-state[1]:this.height-state[1];
  const slope=this.approach?-.054*clamp((state[1]-this.approach.y-3)/14,0,1):0;
  const demand=slope+clamp(error/(speed*12),-.036,.036);
  const gamma=Math.atan2(state[4],speed);
  this.pitch=clamp(this.pitch+clamp((demand-gamma)*.46,-.055,.055)*dt,-.14,.19);
  return this.pitch;
 }
}
