/* Управление и игровой процесс */
const keys={},joy={x:0,y:0},gamepad={x:0,y:0,lookX:0,lookY:0,run:false};
let gamepadPrev=new Map(),activeGamepadIndex=null,gamepadConnected=false;
let touchRun=false,jumpQueued=false,lookId=null,stickId=null,lookX=0,lookY=0,downX=0,downY=0;
let particles=[],bannerTimer=0,wallTimer=0,ambientTimer=0,autoSave=0,helpedLock=false;
function clearControls(){
 for(let k in keys)delete keys[k];
 joy.x=joy.y=0;gamepad.x=gamepad.y=gamepad.lookX=gamepad.lookY=0;gamepad.run=false;stickId=null;lookId=null;touchRun=false;jumpQueued=false;
 $('knob').style.transform='';$('t-run').classList.remove('on');
}

let gamepadNavAxisX=0,gamepadNavAxisY=0;
function gamepadNavigate(pad,pressed){
 const axes=pad.axes||[],x=Number(axes[0])||0,y=Number(axes[1])||0;
 let direction=0;
 if(pressed(12)||(y<-.55&&gamepadNavAxisY>=-.55))direction=-1;
 else if(pressed(13)||(y>.55&&gamepadNavAxisY<=.55))direction=1;
 else if(pressed(14)||(x<-.55&&gamepadNavAxisX>=-.55))direction=-1;
 else if(pressed(15)||(x>.55&&gamepadNavAxisX<=.55))direction=1;
 gamepadNavAxisX=x;gamepadNavAxisY=y;
 const buttons=[...document.querySelectorAll('button:not(:disabled),[role="button"],a[href]')].filter(el=>el.getClientRects().length&&!el.classList.contains('close')&&getComputedStyle(el).visibility!=='hidden');
 if(direction&&buttons.length){
  let index=buttons.indexOf(document.activeElement);
  index=index<0?(direction>0?0:buttons.length-1):(index+direction+buttons.length)%buttons.length;
  buttons[index].focus();
 }
 if(pressed(0)){
  let target=buttons.includes(document.activeElement)?document.activeElement:(buttons.includes(document.querySelector('#start-btn'))?document.querySelector('#start-btn'):buttons[0]);
  if(target){target.focus();target.click()}
 }
 if(pressed(1))gamepadBack();
}

function gamepadBack(){
 if(!$('modal').hidden){
  if(backAction){backAction();return}
  const close=$('panel').querySelector('.close');
  if(close){close.click();return}
  if(enterAction){enterAction();return}
  closePanel();return;
 }
 if(active&&playing)pause();
}
function updateGamepad(){
 const pads=Array.from(navigator.getGamepads?.()||[]);
 gamepadConnected=pads.some(p=>!!p&&p.connected!==false);
 document.body.classList.toggle('gamepad-connected',gamepadConnected);
 const selection=selectGamepadByFirstButtonPress(pads,gamepadPrev,activeGamepadIndex);
 gamepadPrev=selection.previousStates;activeGamepadIndex=selection.activeIndex;
 const pad=selection.pad;
 if(!pad){gamepad.x=gamepad.y=gamepad.lookX=gamepad.lookY=0;gamepad.run=false;gamepadNavAxisX=gamepadNavAxisY=0;return}
 const axis=v=>{v=Number(v)||0;const a=Math.abs(v);return a<.16?0:Math.sign(v)*Math.min(1,(a-.16)/.84)};
 const b=pad.buttons||[],down=i=>!!(b[i]&&(b[i].pressed||b[i].value>.55));
 const pressed=i=>!!selection.pressedButtons[i];
 if(!active||!playing||!$('modal').hidden){
  gamepad.x=gamepad.y=gamepad.lookX=gamepad.lookY=0;gamepad.run=false;
  gamepadNavigate(pad,pressed);return;
 }
 gamepad.x=clamp(axis(pad.axes?.[0])+(down(15)?1:0)-(down(14)?1:0),-1,1);
 gamepad.y=clamp(axis(pad.axes?.[1])+(down(13)?1:0)-(down(12)?1:0),-1,1);
 gamepad.lookX=axis(pad.axes?.[2]);gamepad.lookY=axis(pad.axes?.[3]);
 gamepad.run=down(4)||down(5)||down(7)||down(10);
 if(pressed(0))jumpQueued=true;
 if(pressed(2))use();
 if(pressed(3))dropBread();
 if(pressed(1))faceTarget();
 if(pressed(8))openMap(resume);
 if(pressed(9))pause();
}

