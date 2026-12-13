import {AIRCRAFT} from './aircraft-catalog.js';
import {courses,formatTime} from './practice-core.js?v=book1';
import {altitudeValue} from './display-units.js';
import {archived,identical,maxFile,pins,planLink,restoreBook,togglePin} from './practice-book.js?v=1';
const $=id=>document.getElementById(id);
const label=s=>({classic:'클래식',waves:'고도 변화',switchback:'연속 선회'})[s.track];
function detail(s,u){
 const values=[s.map==='ocean'?'블루워터 해역':'스탈린그라드',['잔잔함','횡풍','돌풍'][s.weather]];
 if(s.course==='free')values.push(Math.round(altitudeValue(s.height,u.altitudeUnit)).toLocaleString('en-US')+' '+u.altitudeUnit,
   {slow:'저속',normal:'기본 속도',quick:'고속'}[s.pace]);
 if(s.course==='slalom')values.push(label(s),s.difficulty==='hard'?'정밀':'기본');
 if(s.course==='landing')values.push(s.assist?'진입 보조 켜짐':'진입 보조 꺼짐');
 return values.join(' · ');
}
export function installBook({storage,units,setup,apply}){
 const dialog=$('book-dialog'),status=$('book-status'),notice=$('plan-note'),star=$('plan-pin');
 const url=$('plan-url'),aircraft=$('book-type'),filter=$('book-filter'),list=$('book-list');
 const input=$('book-file'),load=$('book-load'),save=$('book-save');
 let data;
 for(const a of AIRCRAFT)aircraft.add(new Option(a.name,a.id));
 function refresh(){
  const current=setup();
  const saved=pins(storage).some(p=>identical(p,current));
  star.setAttribute('aria-pressed',String(saved));
  star.textContent=saved?'★ 저장됨':'☆ 즐겨찾기';
  url.hidden=true;url.value='';notice.textContent='';
 }
 star.onclick=()=>{
  try{
   const added=togglePin(storage,setup());refresh();
   notice.textContent=added?'기록실의 즐겨찾기에 추가했어요.':'즐겨찾기를 해제했어요.';
  }catch(e){notice.textContent=e.message?.startsWith('즐겨찾기')?e.message:'브라우저 저장 공간을 확인하세요.';}
 };
 $('plan-link').onclick=async()=>{
  const value=planLink(location.href,setup());
  try{
   await navigator.clipboard.writeText(value);
   if(value===planLink(location.href,setup()))notice.textContent='연습 조건 링크를 복사했어요.';
  }catch{
   if(value!==planLink(location.href,setup()))return;
   url.hidden=false;url.value=value;url.focus();url.select();
   notice.textContent='선택된 링크를 복사하세요. 연습 조건만 포함됩니다.';
  }
 };
 url.onclick=()=>url.select();
 function draw(){
  list.replaceChildren();list.scrollTop=0;
  const best=filter.value==='records',u=units();
  const entries=best?data.records:data.pins.map(setup=>({setup}));
  const shown=entries.filter(e=>!aircraft.value||e.setup.type===Number(aircraft.value));
  $('book-count').textContent=shown.length+'개';
  if(!shown.length){
   const empty=document.createElement('p');empty.className='book-empty';
   empty.textContent=aircraft.value?'이 기체의 항목이 없어요. 전체 기체를 선택해 보세요.':
    best?'링 타임어택을 완주하면 조건별 최고 기록이 여기에 표시됩니다.':'비행 연습에서 ☆ 즐겨찾기를 누르면 이곳에서 다시 불러올 수 있어요.';
   list.append(empty);return;
  }
  for(const {setup:s,record} of shown){
   const block=document.createElement('div'),button=document.createElement('button');
   button.type='button';button.className='book-row';
   const copy=document.createElement('span'),name=document.createElement('b'),sub=document.createElement('small');
   name.textContent=AIRCRAFT[s.type].name+' · '+courses[s.course][0];sub.textContent=detail(s,u);
   copy.append(name,sub);
   const badge=document.createElement('strong');badge.textContent=record?formatTime(record.time):'불러오기';
   button.append(copy,badge);block.append(button);
   button.onclick=()=>{
    apply(s);dialog.close();$('practice-dialog').scrollTop=0;
    notice.textContent='연습 조건을 불러왔어요.';$('practice-fly').focus({preventScroll:true});
   };
   if(record){
    const details=document.createElement('details'),summary=document.createElement('summary');
    summary.textContent='링별 구간 기록'+(record.trace?' · 비교 경로 있음':'');details.append(summary);
    const series=document.createElement('div');
    for(const [i,t] of record.splits.entries()){
     const split=document.createElement('span');split.textContent=(i+1)+'번  '+formatTime(t-(record.splits[i-1]||0));series.append(split);
    }
    details.append(series);block.append(details);
   }
   list.append(block);
  }
 }
 function update(defaultView=false){
  data=archived(storage);
  if(defaultView)filter.value=data.pins.length||!data.records.length?'pins':'records';
  save.disabled=!data.pins.length&&!data.records.length;draw();
 }
 aircraft.onchange=filter.onchange=draw;
 $('plan-book').onclick=()=>{
  aircraft.value='';status.textContent='';update(true);
  dialog.showModal();dialog.scrollTop=0;
 };
 $('book-close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>{data=null;list.replaceChildren();});
 save.onclick=()=>{
  const blob=new Blob([JSON.stringify(archived(storage))],{type:'application/json'});
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);
  link.download='Apex-Practice-'+new Date().toISOString().slice(0,10)+'.json';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),10000);
 };
 load.onclick=()=>input.click();
 input.onchange=async()=>{
  const file=input.files[0];input.value='';if(!file)return;
  if(file.size>maxFile){status.textContent='16 MB 이하의 연습 백업을 선택하세요.';return;}
  load.disabled=true;
  try{
   const raw=await file.text();if(!dialog.open)return;
   const r=restoreBook(storage,raw);
   status.textContent='즐겨찾기 +'+r.added+' · 기록 갱신 '+r.improved+' · 건너뜀 '+r.skipped+(r.failed?' · 저장 실패 '+r.failed:'');
   refresh();aircraft.value='';filter.value=r.improved?'records':'pins';update();
  }catch{status.textContent='Project Apex 연습 백업 파일을 확인하세요.';}
  finally{load.disabled=false;}
 };
 $('plan-actions').hidden=false;
 return refresh;
}
