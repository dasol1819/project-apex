import {missileFor} from './missile-data.js';
import {createAircraftInspector} from './aircraft-inspector.js?v=factory-20261115-flap-1';
import {preloadMig29Asset} from './mig29-asset.js?v=surface-1';
import {preloadSu35Asset} from './su35-asset.js?v=6';
import {createWalletUI} from './wallet-ui.js';
import {battleReward,rewardText} from './economy.js';
import {createAccounts,createAccountUI} from './accounts.js';
import {createAcademy} from './academy.js';
import {createMissionRun,missionDefinition,FLIGHT_CHECKPOINTS} from './missions.js';
import {createMissionWorld} from './mission-world.js';
import {DAGGER_ID} from './dagger-mission.js';
import {createDaggerDirector} from './dagger-director.js';
import {createAircraftTree} from './aircraft-tree.js?v=balanced-1';
import {createGraphicsSettings} from './graphics-settings.js';
import {createGraphicsWorkload} from './graphics-workload.js?v=factory-20261115-flap-1';
import {nativePreset,selectedPreset,savePreset,weaponFor,rfCount,availableWeapons} from './loadout-catalog.js';
import {createLoadoutPicker} from './loadout-picker.js';
import {AIRCRAFT,aircraftDefinition,simAircraft,partInstalled,partLabelFor,disposeObject,aircraftConfiguration} from './aircraft-catalog.js';
import {createPCControls,keyLabel} from './pc-controls.js?v=gp1';
import {FlightPerformance,FlightHistory} from './pilot-frame.js?v=replay2';
import {installReview} from './flight-review.js?v=replay2';
import {PathHold} from './pilot-path.js?v=replay2';
import {installStickLab} from './stick-lab.js?v=replay2';
import {CupRun} from './league-core.js?v=gp1';
import {installLeague} from './league-ui.js?v=gp1';
import {drawCup,cupMap} from './league-flight.js?v=gp1';
import {PracticeRewind} from './practice-rewind.js?v=replay2';
import {PracticeFlight,spawnPractice,courses,formatTime} from './practice-core.js?v=grand1';
import {installPractice,practiceUI,practiceMap,drawCourse} from './practice-view.js?v=gp1';
import {loadPreferences,savePreferences,connectedPad,padThrottle,PadButtons} from './pilot-preferences.js?v=replay2';
import {setAirbasesEnabled} from './airbase-data.js';
import {setTerrainMap} from './terrain.js';
import {createMouseCapture} from './mouse-capture.js';
import {readTacticalContacts,contactName} from './tactical-radar.js';
import {surfaceMode,surfaceFreshSeconds,shipName,radarForDisplay,GUIDE_REASONS,drawSurfaceHUD} from './surface-radar.js';
import {createHangar} from './hangar.js';
import {createCaptureHUD} from './capture-hud.js';
import {RenderBudget} from './render-budget.js';
import {isCompactFlightLayout} from './hud-layout.js';
import {createInterface} from './interface.js';
import * as T from './vendor/three.module.js';
import {createAircraft} from './aircraft.js?v=factory-20261115-flap-1';
import {createMig23SweepController} from './mig23mld-flight.js?v=2';
import {createWorld} from './world.js';
import {heightAt} from './terrain.js';
import {sortieSpawn} from './airbase-data.js';
import {STALINGRAD} from './stalingrad-data.js';
import {MAPS,spawnsForMap,basesForMap,mapCode,carrierContains} from './map-data.js';
import {createCombatScene} from './combat-scene.js?v=factory-20261115-flap-1';
import {createFlightEffects} from './effects.js';
import {createDamageEffects} from './damage-effects.js?v=source-parts-2';
import {BodyChaseCamera,WreckageCamera,PilotCamera,bodyCenter} from './body-camera.js';
import {PARTS,PART_COUNT,readSystems,partValue} from './airframe-parts.js';
import {createSystemsPanel} from './airframe-controls.js';
import {PilotAuthority} from './pilot-authority.js?v=axis-instructor-1';
import {PilotAxisInput,loadAxisSettings} from './pilot-axis-input.js?v=1';
import {ManeuverStick} from './maneuver-stick.js?v=1';
import {AimCursor,AimChaseCamera,loadControlMode} from './aim-input.js?v=instructor-response-2';
import {fleetSensorContacts} from './sensor-contacts.js';
import {createSensorPanel,AMRAAM_STATUS} from './sensor-panel.js';
import {loadDisplay,saveDisplay,formatSpeed,formatNumber,speedValue,altitudeValue,verticalValue,distanceValue} from './display-units.js';
const $=id=>document.getElementById(id),clamp=T.MathUtils.clamp,DEG=180/Math.PI,KT=1.943844;
function displayStorage(){try{return window.localStorage}catch{return undefined}}
let display=loadDisplay(displayStorage()),controlMode=loadControlMode(displayStorage());
const pilotAuthority=new PilotAuthority();pilotAuthority.reset(controlMode);
const pilotAxes=new PilotAxisInput(loadAxisSettings(displayStorage()));
const maneuverStick=new ManeuverStick();
const rewind=new PracticeRewind();
const performanceMeter=new FlightPerformance(),flightHistory=new FlightHistory();
const preferences=loadPreferences(displayStorage());
const padButtons=new PadButtons(),pathHold=new PathHold();
let pad=null,padZoom=0,pilotFov=74,dragFallback=false,lookBack=null,lastRestart=-Infinity;
let fineControl=false;
function steeringScale(){return fineControl?preferences.precision/100:1;}
function setPrecision(value){
 fineControl=!!value;
 const el=$('panel-fine');el.setAttribute('aria-pressed',String(fineControl));
 el.querySelector('b').textContent=fineControl?'ON':'OFF';
 $('pilot-fine-indicator').hidden=!fineControl;
 $('pilot-fine-indicator').textContent='정밀 '+preferences.precision+'%';
}
function zoomFlight(amount){
 if(view==='pilot')pilotFov=clamp(pilotFov*Math.exp(amount),30,95);
 else orbitDistance=clamp(orbitDistance*Math.exp(amount),18,110);
}
function endLook(){
 if(!lookBack)return;
 const saved=lookBack;lookBack=null;
 setView(saved);drag=null;
}
function syncPointer(){
 document.body.classList.toggle('right-stick',preferences.hand==='right');
 document.body.style.setProperty('--pilot-size',84*preferences.stickSize/100+'px');
 document.body.classList.toggle('drag-steering',useDrag());
 mouseCapture?.update();
}
function useDrag(){return preferences.pointer==='drag'||dragFallback;}
function syncSound(){
 $('sound').querySelector('span').textContent=muted?'OFF':'ON';
 $('sound').setAttribute('aria-label',muted?'엔진 소리 켜기':'엔진 소리 끄기');
}
function savePilot(){
 Object.assign(preferences,{sensitivity,volume,humidity,muted});
 savePreferences(displayStorage(),preferences);
}
function installPreferences(){
 installTimeTools();installStickLab(pilotAxes,preferences);
 $('panel-fine').onclick=()=>{setPrecision(!fineControl);setInfoPanel(null,false);};
 installReview(flightHistory,()=>display,()=>aircraftDefinition(playerType).name,()=>practice?.cup?null:practice,rewind,restorePracticePoint);
 $('panel-level').onclick=()=>{setInfoPanel(null,false);levelFlight();};
 $('panel-center').onclick=()=>{setInfoPanel(null,false);resumePilotAim();};
 ({sensitivity,volume,humidity,muted}=preferences);syncSound();
 for(const [name,value] of Object.entries(preferences)){
  const field=$('pilot-'+name);if(!field)continue;
  const numeric=typeof value==='number',bool=typeof value==='boolean',scale=name==='rate'?100:1;
  field.value=numeric?Math.round(value*scale):bool?(value?'on':'off'):value;
  const show=()=>{if(numeric)$(field.id+'-out').value=field.value+'%';};show();
  field.oninput=()=>{
   preferences[name]=numeric?+field.value/scale:bool?field.value==='on':field.value;
   if(name==='pointer')dragFallback=false;
   if(name==='precision')setPrecision(fineControl);
   if(name==='adaptive'){performanceMeter.reset();resize();}
   if(name==='pad'){pad=null;padButtons.clear();pilotAxes.reset();}
   show();syncPointer();syncControlMode();savePilot();
  };
 }
 for(const id of ['sensitivity','volume','humidity']){
  const field=$(id);field.value=Math.round(preferences[id]*100);$(id+'-out').value=field.value+'%';
  field.addEventListener('input',savePilot);
 }
 $('sound').addEventListener('click',savePilot);
 $('level-flight').onclick=levelFlight;
 $('throttle').addEventListener('change',()=>{if(started&&!paused)$('scene').focus({preventScroll:true});});
 syncPointer();syncControlMode();
}
function levelFlight(){
 if(!started||paused||viewData?.[33])return;
 if(daggerDirector){toast('이 미션에서는 수평 복귀를 사용할 수 없습니다.');return;}
 if(pathHold.active&&!pathHold.approach){pathHold.cancel();toast('고도 유지 해제');return;}
 const state=readState();
 if(state[34]){toast('이륙 후 수평 복귀를 사용할 수 있어요.');return;}
 if(controlMode!=='aim'||!fbw){toast('V로 보조 조종을 선택하고 FBW를 켜세요.');return;}
 clearTouchControls({releasePointer:false});pc?.clear();resetPilotAuthority();
 pathHold.start(state);
 // Heading is an instruction to the existing controller, never a pose edit.
 aimCursor.reset(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),-state[28]));
 sim.set_aim_direction(...aimCursor.direction,1);
 if(view!=='chase'&&view!=='pilot')setView('chase');
 toast('수평 복귀 · 직접 조종하면 고도 유지가 해제됩니다.');
}
function pollPad(){
 const next=preferences.pad?connectedPad(navigator):null;
 if(pad&&pad.index!==next?.index){
  pilotAxes.reset();
  if(started&&!paused&&!combat?.finished){setPaused(true);toast('게임패드 연결이 끊겨 일시정지했습니다.');}
 }
 pad=next;padZoom=0;
 const pressed=padButtons.sample(pad);
 if(!started||!pad||document.querySelector('dialog[open]')||combat?.finished||missionEnding||daggerLoading||aircraftInspector?.active)return;
 if(pressed&(1<<9)){setPaused(!paused);return;}
 if(paused||viewData?.[33])return;
 if(practice?.cup&&pressed&4)practice.activate();
 if(pressed&1)$('gear').click();
 if(pressed&2)$('brake').click();
 if(!practice){
  if(pressed&8)cycleTarget();
  if(pressed&16)sensorPanel?.dispense();
 }
 if(pressed&(1<<12))levelFlight();
 if(!lite&&(pressed&(1<<13)))setView(view==='pilot'?'chase':'pilot');
 padZoom=Number(!!pad.buttons[14]?.pressed)-Number(!!pad.buttons[15]?.pressed);
}

