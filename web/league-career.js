import {classes,standings} from './league-core.js?v=gp1';

export const careerKey='apex.league.career.v1';
const integer=n=>Number.isSafeInteger(n)&&n>=0?n:0;
const validRound=a=>Array.isArray(a)&&a.length===5&&a.every(n=>Number.isFinite(n)&&n>0&&n<=999);
const fresh=()=>({xp:0,level:0,cups:0,wins:0,starts:0,medals:[0,0,0],active:null,last:null});
export function readCareer(storage){
 try{
  const raw=JSON.parse(storage?.getItem(careerKey)),out=fresh();
  if(!raw||typeof raw!=='object')return out;
  for(const key of ['xp','cups','wins','starts'])out[key]=integer(raw[key]);
  out.medals=out.medals.map((_,i)=>Math.min(5,integer(raw.medals?.[i])));
  for(const field of ['active','last']){
   const a=raw[field];
   if(a&&Number.isInteger(a.type)&&a.type>=0&&a.type<17&&Number.isInteger(a.tier)&&classes[a.tier]&&
      typeof a.id==='string'&&a.id.length<=80&&Array.isArray(a.rounds)&&a.rounds.every(validRound)&&
      (field==='active'?a.rounds.length<3:a.rounds.length===3))
    out[field]={id:a.id,type:a.type,tier:a.tier,rounds:a.rounds};
  }
  out.level=level(out);return out;
 }catch{return fresh();}
}
export function level(data){
 return data.xp>=classes[2].xp||data.medals[1]>=1&&data.medals[1]<=3?2:
   data.xp>=classes[1].xp||data.medals[0]>=1&&data.medals[0]<=3?1:0;
}
export function makeCareer(storage){
 let data=readCareer(storage),local=!!storage;
 const save=()=>{
  data.level=level(data);
  try{if(local)storage.setItem(careerKey,JSON.stringify(data));}catch{local=false;}
 };
 function refresh(){if(local)data=readCareer(storage);}
 function award(xp){
  const before=data.level;data.xp+=xp;save();
  return {xp,promoted:data.level>before?classes[data.level].name:'',local};
 }
 return {
  get data(){return data;},get local(){return local;},refresh,
  start(type,tier){
   refresh();
   if(tier>data.level||!Number.isInteger(tier)||!classes[tier]||!Number.isInteger(type)||type<0||type>16)return null;
   const id=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
   data.active={id,type,tier,rounds:[]};save();return data.active;
  },
  practice(run){
   if(!run.done||run.invalid||run.cup||run.credited)return;
   const xp={runway:20,landing:45,slalom:40}[run.setup.course];if(!xp)return;
   run.credited=true;refresh();return award(xp);
  },
  mission(){refresh();return award(80);},
  match(outcome){
   const xp={VICTORY:120,DEFEAT:65,DRAW:85}[outcome];if(!xp)return;
   refresh();return award(xp);
  },
  finish(run){
   if(!run?.cup||!run.done||run.failed||!validRound(run.times))return null;
   refresh();
   const active=data.active;
   if(!active||active.id!==run.setup.id||active.rounds.length!==run.setup.round||active.type!==run.setup.type||active.tier!==run.setup.tier)return null;
   active.rounds.push(run.times);
   const board=standings(active.rounds),place=board.findIndex(p=>p.id===0)+1;
   const final=active.rounds.length===3;
   let xp=[135,110,95,80,65][run.place-1]+run.gold*8;
   data.starts++;
   if(final){
    data.cups++;if(place===1)data.wins++;
    data.medals[active.tier]=Math.min(place,data.medals[active.tier]||5);
    data.last=active;data.active=null;xp+=place<=3?100:50;
   }
   return {...award(xp),board,place,final,rounds:active.rounds};
  }
 };
}
