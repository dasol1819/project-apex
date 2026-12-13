// One command catalogue drives input, the help screen and persistent rebinding.
const defs=[
 ['pitch_up','비행','기수 올리기','ArrowDown',[],1],['pitch_down','비행','기수 내리기','ArrowUp',[],1],['roll_left','비행','좌측 롤','KeyA',['ArrowLeft'],1],['roll_right','비행','우측 롤','KeyD',['ArrowRight'],1],['yaw_left','비행','좌측 러더','KeyQ',[],1],['yaw_right','비행','우측 러더','KeyE',[],1],['throttle_up','비행','추력 증가','KeyW',[],1],['throttle_down','비행','추력 감소','KeyS',[],1],['wheel','비행','휠 브레이크','ShiftLeft',['ShiftRight'],1],
 ['idle','비행','추력 0%','PageDown'],['military','비행','군용 추력 100%','PageUp'],['afterburner','비행','후연 120%','End'],['level','비행','현재 방향으로 수평 복귀','Digit0'],['aim','비행','방향 조준 / 직접 조종','KeyV'],['recenter','비행','조준점을 기수로 복귀','Home'],['gear','기체','착륙장치','KeyG'],['airbrake','기체','에어브레이크','KeyB'],['fbw','기체','비행 보조','KeyF'],['tvc','기체','추력 편향','KeyT'],['wing_sweep','기체','F-14 / MiG-23 가변익 각도 전환','Shift+KeyG'],['wing_auto','기체','F-14 / MiG-23 가변익 자동 복귀','Shift+KeyB'],['engine_left','기체','좌측 / 단발 엔진','F6'],['engine_right','기체','우측 엔진','F7'],['fuel_dump','기체','연료 배출','F8'],
 ['fire','무장','기관포 사격 / 미사일 발사 / 폭탄 투하','Space',[],1],['weapon_next','무장','다음 무장','KeyM'],['gun','무장','기관포','Digit5'],['ir','무장','열추적 미사일','Digit6'],['rf','무장','레이더 미사일','Digit7'],['bomb','무장','유도폭탄','Digit8'],
 ['radar_panel','센서','전술 레이더 창','Backquote',[],0,1],['radar_power','센서','레이더 전원','KeyO'],['radar_mode','센서','RWS / TWS','KeyU'],['radar_range','센서','레이더 표시 거리','KeyN'],['radar_scan','센서','탐색 폭 30 / 60 / 130°','KeyI'],['radar_up','센서','안테나 고각 +5°','BracketRight'],['radar_down','센서','안테나 고각 −5°','BracketLeft'],['radar_center','센서','안테나 수평 복귀','Backspace'],['bomb_designate','무장','폭탄 목표 / 좌표 저장','Shift+KeyL'],['bomb_laser','무장','표적 포드 레이저','Shift+KeyK'],['radar_lock','센서','STT 추적 / 해제','KeyL'],['target_next','센서','다음 탐지 표적','Tab'],['target_previous','센서','이전 탐지 표적','Shift+Tab'],
 ['flare','방어','플레어','KeyC'],['chaff','방어','채프','KeyX'],['mixed','방어','혼합 대응탄','KeyZ'],['auto_cm','방어','자동 대응탄','KeyY'],
 ['camera_chase','시점','추적 시점','Digit1',[],0,1],['camera_orbit','시점','자유 시점','Digit2',[],0,1],['camera_flyby','시점','플라이바이','Digit3',[],0,1],['camera_pilot','시점','조종석','Digit4',[],0,1],['zoom_in','시점','확대','Equal',['NumpadAdd'],1,1],['zoom_out','시점','축소','Minus',['NumpadSubtract'],1,1],['orbit_left','시점','카메라 좌회전','Numpad4',[],1,1],['orbit_right','시점','카메라 우회전','Numpad6',[],1,1],['orbit_up','시점','카메라 위로','Numpad8',[],1,1],['orbit_down','시점','카메라 아래로','Numpad2',[],1,1],['camera_reset','시점','카메라 초기화','Numpad5',[],0,1],
 ['race_focus','그랑프리','집중 사용','F4'],
 ['fine_control','비행','정밀 조종 켜기 / 끄기','F3',[],0,1],
 ['time_back','비행 연습','10초 전으로','Comma',[],0,1],['time_pin','비행 연습','현재 연습 지점 저장','Period',[],0,1],['time_load','비행 연습','저장 지점 복원','Numpad0',[],0,1],
 ['pause','화면','일시 정지 / 재개','KeyP',['Escape'],0,1],['help','화면','조작법 / 키 설정','Slash',['F1'],0,1],['settings','화면','설정','F2',[],0,1],['score','화면','상세 점수판','Enter',[],0,1],['map','화면','항법 지도','Quote',[],0,1],['telemetry','화면','계기 정보','Semicolon',[],0,1],['systems','화면','부품 제어','KeyK',[],0,1],['damage','화면','손상 상태','KeyJ',[],0,1],['inspection','화면','손상 오버레이','F11',[],0,1],['flight_panel','화면','기체 스위치 패널','Backslash',[],0,1],['hud','화면','HUD 표시','KeyH',[],0,1],['sound','화면','소리','F9',[],0,1],['fullscreen','화면','전체 화면','F10',[],0,1],['restart','화면','재출격 / 경기 재시작','KeyR',[],0,1]
];
export const PC_COMMANDS=Object.freeze(defs.map(([id,group,label,key,aliases=[],hold=false,paused=false])=>({id,group,label,key,aliases,hold:!!hold,paused:!!paused})));
export function keyLabel(code){return code.replace('Comma',',').replace('Period','.').replace('Shift+','⇧ ').replace(/^Key/,'').replace(/^Digit/,'').replace(/^Arrow/,'').replace('Backquote','`').replace('Quote',"'").replace('Slash','/').replace('Backslash','\\').replace('BracketLeft','[').replace('BracketRight',']').replace('Semicolon',';').replace('Equal','+').replace('Minus','−').replace('Space','SPACE').replace('ShiftLeft','L SHIFT').replace('ShiftRight','R SHIFT');}
export function createPCControls({window:w=window,document:d=document,storage=w.localStorage,onCommand=()=>{},isStarted=()=>true,isPaused=()=>false,onBlur=()=>{}}={}){
 const held=new Map(),bindings=Object.fromEntries(PC_COMMANDS.map(c=>[c.id,c.key]));let capture=null,filter='',pendingShift=null;
 const validCode=code=>!['F5','F12','CapsLock','NumLock','ScrollLock'].includes(code)&&/^(Shift\+)?(Key[A-Z]|Digit[0-9]|Numpad[0-9]|NumpadAdd|NumpadSubtract|Arrow(Up|Down|Left|Right)|F([1-9]|10|11)|Space|Tab|Enter|Escape|ShiftLeft|ShiftRight|PageUp|PageDown|Home|End|Backspace|Comma|Period|Backquote|Quote|Slash|Backslash|BracketLeft|BracketRight|Semicolon|Equal|Minus)$/.test(code);
 try{const saved=JSON.parse(storage?.getItem('raptor.keys.v1')||'{}'),candidate={...bindings},used=new Set();let conflict=false;for(const c of PC_COMMANDS)if(typeof saved[c.id]==='string'&&(saved[c.id]===''||validCode(saved[c.id])))candidate[c.id]=saved[c.id];for(const id of ['level','fine_control','race_focus','time_back','time_pin','time_load'])if(saved[id]===undefined&&PC_COMMANDS.some(c=>c.id!==id&&candidate[c.id]===candidate[id]))candidate[id]='';for(const c of PC_COMMANDS)for(const code of [candidate[c.id],...(candidate[c.id]===c.key?c.aliases:[])].filter(Boolean)){if(used.has(code))conflict=true;used.add(code);}if(!conflict)Object.assign(bindings,candidate);}catch{}
 const input=e=>e.target?.id!=='throttle'&&e.target?.closest?.('input,select,textarea,[contenteditable="true"]');
 const aliases=c=>bindings[c.id]===c.key?c.aliases:[];
 const codes=c=>[bindings[c.id],...aliases(c)].filter(Boolean);
 function match(e){
  const find=key=>PC_COMMANDS.find(c=>codes(c).includes(key));
  // A bound chord wins. Otherwise Shift (wheel brake) can coexist with
  // steering and throttle. Keep the physical code until its own keyup.
  return (e.shiftKey&&find('Shift+'+e.code))||find(e.code);
 }
 function save(){try{storage?.setItem('raptor.keys.v1',JSON.stringify(bindings));}catch{}}
 function render(){const list=d.getElementById('pc-shortcut-list');if(!list)return;list.replaceChildren();let group='';for(const c of PC_COMMANDS){if(filter&&!(`${c.label} ${c.group} ${keyLabel(bindings[c.id])}`).toLowerCase().includes(filter))continue;if(c.group!==group){const h=d.createElement('h4');h.textContent=group=c.group;list.append(h);}const row=d.createElement('div');row.className='shortcut-row';const label=d.createElement('span');label.textContent=c.label+(c.hold?' · 누르고 유지':'');const b=d.createElement('button');b.type='button';b.dataset.command=c.id;b.textContent=capture===c.id?'키를 누르세요…':bindings[c.id]?keyLabel(bindings[c.id]):'미지정';b.setAttribute('aria-label',c.label+' 키 변경');b.onclick=()=>{capture=c.id;pendingShift=null;held.clear();note('새 키 입력 · Esc 취소 · Delete 해제');render();};row.append(label,b);if(aliases(c).length){const small=d.createElement('small');small.textContent=aliases(c).map(keyLabel).join(' / ');row.append(small);}list.append(row);}}
 function note(text){const el=d.getElementById('pc-key-note');if(el)el.textContent=text;}
 function rebind(id,code){
  const command=PC_COMMANDS.find(c=>c.id===id);
  if(!command||(code&&!validCode(code)))return false;
  const proposed=code===command.key?[code,...command.aliases]:[code];
  if(PC_COMMANDS.some(c=>c.id!==id&&proposed.some(x=>x&&codes(c).includes(x))))return false;
  bindings[id]=code;save();held.clear();render();return true;
 }
 function keydown(e){if(capture){e.preventDefault();e.stopPropagation();if(e.repeat)return;if(e.code==='Escape'){capture=null;render();return;}if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;if(e.code.startsWith('Shift')){pendingShift=e.code;return;}pendingShift=null;const code=e.code==='Delete'?'':(e.shiftKey?'Shift+':'')+e.code;if(rebind(capture,code)){capture=null;note('저장됨 · 이 기기의 브라우저에 적용됩니다');render();}else note('이미 사용 중이거나 브라우저에서 예약한 키입니다');return;}
  if(e.ctrlKey||e.metaKey||e.altKey||e.isComposing||input(e)||d.querySelector('dialog[open]'))return;if(e.code==='Tab'&&e.target!==d.body&&e.target!==d.getElementById('scene'))return;if(['Space','Enter'].includes(e.code)&&e.target?.closest?.('button,a,[role="button"]'))return;
  if(e.repeat||held.has(e.code))return;const c=match(e);if(!c||!isStarted()&&!['help','settings','sound','fullscreen'].includes(c.id)||isPaused()&&!c.paused)return;e.preventDefault();if(c.hold)held.set(e.code,c.id);if(!e.repeat&&!c.hold)onCommand(c.id,e);
 }
 const up=()=>{held.clear();pendingShift=null;};
 function cancelCapture(){if(capture){capture=null;pendingShift=null;note('키 변경을 취소했습니다');render();}}
 w.addEventListener('keydown',keydown);
 w.addEventListener('keyup',e=>{
  held.delete(e.code);
  if(e.code.startsWith('Shift')){
   if(capture&&pendingShift===e.code){
    pendingShift=null;
    if(rebind(capture,e.code)){capture=null;render();note('저장됨');}
    else note('이미 사용 중인 키입니다');
   }
   if(!e.shiftKey)for(const [code,id] of held)if(bindings[id].startsWith('Shift+'))held.delete(code);
  }
 });
 w.addEventListener('blur',()=>{up();cancelCapture();onBlur();});
 d.getElementById('help-dialog')?.addEventListener('close',cancelCapture);
 const search=d.getElementById('pc-key-search');if(search)search.oninput=()=>{filter=search.value.trim().toLowerCase();render();};const reset=d.getElementById('pc-keys-reset');if(reset)reset.onclick=()=>{capture=null;for(const c of PC_COMMANDS)bindings[c.id]=c.key;save();up();note('기본 키로 복원했습니다');render();};render();
 return{down(id){for(const v of held.values())if(v===id)return true;return false;},
  release(id){for(const [code,v] of held)if(v===id)held.delete(code);},clear:up,rebind,bindings,render};
}
