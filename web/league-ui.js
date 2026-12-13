import {AIRCRAFT} from './aircraft-catalog.js';
import {basesForMap} from './map-data.js';
import {formatTime} from './practice-core.js?v=grand1';
import {makeCareer} from './league-career.js?v=gp1';
import {classes,pilots,points,tracks,standings,raceSetup,racePlan,targets,buildField} from './league-core.js?v=gp1';

const $=id=>document.getElementById(id);
function text(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value;}
function node(tag,value){const el=document.createElement(tag);el.textContent=value;return el;}
function button(value,handler){const el=node('button',value);el.type='button';el.onclick=handler;return el;}
function setupFor(type,tier,round){
 const base=basesForMap(tracks[round].map)[0];
 return raceSetup(type,tier,round,base);
}
function objectives(values){
 return values.map(({place,limit})=>{
  const goal=place===1?'우승':place===3?'입상':place+'위';
  return limit===null?'완주 시 '+goal:goal+' '+formatTime(limit)+' 이내';
 }).join('  ·  ');
}
function drawProfile(setup){
 const canvas=$('gp-course'),c=canvas.getContext('2d'),{width:w,height:h}=canvas;
 const plan=racePlan(setup),track=tracks[setup.round],color=track.theme;
 const sky=c.createLinearGradient(0,0,w,h);sky.addColorStop(0,'#133053');sky.addColorStop(1,color+'70');
 c.fillStyle='#091c32';c.fillRect(0,0,w,h);c.fillStyle=sky;c.fillRect(0,0,w,h);
 const sun=c.createRadialGradient(795,125,10,795,125,185);sun.addColorStop(0,color+'95');sun.addColorStop(1,color+'00');
 c.fillStyle=sun;c.fillRect(0,0,w,h);c.fillStyle='#ffffff9e';c.beginPath();c.arc(795,125,38,0,Math.PI*2);c.fill();
 for(let i=0;i<3;i++){
  c.fillStyle=['#214460','#163753','#0b233c'][i];
  c.beginPath();c.moveTo(0,h);
  for(let x=0;x<=w;x+=12){
   const a=x*.015+i+setup.round*8;
   c.lineTo(x,183+56*i+29*Math.sin(a)+17*Math.cos(a*2.6)+6*Math.sin(a*8)+(i===2?25:0));
  }
  c.lineTo(w,h);c.fill();
 }
 c.strokeStyle='#b2e7f51a';c.lineWidth=1.4;
 for(let i=0;i<=w;i+=48){c.beginPath();c.moveTo(i,0);c.lineTo(i,h);c.stroke();}
 for(let i=0;i<=h;i+=48){c.beginPath();c.moveTo(0,i);c.lineTo(w,i);c.stroke();}
 const route=plan.route,n=route.length;
 const plane=(g,j)=>[58+(j+1)*(w-116)/n,285-(g.y-plan.y)*.145-(g.x-plan.x)*.062];
 const marks=[[58,285],...route.map(plane)];
 const line=(ps,stroke,width)=>{
  c.lineWidth=width;c.strokeStyle=stroke;c.beginPath();
  for(const p of ps)c.lineTo(...p);
  c.stroke();
 };
 const dot=(p,t,r)=>{
  c.beginPath();c.arc(...p,r,0,Math.PI*2);c.fillStyle='#0a2239';c.fill();
  c.lineWidth=5;c.strokeStyle=t;c.stroke();
 };
 line(marks,'#071c3499',10);line(marks,'#90f6ff',4);
 route.forEach((g,i)=>{
  if(!g.gold)return;
  const point=plane(g.gold,i);point[1]=marks[i+1][1]+(point[1]>marks[i+1][1]?1:-1)*53;
  c.setLineDash([7,6]);line([marks[i],point,marks[i+2]],'#ffcb6a',3);c.setLineDash([]);
  dot(point,'#ffcb6a',8);
 });
 for(const p of marks.slice(1))dot(p,'#9df6ff',10);
 c.fillStyle='#fff';c.beginPath();for(const p of [[80,285],[53,289],[44,308],[37,308],[39,285],[37,262],[44,262],[53,281]])c.lineTo(...p);c.fill();
}
function table(root,rounds,recap=false){
 const board=standings(rounds),now=rounds.at(-1);
 root.replaceChildren();
 const head=node('div','');head.className='gp-line gp-column';
 for(const title of ['종합','조종사',recap?'이번 기록':'최근 순위','승점'])head.append(node('span',title));
 root.append(head);
 for(const [i,row] of board.entries()){
  const pilot=pilots[row.id],el=node('div','');el.className='gp-line'+(row.id===0?' is-me':'');
  const name=node('strong',pilot.name);name.style.color=pilot.color;
  el.append(node('span',String(i+1)),name,node('span',recap?formatTime(now[row.id]):row.places.at(-1)+'위'),node('b',row.total));
  root.append(el);
 }
}
export function installLeague({storage,currentType,start,leave,reset,getRun,focusKey}){
 const career=makeCareer(storage),dialog=$('gp-dialog'),result=$('gp-result'),type=$('gp-type');
 let tier=0,round=0,inspect=0,replacing=false,busy=false,handle=null;
 for(const a of AIRCRAFT)type.add(new Option(a.name+' · '+a.nickname,a.id));
 function badge(){
  const d=career.data;
  text('career-badge',classes[d.level].name+'  ·  '+d.xp.toLocaleString('ko-KR')+' XP   ↗');
  $('gp-quick').lastElementChild.textContent=d.active?'그랑프리 '+(d.active.rounds.length+1)+'/3':'그랑프리';
 }
 const credit=r=>{
  if(!r)return '';
  badge();
  return '경력 +'+r.xp+' XP'+(r.promoted?' · '+r.promoted+' 리그 개방':'')+(r.local?'':' · 세션 한정');
 };
 function drawLobby(){
  const d=career.data,active=!replacing&&d.active,level=classes[d.level],next=classes[d.level+1];
  const panel=$('gp-table'),list=$('gp-tiers'),stages=$('gp-stages');
  const track=tracks[inspect],setup=setupFor(+type.value,tier,inspect);
  text('gp-level',level.name);text('gp-xp',d.xp.toLocaleString('ko-KR')+(next?' / '+next.xp.toLocaleString('ko-KR'):'')+' XP');
  $('gp-progress').max=next?.xp||1;$('gp-progress').value=next?d.xp:1;
  text('gp-round','R'+track.key+'   /   '+track.tag);text('gp-name',track.name);
  text('gp-location',(track.map==='ocean'?'블루워터 해역':'스탈린그라드')+'  ·  '+['무풍','횡풍','돌풍'][setup.weather]+'  ·  '+track.line.length+'게이트');
  drawProfile(setup);
  list.replaceChildren();stages.replaceChildren();
  for(const [i,t] of classes.entries()){
   const locked=i>d.level;
   const b=button(t.name,()=>{tier=i;drawLobby();});
   b.append(node('small',locked?t.xp.toLocaleString('ko-KR')+' XP':d.medals[i]?'최고 '+d.medals[i]+'위':t.tag));
   b.disabled=locked||!!active;b.setAttribute('aria-pressed',String(tier===i));list.append(b);
  }
  for(const [i,t] of tracks.entries()){
   const b=button(t.name,()=>{inspect=i;drawLobby();});
   const rank=active?.rounds?.[i]?standings([active.rounds[i]]).findIndex(r=>r.id===0)+1:0;
   b.prepend(node('span','R'+t.key+(rank?' · '+rank+'위':i===round?' · 출전':'')));
   b.setAttribute('aria-pressed',String(inspect===i));stages.append(b);
  }
  type.disabled=!!active;
  $('gp-restart').hidden=!active&&!replacing;
  $('gp-restart').textContent=replacing?'진행 중인 시즌으로 복귀':'새 시즌으로 변경';
  $('gp-confirm').hidden=true;
  text('gp-record','시즌 '+d.cups+'회  ·  우승 '+d.wins+'회  ·  완주 '+d.starts+'회');
  panel.replaceChildren();
  const season=active?.rounds?.length?active:d.last;
  if(season){
   panel.append(node('div',season===active?'이번 시즌 순위':'지난 시즌 순위'));
   const el=node('div','');table(el,season.rounds);panel.append(el);
   if(active&&round===2){
    const last=setupFor(active.type,active.tier,2);
    const goal=node('p','결승 목표  ·  '+objectives(targets(active.rounds,buildField(racePlan(last),last))));
    goal.className='gp-goal';panel.append(goal);
   }
  }else{
   const box=node('div','');box.className='gp-lineup';
   box.append(node('b','출전 명단  ·  5 PILOTS'));
   for(const p of pilots){const item=node('span',p.name);item.style.color=p.color;box.append(item);}
   panel.append(box);
  }
  text('gp-status',!career.local?'저장 공간을 쓸 수 없어 이번 세션 동안만 진행됩니다.':
    replacing?'첫 경기 시작 시 기존 시즌을 교체합니다.':active?'현재 라운드부터 이어집니다.':'3라운드 승점제  ·  이 브라우저에 자동 저장');
  text('gp-launch','R'+tracks[round].key+'  '+tracks[round].name+' 출전 →');
 }
 function select(active){
  tier=active?.tier??career.data.level;round=active?.rounds.length||0;inspect=round;
  type.value=active?.type??currentType();if(!type.value)type.value='0';drawLobby();
 }
 function open(){
  if(busy||dialog.open||result.open)return;
  career.refresh();badge();replacing=false;select(career.data.active);
  dialog.showModal();dialog.scrollTop=0;
 }
 $('gp-close').onclick=()=>dialog.close();
 type.onchange=drawLobby;
 $('gp-restart').onclick=()=>{
  if(replacing){replacing=false;select(career.data.active);}
  else $('gp-confirm').hidden=false;
 };
 $('gp-replace').onclick=()=>{replacing=true;select(null);};
 $('gp-cancel').onclick=()=>{$('gp-confirm').hidden=true;};
 async function launch(season){
  if(!season||busy)return;
  busy=true;$('gp-launch').disabled=true;dialog.close();
  const setup=setupFor(season.type,season.tier,season.rounds.length);setup.id=season.id;setup.history=season.rounds.slice();
  try{await start(setup);}finally{busy=false;$('gp-launch').disabled=false;}
  if(!getRun()?.cup){open();text('gp-status','시작하지 못했어요. 준비가 끝난 뒤 다시 눌러 주세요.');}
 }
 $('gp-launch').onclick=()=>{
  if(busy)return;
  const active=career.data.active;
  launch(active&&!replacing?active:career.start(+type.value,tier));
 };
 for(const b of document.querySelectorAll('[data-cup-open]'))b.onclick=open;
 $('gp-focus').onclick=()=>{getRun()?.activate?.();$('scene').focus({preventScroll:true});};
 $('gp-lobby').onclick=()=>{leave();open();};
 function displayResult(run){
  const receipt=run.failed?null:career.finish(run);
  const finished=receipt?.final;
  const round=run.setup.round;
  text('gp-event',classes[run.setup.tier].tag+' / R0'+(round+1)+' · '+tracks[round].name);
  text('gp-outcome',run.failed||(receipt?(finished?'종합 '+receipt.place+'위':'라운드 '+run.place+'위'):'이미 처리된 경기'));
  text('gp-earned',receipt?credit(receipt):'');
  const stats=$('gp-result-stats');stats.replaceChildren();
  const rows=[['통과',run.passes+' / '+run.plan.route.length],['금색',run.gold+'개'],['시간 조정',(run.delta>0?'+':'')+run.delta+'초'],['최종 기록',run.failed?'—':formatTime(run.clock)]];
  for(const [l,v] of rows){const item=node('span',l);item.append(node('b',v));stats.append(item);}
  const panel=$('gp-classification');panel.replaceChildren();
  if(receipt)table(panel,receipt.rounds,true);
  const note=run.failed?'이전 라운드의 승점은 그대로 유지됩니다. 재도전할 때 게이트 '+run.minPass+'개 이상을 통과하세요.':
    receipt?'이번 경기 '+run.place+'위 · 승점 +'+points[run.place-1]+(finished?(receipt.place===1?' · 시즌 우승!':' · 시즌 종료'):' · 남은 경기 '+(2-round)+'회'):
     '다른 창에서 시즌 진행 상태가 변경됐습니다.';
  text('gp-summary',note);text('gp-next',run.failed?'재도전 →':finished?'새 시즌 →':'다음 경기 →');
  $('gp-next').hidden=!receipt&&!run.failed;
  handle=()=>{result.close();if(run.failed){reset();return;}leave();if(finished)open();else launch(career.data.active);};
  $('gp-hud').hidden=$('gp-go').hidden=true;
  result.showModal();result.scrollTop=0;$('gp-next').focus({preventScroll:true});
 }
 $('gp-next').onclick=()=>handle?.();
 $('gp-exit').onclick=()=>{result.close();leave();open();};
 result.oncancel=e=>{e.preventDefault();$('gp-exit').click();};
 function ui(run,s,paused){
  if(!run?.cup)return;
  const n=run.plan.route.length;
  $('gp-hud').hidden=paused||run.done;
  $('gp-go').hidden=paused||run.done||(!run.countdown&&run.elapsed>.7);
  if(!$('gp-go').hidden)text('gp-go',run.countdown?String(Math.ceil(run.countdown)):'GO');
  if(paused){
   text('gp-pause',tracks[run.setup.round].name+' · '+run.place+'위  /  '+run.passes+'개 통과  /  목표 '+run.minPass+'개 이상');return;
  }
  text('gp-rank',String(run.place));text('gp-clock',formatTime(run.clock));
  text('gp-gate','R'+(run.setup.round+1)+'  ·  '+Math.min(n,run.marks.length+1)+' / '+n);
  const dots=$('gp-dots'),token=n+'|'+run.marks.join('/');
  if(dots.dataset.token!==token){
   dots.dataset.token=token;dots.replaceChildren();
   for(let j=0;j<n;j++){const el=node('i','');el.className=j===run.marks.length?'current':j>=run.marks.length?'':run.marks[j]===0?'pass':run.marks[j]<0?'bonus':'miss';dots.append(el);}
  }
  const focus=$('gp-focus');
  focus.disabled=!!run.countdown||!run.charges||!!run.focus;
  focus.classList.toggle('engaged',run.focus>0);
  text('gp-charge',run.focus?('½×  '+(run.focus*2).toFixed(1)):focusKey()+' ×'+run.charges);
  const distance=run.next?Math.round(Math.hypot(run.next.x-s[0],run.next.y-s[1],run.next.z-s[2])):0;
  const need=Math.max(0,run.minPass-run.passes);
  const remaining=run.timeLimit-run.elapsed;
  text('gp-mission',remaining<30?'제한 시간  '+Math.ceil(remaining)+'초':run.targets.length?
    objectives(run.targets):need?'완주까지 '+need+'개  ·  예상 승점 +'+points[run.place-1]:'완주 기준 충족  ·  예상 승점 +'+points[run.place-1]);
  text('gp-info',run.countdown?'목표 '+run.minPass+'개 이상 · 금색 −2.5초':run.elapsed<run.until?run.message:run.shadow>0?'후류 비행  '+Math.floor(run.shadow*50)+'%':
    distance.toLocaleString('ko-KR')+' m  ·  '+(run.lead>=0?'선두 +':'선두와 ')+Math.abs(run.lead).toFixed(1)+'초'+(run.delta?'  ·  조정 '+(run.delta>0?'+':'')+run.delta+'초':''));
 }
 badge();
 return {open,ui,displayResult,career,credit,enable(){for(const b of document.querySelectorAll('[data-cup-open]'))b.disabled=false;}};
}
