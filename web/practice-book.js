// Only portable practice choices and local slalom bests belong in this file.
// Exclude profile data, other game storage, arbitrary URL values and simulator snapshots.
import {AIRCRAFT} from './aircraft-catalog.js';
import {courses,tracks,getBest,validatedBest,recordKey} from './practice-core.js?v=book1';

const version='apex.practice-book.v1',key='apex.practice.pins.v1';
export const maxPins=24,maxFile=16*1024*1024;
const maps=['ocean','stalingrad'],winds=[0,1,2],levels=['normal','hard'];
export function plan(s){
 if(!s||!Number.isInteger(s.type)||!AIRCRAFT[s.type]||!maps.includes(s.map)||!winds.includes(s.weather)
  ||typeof s.course!=='string'||!Object.hasOwn(courses,s.course))return null;
 const {course,type,map,weather}=s,out={course,type,map,weather};
 if(course==='runway'&&AIRCRAFT[type].bomber)return null;
 if(course==='free'){
  if(![800,2100,4500].includes(s.height)||!['slow','normal','quick'].includes(s.pace))return null;
  Object.assign(out,{height:s.height,pace:s.pace});
 }
 if(course==='landing'){
  if(typeof s.assist!=='boolean')return null;
  out.assist=s.assist;
 }
 if(course==='slalom'){
  if(typeof s.track!=='string'||!Object.hasOwn(tracks,s.track)||!levels.includes(s.difficulty))return null;
  Object.assign(out,{track:s.track,difficulty:s.difficulty});
 }
 return out;
}
export function planLink(url,s){
 const p=plan(s);
 if(!p)throw Error('연습 조건을 확인하세요.');
 const target=new URL(url);
 target.search='';target.hash='';target.username='';target.password='';
 const q=target.searchParams;
 q.set('screen','practice');q.set('aircraft',p.type);
 for(const [k,v] of Object.entries(p))if(k!=='type')q.set(k,String(v));
 return target.href;
}
export function readPlan(search){
 const q=new URLSearchParams(search),number=k=>/^\d{1,4}$/.test(q.get(k))?Number(q.get(k)):null;
 if(q.get('screen')!=='practice'||!q.has('course'))return null;
 const assist=q.get('assist');
 return plan({course:q.get('course'),map:q.get('map')??'ocean',type:number('aircraft'),
  weather:q.has('weather')?number('weather'):0,height:q.has('height')?number('height'):2100,
  pace:q.get('pace')??'normal',assist:assist===null||assist==='true'?true:assist==='false'?false:null,
  difficulty:q.get('difficulty')??'normal',track:q.get('track')??'classic'});
}
export const identical=(a,b)=>JSON.stringify(plan(a))===JSON.stringify(plan(b));
export function pins(storage){
 try{
  const items=JSON.parse(storage?.getItem(key)||'[]');
  return Array.isArray(items)?items.slice(0,maxPins).map(plan).filter(Boolean):[];
 }catch{return [];}
}
export function togglePin(storage,s){
 const list=pins(storage),p=plan(s);
 if(!p)throw Error('연습 조건을 확인하세요.');
 const i=list.findIndex(x=>identical(x,p));
 if(i!==-1)list.splice(i,1);
 else if(list.length>=maxPins)throw Error('즐겨찾기 24개가 모두 찼어요. 하나를 해제한 뒤 다시 시도하세요.');
 else list.unshift(p);
 storage.setItem(key,JSON.stringify(list));
 return i===-1;
}
export function archived(storage){
 const records=[];
 // Enumerate valid combinations, never unrelated keys in the same origin.
 for(const {id:type} of AIRCRAFT)for(const map of maps)for(const weather of winds)
  for(const track of Object.keys(tracks))for(const difficulty of levels){
   const setup={course:'slalom',type,map,weather,track,difficulty};
   const record=getBest(storage,setup);
   if(record)records.push({setup,record});
  }
 return {version,pins:pins(storage),records};
}
export function restoreBook(storage,raw){
 const data=JSON.parse(raw);
 if(!data||data.version!==version||!Array.isArray(data.pins)||data.pins.length>maxPins||
   !Array.isArray(data.records)||data.records.length>AIRCRAFT.length*36)throw Error('format');
 let added=0,improved=0,skipped=0,failed=0;
 const list=pins(storage);
 for(const item of data.pins){
  const p=plan(item);
  if(!p||list.length>=maxPins||list.some(x=>identical(x,p))){skipped++;continue;}
  list.push(p);added++;
 }
 if(added)try{storage.setItem(key,JSON.stringify(list));}catch{failed+=added;added=0;}
 for(const item of data.records){
  const setup=plan(item?.setup),r=validatedBest(item?.record);
  if(setup?.course!=='slalom'||!r||r.time>604800){skipped++;continue;}
  const prev=getBest(storage,setup);
  if(prev&&(prev.time<r.time||prev.time===r.time&&(prev.trace||!r.trace))){skipped++;continue;}
  try{storage.setItem(recordKey(setup),JSON.stringify(r));improved++;}catch{failed++;}
 }
 return {added,improved,skipped,failed};
}