const captureHUD=createCaptureHUD(document,v=>distanceValue(v,display.distanceUnit).toFixed(1)+' '+display.distanceUnit,v=>formatNumber(altitudeValue(v,display.altitudeUnit))+' '+display.altitudeUnit);
const aimCursor=new AimCursor(),aimRig=new AimChaseCamera();
let aimTouch=null,stickPointer=null,mouseCapture,lastPointer='';
let academy,accounts,accountUI,accountWasRunning=false,missionRun=null,missionWorld,missionAttempt=null,missionOwner='guest',missionRestore=null,missionEnding=false;
let daggerDirector=null,daggerTransition=0,daggerLoading=false;
let daggerReportStage=-1;
let mig23Wing=null;
let playerType=0,playerModelType=-1,pc,playerFXNodes=[],loadoutPicker,aircraftTree,treeOpener,treeReturn='home';let mapId='ocean',menuStage='home',interfaceUI,hangar;
let battleSession=null;
let samSortie=false,samSpawn=0,samRestore=null,samNotice=-1;
const baseName=()=> '비행장',flightName=()=> practice?.cup?'GRAND PRIX':practice?'FLIGHT SCHOOL':samSortie?'DAGGER / SAM FLIGHT TEST':mapId==='stalingrad'?'STALINGRAD 1942':'UNIFIED BATTLEFIELD';
function createPlayerEffects(){const before=new Set(scene.children);effects=createFlightEffects(scene,aircraft,renderer);damageEffects=createDamageEffects(scene,aircraft,{onImpact:(energy,explosive)=>audio.impact(energy,explosive)});playerFXNodes=scene.children.filter(o=>!before.has(o));}
function chooseAircraft(value){if(started||preparingFlight||graphicsSettings?.running)return false;const next=aircraftDefinition(value).id;if(ready&&next===playerType&&playerModelType===next&&sim.get_aircraft_type()===next){hangar.refresh();aircraftTree?.refresh();return true;}playerType=next;if(mapId==='ocean'&&next!==4&&scenario===0)scenario=1;updateMapLabels();$('player-aircraft').value=$('hangar-aircraft').value=String(next);if(ready){effects?.dispose?.();damageEffects?.reset();for(const node of playerFXNodes)disposeObject(node);disposeObject(aircraft.group);sim.set_aircraft_type(next);mig23Wing=next===16?createMig23SweepController(sim):null;aircraft=createAircraft(next);playerModelType=next;scene.add(aircraft.group);createPlayerEffects();tvc=next===0||next===10||next===13;weaponMode=aircraftDefinition(next).bomber?'bomb':'gun';orbitDistance=aircraftDefinition(next).bomber?(next===8?88:72):28;resetFlight();hangar.refresh();loadoutPicker?.refresh();interfaceUI?.refreshBrief();}try{displayStorage()?.setItem('raptor.fleet.v1',JSON.stringify(fleetOptions()));}catch{}$('aircraft-selection-note').textContent=aircraftDefinition(next).notes;interfaceUI?.refreshBrief();aircraftTree?.refresh();return true;}
function chooseLoadout(p){if(started||preparingFlight||!sim)return false;if(!sim.set_loadout(p.id))return false;savePreset(p,displayStorage());weaponMode=aircraftDefinition(p.aircraft).bomber?'bomb':'gun';interfaceUI?.refreshBrief();hangar?.refresh();loadoutPicker?.refresh();updateAircraft(0);updateUI();return true;}
function setMenuStage(stage){if(theatreTour>=0)inspectTheatre(-1);menuStage=stage;for(const name of ['home','play','map','spawn','hangar','aircraft-tree','missions'])$(name+'-screen').hidden=name!==({home:'home',play:'play',maps:'map',spawns:'spawn',hangar:'hangar',tree:'aircraft-tree',missions:'missions'}[stage]);document.body.dataset.menuStage=stage;hangar?.setActive(stage==='hangar');aircraftTree?.setActive(stage==='tree');academy?.setActive(stage==='missions');loadoutPicker?.refresh();if(camera){camera.clearViewOffset();cameraInitialized=false;}if(stage==='spawns')drawSpawnMap();interfaceUI?.stage(stage);if(stage==='play')$('play-title').focus({preventScroll:true});}
function updateMapLabels(){
 scenario=sortieSpawn(playerType,0,0,mapId).id;
 const map=MAPS[mapId];document.querySelectorAll('[data-map]').forEach(b=>{const active=b.dataset.map===mapId;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active))});
 $('map-description').textContent=map.description;$('map-caption').textContent=map.caption;$('map-nav-title').textContent=mapId==='maverick'?'DAGGER / AIR DEFENCE':mapId==='stalingrad'?'STALINGRAD / NAVIGATION':mapId==='ocean'?'BLUE WATER / NAVIGATION':'METRO / NAVIGATION';if($('stalingrad-note'))$('stalingrad-note').hidden=mapId!=='stalingrad';
 for(const button of document.querySelectorAll('[data-spawn]')){const spawn=sortieSpawn(playerType,0,0,mapId),selected=+button.dataset.spawn===spawn.id;button.hidden=+button.dataset.spawn!==spawn.id;button.classList.toggle('selected',selected);button.setAttribute('aria-pressed',String(selected));button.disabled=false;button.title=button.disabled?'F-14D 함재형 전용 · 현재 기체는 공중 출발':'';button.querySelector('b').textContent=spawn.name;button.querySelector('small').textContent=button.disabled?'F-14D 함재형 전용 · 현재 기체는 공중 출발':spawn.note;if(spawn.id===2)button.querySelector('small').innerHTML='공항 뒤쪽 · <span data-height="5500"></span> AGL';}
 $('spawn-map').setAttribute('aria-label',mapId==='stalingrad'?'1942년 스탈린그라드 지형·주요 지점과 출격장 지도':'양 진영 섬 비행장과 기체별 출발 위치 지도');
 document.querySelector('.spawn-orientation').textContent='전투기·전폭기는 아군 활주로에서 이륙합니다. B-2·B-52는 공항 뒤쪽 지상 5,500m 상공에서 출발합니다.';
 updateBattleDescription();updateDisplayLabels();if(menuStage==='spawns')drawSpawnMap();interfaceUI?.refreshBrief();
}
function selectMap(id){if(started||preparingFlight||!['ocean','stalingrad'].includes(id))return;mapId=id;if(id==='ocean'&&playerType!==4&&scenario===0)scenario=1;try{displayStorage()?.setItem('raptor.map.v1',id)}catch{}updateMapLabels();if(ready){world.setMap(id);buildMap();resetFlight();}setMenuStage('spawns');}
function selectSpawn(id){if(started)return;scenario=sortieSpawn(playerType,0,0,mapId).id;document.querySelectorAll('[data-spawn]').forEach(b=>{const active=+b.dataset.spawn===scenario;b.classList.toggle('selected',active);b.setAttribute('aria-pressed',String(active))});if(ready)resetFlight();drawSpawnMap();interfaceUI?.refreshBrief();}
function drawSpawnMap(){
 const canvas=$('spawn-map'),c=canvas.getContext('2d'),sx=canvas.width/220,sz=canvas.height/156;if(!mapBase)return;
 c.clearRect(0,0,canvas.width,canvas.height);c.drawImage(mapBase,0,0,canvas.width,canvas.height);if(mapId==='stalingrad'&&world?.stalingrad){c.font='12px sans-serif';c.textAlign='left';for(const p of world.stalingrad.layout.landmarks){const x=navX(p.x)*sx,z=navZ(p.z)*sz;c.fillStyle='#e6d4b0';c.beginPath();c.arc(x,z,2.5,0,Math.PI*2);c.fill();c.fillText(p.short,x+6,z+(p.id==='mill'?12:-4));}}c.font='16px sans-serif';c.textAlign='center';
 for(const a of basesForMap(mapId)){const x=navX(a.x)*sx,z=navZ(a.z)*sz;c.fillStyle=a.color;c.fillRect(x-(mapId==='ocean'?6:3),z-20,mapId==='ocean'?12:6,40);c.fillText(a.name+(a.id==='friendly'?' · 후면':' · 전면'),x,z+(a.id==='friendly'?38:-28));}
 if($('battle-mode').value==='battlefield'&&sim){const a=new Float64Array(sim.memory.buffer,sim.get_strike_targets(),104);for(let i=0;i<8;i++){const k=8+i*12,x=navX(a[k+2])*sx,y=navZ(a[k+4])*sz;c.fillStyle=i<4?'#8bbbd7':'#dfa487';c.fillRect(x-5,y-5,10,10);c.font='12px sans-serif';c.fillText('기지 '+(i%4+1),x,y-11);}}
 if($('battle-mode').value==='battlefield'&&sim)captureHUD.map(c,new Float64Array(sim.memory.buffer,sim.get_capture_state(),90),navX,navZ,sx,sz);
 for(const spawn of [sortieSpawn(playerType,0,0,mapId)]){const x=navX(spawn.x)*sx,z=navZ(spawn.z)*sz;c.fillStyle=spawn.id===scenario?'#f4deb0':'#a8c7d5';c.beginPath();c.arc(x,z,spawn.id===scenario?10:7,0,Math.PI*2);c.fill();c.fillStyle='#142531';c.font='bold 12px sans-serif';c.fillText(spawn.id+1,x,z+4);}
}
const displayFields={speedKind:'display-speed-kind',speedUnit:'display-speed-unit',altitudeUnit:'display-altitude-unit',verticalUnit:'display-vertical-unit',distanceUnit:'display-distance-unit'};
const speedText=v=>formatNumber(speedValue(v,display.speedUnit),display.speedUnit==='M/S'?1:0)+' '+display.speedUnit;
const verticalText=v=>formatNumber(verticalValue(v,display.verticalUnit),display.verticalUnit==='M/S'?1:0)+' '+display.verticalUnit;
function updateDisplayLabels(){
 for(const [name,id] of Object.entries(displayFields))$(id).value=display[name];
 $('display-speed-unit').disabled=display.speedKind==='MACH';
 document.querySelectorAll('[data-altitude-unit]').forEach(el=>el.textContent=display.altitudeUnit);
 $('vertical-unit').textContent=display.verticalUnit;
 document.querySelectorAll('[data-height]').forEach(el=>el.textContent=formatNumber(altitudeValue(+el.dataset.height,display.altitudeUnit))+' '+display.altitudeUnit);
 document.querySelectorAll('[data-speed-range]').forEach(el=>{const [a,b]=el.dataset.speedRange.split(',').map(Number);el.textContent=formatNumber(speedValue(a/KT,display.speedUnit))+'–'+speedText(b/KT)});
 const options=$('weather').options;['잔잔함','횡풍','돌풍'].forEach((label,i)=>options[i].textContent=label+' · '+speedText([0,8,14][i])+(i===2?' + 난기류':''));
 $('wind-label').textContent=weather===0?'WIND CALM':(weather===1?'WIND':'GUSTS')+' 307° / '+speedText([0,8,14][weather]);
}
let simulationModule,simulationImports,graphicsSettings;
let renderer,scene,camera,aircraft,world,effects,damageEffects,combat,sim,viewData,ready=false,started=false,paused=false,scenario=0,view='chase',gearTarget=0,brakeTarget=0,fbw=true,tvc=true,throttle=.32,sensitivity=.7,weather=0,humidity=.65,volume=.35,muted=false;
let last=0,acc=0,clock=0,uiTime=0,pitch=0,roll=0,yaw=0,wheelBrake=0,orbitAz=.6,orbitEl=.22,orbitDistance=28,drag=null,dialogWasRunning=false,toastTimer,landedNotified=false,wasCrashed=false,fatalAt=-1;
const graphics=new RenderBudget();let nextFrameAt=0;
const key=new Set(),pos=new T.Vector3(),quat=new T.Quaternion(),camTarget=new T.Vector3(),desiredCamera=new T.Vector3(),forward=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3(),projected=new T.Vector3();
let mouseFire=false,touchFire=false,priorFire=false,weaponMode='gun',bombSalvo=1;
const missileStatus=['수납','무장창 전개','열원 탐색','락온 중','LOCK','다음 탄 준비','잔탄 없음','발사 계통 고장','지상 발사 불가','발사 거리 밖'];
const bombStatus=['수납','무장창 전개','','','투하 준비','다음 폭탄 준비','잔탄 없음','','기어·자세 확인'];
const weaponCycle=()=>{const choices=availableWeapons(sim);if(choices.length)setWeapon(choices[(choices.indexOf(weaponMode)+1)%choices.length]);};
function setWeapon(mode){if(!ready)return;if(mode==='gun'&&!simAircraft(sim).ammo){toast('이 기체에는 기관포가 없습니다');return;}if(mode==='amraam'&&!rfCount(nativePreset(sim))){toast('이 기체에는 레이더 미사일이 없습니다');return;}if(mode==='bomb'&&!nativePreset(sim).bombs){toast('선택한 무장 프리셋에는 폭탄이 없습니다');return;}if(mode==='missile'&&!nativePreset(sim).ir){toast('선택한 프리셋에는 IR 미사일이 없습니다');return;}weaponMode=mode;mode=weaponMode;sim.set_bombs_enabled(mode==='bomb'?1:0);if(mode==='bomb'&&weaponFor(nativePreset(sim))?.guidance===2)sim.set_radar_power(1);sim.cancel_bomb_release();sim.set_missile_enabled(mode==='missile'?1:0);sim.set_amraam_enabled(mode==='amraam'?1:0);sim.set_trigger(0);sim.cancel_missile_fire();sim.cancel_amraam_fire();mouseFire=touchFire=priorFire=false;pc?.release('fire');updateUI();toast(mode==='bomb'?(weaponFor(nativePreset(sim)).name+' · '+weaponFor(nativePreset(sim)).label):mode==='missile'?simAircraft(sim).ir+' · 열원 락온 후 발사':mode==='amraam'?simAircraft(sim).rf+' · 레이더 탐지 → STT 추적 → READY 후 발사':simAircraft(sim).gun+' · 기관포 선택');}
function missileFire(){if(combat?.finished||viewData?.[33])return;if(weaponMode==='bomb'){const code=aircraftDefinition(playerType).bomber?sim.request_bomb_salvo(bombSalvo):sim.request_bomb_release();if(code===1)missionRun?.action('bomb_release');if(code!==1)toast(code===-2?'폭탄 잔탄 없음':code===-4?'상승 후 기어를 접고 자세를 안정시키세요':code===-7?'다음 폭탄 준비 중':'폭탄 무장창이 준비된 뒤 한 번 눌러 투하하세요');return;}const rf=weaponMode==='amraam',code=rf?sim.request_amraam_fire():sim.request_missile_fire();if(code===1)missionRun?.action(rf?'rf_launch':'ir_launch');if(code!==1)toast(code===-2?'선택 미사일 잔탄 없음':code===-4?'이륙 후 속도와 고도를 확보하세요':code===-5?'무장창·발사 장치 전개 중':code===-7?'다음 미사일 준비 중':code===-8?'발사 조건 밖 · 표적 각도와 거리를 확인하세요':rf?(code===-3?'레이더 전원을 켜세요':'레이더 표적 추적 또는 유효한 TWS 트랙이 필요합니다'):'열원 락온이 완료된 뒤 발사하세요');}
function contacts(){if(!combat)return[];const reports=new Float64Array(sim.memory.buffer,sim.get_radar_contacts(),218),friends=combat.roster.filter(a=>a.active&&a.team===0&&a.id!==1).filter(a=>!new Float64Array(a.sim.memory.buffer,a.sim.get_state(),104)[33]).map(a=>({id:a.id,name:a.name,point:Array.from(new Float64Array(a.sim.memory.buffer,a.sim.get_state(),104).slice(0,3))}));const out=fleetSensorContacts(combat.playerRadar,combat.playerMissile,pos,quat,reports,combat.contacts,friends),tracks=readTacticalContacts(sim);for(const c of out){const t=tracks.find(t=>t.id===c.id);if(t)c.name=contactName(t);}for(const t of tracks.filter(t=>t.objectKind&&t.flags&3)){const prior=out.find(c=>c.id===t.id&&c.kind==='radar');if(prior)continue;out.push({id:t.id,kind:t.flags&2?'radar':'ir',point:new T.Vector3(...t.point),range:t.range,identified:t.identified,locked:!!(t.selected&&combat.playerRadar[6]),stale:t.age>.8,age:t.age,quality:t.quality,shared:t.shared,source:t.source,name:contactName(t),objectKind:t.objectKind});}return out;}
function cycleTarget(direction=1){if(!started||paused)return;const id=combat.cycleTarget(direction);toast(id?(surfaceMode(combat.surfaceRadar)?shipName(id,combat.surfaceRadar)+' 선택 · L로 표적 추적':(id>=100000?'미사일 표적':('표적 '+id))+' 선택 · L로 추적'):combat.playerRadar[0]?'현재 레이더가 탐지한 표적이 없습니다':'레이더 전원을 켜세요');updateUI();}
let cameraInitialized=false,flybyAnchor=new T.Vector3(),flybyAge=0,touchPitch=0,touchRoll=0;
let systemsData,systemsPanel,sensorPanel,inspectDamage=false;
const pilotRig=new PilotCamera(),chaseRig=new BodyChaseCamera(),wreckageRig=new WreckageCamera(),crashCameraQ=new T.Quaternion();let cameraCrash=false;
const pathHistory=[],ctx=$('hud').getContext('2d'),mapCtx=$('map').getContext('2d');
let mapBase,cssW=1,cssH=1,hudScale=1,compactHUD=false;
let theatreTour=-1;
const theatreStops=[{name:'볼가강 서안 · 전장 전체',kind:'overview',x:2300,z:-4700,radius:10000,height:6700},...STALINGRAD.landmarks,...STALINGRAD.terrain.tours];
function inspectTheatre(index=-1){
 if(index>=0&&(!ready||started||mapId!=='stalingrad'))return;
 theatreTour=index<0?-1:(index+theatreStops.length)%theatreStops.length;
 document.body.classList.toggle('touring',theatreTour>=0);$('theatre-tour').hidden=theatreTour<0;
 if(theatreTour>=0){const p=theatreStops[theatreTour];$('theatre-tour-name').textContent=p.name;$('theatre-tour-index').textContent=String(theatreTour+1).padStart(2,'0')+' / '+theatreStops.length;$('theatre-tour-note').textContent=p.note??(theatreTour===0?'1942년 가을 · 구릉과 골짜기 · 도시 · 볼가강':p.kind==='hill'?'102.0 고지 · 쌍봉 구릉과 포탄 구덩이':p.kind==='ferry'?'서안 절벽의 대피호 · 목제 부두와 도하 지점':'전시 지형을 참고한 원형 모델 · 세부 형상 근사');}
 cameraInitialized=false;
}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast')?.classList.remove('show'),2800)}
function readState(){viewData=new Float64Array(sim.memory.buffer,sim.get_state(),104);systemsData=readSystems(sim);return viewData}
let aircraftInspector;
function openAircraftInspector(type=playerType){if(!ready||preparingFlight||graphicsSettings?.running)return false;aircraftInspector.open(type);return true;}
function setInspect(value){inspectDamage=value;aircraft?.setDamageOverlay(value);$('inspect-toggle').setAttribute('aria-pressed',String(value));if(value&&view==='pilot')setView('orbit');}
function refreshSystems(){if(lite)updateInstrumentPose();else updateAircraft(0);updateUI();}
function setInfoPanel(id,open=true){
 for(const [panel,buttons] of [['radar-panel',['radar-toggle']],['systems-panel',['systems-toggle']],['damage-panel',['damage-toggle','damage-toggle-mobile','flight-damage']],['telemetry',['data-toggle','data-toggle-mobile','flight-data']],['flight-controls-panel',['flight-controls-toggle']]]){
  const visible=open&&panel===id;$(panel).hidden=!visible;for(const button of buttons)$(button).setAttribute('aria-expanded',String(visible));
 }
 if(open&&started)releaseAimPointer();if(open&&ready)updateUI();
}
function toggleInfoPanel(id){setInfoPanel(id,$(id).hidden)}
function toggleSystems(){toggleInfoPanel('systems-panel')}
function clearTouchControls({releasePointer=true}={}){endLook();aimTouch=stickPointer=null;if(releasePointer)releaseAimPointer();touchPitch=touchRoll=wheelBrake=0;mouseFire=touchFire=priorFire=false;drag=null;sim?.set_trigger(0);sim?.cancel_missile_fire();sim?.cancel_amraam_fire();sim?.cancel_bomb_release();$('fire-button').classList.remove('firing');$('stick').querySelector('span').style.transform='';pilotAxes.reset();maneuverStick.reset();sim?.set_pilot_g_command?.(0);if(sim&&pilotAuthority.axesActive&&!pilotAuthority.pointerDuringAxes&&pilotAxes.settings.handoff==='heading')aimCursor.reset(new T.Quaternion(...readState().slice(6,10)));pilotAuthority.axes(0,0,0);sim?.set_pilot_axis_override?.(0)}
function releaseAimPointer(){mouseCapture?.release();}
function syncControlMode(){
 if($('level-flight'))$('level-flight').disabled=controlMode!=='aim'||!fbw;
 document.body.dataset.controlMode=controlMode==='aim'&&fbw?'aim':'manual';$('control-mode').value=controlMode;
 $('stick').setAttribute('aria-label',controlMode==='aim'&&fbw?'좌우 선회 · 상하 기수 조종':'피치와 롤 직접 조종');
 $('control-hint').innerHTML=controlMode==='aim'&&fbw?(useDrag()?'왼쪽 드래그':'마우스 이동')+' · '+(preferences.keys==='turn'?'좌우 키 선회':'좌우 키 롤')+' · 스틱 선회 · '+(pc?.bindings.level?keyLabel(pc.bindings.level)+' 수평 복귀':''):'<kbd>↓ ↑</kbd> 피치 <kbd>A D</kbd> 롤 <kbd>Q E</kbd> 러더 <kbd>V</kbd> 방향 조준';
}
function setControlMode(mode){
 controlMode=mode==='manual'?'manual':'aim';try{displayStorage()?.setItem('raptor.control.v1',controlMode)}catch{}
 if(controlMode==='aim'){fbw=true;syncSwitches();if(view!=='chase'&&view!=='pilot')setView('chase');}
 clearTouchControls({releasePointer:false});resetPilotAuthority();if(sim){aimCursor.reset(new T.Quaternion(...readState().slice(6,10)));sim.set_aim_direction(...aimCursor.direction,controlMode==='aim'?1:0);}
 cameraInitialized=false;aimRig.reset();syncControlMode();toast(controlMode==='aim'?'보조 조종 · 스틱 선회 / 기수 조절':'직접 피치/롤 · 키보드 / 터치 스틱 / 게임패드');
}
function syncSwitches(){for(const [id,on,value] of [['gear',gearTarget>.5,gearTarget?'DOWN':'UP'],['brake',brakeTarget>.5,brakeTarget?'ON':'OFF'],['fbw',fbw,fbw?'ON':'DIRECT'],['tvc',tvc,tvc?'ON':'OFF']]){const b=$(id);b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));b.querySelector('b').textContent=value;for(const proxy of document.querySelectorAll(`[data-flight-action="${id}"]`)){proxy.classList.toggle('on',on);proxy.setAttribute('aria-pressed',String(on));proxy.querySelector('b').textContent=value}}const wing=$('wing-sweep');if(wing){wing.hidden=playerType!==4&&playerType!==16;const c=aircraftConfiguration(sim),automatic=playerType===16?mig23Wing?.mode!=='MANUAL':!!c[2];wing.classList.toggle('on',automatic);wing.setAttribute('aria-pressed',String(automatic));wing.querySelector('b').textContent=automatic?'AUTO':Math.round(playerType===16?(mig23Wing?.target??16):c[3])+'°';wing.title='현재 '+c[1].toFixed(1)+'° · Shift+B 자동 복귀';}}
function applyWeather(){const w=[[0,0],[8,.35],[14,3]][weather];sim.set_weather(...w);combat?.enemy.set_weather(...w);updateDisplayLabels()}
function resumePilotAim(){pathHold.cancel();aimCursor.reset(new T.Quaternion(...readState().slice(6,10)));if(controlMode==='aim'&&fbw){pilotAuthority.resumeAim();sim.set_pilot_override(0)}sim.set_aim_direction(...aimCursor.direction,controlMode==='aim'?1:0);syncControlMode()}
function movePilotAim(dx,dy){const fromAxes=pilotAuthority.axesActive&&!pilotAuthority.pointerDuringAxes;if(!pilotAuthority.pointerMoved(dx,dy))return false;pathHold.cancel();if(fromAxes&&sim)aimCursor.reset(new T.Quaternion(...readState().slice(6,10)));aimCursor.move(dx*steeringScale(),(preferences.invertMouse?-dy:dy)*steeringScale(),cssW,cssH,sensitivity,camera?.quaternion);return true}
function resetPilotAuthority(){pathHold.cancel();pilotAuthority.reset(controlMode);pilotAxes.reset();maneuverStick.reset();sim?.set_pilot_g_command?.(0);sim?.set_pilot_override(pilotAuthority.direct?1:0);sim?.set_pilot_axis_override?.(0)}
function resetFlight(){
 flightHistory.reset();rewind.reset();lastRestart=-Infinity;
 if(practice){
  practiceTools(true);
  $('practice-slow').setAttribute('aria-pressed','false');
  if(lite)resize();
 }
 if(missionRun){retryMission();return;}lastBattleResult='';sim.set_map(mapCode(mapId));if(practice)spawnPractice(sim,practice.plan);else if(samSortie)sim.reset_maverick_spawn(samSpawn);else sim.reset_sortie_spawn(0,0,0);if(playerType===16){mig23Wing??=createMig23SweepController(sim);mig23Wing.reset();}sim.set_loadout(selectedPreset(playerType,displayStorage()).id);combat?.reset();resetPilotAuthority();if(!availableWeapons(sim).includes(weaponMode))weaponMode=availableWeapons(sim)[0]||'gun';sim.set_bombs_enabled(weaponMode==='bomb'?1:0);sim.set_missile_enabled(weaponMode==='missile'?1:0);sim.set_amraam_enabled(weaponMode==='amraam'?1:0);if(aircraftDefinition(playerType).bomber&&weaponMode==='bomb'&&weaponFor(nativePreset(sim))?.guidance===2)sim.set_radar_power(1);applyWeather();readState();aimCursor.reset(new T.Quaternion(...viewData.slice(6,10)));aimRig.reset();sim.set_aim_direction(...aimCursor.direction,controlMode==='aim'?1:0);gearTarget=practice?Number(practice.plan.gear):viewData[21];brakeTarget=0;throttle=practice?practice.plan.throttle:viewData[42];
 if(practice){
  practice.reset(viewData);practice.credited=false;
  if(!practice.plan.ground){
   if(controlMode==='aim'&&fbw&&(!practice.plan.approach||practice.setup.assist)){
    pathHold.start(viewData,practice.plan.approach?practice.setup.base:null);
   }
   const angle=pathHold.active||practice.plan.approach?viewData[30]:0;
   aimCursor.reset(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),angle));
   sim.set_aim_direction(...aimCursor.direction,controlMode==='aim'?1:0);
  }
 }
 pitch=roll=yaw=0;clearTouchControls();key.clear();pc?.clear();acc=0;landedNotified=wasCrashed=false;fatalAt=-1;pathHistory.length=0;effects?.reset();damageEffects?.reset();sim.set_tvc(tvc?1:0);syncSwitches();$('throttle').value=throttle*100;$('crash').hidden=true;cameraInitialized=false;flybyAge=100;if(lite)updateInstrumentPose();else updateAircraft(0);world?.syncColliders(sim,pos,true);if(samSortie)world.maverick?.configureSAM(sim,true);samNotice=-1;beginBattleRewards();
 if(practice){const initial=readState();flightHistory.add(initial,throttle);if(!practice.cup)rewind.capture(sim.memory,initial[32],practiceContext);}
 updateUI()}
function beginBattleRewards(){
 battleSession=null;$('gp-battle-xp').hidden=true;if($('battle-reward'))$('battle-reward').textContent='';
 if(!started||practice||missionRun||samSortie||!accounts||combat?.config.mode==='practice'||!combat?.config.enemies)return;
 const session={id:globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),owner:accounts.user?.id||'guest',attempt:null,done:false};battleSession=session;
 session.ready=session.owner==='guest'?Promise.resolve():accounts.startBattle(combat.config.mode==='tdm'?'team':combat.config.mode).then(a=>{session.attempt=a}).catch(()=>{toast('계정 연결 실패 · 이번 전투의 보상을 등록하지 못했습니다.')});
}
function settleBattleRewards(fleet,match){
 const session=battleSession;if(!session||session.done||!match.finished||missionRun||samSortie)return;session.done=true;
 const result={elapsed:Math.max(0,Math.round(match.elapsed)),score:Math.min(12000,Math.max(0,Math.floor(fleet.scoreboard?.rows.find(r=>r.id===1)?.points||0))),outcome:fleet.result};
 const preview=battleReward(result),show=text=>{if(battleSession===session)$('battle-reward').textContent=text};
 if(!preview.eligible){show('30초 이상 진행한 완료 전투부터 보상이 지급됩니다.');return}
 show('전투 보상을 정산하는 중…');
 const careerReward=league.credit(league.career.match(result.outcome));
 $('gp-battle-xp').textContent=careerReward;$('gp-battle-xp').hidden=!careerReward;
 session.ready.then(async()=>{
  if(session.owner==='guest'){const r=accounts.guestBattle(session.id,result);show(r?rewardText(r)+(r.platinum?' · 승리 보너스 포함':' · 플티는 60초·100점 이상 기여한 승리에 지급'):'출격 당시 게스트 상태에서 보상을 확인해주세요.');return}
  if(!session.attempt){show('계정 연결 실패로 보상을 등록하지 못했습니다.');return}
  const saved=await accounts.completeBattle(session.attempt,result);show(saved?rewardText(accounts.lastReward):'출격한 계정의 정산 대기 목록에 저장했습니다.');
 }).catch(()=>show('정산 대기 중 · 계정 기록 새로고침 / 재로그인 시 재전송합니다.'));
}
let practice,school,lite,practiceReturn,league;
// Checkpoints are limited to the current single-player exercise. A saved
// instant owns a copy of the exercise counters and the assist's trim target.
function practiceContext(){
 const current=practice;
 return {
  flight:current.checkpoint(),gearTarget,brakeTarget,throttle,fbw,tvc,controlMode,
  hold:{...pathHold},sweep:playerType===16?mig23Wing?.snapshot():null,
  direction:aimCursor.direction.toArray(),command:aimCursor.commandDirection.toArray(),
  steering:pilotAuthority.axesActive&&!pilotAuthority.pointerDuringAxes,
  wasHeading:pilotAxes.settings.handoff==='heading'
 };
}
function savePracticePoint(){
 if(!practice||!started)return;
 const state=readState();
 if(state[33]||practice.done){toast('진행 중인 연습에서 지점을 저장하세요.');return;}
 const mark=rewind.capture(sim.memory,state[32],()=>({...practiceContext(),history:flightHistory.snapshot()}),true);
 toast(mark?'연습 지점 저장 · '+formatTime(mark.time):'이 환경에서는 지점을 저장할 수 없어요.');
 updateTimeTools(state);
}
function updateTimeTools(s){
 if(!practice)return;
 const when=s[33]?flightHistory.last:s[32];
 const back=rewind.back(when);
 for(const el of document.querySelectorAll('[data-time-back]')){
  el.disabled=!back||when-back.time<.1;
  el.textContent=when<10&&(!back||back.time<.01)?'출발 지점':back&&when-back.time<9.99?'이전 지점':'10초 전';
 }
 $('practice-pin').disabled=rewind.disabled||practice.done||!!s[33];
 for(const el of document.querySelectorAll('[data-time-load]')){
  el.disabled=!rewind.mark;
  el.textContent=rewind.mark?'복원 '+formatTime(rewind.mark.time):'저장 지점 없음';
 }
 $('practice-time-note').textContent=rewind.disabled?'이 환경은 시간 복원을 지원하지 않습니다.':
  practice.invalid?'연습 중 · 이번 시도는 개인 기록에서 제외됩니다.':'되돌리면 이번 시도는 개인 기록에서 제외됩니다.';
}
function rewindTen(){
 if(!practice||!started)return;
 const s=readState();
 const t=s[33]?flightHistory.last:s[32],frame=rewind.back(t);
 if(!frame||t-frame.time<.1){toast('아직 돌아갈 지점이 없어요.');return;}
 restorePracticePoint(frame);
}
function restorePracticePoint(frame){
 if(!practice||!started)return;
 if(!frame){toast('아직 저장한 지점이 없어요.');return;}
 const stop=paused||!!viewData?.[33]||$('review-dialog').open;
 if($('review-dialog').open)$('review-dialog').close();
 key.clear();pc.clear();clearTouchControls({releasePointer:stop});
 const info=rewind.restore(sim.memory,frame);
 if(!info){toast('이 지점은 더 이상 사용할 수 없어요.');return;}
 const s=readState();
 practice.restore(info.flight);
 ({gearTarget,brakeTarget,throttle,fbw,tvc,controlMode}=info);
 pilotAuthority.reset(controlMode);pilotAxes.reset();maneuverStick.reset();
 Object.assign(pathHold,info.hold);
 if(info.sweep&&mig23Wing){
  mig23Wing.manual(info.sweep.target);
  if(info.sweep.automatic)mig23Wing.automatic();
 }
 aimCursor.reset(new T.Quaternion(...s.slice(6,10)));
 if(!info.steering||!info.wasHeading){
  aimCursor.direction.fromArray(info.direction);
  aimCursor.commandDirection.fromArray(info.command);
 }
 pitch=roll=yaw=acc=0;lastRestart=-Infinity;landedNotified=wasCrashed=false;fatalAt=-1;
 if(info.history)flightHistory.restore(info.history);
 else flightHistory.truncate(s[32]);
 if(!flightHistory.count||flightHistory.last<s[32]-.001)flightHistory.add(s,throttle);
 pathHistory.length=0;
 for(const p of flightHistory.track())pathHistory.push(new T.Vector3(p[0],p[1],p[2]));
 effects?.reset();damageEffects?.reset();cameraInitialized=false;aimRig.reset();flybyAge=100;
 $('crash').hidden=true;$('throttle').value=throttle*100;
 if(lite)updateInstrumentPose();else updateAircraft(0);
 world?.syncColliders(sim,pos,true);
 syncControlMode();syncSwitches();practiceTools(true);
 if(stop){setPaused(true);$('paused').querySelector('h2').textContent='지점 복원 · '+formatTime(frame.time);}
 else{updateUI();$('scene').focus({preventScroll:true});}
 toast(formatTime(frame.time)+' 지점으로 돌아왔어요.');
}
function installTimeTools(){
 for(const el of document.querySelectorAll('[data-time-back]'))el.onclick=rewindTen;
 for(const el of document.querySelectorAll('[data-time-load]'))el.onclick=()=>restorePracticePoint(rewind.mark);
 $('practice-pin').onclick=savePracticePoint;
}

