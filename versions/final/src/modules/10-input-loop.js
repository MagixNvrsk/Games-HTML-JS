$('start-btn').onclick=()=>startChapter(save.current);
$('chapters').onclick=()=>chapterMenu(closePanel,save.current>=6?1:0);
$('help-btn').onclick=()=>openHelp(closePanel);
$('new-world').onclick=newWorld;
$('map-btn').onclick=()=>openMap(resume);$('pause-btn').onclick=pause;
$('compass').onclick=faceTarget;$('prompt').onclick=use;$('food').onclick=dropBread;
$('modal').addEventListener('click',e=>{if(e.target===$('modal')&&backAction&&modalKind!=='talk')backAction()});
function requestLock(){
 if(!playing||mobile||!worldCanvas.requestPointerLock)return;
 try{
  let q=worldCanvas.requestPointerLock();
  if(q&&q.catch)q.catch(()=>{if(!helpedLock){helpedLock=true;toast('Для обзора удерживайте кнопку мыши и тяните по экрану.')}});
 }catch(e){}
}
function look(dx,dy,touch=false){
 if(!player||!playing)return;
 const k=touch?.0045:.0029;
 player.yaw+=dx*k;player.pitch=clamp(player.pitch-dy*k,-1.22,1.25);
}
document.addEventListener('mousemove',e=>{
 if(document.pointerLockElement===worldCanvas&&playing)look(e.movementX,e.movementY);
});
worldCanvas.addEventListener('pointerdown',e=>{
 if(!playing||lookId!==null||document.pointerLockElement===worldCanvas)return;
 audio();lookId=e.pointerId;downX=lookX=e.clientX;downY=lookY=e.clientY;
 try{worldCanvas.setPointerCapture(e.pointerId)}catch(err){}
});
worldCanvas.addEventListener('pointermove',e=>{
 if(lookId!==e.pointerId||!playing||document.pointerLockElement===worldCanvas)return;
 look(e.clientX-lookX,e.clientY-lookY,e.pointerType==='touch');lookX=e.clientX;lookY=e.clientY;
});
worldCanvas.addEventListener('pointerup',e=>{
 if(!playing)return;
 if(document.pointerLockElement===worldCanvas){if(e.button===0&&(near||ride>=0))use();return}
 if(e.pointerId!==lookId)return;
 let click=hypot(e.clientX-downX,e.clientY-downY)<6;lookId=null;
 if(click){
  if(near||ride>=0)use();else if(e.pointerType!=='touch')requestLock();
 }
});
worldCanvas.addEventListener('pointercancel',()=>lookId=null);
worldCanvas.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement===worldCanvas){wasLocked=true;lookId=null}
 else if(wasLocked){wasLocked=false;if(playing&&active)pause()}
});
function moveStick(e){
 const r=$('stick').getBoundingClientRect(),x=(e.clientX-r.left-r.width/2)/(r.width*.37),y=(e.clientY-r.top-r.height/2)/(r.height*.37);
 const l=Math.max(1,hypot(x,y));joy.x=x/l;joy.y=y/l;
 $('knob').style.transform=`translate(${joy.x*37}px,${joy.y*37}px)`;
}
$('stick').addEventListener('pointerdown',e=>{
 if(!playing||stickId!==null)return;e.preventDefault();stickId=e.pointerId;
 $('stick').setPointerCapture(stickId);moveStick(e);
});
$('stick').addEventListener('pointermove',e=>{if(e.pointerId===stickId)moveStick(e)});
for(const n of['pointerup','pointercancel','lostpointercapture'])$('stick').addEventListener(n,e=>{
 if(e.pointerId===stickId){stickId=null;joy.x=joy.y=0;$('knob').style.transform=''}
});
$('t-jump').onpointerdown=e=>{e.preventDefault();jumpQueued=true};
$('t-use').onclick=use;$('t-run').onclick=()=>{touchRun=!touchRun;$('t-run').classList.toggle('on',touchRun)};
document.addEventListener('keydown',e=>{
 const k=e.code;
 if(k==='KeyF'&&!e.repeat){e.preventDefault();fullscreen();return}
 if(k==='KeyM'&&!e.repeat){toggleSound();return}
 if(loading)return;
 if(!$('modal').hidden){
  if(e.repeat)return;
  if(k==='Escape'){e.preventDefault();if(backAction)backAction();else if(modalKind==='story'&&enterAction)enterAction();return}
  if(k==='Tab'&&modalKind==='map'){e.preventDefault();if(backAction)backAction();return}
  if((k==='KeyE'||k==='Enter'||k==='Space')&&enterAction){
   if((k==='Enter'||k==='Space')&&document.activeElement?.tagName==='BUTTON'&&$('panel').contains(document.activeElement))return;
   e.preventDefault();enterAction();return;
  }
  if(modalKind==='riddle'&&/^Digit[1-3]$/.test(k))$('answer-'+(+k.slice(-1)-1))?.click();
  if(modalKind==='mechanism'&&/^Digit[1-4]$/.test(k))$('bell-'+(+k.slice(-1)-1))?.click();
  return;
 }
 if(!playing){
  if(k==='Enter'&&!e.repeat&&document.activeElement?.tagName!=='BUTTON')startChapter(save.current);
  return;
 }
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab','Escape','KeyE','KeyB','KeyQ','KeyP'].includes(k))e.preventDefault();
 keys[k]=true;if(e.repeat)return;
 if(k==='Escape'||k==='KeyP'){pause();return}
 if(k==='Tab'){openMap(resume);return}
 if(k==='Space')jumpQueued=true;
 if(k==='KeyE')use();
 if(k==='KeyB')dropBread();
 if(k==='KeyQ')faceTarget();
});
document.addEventListener('keyup',e=>{keys[e.code]=false});
window.addEventListener('blur',()=>{clearControls();if(active&&playing)persist()});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden&&active){persist();if(playing)pause()}
 frameTime=performance.now();
});
window.addEventListener('pagehide',()=>{if(active)persist()});
function resizeGame(){
 let ratio=Math.min(devicePixelRatio||1,mobile?1.35:1.6);
 if(initialized&&!gl)ratio=.8;
 const w=Math.max(1,Math.round(W*ratio)),h=Math.max(1,Math.round(H*ratio));
 if(worldCanvas.width!==w||worldCanvas.height!==h){worldCanvas.width=w;worldCanvas.height=h}
 let ratio2=Math.min(devicePixelRatio||1,1.6);
 for(let c of [skyCanvas,effects]){
  c.width=Math.round(W*ratio2);c.height=Math.round(H*ratio2);
 }
}
function resize(){
 W=Math.max(1,innerWidth);H=Math.max(1,innerHeight);DPR=Math.min(2,devicePixelRatio||1);
 for(let c of [art,fx]){c.width=Math.round(W*DPR);c.height=Math.round(H*DPR)}
 if(!active){paintCover();paintFx(performance.now()*.001)}
 resizeGame();if(active){renderWorld();refreshHUD()}
}
window.addEventListener('resize',resize);
window.addEventListener('orientationchange',()=>setTimeout(resize,200));
let lastCover=0;
function loop(now){
 requestAnimationFrame(loop);
 if(document.hidden)return;
 let dt=clamp((now-frameTime)/1000,0,.05);frameTime=now;
 updateGamepad();
 if(!active){
  if(!reduceMotion&&now-lastCover>32&&$('modal').hidden){paintFx(now*.001);lastCover=now}
  return;
 }
 if(loading||!playing)return;
 if(pinnedOverride&&targetId===pinnedOverride){
  let p=getPoint(pinnedOverride);
  if(!p||hypot(player.x-p.x,player.z-p.z)<3.4){pinnedOverride='';targetId=''}
 }
 advance(dt);
 if(playing)renderWorld();
}
titleUpdate();resize();requestAnimationFrame(loop);
})();