function progress(msg){
 targetId='';persist();refreshHUD();toast(msg);
}
function rewardBurst(x,y,z,n=20){
 for(let i=0;i<n;i++)particles.push({x,y,z,vx:(Math.random()-.5)*3,vy:1+Math.random()*3,vz:(Math.random()-.5)*3,life:.6+Math.random()*.9});
}
function banner(title,sub){
 $('banner-num').textContent='Глава '+roman[level]+' · Книга '+(level<6?'I':'II');
 $('banner-title').textContent=title;$('banner-sub').textContent=sub;
 $('chapter-banner').classList.add('show');clearTimeout(bannerTimer);
 bannerTimer=setTimeout(()=>$('chapter-banner').classList.remove('show'),3300);
}
function keeperTalk(){
 if(D.fire){talk(C.host,C.role,[C.after]);return}
 D.met=true;targetId='';persist();
 talk(C.host,C.role,[...C.say,'Круг статуй хранит ещё один огонёк. Запомни: '+C.clue+' Порядок я запишу в твоём дневнике.']);
}
function watchTalk(){
 if(!D.fire)return;
 const special=bits(D.page)===3?['Ты нашёл все три записи этой долины. Странно слышать свои мысли вслух, но теперь мне легче идти дальше.']:[];
 const lines=[C.watch,...(level<6?special:[])];
 if(level===5&&total('page')>=15)lines.push('Ты собрал почти весь мой дневник. Возьми нитки, которые оставили хранители: из них получается парус. Он поможет нам пересечь туман.');
 if(level===11)lines.push('Я напишу ответ. Только помоги мне решить, как его отправить. Идём к воротам.');
 talk(level===0?'Ночной Сторож':'Элиас',level<6?'Ночной Сторож':'Спутник рассвета',lines,()=>{
  D.watch=true;targetId='gate';persist();resume();chord([330,494,659],.1);
  toast('Ворота открылись. Пройдите через них или '+(gamepadConnected?'нажмите X рядом.':'нажмите E рядом.'));
 });
}
function touchStatue(i){
 if(C.order.slice(0,D.step).includes(i)){toast('Статуя уже светится. '+D.step+' / 3');return}
 if(C.order[D.step]===i){
  D.step++;tone(330+D.step*120,.67,'triangle',.14);persist();
  if(D.step===3){solvePuzzle(2,'Статуи запели в унисон!');return}
  toast('Статуя откликнулась! '+D.step+' / 3'+(D.met?' · Далее: '+C.statues[C.order[D.step]]:''));
 }else{
  D.step=0;persist();tone(149,.32,'triangle',.15,0,82);
  toast('Огоньки погасли. '+(D.met?'Порядок: '+orderText():C.clue),5200);
 }
}
function solvePuzzle(flag,msg){
 if(D.puz&flag)return;
 D.puz|=flag;D.hp=3;player.stamina=100;
 if(flag===2)D.step=3;
 clearPattern();chord([392,494,587,784,988],.095,.65);
 rewardBurst(player.x+sin(player.yaw)*2,player.y+1.3,player.z-cos(player.yaw)*2,27);
 targetId='';persist();
 if(!playing)resume();
 refreshHUD();
 toast(msg+' Фонарик получен · +25 искр'+(flag===4&&level>=6?' · Зеркало настроено!':''),4400);
}
function dropBread(){
 if(!playing)return;
 if(D.food<=0){toast('Хлеб закончился. Возьмите ещё на ферме.');targetId='bread';return}
 D.food--;
 let g=sites.grove,x=player.x+sin(player.yaw)*3.4,z=player.z-cos(player.yaw)*3.4;
 if(hypot(player.x-g.x,player.z-g.z)<19){
  x=g.x-6.8;z=g.z+6.7;
 }else if(hypot(player.x-g.x,player.z-g.z)>25){
  toast('Звери обрадуются угощению. Чтобы отвлечь гусей, бросьте хлеб рядом с рощей.');
 }
 breadDrop={x,z,y:floorY(x,z),t:25};
 hiss(.15,.13,450);persist();
 if(hypot(player.x-g.x,player.z-g.z)<24)toast('Гуси побежали за хлебом. У вас есть время забрать фонарик!');
}
function findNear(){
 if(!player)return null;
 let best=null,v=1e6;
 const dx=sin(player.yaw),dz=-cos(player.yaw);
 for(let a of actions){
  if(!a.on())continue;
  const p=a.p,x=p.x-player.x,z=p.z-player.z,d=hypot(x,z);
  if(d>a.range||abs(player.y+1.1-p.y)>2.38)continue;
  let n=d+(1-(x*dx+z*dz)/Math.max(.001,d))*.52;
  if(n<v){v=n;best=a}
 }
 return best;
}
function use(){
 if(!playing)return;
 audio();
 if(ride>=0){dismount();return}
 near=findNear();
 if(near){near.use();refreshHUD()}
 else toast('Подойдите ближе к огоньку, жителю или памятнику. Карта открывается клавишей Tab.',2200);
}
function hurt(){
 if(player.invuln>0||ride>=0)return;
 player.invuln=2.6;D.hp=Math.max(0,D.hp-1);tone(170,.32,'triangle',.22,0,75);
 $('hurt').classList.add('show');setTimeout(()=>$('hurt').classList.remove('show'),115);
 if(!D.hp){gameOver();return}
 toast('Гуси щиплются! Бросьте хлеб в стороне — B.');persist();
}
function gameOver(){
 playing=false;
 panel(`<div class="badge">${I('moon',35)}</div><div class="eyebrow">Не всё потеряно</div><h2>Пора передохнуть</h2><p>Силы закончились. Жители отнесли вас к началу тропы. Все найденные фонарики, страницы и решённые загадки останутся с вами.</p>${stats()}<div class="stack"><button class="primary" id="retry">Вернуться в долину ${I('arrow')}</button><button class="soft" id="dead-home">Главное меню</button></div>`,'center',null,respawn);
 $('retry').onclick=respawn;$('dead-home').onclick=()=>{D.hp=3;player.x=0;player.z=69;goHome()};
}
function respawn(){
 D.hp=3;D.food=Math.max(D.food,2);player.x=0;player.z=69;player.y=floorY(0,69);player.eye=player.y+1.68;player.yaw=0;player.pitch=-.05;
 player.vx=player.vz=player.vy=0;player.invuln=4;player.grounded=true;ride=-1;targetId='';persist();resume();
}
function goalPoint(){
 let pinned=targetId&&getPoint(targetId);
 if(pinned&&pinned.visible()&&!pinned.done())return pinned;
 targetId='';
 let id;
 if(D.fire)id=D.watch?'gate':'watch';
 else if(!D.met&&lights()===0)id='keeper';
 else if(lights()>=3)id=level>=6&&!(D.puz&4)?'gear':'tower';
 else{
  let candidates=['stone','lamp1','statues','ramp','lamp2','gear'].map(getPoint).filter(p=>p&&!p.done());
  candidates.sort((a,b)=>hypot(a.x-player.x,a.z-player.z)-hypot(b.x-player.x,b.z-player.z));
  id=candidates[0]?.id||'tower';
 }
 if(id==='ramp'){
  let r=getPoint('ramp');
  if(hypot(r.x-player.x,r.z-player.z)<4||player.y>sites.mill.y+1&&hypot(player.x-sites.mill.x,player.z-sites.mill.z)<12)id='lamp0';
 }
 return getPoint(id)||getPoint('tower');
}
function faceTarget(){
 if(!playing)return;
 let p=goalPoint();if(!p)return;
 player.yaw=Math.atan2(p.x-player.x,player.z-p.z);
 let d=hypot(p.x-player.x,p.z-player.z);player.pitch=clamp(Math.atan2(p.y+.7-player.eye,Math.max(3,d)),-.35,.24);
 tone(720,.12,'sine',.035);
}
function advancePlayer(dt){
 let p=player;
 p.yaw+=((keys.ArrowRight?1:0)-(keys.ArrowLeft?1:0))*dt*1.85-gamepad.lookX*dt*2.35;
 p.pitch=clamp(p.pitch+((keys.KeyI?1:0)-(keys.KeyK?1:0))*dt*1.4-gamepad.lookY*dt*1.7,-1.22,1.25);
 let ix=(keys.KeyD?1:0)-(keys.KeyA?1:0)+joy.x+gamepad.x,iz=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-joy.y-gamepad.y;
 let len=hypot(ix,iz);if(len>1){ix/=len;iz/=len}
 const run=(keys.ShiftLeft||keys.ShiftRight||touchRun||gamepad.run)&&len>.1&&!p.tired;
 if(run){p.stamina=Math.max(0,p.stamina-dt*(ride<0?17:7));if(p.stamina<=0)p.tired=true}
 else{p.stamina=Math.min(100,p.stamina+dt*(len>.1?10:18));if(p.stamina>24)p.tired=false}
 const wet=p.y<.01&&level!==4,sp=(ride<0?(run?9.8:5.55):vehicles[ride].kind==='horse'?(run?17:10.2):(run?19:11.8))*(wet?.54:1);
 const s=sin(p.yaw),c=cos(p.yaw),k=1-Math.exp(-dt*(p.grounded?(ride<0?14:6):4.4));
 p.vx=mix(p.vx,(s*iz+c*ix)*sp,k);p.vz=mix(p.vz,(-c*iz+s*ix)*sp,k);
 if(jumpQueued&&p.grounded){p.vy=ride<0?6.9:vehicles[ride].kind==='horse'?8:4.3;p.grounded=false;tone(263,.15,'sine',.05,0,453)}
 jumpQueued=false;
 let vx=p.vx*dt,vz=p.vz*dt,n=Math.max(1,Math.ceil(hypot(vx,vz)/.17));
 const ox=p.x,oz=p.z;
 for(let i=0;i<n;i++){
  let x=clamp(p.x+vx/n,-LIMIT,LIMIT),z=clamp(p.z+vz/n,-LIMIT,LIMIT);
  let groundX=floorY(x,p.z);
  if(!blocked(x,p.z,p.y)&&groundX<=p.y+.54)p.x=x;
  let groundZ=floorY(p.x,z);
  if(!blocked(p.x,z,p.y)&&groundZ<=p.y+.54)p.z=z;
  let floor=floorY(p.x,p.z);
  if(p.grounded){
   if(floor>=p.y-.55)p.y=floor;
   else{p.grounded=false;p.vy=0}
  }
 }
 if(!p.grounded){
  p.vy-=19.5*dt;p.y+=p.vy*dt;
  let floor=floorY(p.x,p.z);
  if(p.y<=floor){p.y=floor;p.vy=0;p.grounded=true;hiss(.08,.055,700)}
 }
 let moved=hypot(p.x-ox,p.z-oz);
 if(moved>.002&&p.grounded){
  p.bob+=moved*(ride<0?3.15:1.85);p.steps+=moved;
  if(p.steps>(ride<0?1.85:2.62)){
   p.steps=0;hiss(.08,wet?.09:.041,wet?480:880+Math.random()*450);
   if(ride>=0)tone(105,.09,'triangle',.055,0,71);
  }
 }
 let y=p.y+1.68+(ride<0?0:vehicles[ride].kind==='horse'?1.04:.62);
 p.eye=mix(p.eye,y,1-Math.exp(-dt*19));
 p.invuln=Math.max(0,p.invuln-dt);
 wallTimer-=dt;
 if(Math.max(abs(p.x),abs(p.z))>106&&wallTimer<0){
  toast('За мерцающей стеной дороги пока нет. Возвращайтесь в долину.');wallTimer=6;
 }
 if(D.watch&&abs(p.x-gateSite.x)<3.35&&p.z<gateSite.z-.6){
  p.z=gateSite.z+3.7;finishChapter();return;
 }
 for(let q of coins){
  if(!(D.coins&(1<<q.i))&&hypot(q.x-p.x,q.z-p.z)<1.33&&abs(q.y-p.y)<2.8){
   D.coins|=1<<q.i;tone(1130+q.i*6,.18,'sine',.062,0,1510);
   rewardBurst(q.x,q.y,q.z,5);
  }
 }
}
function advanceLife(dt){
 if(breadDrop){breadDrop.t-=dt;if(breadDrop.t<=0)breadDrop=null}
 for(let g of geese){
  let fed=breadDrop&&hypot(g.x-breadDrop.x,g.z-breadDrop.z)<27;
  let d=hypot(player.x-g.x,player.z-g.z);
  let chasing=!fed&&d<7.3&&hypot(player.x-sites.grove.x,player.z-sites.grove.z)<12&&!(D.lam&4);
  let x=fed?breadDrop.x+cos(g.phase)*.79:chasing?player.x:g.hx+sin(time*.54+g.phase)*1.15;
  let z=fed?breadDrop.z+sin(g.phase)*.79:chasing?player.z:g.hz+cos(time*.61+g.phase)*1.05;
  let X=x-g.x,Z=z-g.z,len=hypot(X,Z);
  if(len>.11){
   let speed=Math.min(len,dt*(fed?4.3:chasing?2.68:1.03));
   g.x+=X/len*speed;g.z+=Z/len*speed;g.angle=Math.atan2(X,Z);
  }
  if(chasing&&d<1.12){
   if(player.invuln<=0)tone(349,.17,'square',.035,0,230);
   hurt();if(!playing)return;
  }
 }
 for(let q of creatures){
  let tx=q.hx+sin(time*.27+q.phase)*2.8,tz=q.hz+cos(time*.28+q.phase)*2.1;
  if(breadDrop&&hypot(q.x-breadDrop.x,q.z-breadDrop.z)<13){tx=breadDrop.x;tz=breadDrop.z}
  let x=tx-q.x,z=tz-q.z,d=hypot(x,z);
  if(d>.22){q.x+=x/d*dt*.55;q.z+=z/d*dt*.55;q.angle=Math.atan2(x,z)}
  q.y=floorY(q.x,q.z);
 }
 for(let h of houses)h.rot=mix(h.rot,h.open?1.6:0,1-Math.exp(-dt*9));
 for(let p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vy-=dt*2.4;p.life-=dt}
 particles=particles.filter(p=>p.life>0);
}
function advance(dt){
 time+=dt;D.time+=dt;
 advancePlayer(dt);if(!playing)return;
 advanceLife(dt);if(!playing)return;
 near=findNear();refreshHUD();
 ambientTimer-=dt;
 if(ambientTimer<=0){
  ambientTimer=4+Math.random()*8;
  if(night<.5&&level!==4){
   let a=1050+Math.random()*510;tone(a,.17,'sine',.021,0,a*1.22);tone(a*1.2,.2,'sine',.017,.21,a);
  }else tone(370,.8,'sine',.012);
 }
 autoSave+=dt;if(autoSave>4.5){autoSave=0;persist()}
}