function installSchool(){
 league=installLeague({storage:displayStorage(),currentType:()=>playerType,
  start:startPractice,leave:returnMenu,getRun:()=>practice,
  reset:()=>{resetFlight();setPaused(false);},focusKey:()=>keyLabel(pc.bindings.race_focus)||'집중'
 });
 const query=new URLSearchParams(location.search);
 school=installPractice({
  storage:displayStorage(),launch:startPractice,isLite:()=>!!lite,units:()=>display,
  defaults:()=>({type:playerType,map:mapId,weather,
   explicitType:query.has('aircraft')&&!practiceVisited?playerType:null,
   explicitMap:query.has('map')&&!practiceVisited?mapId:null})
 });
 $('practice-edit').onclick=$('crash-practice-edit').onclick=()=>{returnMenu();school.open();};
 $('practice-slow').onclick=()=>{
  if(!practice||practice.cup||!paused)return;
  practice.slow=!practice.slow;
  if(practice.slow)practice.invalid=true;
  $('practice-slow').textContent=practice.slow?'보통 속도로':'0.5배속 연습';
  practiceUI(practice,readState(),display,true);
  if(practice.slow&&practice.next)toast('배속을 바꾼 시도는 개인 기록에서 제외됩니다.');
 };
}
let practiceVisited=false;
function enableSchool(){
 school.enable();league.enable();
 if(new URLSearchParams(location.search).get('screen')==='league'){league.open();return;}
 if(new URLSearchParams(location.search).get('screen')==='practice'||(lite&&menuStage==='home'))school.open();
}
function practiceTools(active){
 document.body.classList.toggle('practice-active',active);
 const race=!!(active&&practice?.cup);
 document.body.classList.toggle('cup-active',race);
 $('gp-hud').hidden=$('gp-go').hidden=true;
 $('gp-lobby').hidden=$('gp-pause').hidden=!race;
 for(const id of ['practice-stats','practice-edit','practice-slow','crash-practice-edit','practice-time-tools','crash-time-tools'])$(id).hidden=!active||race;
 $('weather').disabled=active;
 $('practice-strip').hidden=true;
 $('paused').querySelector('h2').textContent='일시정지';
 $('paused').querySelector('p').textContent=active?aircraftDefinition(playerType).name+' · '+(race?'그랑프리':courses[practice.setup.course][0]):'준비되면 비행을 계속하세요.';
 $('exit-flight').querySelector('span').textContent=active?'시작 화면으로':'격납고로';
 $('menu-crash').textContent=active?'시작 화면으로':'격납고로';
}
async function startPractice(setup){
 if((!ready&&!lite)||started||preparingFlight||graphicsSettings?.running)return;
 practiceVisited=true;
 practiceReturn={map:mapId,weather,view,fbw,inspectDamage,noHud:document.body.classList.contains('no-hud')};
 try{
  if(theatreTour>=0)inspectTheatre(-1);
  performanceMeter.reset();
  if(!lite)chooseAircraft(setup.type);
  else{
   playerType=setup.type;sim.set_aircraft_type(playerType);
   $('player-aircraft').value=$('hangar-aircraft').value=String(playerType);
   tvc=[0,10,13].includes(playerType);
   mig23Wing=playerType===16?createMig23SweepController(sim):null;
  }
  practice=setup.course==='cup'?new CupRun(setup):new PracticeFlight(setup,displayStorage());
  preparingFlight=true;mapId=setup.map;weather=setup.weather;resize();$('weather').value=String(weather);
  if(lite){setTerrainMap(mapId);setAirbasesEnabled(mapId==='ocean');}
  else{
   world.setMap(mapId);setInspect(false);
   await combat.configure({mode:'practice',ai:false,allies:0,enemies:0});
  }
  updateMapLabels();buildMap();setInfoPanel(null,false);
  document.body.classList.remove('no-hud','match-active','strike-active','capture-active');
  $('match-hud').hidden=$('match-result').hidden=true;
  practiceTools(true);setView(lite?'pilot':'chase');preparingFlight=false;
  finishStartFlight();
 }catch(error){
  console.error(error);preparingFlight=false;
  if(practice)leavePractice();else practiceReturn=null;
  toast('비행 준비 실패 · '+error.message);
 }
}
function leavePractice(){
 rewind.reset();flightHistory.reset();
 const restore=practiceReturn;
 started=false;paused=false;acc=0;key.clear();pc.clear();clearTouchControls();audio.quiet();
 practice=null;practiceReturn=null;practiceTools(false);
 setInfoPanel(null,false);document.body.classList.remove('flying','pilot-view');
 document.body.classList.add('preflight');document.body.classList.toggle('no-hud',restore.noHud);
 $('paused').hidden=$('crash').hidden=true;
 $('pause').classList.remove('on');$('pause').setAttribute('aria-label','일시정지 메뉴');
 $('session-label').textContent='PREFLIGHT';$('clock').textContent='00:00';
 mapId=restore.map;weather=restore.weather;fbw=restore.fbw;$('weather').value=String(weather);
 setMenuStage('home');syncControlMode();
 if(lite){
  updateMapLabels();interfaceUI.refreshBrief();
  for(const id of ['scene','hud'])$(id).width=$(id).width;
 }else{
  world.setMap(mapId);combat.configure({mode:'battlefield',ai:false,allies:0,enemies:0});
  updateMapLabels();buildMap();setView(restore.view);setInspect(restore.inspectDamage);resetFlight();
 }
 $('practice-quick').focus({preventScroll:true});
}
function updateInstrumentPose(){
 const s=readState();pos.fromArray(s);quat.fromArray(s,6);
 forward.set(0,0,-1).applyQuaternion(quat);right.set(1,0,0).applyQuaternion(quat);up.set(0,1,0).applyQuaternion(quat);
 pilotRig.update(camera,pos,quat,playerType);camera.fov=pilotFov;camera.updateProjectionMatrix();
}
function tickPractice(dt,state){
 const wasDone=practice.done;
 practice.tick(state,dt);
 if(practice.cup){
  if(!wasDone&&practice.done){
   setPaused(true);clearTouchControls({releasePointer:true});
   $('paused').hidden=true;league.displayResult(practice);
  }
  return;
 }
 if(!practice.done&&!state[33]&&state[32]+1e-6>=rewind.next)rewind.capture(sim.memory,state[32],practiceContext);
 if(!wasDone&&practice.done){
  $('paused').querySelector('h2').textContent=practice.next?'연습 완료':({slalom:'코스 완주',landing:'착륙 성공',runway:'이륙 성공'})[practice.setup.course];
  $('paused').querySelector('p').textContent=practice.invalid&&practice.splits.length?'연습 완료 · 개인 기록 제외':practice.record?(practice.saved?'개인 최고 기록을 저장했어요.':'이번 세션의 최고 기록입니다.'):'계속 비행하거나 다시 도전하세요.';
  const award=league.credit(league.career.practice(practice));
  if(award)$('paused').querySelector('p').textContent+=' · '+award;
  setPaused(true);
 }
}
function enterLite(){
 document.body.classList.add('apex-lite');$('viewport').setAttribute('aria-label','경량 비행 계기 화면');
 $('load-status').textContent='경량 계기 비행 · 3D 모드는 WebGL 2가 필요합니다.';
 $('start').disabled=true;
 $('practice-quick').querySelector('small').textContent='INSTRUMENT VIEW';
 $('hangar-sortie').textContent='비행 연습 · 경량 모드';
 resize();enableSchool();
 requestAnimationFrame(frame);
}

function installAcademy(){
 accounts=createAccounts({storage:displayStorage()});
 accountUI=createAccountUI({document,accounts,onOpen:()=>{accountWasRunning=started&&!paused;if(accountWasRunning)setPaused(true)},onClose:()=>{if(accountWasRunning&&missionRun?.status!=='complete'&&missionRun?.status!=='failed')setPaused(false);accountWasRunning=false}});
 academy=createAcademy({document,storage:displayStorage(),accounts,isReady:()=>ready&&!preparingFlight&&!started,onLaunch:startMission,onSAMLaunch:startSAMSortie,onBack:()=>setMenuStage('play'),onAction:missionAction,onRetry:retryMission,onExit:returnMenu,onPause:()=>{if(started)setPaused(true)}});
 createWalletUI(document,accounts);
 $('pilot-account').onclick=()=>accountUI.open();for(const b of document.querySelectorAll('[data-open-missions]'))b.onclick=()=>{if(!started&&!preparingFlight&&!graphicsSettings?.running)setMenuStage('missions')};accounts.refresh().catch(()=>{});
}
async function startSAMSortie(spawn=0){
 if(!ready||started||preparingFlight)return;const restore={type:playerType,map:mapId,weather};samRestore=restore;samSpawn=Math.max(0,Math.min(2,Number(spawn)||0));samSortie=true;mapId='maverick';weather=0;$('weather').value='0';
 try{world.setMap(mapId);updateMapLabels();buildMap();chooseAircraft(aircraftDefinition(playerType).superHornet?playerType:samSpawn===2?4:3);preparingFlight=true;await combat.configure({mode:'practice',allies:0,enemies:0,ai:false,skill:0});preparingFlight=false;finishStartFlight();toast('대거 방공망 비행 · RF 경보에 대응해 채프·혼합 기만체를 쓰고 능선 아래로 회피하세요.');}
 catch(e){preparingFlight=false;samSortie=false;samRestore=null;mapId=restore.map;weather=restore.weather;$('weather').value=String(weather);world.setMap(mapId);chooseAircraft(restore.type);combat.configure({mode:'battlefield',allies:0,enemies:0,ai:false});updateMapLabels();buildMap();resetFlight();throw e;}
}
async function startMission(id){
 if(!ready||started||preparingFlight)return;const def=missionDefinition(id);if(!def)return;
 missionRestore={type:playerType,map:mapId,weather};mapId=id===DAGGER_ID?'maverick':'ocean';weather=0;$('weather').value='0';world.setMap(mapId);updateMapLabels();buildMap();chooseAircraft(def.aircraftId);preparingFlight=true;
 try{await combat.configure({mode:'practice',allies:id===DAGGER_ID?3:0,enemies:id===DAGGER_ID?2:id==='combat-basics'?1:0,ai:false,skill:0,enemyType:id===DAGGER_ID?10:2,allyType:id===DAGGER_ID?11:0});missionOwner=accounts.user?.id||'guest';missionAttempt=null;if(accounts.user)try{missionAttempt=await accounts.startMission(id)}catch{toast('이번 기록은 이 기기에 저장됩니다. 계정 서버 연결을 확인해주세요.')}
  missionRun=createMissionRun(id);if(id===DAGGER_ID)daggerDirector=createDaggerDirector({sim,combat,world,run:missionRun});missionEnding=false;document.body.classList.add('mission-active');preparingFlight=false;finishStartFlight();academy.renderRun(missionRun,{},pc?.bindings);$('session-label').textContent=def.tag;
 }catch(error){preparingFlight=false;missionRun=null;const restore=missionRestore;missionRestore=null;if(restore){mapId=restore.map;weather=restore.weather;world.setMap(mapId);chooseAircraft(restore.type);updateMapLabels();resetFlight()}throw error}
}
function prepareMissionPhase(){
 flightHistory.reset();
 if(!missionRun)return;if(missionRun.definition.id===DAGGER_ID){prepareDaggerChapter(missionRun.chapter);return}const combatMission=missionRun.definition.id==='combat-basics',phase=missionRun.phase.id;sim.set_map(mapCode('ocean'));
 if(combatMission){sim.reset(0);sim.set_loadout(8)}else{sim.reset_sortie_spawn(0,0,0);sim.set_loadout(3)}combat.reset();
 if(combatMission){
  if(['designate','bomb'].includes(phase)){
   sim.set_strike_loadout(1);const targets=combat.strikeTargets,k=8+4*12,point=[targets[k+2],targets[k+3],targets[k+4]];missionRun.target=point;
   sim.debug_set_state(point[0],point[1]+1800,point[2]-8500,0,0,175,0,Math.cos(.025),-Math.sin(.025),0);combat.roster.find(a=>a.id===101).active=false;
  }else{
   const distance=phase==='gun'?650:phase==='ir'?1700:6500,enemy=combat.enemy;
   sim.debug_set_state(-6000,2400,23000,0,0,-195,Math.sin(.025),0,0,Math.cos(.025));enemy.reset(0);enemy.set_map(mapCode('ocean'));enemy.debug_set_state(-6000,2400,23000-distance,0,0,-175,Math.sin(.025),0,0,Math.cos(.025));
   enemy.set_patrol(0);enemy.set_combat_ai(0,0,1);enemy.set_radar_power(0);enemy.set_missile_enabled(0);enemy.set_amraam_enabled(0);enemy.set_trigger(0);enemy.set_weather(0,0);enemy.set_controls(0,0,0,.53,0,0,0,1);sim.set_strike_loadout(0);missionRun.target=null;
  }
  sim.set_controls(0,0,0,.68,0,0,0,1);
 }else sim.set_radar_power(0);
 weaponMode='gun';sim.set_invincible(0);sim.set_weather(0,0);readState();gearTarget=viewData[21];throttle=combatMission?.68:0;brakeTarget=pitch=roll=yaw=0;fbw=true;tvc=false;sim.set_tvc(0);sim.set_trigger(0);sim.set_bombs_enabled(0);sim.set_missile_enabled(0);sim.set_amraam_enabled(0);sim.set_radar_power(0);
 clearTouchControls();pc?.clear();key.clear();resetPilotAuthority();acc=0;landedNotified=wasCrashed=false;fatalAt=-1;pathHistory.length=0;effects?.reset();damageEffects?.reset();$('crash').hidden=true;aimCursor.reset(new T.Quaternion(...viewData.slice(6,10)));aimRig.reset();sim.set_aim_direction(...aimCursor.direction,controlMode==='aim'?1:0);syncControlMode();syncSwitches();$('throttle').value=throttle*100;cameraInitialized=false;updateAircraft(0);world.syncColliders(sim,pos,true);combat.bridge.reset();missionWorld?.update(missionRun);academy?.renderRun(missionRun,{},pc?.bindings);updateUI();
}
function setMissionAircraft(type){
 if(playerModelType===type){playerType=type;sim.set_aircraft_type(type);mig23Wing=type===16?createMig23SweepController(sim):null;return}
 effects?.dispose?.();damageEffects?.reset();for(const node of playerFXNodes)disposeObject(node);disposeObject(aircraft.group);
 playerType=type;sim.set_aircraft_type(type);mig23Wing=type===16?createMig23SweepController(sim):null;aircraft=createAircraft(type);playerModelType=type;scene.add(aircraft.group);createPlayerEffects();
}
function armDaggerInput(){const w=aircraftConfiguration(sim);daggerDirector?.armInput({throttle,gear:gearTarget,brake:brakeTarget,aim:aimCursor.direction,wingCommand:w[3],wingAutomatic:w[2]})}
function prepareDaggerChapter(chapter){
 setMissionAircraft(chapter===0?11:4);sim.reset_dagger_chapter(chapter);combat.reset();daggerDirector.prepare(chapter);daggerReportStage=-1;
 weaponMode='gun';sim.set_weather(0,0);sim.set_invincible(0);sim.set_trigger(0);sim.set_bombs_enabled(0);sim.set_missile_enabled(0);sim.set_amraam_enabled(0);sim.set_radar_power(0);sim.set_tvc(0);
 readState();gearTarget=viewData[21];throttle=viewData[42];brakeTarget=pitch=roll=yaw=0;fbw=true;tvc=false;priorFire=false;
 clearTouchControls();pc?.clear();key.clear();resetPilotAuthority();acc=0;landedNotified=wasCrashed=false;fatalAt=-1;pathHistory.length=0;effects?.reset();damageEffects?.reset();$('crash').hidden=true;
 aimCursor.reset(new T.Quaternion(...viewData.slice(6,10)));aimRig.reset();sim.set_aim_direction(...aimCursor.direction,controlMode==='aim'?1:0);syncControlMode();syncSwitches();$('throttle').value=throttle*100;cameraInitialized=false;updateAircraft(0);world.syncColliders(sim,pos,true);missionWorld.update(missionRun);armDaggerInput();academy.renderRun(missionRun,daggerDirector.evidence(),pc?.bindings);updateUI();
}
async function transitionDaggerChapter(chapter){
 const run=missionRun,token=++daggerTransition;daggerLoading=true;paused=true;acc=0;clearTouchControls();pc?.clear();audio.quiet();$('paused').hidden=true;
 const current=()=>token===daggerTransition&&missionRun===run&&started;
 academy.transition(true,chapter===1?'F-14 · 비행장 출격 준비':'F-14 · 미확인 기체 조우');
 try{
  await new Promise(r=>setTimeout(r,450));if(!current())return;
  academy.transition(true,'기체·편대·비행 상태를 불러오는 중…');
  await new Promise(r=>setTimeout(r,0));if(!current())return;
  prepareDaggerChapter(chapter);if(!run.loadChapter(chapter))throw new Error('미션 장면 순서가 일치하지 않습니다.');missionWorld.update(run);academy.renderRun(run,daggerDirector.evidence(),pc?.bindings);updateUI();
  await new Promise(r=>setTimeout(r,450));if(!current())return;
  academy.transition(false);await new Promise(r=>setTimeout(r,450));if(!current())return;
  clearTouchControls();pc?.clear();key.clear();priorFire=false;armDaggerInput();daggerLoading=false;paused=false;acc=0;audio.resume();$('scene').focus();toast(run.phase.title);
 }catch(error){if(!current())return;academy.transition(false);daggerLoading=false;run.fail('다음 장면을 불러오지 못했습니다: '+error.message);missionEnding=true;academy.showResult(run,{owner:missionOwner})}
}
function steerTutorialTarget(){
 if(!missionRun||missionRun.definition.id!=='combat-basics'||['designate','bomb'].includes(missionRun.phase.id))return;
 const enemy=combat.enemy,a=new Float64Array(enemy.memory.buffer,enemy.get_state(),104);enemy.set_controls(clamp((2400-a[1])*.003-a[4]*.018,-.16,.16),clamp(-a[29]*1.5,-.2,.2),0,clamp(.53+(175-a[13])*.006,.22,.85),0,0,0,1);enemy.set_trigger(0);
}
function missionAction(action){
 if(!missionRun||paused||daggerLoading)return;if(action==='wing_20'||action.startsWith('wing_value:')){sim.set_wing_sweep(action==='wing_20'?20:Number(action.split(':')[1]));syncSwitches();return}if(action==='countermeasures'){sensorPanel.dispense(missionRun.chapter===0?2:3);return}const weapons={gun:'gun',ir:'missile',rf:'amraam',bomb:'bomb'};if(weapons[action]){setWeapon(weapons[action]);return}
 if(action==='radar_power'){if(!combat.playerRadar[0])sensorPanel.power();return}if(action==='target_next'){cycleTarget();return}if(action==='radar_lock'){sensorPanel.lock();return}if(action==='bomb_designate'){$('bomb-designate').click();return}if(action==='bomb_laser'){if(!combat.playerBomb[23])$('bomb-laser').click();return}
 if(action==='throttle_up'){throttle=1;$('throttle').value=100;toast('추력 100% · 조준점을 부드럽게 위로 옮기세요');return}if(action==='idle'){throttle=0;$('throttle').value=0;return}if(action==='wheel'){toast('브레이크 키를 누르고 유지하거나 화면의 BRAKE를 눌러주세요');return}
 if(action==='afterburner'){throttle=1.2;$('throttle').value=120;toast('애프터버너 · 300 km/h부터 기수를 부드럽게 들어 올리세요');return}
 if(action==='gear_up'||action==='gear_down'){gearTarget=action==='gear_down'?1:0;syncSwitches();toast(gearTarget?'착륙장치 전개':'착륙장치 수납');return}
 if(action==='fire'){if(weaponMode!=='gun')missileFire();else toast('SPACE / 클릭 / FIRE를 눌러 기관포를 사격하세요');return}toast(action.startsWith('roll')?'조준점을 옆으로 옮기거나 롤 키로 선회하세요':'마우스 / 터치 조준점을 위로, 또는 기수 올리기 키를 사용하세요');
}
function updateMission(dt){
 const run=missionRun;if(!run||run.status!=='active')return;const a=readState(),loadout=new Float64Array(sim.memory.buffer,sim.get_loadout_state(),16),bombs=new Float64Array(sim.memory.buffer,sim.get_bomb_detonations(),770);
 for(let i=0;i<bombs[0];i++){const k=2+i*8;run.detonation({point:Array.from(bombs.slice(k,k+3)),weapon:bombs[k+4]})}const previous=run.phase.id;
 run.tick({position:Array.from(a.slice(0,3)),speed:a[13],agl:a[31],ground:!!a[34],crashed:!!a[33],verticalSpeed:a[4],designated:!!loadout[10],designatedId:200+loadout[11],laser:!!loadout[9],...(daggerDirector?.evidence()||{})},dt);
 if(previous==='escort'&&run.phase.id==='dogfight')daggerDirector?.engage();
 if(run.definition.id===DAGGER_ID&&run.chapter===0&&run.interceptStarted){const stage=run.interceptArrived?4:run.interceptProgress>.8?3:run.interceptProgress>.5?2:run.interceptProgress>.25?1:0;if(stage>daggerReportStage){daggerReportStage=stage;toast(stage===0?'협곡 진입 · 적 요격편대가 접근 중입니다. 신속하게 타격 후 이탈하세요.':stage===4?'요격편대 작전 공역 진입 · 적기와 SAM을 피해 탈출하세요.':'적 요격편대 접근 · 작전지까지 약 '+Math.max(1,Math.round((run.interceptRemaining||0)/1000))+' km');}}
 if(run.pendingChapter!==null&&run.pendingChapter!==undefined&&!daggerLoading)transitionDaggerChapter(run.pendingChapter);
 if(run.status!=='active'&&!missionEnding){missionEnding=true;paused=true;acc=0;clearTouchControls();pc?.clear();audio.quiet();$('paused').hidden=$('crash').hidden=true;academy.showResult(run,{saving:run.status==='complete'&&!!missionAttempt,owner:missionOwner});
  if(run.status==='complete')toast(league.credit(league.career.mission()));
  if(run.status==='complete'&&missionOwner==='guest'){try{const reward=accounts.guestMission(run.id,run.result());academy.setReward(reward);if(!reward)academy.saveState('출격 당시 게스트 상태에서 보상을 확인해주세요.')}catch(e){academy.saveState(e.message)}}
  if(run.status==='complete'&&missionOwner!=='guest'&&!missionAttempt)academy.saveState('미션 시작 시 계정 연결 실패로 보상을 등록하지 못했습니다.');
  if(run.status==='complete'&&missionAttempt){const attempt=missionAttempt;accounts.completeMission(attempt,run.result()).then(saved=>{if(missionRun===run){academy.saveState(saved?'계정에 기록과 보상을 저장했습니다.':'출격한 계정의 정산 대기 목록에 저장했습니다.');if(saved)academy.setReward(accounts.lastReward)}}).catch(()=>{if(missionRun===run)academy.saveState('이 기기에 저장했습니다. 계정 창의 기록 새로고침 또는 다음 로그인 시 다시 동기화합니다.')})}
 }
 if(previous!==run.phase.id&&run.status==='active'){toast(run.phase.title);if(run.definition.id==='combat-basics'&&!(previous==='designate'&&run.phase.id==='bomb'))prepareMissionPhase()}missionWorld?.update(run);
}
function updateMissionNavigation(){
 const run=missionRun;if(!run||!academy)return;let point,name;
 if(run.definition.id===DAGGER_ID){const nav=run.navigation;academy.renderRun(run,{...daggerDirector?.evidence(),status:run.phase.id==='dogfight'?run.kills+' / 2 격추':run.phase.id==='ingress'?'저공 게이트 '+(run.checkpoint+1)+' / '+(run.navigation?'경로 유지':'완료'):run.phase.id==='escape'?'SAM 경보 확인 · 탈출 경로 유지':undefined},pc?.bindings);if(!nav)return;point=nav.point;name=nav.name;}else if(run.definition.id==='flight-basics'){if(run.phase.id==='takeoff'){point=FLIGHT_CHECKPOINTS[0].point;name='이륙 방향'}else if(run.phase.id==='route'){point=FLIGHT_CHECKPOINTS[run.checkpoint].point;name='게이트 '+(run.checkpoint+1)+' / 5'}else{point=[-6000,35,27400];name='아군 활주로'}}else if(run.target){point=run.target;name='훈련 지상 목표'}else{point=Array.from(combat.enemyState.slice(0,3));name='무인 표적기'}
 const p=new T.Vector3(...point),local=p.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert()),screen=p.clone().project(camera);
 if(run.definition.id!==DAGGER_ID)academy.renderRun(run,{status:run.phase.id==='bomb'?(combat.bombGuidance[2]?'투하 가능 · 레이저 유지':'투하 지점으로 접근 중'):run.phase.id==='ir'?(combat.playerMissile[2]===4?'LOCK · 발사 가능':'열원 탐색 / 락온 대기'):run.phase.id==='rf'?(combat.playerAmraam[2]===4?'READY · 발사 가능':'레이더 표적 탐지 / 추적 대기'):undefined},pc?.bindings);academy.navigation({x:(screen.x*.5+.5)*100,y:(-.5*screen.y+.5)*100,behind:local.z>=0,distance:p.distanceTo(pos),altitude:point[1],name});
}
function retryMission(){
 if(!missionRun)return;const old=missionRun,wasComplete=old.status==='complete';if(old.definition.id==='flight-basics'||old.definition.id===DAGGER_ID||wasComplete){missionRun=createMissionRun(old.definition.id);missionRun.retries=wasComplete?0:old.retries+1;if(!wasComplete)missionRun.elapsed=old.elapsed;if(wasComplete)missionOwner=accounts.user?.id||'guest'}else old.retry();if(old.definition.id===DAGGER_ID){daggerTransition++;daggerLoading=false;academy.transition(false);daggerDirector?.dispose();daggerDirector=createDaggerDirector({sim,combat,world,run:missionRun})}missionEnding=false;academy.closeResult();paused=false;$('paused').hidden=$('crash').hidden=true;prepareMissionPhase();audio.resume();$('scene').focus();
 if(wasComplete&&accounts.user){missionAttempt=null;const next=missionRun;accounts.startMission(next.definition.id).then(attempt=>{if(missionRun===next)missionAttempt=attempt}).catch(()=>{})}
}

function restorePlayerAfterRespawn(){flightHistory.reset();if(playerType===16){mig23Wing??=createMig23SweepController(sim);mig23Wing.reset();}readState();sim.set_bombs_enabled(weaponMode==='bomb'?1:0);gearTarget=viewData[21];brakeTarget=0;throttle=viewData[42];pitch=roll=yaw=0;key.clear();pc?.clear();clearTouchControls({releasePointer:false});resetPilotAuthority();sim.set_missile_enabled(weaponMode==='missile'?1:0);sim.set_amraam_enabled(weaponMode==='amraam'?1:0);sim.set_tvc(tvc?1:0);applyWeather();aimCursor.reset(new T.Quaternion(...viewData.slice(6,10)));sim.set_aim_direction(...aimCursor.direction,controlMode==='aim'?1:0);aimRig.reset();cameraInitialized=false;fatalAt=-1;wasCrashed=landedNotified=false;pathHistory.length=0;effects?.reset();damageEffects?.reset();$('crash').hidden=true;syncSwitches();audio.resume();toast('후방 재출격 · 기체/탄약 보충 · 3초 보호');}
let preparingFlight=false,prepareSerial=0,lastBattleResult='';
function updateBattleDescription(){$('battle-description').textContent='승점 2,400점 선취 · 중앙 거점 +5점/초 · 적기 격추 +30점 · 적 최종 비행장 파괴 +2,400점 · 재출격 5초';}
function fleetOptions(){return{mode:'battlefield',allies:+$('ally-count').value,enemies:+$('enemy-count').value,skill:+$('ai-skill').value,ai:$('combat-ai').checked,playerType,allyType:$('ally-aircraft').value,enemyType:$('enemy-aircraft').value};}
function startFlight(){if(!ready||started||preparingFlight)return;const options=fleetOptions();try{displayStorage()?.setItem('raptor.fleet.v1',JSON.stringify(options));}catch{}const pending=combat.configure(options);if(pending){preparingFlight=true;const serial=++prepareSerial;$('launch').disabled=true;for(const id of ['ally-count','enemy-count','ai-skill','combat-ai','battle-mode'])$(id).disabled=true;$('launch').querySelector('span').textContent='편대 기체 준비 중…';pending.then(()=>{preparingFlight=false;$('launch').disabled=false;for(const id of ['ally-count','enemy-count','ai-skill','combat-ai','battle-mode'])$(id).disabled=false;$('launch').querySelector('span').textContent='출격';if(serial===prepareSerial&&menuStage==='spawns')finishStartFlight();}).catch(error=>{preparingFlight=false;$('launch').disabled=false;for(const id of ['ally-count','enemy-count','ai-skill','combat-ai','battle-mode'])$(id).disabled=false;$('launch').querySelector('span').textContent='다시 출격';toast('편대 준비 실패: '+error.message);});return;}finishStartFlight();}
function finishStartFlight(){if((!ready&&!lite)||started)return;if(theatreTour>=0)inspectTheatre(-1);started=true;lastBattleResult='';if(controlMode==='aim'){fbw=true;if(view!=='chase'&&view!=='pilot')setView('chase');}document.body.classList.toggle('pilot-view',view==='pilot');paused=false;document.body.classList.remove('preflight');document.body.classList.add('flying');$('paused').hidden=true;if(missionRun)prepareMissionPhase();else resetFlight();if(combat?.config.mode==='strike'&&nativePreset(sim).bombs)setWeapon('bomb');audio.ensure();audio.resume();$('scene').focus();$('session-label').textContent=flightName();
 if(practice){
  if(practice.cup)return;
  toast(practice.plan.ground?'추력을 높여 출발하세요.':practice.plan.approach?'착륙장치 전개 · 활주로 중심선을 따라 접근하세요.':practice.next?'하늘색 링을 통과하세요. 노란색은 다음 링입니다.':controlMode==='aim'?(useDrag()?'화면을 드래그해 조종하세요.':'마우스 클릭 또는 화면 드래그로 조종하세요.'):'스틱이나 키보드로 기체를 조종하세요.');
  return;
 }
 toast(mapId==='ocean'&&scenario===0?'브레이크를 풀고 추력을 높여 활주로에서 가속한 뒤 조준점을 서서히 올려 이륙하세요':controlMode==='aim'?(scenario===0?'추력을 올려 가속한 뒤 조준점을 위로 옮겨 이륙하세요':'마우스 이동 / 화면 드래그로 방향 조준 · 키보드 추가 조종'):scenario===0?`W 또는 슬라이더로 추력 증가 · ${formatNumber(speedValue(175/KT,display.speedUnit))}–${speedText(185/KT)}에서 기수 들기`:'SPACE / 왼쪽 클릭으로 기관포 · 오른쪽 드래그로 시점 조작')}
function returnMenu(){
 setPrecision(false);
 const scaled=performanceMeter.scale!==1;
 performanceMeter.reset();flightHistory.reset();
 if(scaled)resize();
 if(practice){leavePractice();return;}daggerTransition++;daggerLoading=false;academy?.transition(false);daggerDirector?.dispose();daggerDirector=null;const wasSAM=samSortie,wasMission=!!missionRun,restore=samSortie?samRestore:missionRestore;samSortie=false;samRestore=null;sim?.sam_clear_sites();missionRun=null;missionRestore=null;missionAttempt=null;missionEnding=false;missionWorld?.update(null);academy?.renderRun(null);academy?.closeResult();document.body.classList.remove('mission-active');prepareSerial++;started=false;paused=false;key.clear();pc?.clear();clearTouchControls();setMenuStage('home');acc=0;setInfoPanel(null,false);document.body.classList.add('preflight');document.body.classList.remove('flying','pilot-view');$('paused').hidden=$('crash').hidden=true;resetFlight();if((wasMission||wasSAM)&&restore){mapId=restore.map;weather=restore.weather;$('weather').value=String(weather);world.setMap(mapId);combat.configure({mode:'battlefield',allies:0,enemies:0,ai:false});chooseAircraft(restore.type);updateMapLabels();buildMap();resetFlight();setMenuStage('missions');}$('session-label').textContent='PREFLIGHT';audio.quiet()}
function setPaused(value){if(!started||daggerLoading||missionEnding||$('gp-result').open)return;
 if(value&&sim&&!flightHistory.count)flightHistory.add(readState(),throttle);lastRestart=-Infinity;paused=value;acc=0;key.clear();pc?.clear();pitch=roll=yaw=0;clearTouchControls();$('paused').hidden=!paused;$('pause').setAttribute('aria-label',paused?'비행 계속':'일시정지 메뉴');$('pause').classList.toggle('on',paused);interfaceUI?.closeCamera();$('session-label').textContent=paused?'PAUSED':viewData?.[33]?'WRECKAGE':flightName();if(paused)audio.quiet();else{audio.resume();$('scene').focus();if(!useDrag()&&lastPointer==='mouse')mouseCapture?.request()}updateUI()}
function setView(name){if(lite&&name!=='pilot')return;lookBack=null;aimTouch=drag=null;view=name;interfaceUI?.camera(name);if(name==='pilot'&&inspectDamage)setInspect(false);document.body.classList.toggle('pilot-view',started&&name==='pilot');document.querySelectorAll('[data-view]').forEach(b=>{const active=b.dataset.view===name;b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active))});if(view==='orbit'){orbitAz=.6;orbitEl=.22}flybyAge=100;cameraInitialized=false}
function openDialog(id){if($(id).open)return;if(id==='settings-dialog')graphicsSettings?.refresh();dialogWasRunning=started&&!paused;if(dialogWasRunning)setPaused(true);$(id).showModal()}
function closeDialog(id){$(id).close()}
function openAircraftTree(event){if(started||preparingFlight||graphicsSettings?.running)return;treeReturn=menuStage==='tree'?'home':menuStage;treeOpener=event?.currentTarget;setMenuStage('tree');}
function installUI(){
 installAcademy();
 aircraftTree=createAircraftTree({document,onInspect:openAircraftInspector,storage:displayStorage(),getSelectedType:()=>playerType,onChoose:chooseAircraft,canChoose:()=>!started&&!preparingFlight&&!graphicsSettings?.running,isReady:()=>ready,onClose:()=>{setMenuStage(treeReturn);treeOpener?.focus({preventScroll:true});},onHangar:()=>{if(ready)setMenuStage('hangar');},onPrepare:()=>{if(ready)setMenuStage('spawns');}});
 document.querySelectorAll('[data-open-aircraft-tree]').forEach(b=>b.onclick=openAircraftTree);
 aircraftInspector=createAircraftInspector({document,getType:()=>playerType,getSnapshot:()=>({fuel:readState()[19],tas:0,g:1,engine:.7,missiles:Array.from(combat?.playerMissile||[]),amraam:Array.from(combat?.playerAmraam||[]),bombs:Array.from(combat?.playerBomb||[])}),onOpen:()=>{if(started&&!paused)setPaused(true);clearTouchControls();audio.quiet();}});
 $('hangar-inspect').onclick=()=>openAircraftInspector();$('pause-inspect').onclick=()=>openAircraftInspector();
 hangar=createHangar({document,getSim:()=>sim,onClose:()=>setMenuStage('home'),onChoose:chooseAircraft,canChoose:()=>ready&&!started&&!preparingFlight});loadoutPicker=createLoadoutPicker({document,getType:()=>playerType,getPreset:()=>selectedPreset(playerType,displayStorage()),onChoose:chooseLoadout,canChoose:()=>ready&&!started&&!preparingFlight});$('theatre-preview').onclick=()=>inspectTheatre(0);$('theatre-tour-close').onclick=()=>inspectTheatre(-1);$('theatre-tour-prev').onclick=()=>inspectTheatre(theatreTour-1<0?theatreStops.length-1:theatreTour-1);$('theatre-tour-next').onclick=()=>inspectTheatre(theatreTour+1);document.addEventListener('keydown',e=>{if(theatreTour>=0&&e.code==='Escape'){inspectTheatre(-1);e.preventDefault();}});$('hangar-open').onclick=()=>{if(ready&&!started)setMenuStage('hangar');};$('hangar-back').onclick=()=>setMenuStage('home');$('hangar-sortie-start').onclick=()=>setMenuStage('spawns');
 try{const saved=JSON.parse(displayStorage()?.getItem('raptor.fleet.v1')||'null');if(saved){$('battle-mode').value='battlefield';$('ally-count').value=Math.max(0,Math.min(5,saved.allies|0));$('enemy-count').value=Math.max(0,Math.min(5,saved.enemies|0));$('ai-skill').value=Math.max(0,Math.min(2,saved.skill|0));$('combat-ai').checked=saved.ai!==false;playerType=aircraftDefinition(saved.playerType).id;$('player-aircraft').value=String(playerType);$('hangar-aircraft').value=String(playerType);for(const side of ['ally','enemy'])$(side+'-aircraft').value=saved[side+'Type']==='mixed'?'mixed':String(aircraftDefinition(saved[side+'Type']).id);}}catch{}
 const requestedAircraft=new URLSearchParams(location.search).get('aircraft');if(requestedAircraft!==null){playerType=aircraftDefinition(requestedAircraft).id;$('player-aircraft').value=$('hangar-aircraft').value=String(playerType);}
 $('player-aircraft').onchange=e=>chooseAircraft(+e.target.value);$('hangar-aircraft').onchange=e=>chooseAircraft(+e.target.value);for(const side of ['ally','enemy'])$(side+'-aircraft').onchange=()=>{try{displayStorage()?.setItem('raptor.fleet.v1',JSON.stringify(fleetOptions()));}catch{}};
 orbitDistance=aircraftDefinition(playerType).bomber?(playerType===8?88:72):28;syncControlMode();$('control-mode').onchange=e=>setControlMode(e.target.value);
 for(const [id,key,scale] of [['stick-deadzone','deadZone',100],['stick-curve','nonlinearity',10],['stick-response','response',100]]){
  const input=$(id),output=$(id+'-out');input.value=pilotAxes.settings[key]*scale;
  const show=()=>output.value=key==='nonlinearity'?(+input.value/10).toFixed(1):input.value+'%';show();
  input.oninput=()=>{pilotAxes.configure({...pilotAxes.settings,[key]:+input.value/scale});show();try{displayStorage()?.setItem('raptor.axes.v1',JSON.stringify(pilotAxes.settings))}catch{}};
 }
 $('aim-handoff').value=pilotAxes.settings.handoff;
 $('aim-handoff').onchange=e=>{pilotAxes.configure({...pilotAxes.settings,handoff:e.target.value});try{displayStorage()?.setItem('raptor.axes.v1',JSON.stringify(pilotAxes.settings))}catch{}};
 try{const requested=new URLSearchParams(location.search).get('map'),saved=displayStorage()?.getItem('raptor.map.v1');if(['ocean','stalingrad'].includes(requested??saved))mapId=requested??saved;}catch{}
 updateMapLabels();document.querySelectorAll('[data-open-maps]').forEach(b=>b.onclick=()=>{if(ready&&!started&&!preparingFlight)setMenuStage('maps')});document.querySelectorAll('[data-map]').forEach(b=>b.onclick=()=>selectMap(b.dataset.map));
 for(const [name,id] of Object.entries(displayFields))$(id).onchange=e=>{display={...display,[name]:e.target.value};saveDisplay(displayStorage(),display);updateDisplayLabels();updateUI()};
 $('weapon-select').onclick=weaponCycle;$('bomb-salvo').onchange=e=>{bombSalvo=+e.target.value;};
 $('battle-mode').onchange=()=>{updateBattleDescription();loadoutPicker?.refresh();if(menuStage==='spawns')drawSpawnMap();};updateBattleDescription();
 $('radar-toggle').onclick=()=>toggleInfoPanel('radar-panel');$('radar-close').onclick=()=>setInfoPanel(null,false);$('target-next').onclick=cycleTarget;
 $('scene').tabIndex=0;$('start').onclick=()=>{if(ready&&!started&&!preparingFlight)setMenuStage('play')};$('play-back').onclick=()=>{setMenuStage('home');$('start').focus({preventScroll:true})};$('play-battle').onclick=()=>{if(ready&&!started&&!preparingFlight){setMenuStage('spawns');$('spawns-back').focus({preventScroll:true})}};$('maps-back').onclick=()=>setMenuStage('home');$('spawns-back').onclick=()=>setMenuStage('play');$('launch').onclick=startFlight;
 document.querySelectorAll('[data-spawn]').forEach(b=>b.onclick=()=>selectSpawn(+b.dataset.spawn));setMenuStage('home');
 $('brand').onclick=e=>{e.preventDefault();if(ready){if(started)setPaused(true);else setMenuStage('home');}};$('exit-flight').onclick=returnMenu;$('menu-crash').onclick=$('menu-match').onclick=returnMenu;$('restart-match').onclick=()=>{resetFlight();setPaused(false);audio.resume()};
 for(const id of ['restart-crash','restart-pause'])$(id).onclick=()=>{resetFlight();setPaused(false);audio.resume()};$('resume').onclick=()=>setPaused(false);$('pause').onclick=()=>setPaused(!paused);
 $('bomb-designate').onclick=()=>{if(!started||paused||combat?.finished||viewData?.[33])return;const c=sim.designate_bomb_target();toast(c===1?(weaponFor(nativePreset(sim))?.guidance===1?'레이저 표적 지정 · LASER를 켜고 조사 유지':'표적 좌표 저장 · 투하 후 레이더와 독립'):'먼저 탐지한 지상/해상 표적을 선택하세요');updateUI();};$('bomb-laser').onclick=()=>{if(!started||paused||combat?.finished||viewData?.[33])return;const on=sim.set_laser(combat.playerBomb[23]?0:1);toast(on?'LASER ON · 목표 시선 유지':'LASER OFF');updateUI();};$('wing-sweep').onclick=()=>{if(!sim)return;if(playerType===16){mig23Wing??=createMig23SweepController(sim);const label=mig23Wing.cycle();syncSwitches();toast('MiG-23 가변익 '+label);return;}if(playerType!==4)return;const c=aircraftConfiguration(sim),next=c[2]?20:c[3]<32?45:c[3]<56?68:-1;sim.set_wing_sweep(next);syncSwitches();toast(next<0?'가변익 AUTO':'가변익 '+next+'°'+(daggerDirector?' · 수동 날개 각도':' · 착륙장치 전개 시 20° 고정'));};
 $('gear').onclick=()=>{if(aircraftDefinition(playerType).fixedGear){toast('P-26A는 고정식 착륙장치를 사용합니다');return;}gearTarget=1-gearTarget;syncSwitches();toast(gearTarget?'착륙장치 전개':'착륙장치 수납')};$('brake').onclick=()=>{brakeTarget=1-brakeTarget;syncSwitches()};$('tvc').onclick=()=>{if(playerType!==0&&playerType!==10&&playerType!==13){toast('이 기체에는 추력 편향 장치가 없습니다');return;}tvc=!tvc;sim.set_tvc(tvc?1:0);syncSwitches()};$('fbw').onclick=()=>{fbw=!fbw;syncSwitches();if(fbw&&sim)aimCursor.reset(new T.Quaternion(...readState().slice(6,10)));syncControlMode();toast(fbw?'FBW 보조 켜짐 · 하중·받음각 제한':'DIRECT · 방향 추종 해제 · 직접 조종')};
 $('flight-controls-toggle').onclick=()=>toggleInfoPanel('flight-controls-panel');$('flight-controls-close').onclick=()=>setInfoPanel(null,false);
 document.querySelectorAll('[data-flight-action]').forEach(b=>b.onclick=()=>$(b.dataset.flightAction).click());
 $('flight-data').onclick=()=>setInfoPanel('telemetry');$('flight-damage').onclick=()=>setInfoPanel('damage-panel');
 $('throttle').oninput=e=>{throttle=+e.target.value/100};$('sensitivity').oninput=e=>{sensitivity=+e.target.value/100;$('sensitivity-out').value=Math.round(sensitivity*100)+'%'};$('weather').onchange=e=>{weather=+e.target.value;if(sim)applyWeather()};
 graphicsSettings=createGraphicsSettings({document,storage:displayStorage(),getContext:()=>({width:innerWidth,height:innerHeight,dpr:devicePixelRatio,map:mapId}),isReady:()=>ready,canTest:()=>!started&&!preparingFlight,apply:applyGraphics,prepare:()=>createGraphicsWorkload({scene,renderer,camera,world,aircraft,module:simulationModule,imports:simulationImports,map:mapId,renderScene:(r,s,c)=>effects.render(r,s,c)}),onReturn:()=>{cameraInitialized=false;nextFrameAt=0;interfaceUI?.selectTab('settings','graphics');}});$('volume').oninput=e=>{volume=+e.target.value/100;$('volume-out').value=Math.round(volume*100)+'%'};$('humidity').oninput=e=>{humidity=+e.target.value/100;$('humidity-out').value=Math.round(humidity*100)+'%'};
 $('sound').onclick=()=>{muted=!muted;$('sound').querySelector('span').textContent=muted?'OFF':'ON';$('sound').setAttribute('aria-label',muted?'엔진 소리 켜기':'엔진 소리 끄기');if(!muted){audio.ensure();audio.resume()}};
 $('help').onclick=()=>openDialog('help-dialog');$('settings').onclick=()=>openDialog('settings-dialog');document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeDialog(b.dataset.close));for(const id of ['help-dialog','settings-dialog','scoreboard-dialog'])$(id).addEventListener('close',()=>{if(dialogWasRunning)setPaused(false);dialogWasRunning=false});
 $('damage-toggle').onclick=$('damage-toggle-mobile').onclick=()=>toggleInfoPanel('damage-panel');
 $('inspect-toggle').onclick=()=>setInspect(!inspectDamage);$('systems-toggle').onclick=toggleSystems;$('systems-close').onclick=()=>setInfoPanel(null,false);
 $('damage-values').onclick=e=>{const row=e.target.closest('[data-part]');if(row){setInfoPanel('systems-panel');systemsPanel?.select(Number(row.dataset.part));}};$('damage-close').onclick=()=>setInfoPanel(null,false);$('watch-wreckage').onclick=()=>$('crash').hidden=true;
 $('data-toggle').onclick=$('data-toggle-mobile').onclick=()=>toggleInfoPanel('telemetry');$('data-close').onclick=()=>setInfoPanel(null,false);
 setInfoPanel(null,false);
 $('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else toast('이 브라우저에서는 전체 화면 버튼을 지원하지 않습니다')}catch{toast('브라우저 창의 전체 화면 기능을 이용해주세요')}};
 document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>setView(b.dataset.view));
 interfaceUI=createInterface({document,storage:displayStorage(),getMap:()=>MAPS[mapId],getSpawn:()=>sortieSpawn(playerType,0,0,mapId),openDialog,getLoadout:()=>nativePreset(sim),chooseWeapon:setWeapon,lockTarget:()=>sensorPanel?.lock()});
 $('spawn-map').onclick=e=>{const rect=$('spawn-map').getBoundingClientRect();if(!rect.width||!rect.height)return;const scale=Math.min(rect.width/600,rect.height/460),x=(e.clientX-rect.left-(rect.width-600*scale)/2)/scale,y=(e.clientY-rect.top-(rect.height-460*scale)/2)/scale;let nearest=null,distance=24;for(const spawn of [sortieSpawn(playerType,0,0,mapId)]){const dx=navX(spawn.x)/220*600-x,dy=navZ(spawn.z)/156*460-y,range=Math.hypot(dx,dy);if(range<distance){nearest=spawn;distance=range;}}if(nearest)selectSpawn(nearest.id);};
 pc=createPCControls({storage:displayStorage(),isStarted:()=>started,isPaused:()=>paused,onBlur:()=>{if(started&&!paused)setPaused(true)},onCommand:(command,event)=>{
 if(daggerLoading)return;
 if(command==='race_focus'){if(practice?.cup)practice.activate();return;}
 if(practice?.cup&&command.startsWith('time_')){toast('시간 복원은 비행 연습에서 사용할 수 있어요.');return;}
 if(command==='fine_control'){setPrecision(!fineControl);toast(fineControl?'정밀 조종 · '+preferences.precision+'%':'정밀 조종 해제');return;}
 if(command==='time_back'){rewindTen();return;}
 if(command==='time_pin'){savePracticePoint();return;}
 if(command==='time_load'){restorePracticePoint(rewind.mark);return;}
 if(practice&&['radar_panel','weapon_next','target_next','target_previous','gun','ir','rf','bomb','flare','chaff','mixed','auto_cm','score','bomb_designate','bomb_laser'].includes(command)||practice&&command.startsWith('radar_'))return;
 if(lite&&['inspection','systems','camera_orbit','camera_chase','camera_flyby'].includes(command))return;
 const click={gear:'gear',airbrake:'brake',fbw:'fbw',tvc:'tvc',help:'help',settings:'settings',map:'map-toggle',damage:'damage-toggle',sound:'sound',fullscreen:'fullscreen'};
 if(click[command]){$(click[command]).click();return;}
 if(command==='bomb_designate'){$('bomb-designate').click();return;}if(command==='bomb_laser'){$('bomb-laser').click();return;}const sensors={radar_power:'power',radar_mode:'mode',radar_range:'range',radar_scan:'scan',radar_lock:'lock',auto_cm:'auto'};if(sensors[command]){sensorPanel?.[sensors[command]]();return;}
 if(command==='radar_up'||command==='radar_down'||command==='radar_center'){sensorPanel?.elevation(command==='radar_up'?5:command==='radar_down'?-5:0);return;}
 if(command==='wing_sweep'){$('wing-sweep').click();return;}if(command==='wing_auto'){if(playerType===16){mig23Wing??=createMig23SweepController(sim);mig23Wing.automatic();syncSwitches();toast('MiG-23 자동 가변익');}else if(playerType===4){sim.set_wing_sweep(-1);syncSwitches();toast('가변익 AUTO');}return;}
 if(command.startsWith('camera_')){if(command==='camera_reset'){pilotFov=74;orbitAz=.6;orbitEl=.22;orbitDistance=aircraftDefinition(playerType).bomber?(playerType===8?88:72):28;cameraInitialized=false;}else setView(command.slice(7));return;}
 if(command==='engine_left'||command==='engine_right'){const id=command==='engine_left'?7:8;if(partInstalled(playerType,id)){sim.set_part_enabled(id,partValue(systemsData,id,1)?0:1);refreshSystems();}return;}
 const weapons={gun:'gun',ir:'missile',rf:'amraam',bomb:'bomb'};if(weapons[command]){setWeapon(weapons[command]);return;}
 switch(command){case 'aim':setControlMode(controlMode==='aim'?'manual':'aim');break;case 'level':levelFlight();break;case 'recenter':resumePilotAim();break;case 'idle':throttle=0;break;case 'military':throttle=1;break;case 'afterburner':throttle=(aircraftDefinition(playerType).bomber||aircraftDefinition(playerType).noAfterburner)?1:1.2;break;case 'fuel_dump':sim.set_fuel_dump(systemsData[6]?0:1);refreshSystems();break;case 'weapon_next':weaponCycle();break;case 'radar_panel':toggleInfoPanel('radar-panel');break;case 'target_next':cycleTarget();break;case 'target_previous':cycleTarget(-1);break;case 'flare':sensorPanel?.dispense(1);break;case 'chaff':sensorPanel?.dispense(2);break;case 'mixed':sensorPanel?.dispense(3);break;case 'pause':if(event?.code==='Escape'){if(!paused)setPaused(true);}else setPaused(!paused);break;case 'score':openDialog('scoreboard-dialog');break;case 'telemetry':toggleInfoPanel('telemetry');break;case 'systems':toggleSystems();break;case 'inspection':setInspect(!inspectDamage);break;case 'flight_panel':toggleInfoPanel('flight-controls-panel');break;case 'hud':document.body.classList.toggle('no-hud');break;case 'restart':{
  const now=performance.now();
  if((!practice||practice.cup)&&!paused&&!viewData?.[33]&&!combat?.finished&&now-lastRestart>1800){
   lastRestart=now;toast('현재 진행을 초기화하려면 '+keyLabel(pc.bindings.restart)+' 키를 한 번 더 누르세요.');break;
  }
  lastRestart=-Infinity;resetFlight();setPaused(false);break;
 }}
 }});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&started&&!paused)setPaused(true)});
 const canvas=$('scene');
 document.addEventListener('pointerdown',e=>{lastPointer=e.pointerType;},{capture:true});
 mouseCapture=createMouseCapture({document,canvas,isActive:()=>started&&!paused&&!combat?.finished,onUnlock:()=>{if(started&&!paused)setPaused(true)},onClear:()=>{mouseFire=priorFire=false;drag=null;pc?.release('fire');sim?.set_trigger(0)},onState:({locked,error,pending})=>{
  if(error&&!locked&&!dragFallback&&started&&!paused){dragFallback=true;syncControlMode();toast('마우스 고정 불가 · 왼쪽 버튼을 누르고 드래그하세요.');}
  document.body.classList.toggle('mouse-captured',locked);$('mouse-capture').hidden=!started||paused||!!combat?.finished||locked||useDrag()||!!viewData?.[33];$('mouse-capture-note').textContent=error|| (pending?'마우스 연결 중…':'클릭해서 마우스 고정 · Esc로 해제 / 일시정지');}});
 $('mouse-capture').onclick=()=>{setInfoPanel(null,false);mouseCapture.request()};
 const aimFlight=()=>started&&!paused&&!viewData?.[33]&&controlMode==='aim'&&fbw,canAim=()=>aimFlight()&&(view==='chase'||view==='pilot');
 // A flight gesture always owns steering. A previous inspection/free camera
 // must not silently turn the same mobile gesture into camera-only movement.
 const prepareTouchAim=()=>{if(aimFlight()&&view!=='chase'&&view!=='pilot')setView('chase');};
 canvas.addEventListener('pointerdown',e=>{
  if(started&&!paused&&e.pointerType!=='touch'&&e.button===2&&view==='chase'&&!viewData?.[33]){
   e.preventDefault();setView('orbit');lookBack='chase';
   const delta=camera.position.clone().sub(pos).normalize();
   orbitAz=Math.atan2(delta.x,delta.z);orbitEl=Math.asin(clamp(delta.y,-1,1));
   drag={id:e.pointerId,x:e.clientX,y:e.clientY};
   if(!mouseCapture.locked)canvas.setPointerCapture(e.pointerId);
   return;
  }
  if(started&&!paused&&e.pointerType!=='touch'&&e.button===0&&useDrag()&&canAim()){
   e.preventDefault();canvas.focus();aimTouch={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);return;
  }
  if(started&&e.pointerType!=='touch'&&(e.button===0||e.button===2)&&!mouseCapture.locked&&!useDrag()){if(!paused){setInfoPanel(null,false);mouseCapture.request();audio.ensure();}return;}
  if(started&&e.pointerType!=='touch'&&e.button===0&&!useDrag()){if(!paused&&!viewData?.[33]){mouseFire=true;audio.ensure();}return;}
  if(aimFlight()&&e.pointerType==='touch'){e.preventDefault();if(!aimTouch){prepareTouchAim();aimTouch={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);}return;}
  if(e.button!==0&&e.button!==2||view==='pilot'&&started||paused)return;
  if(started&&view!=='orbit')setView('orbit');drag={id:e.pointerId,x:e.clientX,y:e.clientY};if(document.pointerLockElement!==canvas)canvas.setPointerCapture(e.pointerId);
 });
 canvas.addEventListener('pointermove',e=>{
  if(aimTouch&&aimTouch.id===e.pointerId){e.preventDefault();if(canAim())movePilotAim(e.clientX-aimTouch.x,e.clientY-aimTouch.y);aimTouch={id:e.pointerId,x:e.clientX,y:e.clientY};return;}
  if(drag&&drag.id===e.pointerId){const locked=document.pointerLockElement===canvas;orbitAz-=(locked?(e.movementX||0):e.clientX-drag.x)*.006;orbitEl=clamp(orbitEl+(locked?(e.movementY||0):e.clientY-drag.y)*.006,-.15,1.35);drag={id:e.pointerId,x:e.clientX,y:e.clientY};return;}
  if(e.pointerType==='touch'||!canAim()||!mouseCapture.locked)return;
  movePilotAim(e.movementX||0,e.movementY||0);
 });
 const releaseMouse=e=>{if(lookBack&&drag?.id===e.pointerId)endLook();if(aimTouch?.id===e.pointerId)aimTouch=null;if(drag?.id===e.pointerId)drag=null;if(e.pointerType!=='touch'&&(e.type!=='pointerup'||e.button===0))mouseFire=false;};
 canvas.addEventListener('pointerup',releaseMouse);canvas.addEventListener('pointercancel',releaseMouse);canvas.addEventListener('lostpointercapture',e=>{if(document.pointerLockElement!==canvas)releaseMouse(e);});
 window.addEventListener('mouseup',e=>{if(e.button===2)endLook();if(e.button===0)mouseFire=false;});
 window.addEventListener('pointerup',e=>{if(e.pointerType!=='touch'&&e.button===0)mouseFire=false;});
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoomFlight(e.deltaY*.001)},{passive:false});canvas.addEventListener('contextmenu',e=>e.preventDefault());
 const fire=$('fire-button');fire.onpointerdown=e=>{if(!started||paused||viewData?.[33])return;e.preventDefault();fire.setPointerCapture(e.pointerId);touchFire=true;audio.ensure();};fire.onpointerup=fire.onpointercancel=fire.onlostpointercapture=()=>{touchFire=false;fire.classList.remove('firing');};
 const stick=$('stick'),knob=stick.querySelector('span');function moveStick(e){if(!started||paused)return;const r=stick.getBoundingClientRect(),reach=r.width*.30;if(!reach)return;const x=(e.clientX-r.left-r.width/2)/reach,y=(e.clientY-r.top-r.height/2)/reach,mag=Math.max(1,Math.hypot(x,y));touchRoll=x/mag;touchPitch=y/mag;knob.style.transform=`translate(${touchRoll*reach}px,${touchPitch*reach}px)`}stick.onpointerdown=e=>{if(!started||paused||stickPointer!==null)return;e.preventDefault();prepareTouchAim();stickPointer=e.pointerId;stick.setPointerCapture(e.pointerId);moveStick(e)};stick.onpointermove=e=>{if(stickPointer===e.pointerId)moveStick(e)};const clearStick=e=>{if(e.pointerId!==stickPointer)return;stickPointer=null;touchPitch=touchRoll=0;knob.style.transform=''};stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=clearStick;$('touch-brake').onpointerdown=e=>{if(!started||paused)return;$('touch-brake').setPointerCapture(e.pointerId);wheelBrake=1};$('touch-brake').onpointerup=$('touch-brake').onpointercancel=$('touch-brake').onlostpointercapture=()=>wheelBrake=0;
 window.addEventListener('gamepadconnected',()=>{if(preferences.pad)toast('게임패드 연결 · 왼쪽 스틱 조종 · RT / LT 추력 · START 일시정지');});
 installPreferences();installSchool();
 window.addEventListener('resize',resize);
}
function controls(dt){
 const power=(Number(pc.down('throttle_up'))-Number(pc.down('throttle_down')))*.25+padThrottle(pad)*.3;
 const spec=aircraftDefinition(playerType);
 throttle=clamp(throttle+power*dt*preferences.rate,0,(spec.bomber||spec.noAfterburner)?1:1.2);
 const wheels=pc.down('wheel')||pad?.buttons[2]?.pressed?1:wheelBrake;
 const firing=!practice&&(pc.down('fire')||mouseFire||touchFire||!!pad?.buttons[5]?.pressed);
 const sign=preferences.invertStick?-1:1;
 const digital=[[pc?.down('pitch_up'),pc?.down('pitch_down')],[pc?.down('roll_right'),pc?.down('roll_left')],[pc?.down('yaw_right'),pc?.down('yaw_left')]];
 const sample=pilotAxes.sample({digital,touch:[touchPitch*sign,touchRoll,0],pad:[(pad?.axes[1]||0)*sign,pad?.axes[0],pad?.axes[2]],dt});
 if(fineControl){
  const ratio=steeringScale();sample.pitch*=ratio;sample.roll*=ratio;sample.yaw*=ratio;
 }
 let p=sample.pitch,r=sample.roll,y=sample.yaw;
 pilotAuthority.axes(p,r,y,'axes',sample.mask);
 const fullDirect=controlMode==='manual'||!fbw;
 if(pathHold.active){
  if(fullDirect||daggerDirector||sample.mask||pilotAuthority.pointerIntent)pathHold.cancel();
  else{
   const v=new Float64Array(sim.memory.buffer,sim.get_state(),104);
   if(pathHold.approach&&v[1]-pathHold.approach.y<55){
    pathHold.cancel();toast('진입 보조 종료 · 직접 착륙하세요.');
   }else{
    const a=pathHold.step(v,dt),h=pathHold.heading;
    if(a!==undefined)aimCursor.direction.set(Math.sin(h)*Math.cos(a),Math.sin(a),-Math.cos(h)*Math.cos(a));
   }
  }
 }
 const physicalAxes=!fullDirect&&sample.mask!==0&&!pilotAuthority.pointerDuringAxes;
 const keyTurn=preferences.keys==='turn'&&r!==0&&digital[1].some(Boolean)&&!digital[0].some(Boolean)&&!digital[2].some(Boolean);
 const assistedStick=!fullDirect&&sample.mask!==0&&!daggerDirector&&(keyTurn||!digital.some(row=>row.some(Boolean)));
 let gCommand=false;
 if(assistedStick){
  const command=maneuverStick.sample(keyTurn?{...sample,roll:r*.30}:sample,new Float64Array(sim.memory.buffer,sim.get_state(),104),new Float64Array(sim.memory.buffer,sim.get_aircraft_specs(),28));
  if(physicalAxes){p=command.pitch;r=command.roll;y=command.yaw;gCommand=command.gCommand;}
  else if(sample.mask&2)r=command.roll;
 }else maneuverStick.reset();
 const overrideAll=fullDirect||physicalAxes;
 // Manual axes retain their own authority; a deliberate pointer update is
 // never discarded by a held key. Rebase only once after the last axis ends.
 if(fullDirect||(pilotAuthority.rebaseOnRelease&&pilotAxes.settings.handoff==='heading'))aimCursor.reset(new T.Quaternion(...readState().slice(6,10)));
 sim.set_pilot_override(overrideAll?1:0);
 sim.set_pilot_axis_override(overrideAll?0:sample.mask);
 sim.set_instructor_response(overrideAll?0:1);
 sim.set_pilot_g_command(gCommand?1:0);
 sim.set_aim_direction(...aimCursor.sample(dt),controlMode==='aim'?1:0);
 // Consume pointer intent every sample, including ordinary sorties. Optional
 // call arguments do not run without a mission director; retaining that old
 // flag makes a later stick/key release return to a stale mouse target.
 const wing=playerType===4?aircraftConfiguration(sim):null,pointerInput=pilotAuthority.consumePointerIntent();daggerDirector?.input({pitch:sample.pitch,roll:sample.roll,yaw:sample.yaw,throttle,gear:gearTarget,brake:brakeTarget,wheels,fire:!!firing,aim:aimCursor.direction,pointerInput,wingCommand:wing?.[3],wingAutomatic:wing?.[2]});
 // Send this sample's proportional command, without a lingering JS input
 // ramp. The native FBW and physical actuator dynamics still limit motion.
 pitch=clamp(p,-1,1);roll=clamp(r,-1,1);yaw=clamp(y,-1,1);sim.set_controls(pitch,roll,yaw,throttle,gearTarget,brakeTarget,wheels,fbw?1:0);sim.set_trigger(weaponMode==='gun'&&firing?1:0);if(weaponMode!=='gun'&&firing&&!priorFire)missileFire();priorFire=!!firing;combat?.setHumidity(humidity);
}
function updateAircraft(dt){if(playerType===16&&sim&&!mig23Wing)mig23Wing=createMig23SweepController(sim);const s=readState(),gun=combat?.playerGun;pos.set(s[0],s[1],s[2]);quat.set(s[6],s[7],s[8],s[9]);aircraft.group.position.copy(pos);aircraft.group.quaternion.copy(quat);aircraft.update({wingFold:hangar?.active&&hangar.folded?1:0,wingSweep:hangar?.active&&playerType===4?hangar.sweep:aircraftConfiguration(sim)[1],fuel:s[19],radar:combat?.playerRadar,gear:s[21],pitchInput:s[37],rollInput:s[38],yawInput:s[39],nozzle:s[23],gunDoor:gun?.[1]||0,gunFiring:gun?.[3]||0,missiles:combat?.playerMissile,amraam:combat?.playerAmraam,bombs:combat?.playerBomb,bombInventory:combat?.playerBombInventory,bayPreview:hangar?.active&&hangar.bayOpen,throttle,engine:s[20],airbrake:s[22],time:started?s[32]:clock,tas:s[13],alpha:s[16],g:s[18],lef:s[43],flaperon:s[44],leftTail:s[49],rightTail:s[50],leftFlap:s[51],rightFlap:s[52],leftAileron:s[53],rightAileron:s[54],leftRudder:s[55],rightRudder:s[56],afterburner:s[62],health:PARTS.map(p=>partValue(systemsData,p.id)),enabled:PARTS.map(p=>partValue(systemsData,p.id,1)),leftLEF:systemsData[14],rightLEF:systemsData[15],leftNozzle:s[86],rightNozzle:s[87],leftEngineFactor:s[84]>0?Math.pow(s[71],1.6)*Math.min(systemsData[8]/Math.max(s[20],.01),1.5):0,rightEngineFactor:s[85]>0?Math.pow(s[72],1.6)*Math.min(systemsData[9]/Math.max(s[20],.01),1.5):0},dt)}
function updateCamera(dt){const zoom=(pc?.down('zoom_out')?1:0)-(pc?.down('zoom_in')?1:0)+padZoom;if(zoom)zoomFlight(zoom*dt);orbitAz+=((pc?.down('orbit_left')?1:0)-(pc?.down('orbit_right')?1:0))*dt;orbitEl=clamp(orbitEl+((pc?.down('orbit_up')?1:0)-(pc?.down('orbit_down')?1:0))*dt,-.15,1.35);
 if(!started&&theatreTour>=0){
  const p=theatreStops[theatreTour],factory=['tractor','arms','steel'].includes(p.kind),radius=p.radius??(factory?1100:p.kind==='hill'?1150:p.kind==='ferry'?650:p.kind==='elevator'?190:p.kind==='station'?250:p.kind==='store'?160:115),height=p.height??(factory?330:p.kind==='hill'?420:p.kind==='elevator'?85:p.kind==='station'?90:p.kind==='store'?65:48),az=-.7+Math.sin(clock*.025)*.18;
  const base=heightAt(p.x,p.z);desiredCamera.set(p.x+Math.sin(az)*radius,base+height,p.z+Math.cos(az)*radius);desiredCamera.y=Math.max(desiredCamera.y,heightAt(desiredCamera.x,desiredCamera.z)+24);camTarget.set(p.x,base+(factory?13:p.kind==='hill'?0:14),p.z);
  camera.clearViewOffset();camera.up.set(0,1,0);if(!cameraInitialized)camera.position.copy(desiredCamera);else camera.position.lerp(desiredCamera,1-Math.exp(-dt*3));camera.lookAt(camTarget);camera.fov=58;camera.updateProjectionMatrix();camera.updateMatrixWorld();cameraInitialized=true;aircraft.group.visible=false;return;
 }
 if(!started&&menuStage==='hangar'){aircraft.group.visible=true;hangar.update(camera,bodyCenter(pos,quat),quat,cssW,cssH,dt,heightAt);cameraInitialized=false;return;}
 const crashed=!!viewData[33];
 if(crashed&&view==='pilot')setView('chase');
 aircraft.group.visible=!(started&&view==='pilot');
 if(started&&view==='pilot'){
  pilotRig.update(camera,pos,quat,playerType);forward.set(0,0,-1).applyQuaternion(quat);right.set(1,0,0).applyQuaternion(quat);up.set(0,1,0).applyQuaternion(quat);
  camera.fov=pilotFov;camera.updateProjectionMatrix();cameraInitialized=true;return;
 }
 if(crashed&&!cameraCrash){crashCameraQ.copy(quat);wreckageRig.reset();}cameraCrash=crashed;
 const pose=crashed?crashCameraQ:quat;
 const look=crashed&&damageEffects.focus?damageEffects.focus.position.clone():bodyCenter(pos,quat);
 const anchor=look.clone();
 forward.set(0,0,-1).applyQuaternion(pose);right.set(1,0,0).applyQuaternion(pose);up.set(0,1,0).applyQuaternion(pose);
 if(started&&view==='chase'){
  if(!cameraInitialized){chaseRig.reset();aimRig.reset();}
  if(crashed)wreckageRig.update(camera,anchor,pose,paused?0:dt,orbitDistance,heightAt);
  else if(controlMode==='aim'&&fbw)aimRig.update(camera,anchor,pilotAuthority.axesActive&&!pilotAuthority.pointerDuringAxes?forward:aimCursor.direction,paused?0:dt,orbitDistance,heightAt);
  else chaseRig.update(camera,anchor,pose,dt,orbitDistance,heightAt);
  camTarget.copy(anchor);cameraInitialized=true;
 }else{
  if(!started){const az=orbitAz+Math.PI*.68+Math.sin(clock*.08)*.1;desiredCamera.set(Math.sin(az)*orbitDistance,orbitDistance*.29,Math.cos(az)*orbitDistance).add(anchor);const cameraRight=new T.Vector3().subVectors(anchor,desiredCamera).cross(new T.Vector3(0,1,0)).normalize();look.addScaledVector(cameraRight,cssW<600?0:-2);camera.up.set(0,1,0)}
  else if(view==='orbit'){desiredCamera.set(Math.sin(orbitAz)*Math.cos(orbitEl)*orbitDistance,Math.sin(orbitEl)*orbitDistance,Math.cos(orbitAz)*Math.cos(orbitEl)*orbitDistance).add(anchor);camera.up.set(0,1,0)}
  else{flybyAge+=dt;if(flybyAge>9||flybyAnchor.distanceTo(anchor)>3200){flybyAnchor.copy(anchor).addScaledVector(forward,Math.max(300,viewData[13]*4)).addScaledVector(right,100);flybyAnchor.y=Math.max(heightAt(flybyAnchor.x,flybyAnchor.z)+6,anchor.y-70);flybyAge=0}desiredCamera.copy(flybyAnchor);camera.up.set(0,1,0)}
  desiredCamera.y=Math.max(desiredCamera.y,heightAt(desiredCamera.x,desiredCamera.z)+2);
  // Orbit also shares one translating body anchor; only the viewing angle changes.
  if(started){camera.position.copy(desiredCamera);camTarget.copy(look)}
  else if(!cameraInitialized){camera.position.copy(desiredCamera);camTarget.copy(look)}
  else{camera.position.lerp(desiredCamera,1-Math.exp(-dt*2));camTarget.lerp(look,1-Math.exp(-dt*8))}
  cameraInitialized=true;camera.lookAt(camTarget);
 }
 const targetFov=view==='flyby'?clamp(1500/camera.position.distanceTo(anchor),9,42):started?56+6*clamp((viewData[13]-90)/260,0,1):43;
 camera.fov=T.MathUtils.lerp(camera.fov,targetFov,1-Math.exp(-dt*3));camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
function applyGraphics(mode){performanceMeter.reset();graphics.setMode(mode);if(renderer&&world&&effects){world.setQuality(graphics.profile);effects.setQuality(graphics.profile.heat);nextFrameAt=0;resize();}}
function resize(){cssW=innerWidth;cssH=innerHeight;compactHUD=isCompactFlightLayout(cssW,cssH,window.matchMedia?.('(pointer:coarse)').matches??false);document.body.classList.toggle('compact-flight',compactHUD);$('throttle').setAttribute('aria-orientation',compactHUD?'vertical':'horizontal');if(!compactHUD&&!$('flight-controls-panel').hidden)setInfoPanel(null,false);if(!renderer&&!lite)return;if(renderer){renderer.setPixelRatio(graphics.pixelRatio(cssW,cssH,devicePixelRatio)*performanceMeter.scale);renderer.setSize(cssW,cssH,false);}camera.aspect=cssW/cssH;camera.updateProjectionMatrix();hudScale=Math.min(devicePixelRatio,2,Math.sqrt(8294400/(cssW*cssH)));$('hud').width=cssW*hudScale;$('hud').height=cssH*hudScale;lite?.resize(cssW,cssH,hudScale)}
function navX(x){const b=MAPS[mapId].bounds;return(x-b.minX)/(b.maxX-b.minX)*220}
function navZ(z){const b=MAPS[mapId].bounds;return(z-b.minZ)/(b.maxZ-b.minZ)*156}
function buildMap(){
 mapBase=document.createElement('canvas');mapBase.width=220;mapBase.height=156;
 const c=mapBase.getContext('2d'),img=c.createImageData(220,156),b=MAPS[mapId].bounds;
 for(let y=0;y<156;y++)for(let x=0;x<220;x++){const h=heightAt(b.minX+x/220*(b.maxX-b.minX),b.minZ+y/156*(b.maxZ-b.minZ)),i=(y*220+x)*4;img.data.set(h<1?[22,47,53,255]:[44+h*.018,61+h*.017,48+h*.014,255],i)}c.putImageData(img,0,0);
 if(mapId==='stalingrad'&&world?.stalingrad){
  const city=world.stalingrad.layout;c.strokeStyle='#9c9178';c.lineWidth=.5;c.beginPath();for(const r of city.roads){c.moveTo(navX(r.x1),navZ(r.z1));c.lineTo(navX(r.x2),navZ(r.z2));}c.stroke();
  c.strokeStyle='#c0ac85';c.lineWidth=.7;c.beginPath();for(const r of city.rails){c.moveTo(navX(r.x1),navZ(r.z1));c.lineTo(navX(r.x2),navZ(r.z2));}c.stroke();
  c.fillStyle='#b4a18b';for(const p of city.landmarks){if(['tractor','arms','steel'].includes(p.kind))c.fillRect(navX(p.x-p.w/2),navZ(p.z-p.d/2),p.w/(b.maxX-b.minX)*220,p.d/(b.maxZ-b.minZ)*156);else{c.beginPath();c.arc(navX(p.x),navZ(p.z),1.3,0,Math.PI*2);c.fill();}}
 }
 if(mapId==='metro'&&world?.city){
  const city=world.city.layout;c.fillStyle='#718268';for(const p of city.parks)c.fillRect(navX(p.x-p.w/2),navZ(p.z-p.d/2),p.w/(b.maxX-b.minX)*220,p.d/(b.maxZ-b.minZ)*156);
  c.strokeStyle='#969b8d';c.lineWidth=.5;c.beginPath();for(const r of city.roads){c.moveTo(navX(r.x1),navZ(r.z1));c.lineTo(navX(r.x2),navZ(r.z2));}c.stroke();
  for(const o of city.buildings){c.fillStyle=o.h>160?'#c9c5ad':'#888f85';c.fillRect(navX(o.x-o.w/2),navZ(o.z-o.d/2),Math.max(.6,o.w/(b.maxX-b.minX)*220),Math.max(.6,o.d/(b.maxZ-b.minZ)*156));}
 }
}
function drawMap(){if(!mapBase||$('map').hidden)return;mapCtx.clearRect(0,0,220,156);mapCtx.drawImage(mapBase,0,0);const mx=navX,mz=navZ;mapCtx.strokeStyle='#abc3a416';mapCtx.lineWidth=1;for(let i=1;i<5;i++){mapCtx.beginPath();mapCtx.moveTo(i*44,0);mapCtx.lineTo(i*44,156);mapCtx.stroke()}for(let i=1;i<4;i++){mapCtx.beginPath();mapCtx.moveTo(0,i*39);mapCtx.lineTo(220,i*39);mapCtx.stroke()}for(const a of basesForMap(mapId)){mapCtx.fillStyle=a.color;if(mapId==='ocean'){const x=mx(a.x),z=mz(a.z);mapCtx.beginPath();mapCtx.moveTo(x,z-6);mapCtx.lineTo(x+3,z-3);mapCtx.lineTo(x+3,z+6);mapCtx.lineTo(x-3,z+6);mapCtx.lineTo(x-3,z-3);mapCtx.closePath();mapCtx.fill();}else mapCtx.fillRect(mx(a.x)-1,mz(a.z-1550),2,mz(a.z+1550)-mz(a.z-1550));mapCtx.font='7px monospace';mapCtx.fillText(a.id==='friendly'?'BLUE':'RED',mx(a.x)+5,mz(a.z));}if(combat?.config.mode==='strike'){const a=combat.strikeTargets;for(let i=0;i<8;i++){const k=8+i*12,x=mx(a[k+2]),y=mz(a[k+4]);mapCtx.fillStyle=a[k+10]?(i<4?'#93c4e3':'#e8ab8f'):'#59626b';mapCtx.fillRect(x-2,y-2,4,4);mapCtx.font='7px monospace';mapCtx.fillText(String(i%4+1),x+4,y+2);}}if(combat?.config.mode==='capture')captureHUD.map(mapCtx,combat.captureState,mx,mz);if(started&&combat){for(const contact of contacts().filter(c=>c.kind!=='ir')){mapCtx.strokeStyle=contact.kind==='friend'?'#7acddd':contact.stale?'#8e9c93':contact.locked?'#ff715f':'#e5bf93';const x=clamp(mx(contact.point.x),3,217),y=clamp(mz(contact.point.z),3,153);mapCtx.beginPath();mapCtx.moveTo(x,y-3);mapCtx.lineTo(x+3,y);mapCtx.lineTo(x,y+3);mapCtx.lineTo(x-3,y);mapCtx.closePath();mapCtx.stroke();}}if(practice?.cup)cupMap(mapCtx,practice,mx,mz);else if(practice)practiceMap(mapCtx,practice,mx,mz);mapCtx.fillStyle='#9db8a3';mapCtx.fillText('N',9,13);mapCtx.strokeStyle='#d4e9a16b';mapCtx.beginPath();pathHistory.forEach((p,i)=>i?mapCtx.lineTo(mx(p.x),mz(p.z)):mapCtx.moveTo(mx(p.x),mz(p.z)));mapCtx.stroke();const x=mx(pos.x),z=mz(pos.z);mapCtx.save();mapCtx.translate(clamp(x,6,214),clamp(z,6,150));mapCtx.rotate(viewData[28]);mapCtx.fillStyle='#e2edb2';mapCtx.beginPath();mapCtx.moveTo(0,-5);mapCtx.lineTo(3.5,4);mapCtx.lineTo(0,2);mapCtx.lineTo(-3.5,4);mapCtx.closePath();mapCtx.fill();mapCtx.restore();mapCtx.font='6px monospace';mapCtx.fillStyle='#93ae9c';const city=mapId==='metro',scale=display.distanceUnit==='NM'?(city?1852:5*1852):(city?2000:10000),span=MAPS[mapId].bounds.maxX-MAPS[mapId].bounds.minX;mapCtx.fillText(display.distanceUnit==='NM'?(city?'1 NM':'5 NM'):(city?'2 KM':'10 KM'),172,147);mapCtx.fillRect(172,150,scale/span*220,1)}
const num=(v,n=0)=>Number(v).toLocaleString('en-US',{maximumFractionDigits:n,minimumFractionDigits:n});
function updateUI(){
 if(lite&&!practice)return;
 const fps=$('flight-fps');fps.hidden=!started||!preferences.showFps||paused;
 if(!fps.hidden)fps.textContent=(performanceMeter.fps?Math.round(performanceMeter.fps):'—')+' FPS · '+(lite?'경량':Math.round(performanceMeter.scale*100)+'%');
 if((samSortie||daggerDirector&&missionRun?.chapter===0)&&sim?.get_sam_state){const a=new Float64Array(sim.memory.buffer,sim.get_sam_state(),252);academy?.renderSAM(a,started);if(a[4]!==samNotice){samNotice=a[4];if(a[4]===2)toast('SAM 추적 경보 · 능선 아래로 비행해 레이더 시야를 끊으세요.');if(a[4]===3)toast('지대공 미사일 발사 · 채프 / 혼합 기만체와 회피 기동');}}else academy?.renderSAM(null,false);
if(!viewData)return;
 const level=$('level-flight'),levelText=pathHold.active?(pathHold.approach?'진입 보조 중':'고도 유지 중'):'수평 복귀';
 if(level.firstChild.nodeValue!==levelText+' ')level.firstChild.nodeValue=levelText+' ';
 level.setAttribute('aria-pressed',String(pathHold.active));
 level.querySelector('kbd').textContent=pc?.bindings.level?keyLabel(pc.bindings.level):'';
 const s=viewData,fleet=practice?null:combat?.status(),match=fleet?.match;if(playerType===16&&mig23Wing){const w=$('wing-sweep'),c=mig23Wing.snapshot();if(w&&!w.hidden){w.querySelector('b').textContent=(c.mode==='AUTO'?'AUTO ':'')+Math.round(c.angle)+'°';w.title='MiG-23MLD 가변익 '+c.mode+' · 실제 '+c.angle.toFixed(1)+'° / 목표 '+c.target.toFixed(0)+'° · B 수동 단계 / Shift+B AUTO';}}$('throttle').value=throttle*100;const speed= formatSpeed(s,display);$('airspeed').textContent=speed.text;$('speed-kind').textContent=speed.label;$('speed-unit').textContent=speed.unit;$('alt').textContent=num(altitudeValue(s[1],display.altitudeUnit));$('agl').textContent=num(altitudeValue(s[31],display.altitudeUnit));$('vs').textContent=(s[4]>=0?'+':'')+num(verticalValue(s[4],display.verticalUnit),display.verticalUnit==='M/S'?1:0);$('fbw-mode').textContent=!fbw?'DIRECT':s[102]>.1?'FBW · GROUND':s[97]>.95?'FBW · PITCH RATE':s[97]<.05?'FBW · G COMMAND':'FBW · BLEND';$('g').innerHTML=s[18].toFixed(1)+' <small>G</small>';$('aoa').innerHTML=(s[16]*DEG).toFixed(1)+'<small>°</small>';$('compact-loads').textContent=s[18].toFixed(1)+' G · α '+(s[16]*DEG).toFixed(1)+'°';$('fuel').innerHTML=Math.round(s[19]/new Float64Array(sim.memory.buffer,sim.get_aircraft_specs(),14)[9]*100)+'<small>%</small>';$('throttle-value').innerHTML=Math.round(throttle*100)+'<span>%</span>';$('engine-mode').textContent=s[62]>.02?'A/B':s[20]<.03?'IDLE':'MIL';$('engine-mode').style.color=s[62]>.02?'#f3b77d':'';const seconds=match?.enabled?Math.ceil(match.strike||match.capture?match.elapsed:match.remaining):Math.floor(s[32]);$('clock').textContent=match?.strike||match?.capture?'∞':Math.floor(seconds/60).toString().padStart(2,'0')+':'+(seconds%60).toString().padStart(2,'0');const home=basesForMap(mapId)[0];$('runway-distance').textContent='RWY 36 · '+distanceValue(Math.hypot(pos.x-home.x,pos.z-(home.z+2100)),display.distanceUnit).toFixed(1)+' '+display.distanceUnit;
 let warning='';const lowest=Math.min(...PARTS.filter(p=>partInstalled(playerType,p.id)).map(p=>partValue(systemsData,p.id)));if(lowest<.85)warning='AIRFRAME DAMAGE · J 키로 손상 상태 확인';if(s[19]<300)warning='LOW FUEL · 연료 부족';if(s[21]>.2&&s[14]*KT>310)warning='GEAR SPEED · 기어를 접으세요';if(Math.abs(s[16])*DEG>25&&s[13]>30)warning='HIGH AOA · 기수를 낮춰 속도 회복';if(s[15]>2.2)warning='OVERSPEED · 속도를 줄이세요';if(Math.abs(s[18])>8.8)warning='HIGH G · 조종 입력을 줄이세요';if(s[31]<Math.max(50,-s[4]*4)&&s[4]<-8&&!s[34])warning='PULL UP · 지면 접근';if(combat?.groundDefense[4]&&!warning)warning='대공포 사거리 안 · 고도·경로 변경';if(s[33])warning='';$('alert').textContent=warning;$('alert').classList.toggle('visible',!!warning&&started&&!paused);
 if(!landedNotified&&s[35]&&!s[33]){landedNotified=true;toast(`접지 · 수직속도 ${verticalText(Math.abs(s[36]))} · SHIFT로 제동`)}
 if(s[33]&&fatalAt<0)fatalAt=s[32];
 if(!paused&&!match?.enabled&&s[33]&&!wasCrashed&&s[32]-fatalAt>3.5){wasCrashed=true;clearTouchControls();pc?.clear();$('crash').hidden=false;$('paused').hidden=true;$('session-label').textContent='FLIGHT ENDED';$('crash-info').textContent=systemsData[10]>=4?`비행 시간 ${$('clock').textContent} · ${systemsData[10]===5?'미사일':'기관포'} 피격으로 동체 파괴. R로 다시 출격할 수 있습니다.`:`비행 시간 ${$('clock').textContent} · 동체 구조 손상. 접촉 법선 속도 ${speedText(s[76])} · 충격 에너지 ${(s[77]/1000).toFixed(0)} kJ`;audio.quiet()}
 if(!$('telemetry').hidden){const energy=s[1]+s[13]*s[13]/(2*9.80665),rows=[[speed.label,speed.text+(speed.unit?' '+speed.unit:'')],['FBW 모드',$('fbw-mode').textContent.replace('FBW · ','')],['명령 G / 피치율',num(s[61],1)+' G / '+num(s[98]*DEG,1)+' °/s'],['경로 선회율 / 롤',num(s[91]*DEG,1)+' / '+num(-s[12]*DEG,1)+' °/s'],['좌 / 우 엔진',num(s[84]/1000,1)+' / '+num(s[85]/1000,1)+' kN'],['TVC 피치 모멘트',num(s[90]/1000,1)+' kN·m'],['수직속도',verticalText(s[4])],['받음각 / 옆미끄럼',(s[16]*DEG).toFixed(1)+'° / '+(s[17]*DEG).toFixed(1)+'°'],['밀도',s[24].toFixed(3)+' kg/m³'],['동압',num(.5*s[24]*s[13]**2/1000,1)+' kPa'],['추력 / 항력',num(s[25]/1000,1)+' / '+num(s[27]/1000,1)+' kN'],['양력',num(s[26]/1000,1)+' kN'],['노즐 / 앞전 플랩',(s[23]*DEG).toFixed(1)+'° / '+(s[43]*DEG).toFixed(1)+'°'],['좌 / 우 수평미익',(s[49]*DEG).toFixed(1)+'° / '+(s[50]*DEG).toFixed(1)+'°'],['받음각 / G 보호',(s[100]>.01?'ACTIVE':'—')+' / '+(s[101]>.01?'ACTIVE':'—')],['현재 받음각 제한',(s[48]*DEG).toFixed(0)+'°'],['기온 / 상대습도',(s[57]-273.15).toFixed(1)+' °C / '+Math.round(humidity*100)+'%'],['연료 유량',s[47].toFixed(2)+' kg/s'],['연료 / 총질량',num(s[19])+' / '+num(s[95])+' kg'],['비에너지 고도',num(altitudeValue(energy,display.altitudeUnit))+' '+display.altitudeUnit],['피치 / 경사',(s[30]*DEG).toFixed(1)+'° / '+(s[29]*DEG).toFixed(1)+'°']];if(combat){const ms=combat.playerMissile,a=combat.playerAmraam,r=combat.playerRadar;rows.push(['선택 무장',weaponMode==='amraam'?simAircraft(sim).rf+' / '+a[1]+'발':weaponMode==='missile'?simAircraft(sim).ir+' / '+ms[1]+'발':simAircraft(sim).gun+' / '+combat.playerGun[0]+'발'],['적외선 탐색',missileStatus[ms[2]]+' / 신호 '+Math.round(ms[3]*100)+'%'],['레이더 / 링크',(r[0]?(r[1]===3?'STT':r[1]===2?'TWS':'RWS'):'OFF')+' / '+(r[28]?'DATA LINK':'—')],['비행 미사일 IR / RF',ms[15]+' / '+a[7]],['IR / RF 횡 G',ms[28].toFixed(1)+' / '+a[10].toFixed(1)+' G'],['IR / RF 선회율',ms[31].toFixed(1)+' / '+a[11].toFixed(1)+' °/s']);}$('telemetry-values').innerHTML=rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}
 systemsPanel?.update(systemsData);
 $('flight-flags').textContent=[systemsData[6]?'연료 투하 중':'',!systemsData[4]?'좌측 엔진 OFF':'',aircraftDefinition(playerType).engines>1&&!systemsData[5]?'우측 엔진 OFF':'',inspectDamage?'손상 보기':'',!practice&&mapId==='ocean'&&combat?.playerCarrier[2]?'사출 대기 · 추력 100% ↑':!practice&&mapId==='ocean'&&combat?.playerCarrier[3]===1?'사출 가속 중':!practice&&mapId==='ocean'&&combat?.playerCarrier[4]?'착함 제동 중':'',!practice&&pathHold.active?'고도 유지 중':''].filter(Boolean).join(' · ');
 $('damage-status').textContent=lowest>.98?'정상':lowest<.08?'부품 파손':'손상';
 if(!$('damage-panel').hidden){
  $('damage-values').innerHTML=PARTS.filter(p=>partInstalled(playerType,p.id)).map(part=>{const {id}=part,label=partLabelFor(playerType,part),h=partValue(systemsData,id),load=partValue(systemsData,id,2),color=h>.75?'#a1b598':h>.25?'#d8b575':'#da826c';return `<div data-part="${id}" title="기체 제어에서 ${label} 선택"><span>${label}${load>1?'<small class="damage-load"> 과부하</small>':''}</span><meter min="0" max="1" value="${h}" style="--health:${color}"></meter><b>${Math.round(h*100)}%</b></div>`}).join('');
  const cause=['충돌','구조 과부하','고의 손상','화재','기관포','미사일'][systemsData[10]]||'손상';
  $('damage-note').textContent=s[74]?`최근 ${cause}: ${PARTS[s[75]]?.label??'기체'}${systemsData[10]===0?' · '+speedText(s[76])+' · '+(s[77]/1000).toFixed(0)+' kJ':''}`:'부품 이름을 누르면 고장·손상 제어를 열 수 있습니다.';
 }
 if(practice){
  $('throttle').max=aircraftDefinition(playerType).bomber||aircraftDefinition(playerType).noAfterburner?100:120;
  $('level-flight').hidden=!!s[33]||paused;
  if(practice.cup){league.ui(practice,s,paused);mouseCapture?.update();drawMap();return;}
  if(paused||s[33])updateTimeTools(s);
  practiceUI(practice,s,display,paused);mouseCapture?.update();drawMap();return;
 }
 const activePreset=nativePreset(sim),groundWeapon=weaponFor(activePreset);$('bomb-controls').hidden=weaponMode!=='bomb'||!groundWeapon?.guidance;$('bomb-salvo-control').hidden=playerType<7;$('bomb-salvo').disabled=!started||paused||!!combat?.finished||!!s[33];$('throttle').max=(aircraftDefinition(playerType).bomber||aircraftDefinition(playerType).noAfterburner)?100:120;document.body.classList.toggle('bomb-guided-active',weaponMode==='bomb'&&!!groundWeapon?.guidance);for(const id of ['bomb-designate','bomb-laser'])$(id).disabled=!started||paused||combat?.finished||!!s[33];$('bomb-designate').hidden=weaponMode!=='bomb'||!groundWeapon?.guidance;$('bomb-designate').querySelector('b').textContent=groundWeapon?.guidance===1?'SPOT':'COORD';$('bomb-laser').hidden=weaponMode!=='bomb'||!activePreset.pod;$('bomb-laser').setAttribute('aria-pressed',String(!!combat?.playerBomb?.[23]));$('bomb-laser').querySelector('b').textContent=combat?.playerBomb?.[23]?'ON':'OFF';const reload=combat?.reloadState,selectedReload=reload?.[2+({gun:0,missile:1,amraam:2,bomb:3}[weaponMode]??0)]||0;const gun=combat?.playerGun,missile=combat?.playerMissile,amraam=combat?.playerAmraam,bomb=combat?.playerBomb;if(gun){const ir=weaponMode==='missile',rf=weaponMode==='amraam',ground=weaponMode==='bomb',selected=ir||rf||ground,w=ground?bomb:rf?amraam:missile;$('weapon-select').setAttribute('aria-pressed',String(selected));$('weapon-name').textContent=ground?(weaponFor(nativePreset(sim))?.name||'폭탄'):rf?simAircraft(sim).rf:ir?simAircraft(sim).ir:simAircraft(sim).gun;$('weapon-state').textContent=ground?(bomb[2]===4?(combat.bombGuidance[2]?'유도 가능':GUIDE_REASONS[combat.bombGuidance[3]]+' · 일반 투하'):bombStatus[bomb[2]]):rf?AMRAAM_STATUS[amraam[2]]:ir?missileStatus[missile[2]]:'기관포 · M 전환';$('gun-ammo-mobile').textContent=Math.round(selected?w[1]:gun[0]);$('fire-button').querySelector('b').textContent=ground?'폭탄':selected?'미사일':'기관포';$('fire-button').setAttribute('aria-label',ground?(aircraftDefinition(playerType).bomber?'한 번 눌러 폭탄 '+bombSalvo+'발 연속 투하':'한 번 눌러 폭탄 한 발 투하'):selected?'한 번 눌러 선택 미사일 발사':'누르고 기관포 발사');$('fire-button').classList.toggle('firing',started&&!paused&&(ground?bomb[2]===4:rf?amraam[2]===4:ir?!!missile[17]:!!gun[3]));$('fire-button').classList.toggle('empty',selected?w[1]<=0:gun[0]<=0||!gun[10]);}
 if(selectedReload>0){$('weapon-state').textContent='재장전 '+Math.ceil(selectedReload)+'초';$('gun-ammo-mobile').textContent=Math.ceil(selectedReload)+'s';}for(const button of document.querySelectorAll('[data-weapon]')){const time=reload?.[2+({gun:0,missile:1,amraam:2,bomb:3}[button.dataset.weapon])];button.dataset.reload=time>0?Math.ceil(time)+'s':'';}sensorPanel?.update();const teamMatch=started&&match?.enabled;
 document.body.classList.toggle('match-active',!!teamMatch);document.body.classList.toggle('strike-active',!!teamMatch&&match.strike);document.body.classList.toggle('capture-active',!!teamMatch&&match.capture);
 $('match-hud').hidden=!teamMatch;$('match-result').hidden=!(teamMatch&&match.finished);captureHUD.update(match?.zones,pos,!!teamMatch&&match.capture);
 for(const [i,bar]of [...document.querySelectorAll('.team-track i')].entries())bar.style.width=match?.capture?Math.min(50,(i?match.redScore:match.blueScore)/(match.victory||1200)*50)+'%':'';
 if(teamMatch){
  const pilot=match.pilots.get(1),blue=Math.floor(match.blueScore+1e-7),red=Math.floor(match.redScore+1e-7);
  $('match-time').textContent=match.capture?String(match.victory||1200):$('clock').textContent;$('match-time').title=match.battlefield?'승점 2,400점 선취 · 시간제한 없음':match.capture?'승점 1,200점 선취':'남은 시간';
  $('match-score').textContent=(match.battlefield?'승점 ':'')+'B '+blue+' / R '+red;$('match-score').title=match.battlefield?'중앙 거점 +5점/초 · 격추 +30점 · 최종 비행장 +2,400점':match.capture?'점령한 거점당 초당 1승점':'팀 격추 점수';
  if(match.strike&&!match.battlefield){const sites=combat.strikeTargets,left=sites[5],own=sites[4];$('match-score').textContent=left?'적 거점 '+(4-left)+'/4 · 아군 '+(4-own)+'/4':'적 '+(mapId==='ocean'?'항모':'공항')+' '+match.base[1]+'/10 · 아군 '+(4-own)+'/4';$('match-score').title='전진기지 HP 3,000 · 4곳 파괴 후 최종 '+baseName()+' · 폭탄 위력별 피해';}
  $('match-respawn').textContent=pilot&&!pilot.alive&&!match.finished?'재출격 '+Math.ceil(pilot.wait)+'초':pilot?.shield>0?'보호 '+Math.ceil(pilot.shield)+'초':'';
  if(match.strike&&pilot?.alive&&!(pilot.shield>0)&&!match.finished)$('match-respawn').textContent=combat.strikeTargets[5]?'최종 잠금 · 거점 우선':'최종 '+baseName()+' 공격 가능';
  $('crash').hidden=true;$('session-label').textContent=paused?'PAUSED':match.finished?fleet.result:match.battlefield?'UNIFIED BATTLEFIELD':match.capture?'AIR DOMINATION':match.strike?(mapId==='ocean'?'CARRIER STRIKE':'AIRFIELD STRIKE'):'TEAM DEATHMATCH';
  if(match.finished){settleBattleRewards(fleet,match);$('match-result-mode').textContent=match.battlefield?'UNIFIED BATTLEFIELD / 2400 POINTS':match.capture?'AIR DOMINATION / 1200 POINTS':match.strike?(mapId==='ocean'?'CARRIER STRIKE / OBJECTIVE COMPLETE':'AIRFIELD STRIKE / OBJECTIVE COMPLETE'):'TEAM DEATHMATCH / FULL TIME';$('match-result-title').textContent=fleet.result==='VICTORY'?'아군 승리':fleet.result==='DEFEAT'?'적군 승리':'무승부';$('match-result-score').textContent=match.capture?'BLUE '+blue+' : '+red+' RED · 승점 '+Number(match.victory||1200).toLocaleString()+'점 선취':match.strike?(fleet.result==='VICTORY'?'적 '+baseName()+' 파괴':fleet.result==='DEFEAT'?'아군 '+baseName()+' 파괴':'양측 '+baseName()+' 파괴'):'BLUE '+blue+' : '+red+' RED · 5분 종료';$('match-result-player').textContent='플레이어 '+(pilot?.kills||0)+'킬 / '+(pilot?.deaths||0)+'데스';}
 }
 if(started&&fleet&&fleet.result!==lastBattleResult){if(['VICTORY','DEFEAT','DRAW'].includes(fleet.result))toast(match.enabled?'경기 종료 · '+$('match-result-title').textContent+(match.strike&&!match.battlefield?' · '+baseName()+' 타격전 종료':' · '+match.blueScore+' : '+match.redScore): fleet.result==='VICTORY'?'VICTORY · 적군 전멸 · R로 재출격':'DEFEAT · 아군 전멸 · R로 재출격');lastBattleResult=fleet.result;}
 if(combat?.finished&&mouseCapture?.locked)mouseCapture.release();mouseCapture?.update();interfaceUI?.render({started,paused,finished:!!combat?.finished,crashed:!!s[33],weapon:weaponMode,mode:combat?.config.mode,radar:combat?radarForDisplay(combat.playerRadar,combat.surfaceRadar):undefined,match,fleet});
 drawMap();
}
function drawHUD(){ctx.setTransform(hudScale,0,0,hudScale,0,0);ctx.clearRect(0,0,cssW,cssH);if(!started||document.body.classList.contains('no-hud'))return;const s=viewData,cx=cssW/2,baseY=compactHUD?42:62;ctx.lineWidth=1;ctx.strokeStyle='#e3ecd890';ctx.fillStyle='#e0e9d5';ctx.font='10px monospace';ctx.textAlign='center';ctx.shadowColor='#0c273b';ctx.shadowBlur=4;
 const heading=(s[28]*DEG+360)%360;if(!compactHUD){ctx.save();ctx.beginPath();ctx.rect(cx-138,baseY-7,276,43);ctx.clip();for(let a=Math.floor((heading-40)/5)*5;a<heading+45;a+=5){const x=cx+(a-heading)*4;if(a%10===0){ctx.beginPath();ctx.moveTo(x,baseY);ctx.lineTo(x,baseY+8);ctx.stroke();const h=(a+360)%360;ctx.fillText(h===0?'N':h===90?'E':h===180?'S':h===270?'W':h.toString().padStart(3,'0'),x,baseY+22)}else{ctx.beginPath();ctx.moveTo(x,baseY);ctx.lineTo(x,baseY+4);ctx.stroke()}}ctx.restore();ctx.fillStyle='#e0eaaa';ctx.beginPath();ctx.moveTo(cx,baseY-2);ctx.lineTo(cx-4,baseY-9);ctx.lineTo(cx+4,baseY-9);ctx.fill();ctx.fillStyle='#e0e9d5';ctx.font='9px monospace';ctx.fillText((Math.round(heading)%360).toString().padStart(3,'0')+'°',cx,baseY+43);}else if(cssW>cssH&&document.body.dataset.hudDetail!=='minimal'){ctx.fillStyle='#bdcfdd';ctx.font='9px monospace';ctx.fillText((Math.round(heading)%360).toString().padStart(3,'0')+'°',cx,baseY+30);}
 if(practice?.cup)drawCup(ctx,practice,camera,cssW,cssH);
 else if(practice){if(!s[33])drawCourse(ctx,practice,camera,cssW,cssH);}
 else{drawCombatHUD(s,baseY);drawStrikeHUD(baseY);if(combat?.config.mode==='battlefield'||combat?.config.mode==='capture')captureHUD.draw(ctx,combat.captureState,camera,pos,cssW,cssH,compactHUD);}
 drawAimHUD();
 if(view==='pilot')drawPilotLadder(s);
 if(view==='chase'||view==='pilot'){projected.copy(view==='pilot'?camera.position:pos).addScaledVector(forward,160).project(camera);const nx=(projected.x*.5+.5)*cssW,ny=(-projected.y*.5+.5)*cssH;if(projected.z<1){ctx.strokeStyle='#e5ead777';ctx.beginPath();ctx.moveTo(nx-8,ny);ctx.lineTo(nx-3,ny);ctx.moveTo(nx+3,ny);ctx.lineTo(nx+8,ny);ctx.moveTo(nx,ny-5);ctx.lineTo(nx,ny+5);ctx.stroke()}projected.set(s[3],s[4],s[5]).normalize().multiplyScalar(180).add(view==='pilot'?camera.position:pos).project(camera);if(projected.z<1&&!compactHUD){const x=(projected.x*.5+.5)*cssW,y=(-projected.y*.5+.5)*cssH;ctx.strokeStyle='#e1ecbba8';ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.moveTo(x-15,y);ctx.lineTo(x-6,y);ctx.moveTo(x+6,y);ctx.lineTo(x+15,y);ctx.moveTo(x,y-12);ctx.lineTo(x,y-6);ctx.stroke()}}
 if(cssW>680&&!compactHUD&&document.body.dataset.hudDetail==='detailed'){const ay=cssH-157,r=45;ctx.save();ctx.translate(cx,ay);ctx.strokeStyle='#cfddc433';ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke();ctx.save();ctx.beginPath();ctx.arc(0,0,r-3,0,Math.PI*2);ctx.clip();ctx.rotate(-s[29]);ctx.translate(0,s[30]*70);ctx.fillStyle='#142c393a';ctx.fillRect(-90,-120,180,120);ctx.fillStyle='#504c322e';ctx.fillRect(-90,0,180,120);ctx.strokeStyle='#d6e0ccaa';ctx.beginPath();ctx.moveTo(-90,0);ctx.lineTo(90,0);ctx.stroke();ctx.font='7px monospace';for(let a=-30;a<=30;a+=10){if(a===0)continue;const y=-a/DEG*70;ctx.beginPath();ctx.moveTo(-15,y);ctx.lineTo(15,y);ctx.stroke();ctx.fillText(Math.abs(a),25,y+3)}ctx.restore();ctx.strokeStyle='#e5ecc4';ctx.beginPath();ctx.moveTo(-23,0);ctx.lineTo(-9,0);ctx.lineTo(-5,4);ctx.moveTo(23,0);ctx.lineTo(9,0);ctx.lineTo(5,4);ctx.stroke();ctx.fillStyle='#c7d5ba';ctx.font='7px monospace';ctx.fillText('ATTITUDE',0,62);ctx.restore()}
 ctx.shadowBlur=0;
}
function drawStrikeHUD(baseY){
 if(!nativePreset(sim).bombs)return;const objective=combat.strikeState,b=combat.playerBomb,cx=cssW/2;if(weaponMode==='bomb'){drawSurfaceHUD(ctx,combat.surfaceRadar,combat.bombGuidance,camera,cssW,cssH,baseY,v=>distanceValue(v,display.distanceUnit).toFixed(1)+' '+display.distanceUnit,b,surfaceFreshSeconds(sim));return;}
 const sites=combat.strikeTargets,live=[];for(let i=4;i<8;i++){const k=8+i*12;if(sites[k+10])live.push({i,k,p:new T.Vector3(sites[k+2],sites[k+3]+15,sites[k+4])});}live.sort((a,b)=>a.p.distanceToSquared(pos)-b.p.distanceToSquared(pos));const focus=live[0],target=focus?focus.p:new T.Vector3(objective[7],objective[8]+25,objective[9]);
 const markers=live.length?live:[{i:8,k:0,p:target}];ctx.save();ctx.lineWidth=1.3;ctx.textAlign='center';
 for(const marker of markers){projected.copy(marker.p).project(camera);let x=(projected.x*.5+.5)*cssW,y=(-projected.y*.5+.5)*cssH;const behind=projected.z<0||projected.z>1;if(behind&&marker!==markers[0])continue;if(behind){const local=marker.p.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());x=cx+(local.x>=0?1:-1)*cssW;y=cssH*.72;}if(!Number.isFinite(x+y))continue;x=clamp(x,48,cssW-48);y=clamp(y,Math.min(baseY+112,cssH*.46),cssH-78);const selected=marker===markers[0];ctx.strokeStyle=ctx.fillStyle=selected?'#f0bc91':'#c4aa92';ctx.strokeRect(x-10,y-8,20,16);ctx.font=selected?'10px sans-serif':'9px sans-serif';ctx.fillText(marker.i===8?'적 '+baseName()+' · HP '+Math.ceil(objective[2]/10*100)+'%':(objective[14]?'구축함 ':'기지 ')+(marker.i%4+1)+' · HP '+Math.ceil(sites[marker.k+8]/4*100)+'%',x,y-16);if(selected){ctx.font='9px monospace';ctx.fillText(distanceValue(marker.p.distanceTo(pos),display.distanceUnit).toFixed(1)+' '+display.distanceUnit,x,y+24);}}
 if(weaponMode==='bomb'&&b[9]){projected.set(b[10],b[11],b[12]).project(camera);let px=(projected.x*.5+.5)*cssW,py=(-projected.y*.5+.5)*cssH;if(!Number.isFinite(px+py)){px=cx;py=cssH-64;}const off=projected.z<0||projected.z>1||px<20||px>cssW-20||py<Math.min(baseY+92,cssH*.44)||py>cssH-62;px=clamp(px,24,cssW-24);py=clamp(py,Math.min(baseY+96,cssH*.44),cssH-64);const on=focus?b[11]>2&&Math.abs(b[10]-target.x)<sites[focus.k+5]&&Math.abs(b[12]-target.z)<sites[focus.k+7]:objective[14]?b[11]>2&&carrierContains(-(b[10]-objective[7]),-(b[12]-objective[9])):Math.abs(b[10]-target.x)<objective[10]&&Math.abs(b[12]-target.z)<objective[11];ctx.strokeStyle=ctx.fillStyle=on?'#d4ed9d':'#ecd08d';ctx.beginPath();ctx.arc(px,py,9,0,Math.PI*2);ctx.moveTo(px-16,py);ctx.lineTo(px+16,py);ctx.moveTo(px,py-16);ctx.lineTo(px,py+16);ctx.stroke();ctx.font='9px sans-serif';ctx.fillText((off?'탄착 방향 ↓':'예상 탄착')+' · '+b[13].toFixed(1)+'s',px,py-23);}
 ctx.restore();
}
function drawAimHUD(){
 if(controlMode!=='aim'||!fbw||viewData?.[33])return;
 const direction=pilotAuthority.axesActive&&!pilotAuthority.pointerDuringAxes?forward:aimCursor.direction;
 projected.copy(camera.position).addScaledVector(direction,10000).project(camera);
 let x=(projected.x*.5+.5)*cssW,y=(-projected.y*.5+.5)*cssH;
 if(!Number.isFinite(x+y))return;
 const off=projected.z<0||projected.z>1||x<24||x>cssW-24||y<28||y>cssH-28;
 if(projected.z>1||projected.z<0){const local=direction.clone().applyQuaternion(camera.quaternion.clone().invert());x=cssW/2+(local.x>=0?1:-1)*cssW;y=cssH/2-local.y*cssH;}
 x=clamp(x,24,cssW-24);y=clamp(y,28,cssH-28);
 ctx.save();ctx.shadowColor='#07171c';ctx.shadowBlur=5;ctx.strokeStyle=off?'#e8bb85':'#d6efc3';ctx.fillStyle=ctx.strokeStyle;ctx.lineWidth=1.4;
 ctx.beginPath();
 if(compactHUD){for(const [dx,dy] of [[1,1],[-1,1],[1,-1],[-1,-1]]){ctx.moveTo(x+dx*4,y+dy*7);ctx.lineTo(x+dx*7,y+dy*7);ctx.lineTo(x+dx*7,y+dy*4);}ctx.stroke();}
 else{ctx.arc(x,y,13,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(x,y,2,0,Math.PI*2);ctx.fill();}
 if(off){ctx.font='9px sans-serif';ctx.textAlign='center';ctx.fillText('조준 방향',x,y+25);}
 ctx.restore();
}
function drawCombatHUD(s,baseY){
 if(!combat)return;const gun=combat.playerGun,ms=combat.playerMissile,am=combat.playerAmraam,rd=combat.playerRadar,cx=cssW/2,ir=weaponMode==='missile',rf=weaponMode==='amraam';
 ctx.save();ctx.font='10px monospace';ctx.textAlign='center';ctx.fillStyle='#e6d3ac';
 if(weaponMode==='bomb'){const b=combat.playerBomb;ctx.fillText((weaponFor(nativePreset(sim))?.name||'폭탄')+'  '+b[1]+' / '+nativePreset(sim).bombs+' · '+bombStatus[b[2]],cx,baseY+61);}
 else if(ir){ctx.fillStyle=ms[17]?'#f4a38b':'#e6d3ac';ctx.fillText(simAircraft(sim).ir+'  '+ms[1]+' / '+nativePreset(sim).ir+' · '+missileStatus[ms[2]],cx,baseY+61);ctx.font='9px monospace';ctx.fillText('IR '+Math.round(ms[3]*100)+'%'+(ms[17]&&sim.get_ir_release_max?' · MAX '+(sim.get_ir_release_max()/1000).toFixed(1)+' km':''),cx,baseY+76);ctx.fillStyle='#9eaca455';ctx.fillRect(cx-48,baseY+82,96,2);ctx.fillStyle='#ef9a82';ctx.fillRect(cx-48,baseY+82,96*ms[4],2);}
 else if(rf){ctx.fillStyle=am[2]===4?'#dbe7ac':'#e6d3ac';ctx.fillText(simAircraft(sim).rf+'  '+am[1]+' / '+rfCount(nativePreset(sim))+' · '+AMRAAM_STATUS[am[2]],cx,baseY+61);ctx.font='9px monospace';const sarh=missileFor(playerType,true)?.guidance==='semi-active',link=sarh?(rd[6]?'STT':'STT LOST'):(rd[28]?'DATA LINK':'NO LINK');ctx.fillText(link+' · MAX '+(am[12]/1000).toFixed(1)+' km',cx,baseY+76);}
 else ctx.fillText(simAircraft(sim).gun+'  '+Math.round(gun[0])+' / '+simAircraft(sim).ammo+(!gun[10]?'  INOP':gun[0]<=0?'  EMPTY':''),cx,baseY+61);
 if((view==='chase'||view==='pilot')&&weaponMode==='gun'){
  const mount=aircraft.gun.mount.clone().applyQuaternion(quat).add(pos),direction=new T.Vector3(0,0,-1).applyQuaternion(quat);projected.copy(mount).addScaledVector(direction,1000).project(camera);
  if(projected.z>0&&projected.z<1){const x=(projected.x*.5+.5)*cssW,y=(-projected.y*.5+.5)*cssH;ctx.strokeStyle=combat.hitTimer>0?'#ffbb83':'#e8d9b8a0';ctx.beginPath();ctx.arc(x,y,11,0,Math.PI*2);for(const [dx,dy]of [[1,1],[-1,1],[1,-1],[-1,-1]]){ctx.moveTo(x+dx*14,y+dy*14);ctx.lineTo(x+dx*(combat.hitTimer>0?6:10),y+dy*(combat.hitTimer>0?6:10));}ctx.stroke();}
 }
 for(const contact of contacts()){
  projected.copy(contact.point).project(camera);const margin=38,top=Math.min(baseY+95,cssH*.48),bottom=cssH-65;let x=(projected.x*.5+.5)*cssW,y=(-projected.y*.5+.5)*cssH;
  const visible=projected.z>0&&projected.z<1&&x>margin&&x<cssW-margin&&y>top&&y<bottom;
  if(!visible){const direction=contact.point.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert()),dx=direction.x,dy=-direction.y,norm=Math.max(Math.abs(dx)/(cssW*.5-margin),Math.abs(dy)/(Math.max(30,(bottom-top)*.5))),safe=Math.max(norm,.00001);x=clamp(cx+dx/safe,margin,cssW-margin);y=clamp((top+bottom)*.5+dy/safe,top,bottom);if(Math.abs(dx)+Math.abs(dy)<.01){x=cx;y=bottom;}}
  if(contact.kind==='friend'){ctx.strokeStyle='#7bd2e1';ctx.fillStyle='#9adce5';ctx.beginPath();ctx.moveTo(x,y-8);ctx.lineTo(x+6,y+6);ctx.lineTo(x,y+3);ctx.lineTo(x-6,y+6);ctx.closePath();ctx.stroke();ctx.font='9px monospace';ctx.fillText(contact.name,x,y+20);}
  else if(contact.kind==='ir'){ctx.strokeStyle='#ff715f';ctx.fillStyle='#ff9b88';ctx.beginPath();ctx.arc(x,y,17,0,Math.PI*2);ctx.stroke();ctx.font='9px monospace';ctx.fillText(contact.objectKind?'MSL / IR':contact.shared?'IR LINK':'IR LOCK',x,y+31);}
  else{ctx.strokeStyle=contact.stale?'#8faaa1':contact.locked?'#ff715f':'#d4e7ad';ctx.fillStyle=ctx.strokeStyle;const r=contact.locked?12:8;ctx.setLineDash(contact.stale?[3,3]:[]);ctx.beginPath();ctx.moveTo(x,y-r);ctx.lineTo(x+r,y);ctx.lineTo(x,y+r);ctx.lineTo(x-r,y);ctx.closePath();ctx.stroke();ctx.setLineDash([]);if(contact.locked&&!contact.stale){ctx.beginPath();for(const [dx,dy]of [[1,1],[-1,1],[1,-1],[-1,-1]]){ctx.moveTo(x+dx*10,y+dy*18);ctx.lineTo(x+dx*18,y+dy*18);ctx.lineTo(x+dx*18,y+dy*10);}ctx.stroke();}ctx.font='9px monospace';ctx.fillText((contact.name||(contact.identified?'F-22 / HOSTILE':'UNKNOWN'))+' · '+distanceValue(contact.range,display.distanceUnit).toFixed(1)+' '+display.distanceUnit,x,y-(contact.locked?26:20));ctx.fillText(contact.stale?'LAST '+contact.age.toFixed(1)+'s':contact.locked?'STT LOCK':contact.shared?'LINK / BLUE '+String(contact.source-1).padStart(2,'0'):'RADAR CONTACT',x,y+(contact.locked?30:23));}
 }
 if(combat.threat.active){ctx.fillStyle='#ffb186';ctx.font='bold 11px monospace';ctx.fillText(combat.threat.type+' MISSILE · CM 대응탄',cx,Math.min(cssH-85,baseY+110));}
 ctx.restore();
}
function drawPilotLadder(s){
 const heading=s[28],scale=Math.min(cssW*.22,240),center=cssW*.5;
 ctx.save();ctx.beginPath();ctx.rect(center-scale,cssH*.27,scale*2,cssH*.46);ctx.clip();
 ctx.strokeStyle='#e0eccba0';ctx.fillStyle='#dce9cb';ctx.lineWidth=1;ctx.font='10px monospace';
 const project=(elevation,azimuth)=>new T.Vector3(Math.sin(azimuth)*Math.cos(elevation),Math.sin(elevation),-Math.cos(azimuth)*Math.cos(elevation)).multiplyScalar(10000).add(camera.position).project(camera);
 for(let degrees=-80;degrees<=80;degrees+=10){
  const elevation=degrees/DEG,half=degrees===0?.38:.07,a=project(elevation,heading-half),b=project(elevation,heading+half);
  if(a.z>1||b.z>1||a.z<0||b.z<0)continue;
  const ax=(a.x*.5+.5)*cssW,ay=(-a.y*.5+.5)*cssH,bx=(b.x*.5+.5)*cssW,by=(-b.y*.5+.5)*cssH;
  ctx.setLineDash(degrees<0?[5,4]:[]);ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx,by);ctx.stroke();ctx.setLineDash([]);
  if(degrees){ctx.textAlign='right';ctx.fillText(String(degrees),ax-9,ay+3);ctx.textAlign='left';ctx.fillText(String(degrees),bx+9,by+3);}
 }
 ctx.restore();
}
const audio={ctx:null,master:null,noiseGain:null,oscGain:null,osc:null,filter:null,ensure(){if(this.ctx)return;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;this.ctx=new AC();const c=this.ctx;this.master=c.createGain();this.master.gain.value=0;this.master.connect(c.destination);this.noiseGain=c.createGain();this.oscGain=c.createGain();this.filter=c.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=450;const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate),a=b.getChannelData(0);let previous=0;for(let i=0;i<a.length;i++){previous=(previous+Math.random()*.2-.1)/1.02;a[i]=previous*3}const n=c.createBufferSource();n.buffer=b;n.loop=true;n.connect(this.filter);this.filter.connect(this.noiseGain);this.noiseGain.connect(this.master);this.osc=c.createOscillator();this.osc.type='sine';this.osc.frequency.value=55;this.osc.connect(this.oscGain);this.oscGain.connect(this.master);n.start();this.osc.start();const fireFilter=c.createBiquadFilter();fireFilter.type='bandpass';fireFilter.frequency.value=650;fireFilter.Q.value=.35;this.fireGain=c.createGain();this.fireGain.gain.value=0;n.connect(fireFilter);fireFilter.connect(this.fireGain);this.fireGain.connect(c.destination);this.gunGain=c.createGain();this.gunGain.gain.value=0;const gb=c.createBuffer(1,c.sampleRate,c.sampleRate),ga=gb.getChannelData(0);for(let i=0;i<ga.length;i++){const phase=(i/c.sampleRate*100)%1;ga[i]=(Math.random()*2-1)*Math.exp(-phase*9);}const gn=c.createBufferSource(),gf=c.createBiquadFilter();gf.type='bandpass';gf.frequency.value=1400;gf.Q.value=.6;gn.buffer=gb;gn.loop=true;gn.connect(gf);gf.connect(this.gunGain);this.gunGain.connect(c.destination);gn.start();this.seeker=c.createOscillator();this.seeker.type='triangle';this.seekerGain=c.createGain();this.seekerGain.gain.value=0;this.seeker.connect(this.seekerGain);this.seekerGain.connect(c.destination);this.seeker.start()}catch{toast('소리 없이 비행을 시작합니다')}},resume(){this.ctx?.resume().catch(()=>{})},quiet(){if(this.ctx){this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.08);this.fireGain?.gain.setTargetAtTime(0,this.ctx.currentTime,.08);this.gunGain?.gain.setTargetAtTime(0,this.ctx.currentTime,.025);this.seekerGain?.gain.setTargetAtTime(0,this.ctx.currentTime,.025)}},impact(energy,explosive=false){if(!this.ctx||muted||!started||paused||volume<=0)return;const c=this.ctx,t=c.currentTime;if(t-(this.lastImpactTime??-10)<(explosive?.05:.12))return;this.lastImpactTime=t;const duration=explosive?1.5:.32,buffer=c.createBuffer(1,Math.ceil(c.sampleRate*duration),c.sampleRate),samples=buffer.getChannelData(0);let value=0;for(let i=0;i<samples.length;i++){value=(value+(Math.random()*2-1)*.6)/1.6;samples[i]=value}const source=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain();source.buffer=buffer;filter.type='lowpass';filter.frequency.setValueAtTime(explosive?1800:2800,t);filter.frequency.exponentialRampToValueAtTime(90,t+duration);const strength=volume*(explosive?.85:.20)*clamp(Math.log10(Math.max(energy,100))/6,.12,1);gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(Math.max(.002,strength),t+.007);gain.gain.exponentialRampToValueAtTime(.001,t+duration);source.connect(filter);filter.connect(gain);gain.connect(c.destination);source.start();source.stop(t+duration);source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect()};if(explosive){const rumble=c.createOscillator(),rGain=c.createGain();rumble.frequency.setValueAtTime(70,t);rumble.frequency.exponentialRampToValueAtTime(24,t+1.1);rGain.gain.setValueAtTime(strength*.4,t);rGain.gain.exponentialRampToValueAtTime(.001,t+1.1);rumble.connect(rGain);rGain.connect(c.destination);rumble.start();rumble.stop(t+1.2);rumble.onended=()=>{rumble.disconnect();rGain.disconnect()}}},update(s){if(!this.ctx)return;const c=this.ctx,t=c.currentTime,gun=combat?.playerGun,eg=combat?.enemyGun,enemyRange=combat?combat.enemyPosition.distanceTo(pos):1e6;this.gunGain?.gain.setTargetAtTime(started&&!paused&&!muted?volume*(gun?.[3] ? .48 : 0)+volume*(combat?.gunAudioLevel||0):0,t,.025);const warning=combat?.threat.active&&started&&!paused&&!s[33]&&!muted,ms=combat?.playerMissile,seeking=weaponMode==='missile'&&started&&!paused&&!s[33]&&!muted&&ms?.[2]>=2&&ms?.[2]<=4;this.seekerGain?.gain.setTargetAtTime(warning?(Math.sin(t*20)>0?volume*.06:0):seeking?volume*(ms[17]?.022:(Math.sin(t*11)>0?.009:0)):0,t,.03);this.seeker?.frequency.setTargetAtTime(warning?1100:ms?.[17]?680:160+(ms?.[3]||0)*210,t,.06);const level=started&&!paused&&!s[33]&&!muted?volume*.30:0;this.master.gain.setTargetAtTime(level,t,.15);this.noiseGain.gain.setTargetAtTime(.3+s[20]*.6+Math.min(s[13]/1000,.4),t,.2);this.oscGain.gain.setTargetAtTime(.08+s[20]*.06,t,.2);this.osc.frequency.setTargetAtTime(42+s[20]*57,t,.3);this.filter.frequency.setTargetAtTime(170+s[20]*480+s[13]*1.1,t,.3);this.fireGain?.gain.setTargetAtTime(started&&!paused&&!muted?volume*(damageEffects?.fireLevel||0)*.16:0,t,.12)}};
function frame(now){requestAnimationFrame(frame);
 if(document.hidden){graphicsSettings?.cancel('화면이 숨겨져 검사를 중단했습니다.');last=now;nextFrameAt=now;return;}
 if(graphicsSettings?.frame(now)){last=now;nextFrameAt=now;return;}
 if(lite&&!started){last=now;return;}
 const limit=started&&!paused&&!combat?.finished?60:30;
 if(now+.5<nextFrameAt)return;
 nextFrameAt=Math.max(nextFrameAt+1000/limit,now);
 const elapsed=(now-last)/1000||0,dt=Math.min(elapsed,.1);last=now;clock+=dt;
 if((!ready&&!lite)||aircraftInspector?.active)return;
 pollPad();
 const active=started&&!paused&&!combat?.finished&&!(practice&&wasCrashed);
 if(performanceMeter.sample(elapsed,active,lite?0:+preferences.adaptive)&&!lite){
  renderer.setPixelRatio(graphics.pixelRatio(cssW,cssH,devicePixelRatio)*performanceMeter.scale);renderer.setSize(cssW,cssH,false);
 }
 const speedFactor=active?(practice?.cup?practice.speed(dt):practice?.slow ? .5 : 1):0;
 const step=1/120,simDt=dt*speedFactor;
 if(active){
  acc+=simDt;let ticks=0;
  while(acc>=step&&ticks<12){
   controls(step);
   if(playerType===16){mig23Wing??=createMig23SweepController(sim);mig23Wing.update(step,readState());}
   if(lite)sim.step(step);
   else {steerTutorialTarget();daggerDirector?.beforeStep(step);combat.step(step);updateMission(step);}
   if(practice||!flightHistory.frozen){
    const state=new Float64Array(sim.memory.buffer,sim.get_state(),104);
    flightHistory.add(state,throttle);
    if(practice)tickPractice(step,state);
   }
   if(paused){acc=0;break;}
   acc-=step;ticks++;
  }
 }
 if(lite){
  const z=(pc.down('zoom_out')?1:0)-(pc.down('zoom_in')?1:0)+padZoom;
  if(z)zoomFlight(z*dt);
  updateInstrumentPose();lite.draw(camera,practice.setup);
 }else{
  updateAircraft(dt);damageEffects.update(viewData,simDt,camera,sim,systemsData);
  updateCamera(dt);updateMissionNavigation();combat.update(simDt,camera,started);
  world.update(clock,pos,camera);effects.update(viewData,simDt,camera,humidity,started&&!combat?.finished&&!viewData[33]);
  effects.render(renderer,scene,camera);
 }
 if(active&&Math.floor(viewData[32]*3)!==Math.floor((viewData[32]-simDt)*3)){
  pathHistory.push(pos.clone());if(pathHistory.length>900)pathHistory.shift();
 }
 drawHUD();uiTime+=dt;
 if(uiTime>.1){uiTime=0;updateUI();if(!active||paused||wasCrashed)audio.quiet();else audio.update(viewData);}
}
async function boot(){installUI();aircraftTree?.refresh();document.querySelectorAll('[data-open-aircraft-tree]').forEach(b=>b.disabled=false);{const screen=new window.URLSearchParams(location.search).get('screen');if(['tree','missions'].includes(screen)){if(screen==='missions')academy?.selectTier(new window.URLSearchParams(location.search).get('tier'));setMenuStage(screen);}}try{
 const lightRequest=new URLSearchParams(location.search).get('lite')==='1';
 const canvas=$('scene');
 // Test the game's own canvas so low-memory browsers don't allocate a second context.
 const gl=lightRequest?null:canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'});
 if(gl){
 renderer=new T.WebGLRenderer({canvas,context:gl,antialias:true,logarithmicDepthBuffer:true,powerPreference:'high-performance'});renderer.setPixelRatio(graphics.pixelRatio(innerWidth,innerHeight,devicePixelRatio));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.0;renderer.outputColorSpace=T.SRGBColorSpace;scene=new T.Scene();
 }else{
  const {createInstrumentView}=await import('./practice-lite.js');lite=createInstrumentView(canvas);
 }
 camera=new T.PerspectiveCamera(48,innerWidth/innerHeight,.35,180000);resize();$('load-status').textContent='C++ 비행 물리를 준비하는 중';const response=await fetch('./flight.wasm?v=flightdeck-20261213-1-missiles-1');if(!response.ok)throw new Error('비행 모듈을 불러오지 못했습니다');const imports={env:{...Object.fromEntries(['sin','cos','sqrt','pow','exp','atan2','asin'].map(k=>[k,Math[k]])),external_terrain:heightAt}};const {instance,module}=await WebAssembly.instantiate(await response.arrayBuffer(),imports);if(!lite)await Promise.all([preloadSu35Asset(text=>$('load-status').textContent='Su-35S '+text,renderer),preloadMig29Asset(undefined,renderer)]);simulationModule=module;simulationImports=imports;sim=instance.exports;if(!sim.set_pilot_g_command)throw new Error('비행 모듈을 새로 불러와주세요');const bootAircraftType=playerType;sim.set_aircraft_type(bootAircraftType);tvc=bootAircraftType===0||bootAircraftType===10||bootAircraftType===13;systemsPanel=createSystemsPanel(sim,{onChange:refreshSystems,onInspect:()=>setInspect(true)});if(lite){enterLite();return;}
 $('load-status').textContent='맵과 비행장·기체를 준비하는 중';await new Promise(resolve=>requestAnimationFrame(resolve));aircraft=createAircraft(bootAircraftType);playerModelType=bootAircraftType;scene.add(aircraft.group);world=createWorld(scene,renderer,{oceanOnly:true});world.setMap(mapId);combat=await createCombatScene(scene,module,imports,sim,world,(energy,explosive)=>audio.impact(energy,explosive),{onPlayerRespawn:restorePlayerAfterRespawn,onPlayerHit:event=>missionRun?.hit(event)});sensorPanel=createSensorPanel(sim,combat,{toast,canAct:()=>started&&!paused&&!combat?.finished&&!viewData?.[33],onChange:updateUI});createPlayerEffects();applyGraphics(graphics.mode);buildMap();missionWorld=createMissionWorld(scene);ready=true;academy?.refresh();if(playerType!==bootAircraftType)chooseAircraft(playerType);else resetFlight();aircraftTree?.refresh();$('aircraft-selection-note').textContent=simAircraft(sim).notes;interfaceUI.refreshBrief();$('start').disabled=false;$('hangar-open').disabled=false;$('start').querySelector('span').textContent='시작';$('load-status').textContent='키보드 · 게임패드 · 터치 조종 지원';renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();graphicsSettings?.cancel('WebGL 연결이 끊겨 검사를 중단했습니다.');if(started)setPaused(true);toast('그래픽 연결이 중단되었습니다. 페이지를 새로고침해주세요')});requestAnimationFrame(time=>{frame(time);document.documentElement.setAttribute('data-raptor-ready','true');enableSchool()})}catch(error){console.error(error);$('load-status').textContent='실행 준비 실패: '+error.message;academy?.refresh();$('start').querySelector('span').textContent='페이지 새로고침';$('start').disabled=false;$('start').onclick=()=>location.reload();if(renderer){
  $('practice-quick').disabled=false;
  $('practice-quick').querySelector('span').textContent='경량 비행으로 다시 시도';
  $('practice-quick').onclick=()=>{const url=new URL(location.href);url.searchParams.set('lite','1');url.searchParams.set('screen','practice');location.href=url.href;};
 }}}
boot();
