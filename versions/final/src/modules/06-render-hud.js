/* Небо, компас и световые эффекты */
const stars=Array.from({length:260},(_,i)=>{let r=rng(i*13+9);return [r()*TAU,r()*1.45,.45+r()*1.15]});
function setupCamera(){
 const p=player,c=cos(p.pitch),s=sin(p.pitch),a=sin(p.yaw),b=cos(p.yaw);
 camera.x=p.x;camera.y=p.eye+(p.grounded?sin(p.bob)*.035:0);camera.z=p.z;
 camera.v=[a*c,s,-b*c];camera.r=[b,0,a];camera.u=[-a*s,c,b*s];
 camera.f=Math.min(H*.765,W*.99);
}
function drawSky(){
 const c=skyCanvas.getContext('2d');
 c.setTransform(skyCanvas.width/W,0,0,skyCanvas.height/H,0,0);
 let phase=mod(.29+D.time/480,1),alt=sin((phase-.21)*TAU);
 let day=clamp((alt+.21)*1.51,0,1);
 if(level===10&&!D.fire)day=.16;
 night=1-day;
 let skyTop=rgb(B[7]),skyBottom=rgb(B[8]);
 let sunwarm=Math.max(0,1-abs(alt-.24)*1.55)*day;
 fog=skyBottom.map((v,i)=>mix([.14,.24,.36][i],mix(v,[1,.76,.55][i],sunwarm*.64),day));
 ambient=[.48+.55*day,.59+.43*day,.79+.2*day];
 far=level===1?138:level===4?155:177;
 let top=skyTop.map((v,i)=>mix([.035,.081,.19][i],v,day));
 let horizon=H/2+Math.tan(player.pitch)*camera.f;
 let g=c.createLinearGradient(0,horizon-H*.68,0,horizon+H*.055);
 g.addColorStop(0,cssRGB(top));g.addColorStop(.72,cssRGB(top.map((v,i)=>mix(v,fog[i],.52))));g.addColorStop(1,cssRGB(fog));
 c.fillStyle=g;c.fillRect(0,0,W,H);
 if(night>.23){
  c.fillStyle=`rgba(255,248,212,${night*.9})`;
  for(let [a,b,r] of stars){
   let d=diff(a,player.yaw),x=W/2+Math.tan(d)*camera.f;
   if(abs(d)>1.45||x<0||x>W)continue;
   let y=horizon-Math.tan(b)*camera.f*.77;
   if(y>0&&y<H){c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
  }
 }
 if((level===4||level===10)&&night>.2){
  for(let j=0;j<3;j++){
   c.beginPath();
   for(let x=-5;x<=W+20;x+=16){
    let y=horizon-H*(.4+j*.07)+sin(x*.008+time*.13+j+player.yaw)*H*.09;
    if(x<0)c.moveTo(x,y);else c.lineTo(x,y);
   }
   c.strokeStyle=`rgba(${j===1?'141,136,244':'81,235,195'},${night*.14})`;c.lineWidth=42;c.stroke();
  }
 }
 const sunA=.38+(phase-.29)*TAU;
 let da=diff(sunA+(night>.55?PI:0),player.yaw);
 if(abs(da)<1.55){
  let sx=W/2+Math.tan(da)*camera.f,sy=horizon-(.09+abs(alt)*.62)*camera.f/Math.max(.5,cos(da));
  const rad=Math.max(21,H*(night>.55?.035:.047));
  let glow=c.createRadialGradient(sx,sy,0,sx,sy,rad*5.5);
  glow.addColorStop(0,night>.55?'#c4e6ffbd':'#fffcd1');glow.addColorStop(.3,night>.55?'#a8d8ff29':'#ffe58c64');glow.addColorStop(1,'#ffe69700');
  c.fillStyle=glow;c.fillRect(sx-rad*6,sy-rad*6,rad*12,rad*12);
  c.fillStyle=night>.55?'#eef8ff':'#fffbd0';c.beginPath();c.arc(sx,sy,rad,0,TAU);c.fill();
 }
 if(day>.2){
  for(let i=0;i<19;i++){
   let a=i*TAU/19+time*.002+phaseShift;
   let q=diff(a,player.yaw);if(abs(q)>1.4)continue;
   let x=W*.5+Math.tan(q)*camera.f,y=horizon-H*(.12+(i*17%11)*.037);
   let s=(.055+(i%3)*.026)*H;
   c.fillStyle=`rgba(255,246,220,${.23+day*.25})`;
   c.beginPath();
   for(let j=-2;j<=2;j++)c.ellipse(x+j*s*.6,y-abs(j%2)*s*.1,s*(.85-abs(j)*.12),s*(.28+(j===0?.21:0)),0,0,TAU);
   c.fill();
  }
 }
}
function rounded(c,x,y,w,h,r){
 c.beginPath();if(c.roundRect)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h);
}
function drawEffects(){
 const c=effects.getContext('2d');
 c.setTransform(effects.width/W,0,0,effects.height/H,0,0);c.clearRect(0,0,W,H);
 function halo(x,y,r,color){
  if(!Number.isFinite(r)||r<=0)return;
  let g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+'d0');g.addColorStop(.27,color+'66');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
 }
 c.save();c.globalCompositeOperation='screen';
 for(let q of glows){
  if(!q.visible())continue;
  let p=project(q.p.x,q.p.y+q.h,q.p.z);if(!p||p.d>65&&q.size<8||p.x< -100||p.x>W+100)continue;
  let r=clamp(camera.f*q.size/p.d*.53,3,125);
  c.globalAlpha=q.size>6?.78:.44+.09*sin(time*2.4);
  halo(p.x,p.y,r,q.color);
 }
 if(D.fire){
  let p=project(0,sites.tower.y+13.5,0);
  if(p){
   let w=clamp(camera.f/p.d*2.1,4,42);
   let g=c.createLinearGradient(p.x-w,0,p.x+w,0);
   g.addColorStop(0,'#ffdf7200');g.addColorStop(.5,'#ffe0899c');g.addColorStop(1,'#ffdf7200');
   c.fillStyle=g;c.fillRect(p.x-w,0,w*2,Math.max(0,p.y));
  }
 }
 for(let q of particles){
  let p=project(q.x,q.y,q.z);if(!p)continue;
  c.globalAlpha=clamp(q.life*2,0,1);halo(p.x,p.y,8,'#ffd675');
  c.fillStyle='#fff2b6';c.beginPath();c.arc(p.x,p.y,2.1,0,TAU);c.fill();
 }
 c.restore();
 if(level===4||level===6||level===9||night>.35){
  let snow=level===4;
  for(let i=0;i<(snow?190:75);i++){
   let x=mod(i*173.53+sin(time*.4+i)*36-player.yaw*96,W),y=mod(i*417.77+time*(snow?24+i%21:7)*1.1+player.pitch*70,H);
   c.fillStyle=snow?'#ffffffb0':level===9?'#ffdee2ba':night>.35?'#f3ff8e95':'#eac8ff92';
   c.beginPath();c.ellipse(x,y,snow?1.5:2.1,snow?1.5:1.1,i+time,0,TAU);c.fill();
  }
 }
 const target=goalPoint();
 const drawLabel=(p,name,color,bright=false)=>{
  if(!p||p.x<-10||p.x>W+10||p.y<30||p.y>H-20)return;
  let size=mobile?11:12;c.font=`600 ${size}px Arial`;c.textAlign='center';c.textBaseline='middle';
  const w=c.measureText(name).width+20;
  if(abs(p.x-W*.5)<20&&abs(p.y-H*.5)<26)return;
  let x=clamp(p.x,w/2+4,W-w/2-4);
  rounded(c,x-w/2,p.y-13,w,25,7);c.fillStyle=bright?'#153d3eea':'#0d2e35ce';c.fill();
  c.strokeStyle=bright?'#f5cb7ba8':'#faebbd45';c.lineWidth=1;c.stroke();
  c.fillStyle=color;c.fillText(name,x,p.y);
 };
 for(let q of labels){
  if(!q.visible())continue;
  let d=hypot(q.p.x-player.x,q.p.z-player.z);if(d>q.max||d<1.25)continue;
  drawLabel(project(q.p.x,q.p.y+q.h,q.p.z),q.text(),q.color);
 }
 if(target){
  let d=hypot(target.x-player.x,target.z-player.z);
  let p=project(target.x,target.y+(d>18?4:2.2),target.z);
  if(p&&d>5.3&&p.x>15&&p.x<W-15&&p.y>45&&p.y<H-30){
   c.save();c.translate(p.x,p.y+sin(time*2)*3);c.rotate(PI/4);
   c.fillStyle='#16363cc9';c.strokeStyle='#ffe6a0';c.lineWidth=2;
   c.fillRect(-8,-8,16,16);c.strokeRect(-8,-8,16,16);
   c.fillStyle='#ffca65';c.fillRect(-3,-3,6,6);c.restore();
  }
 }
 if(ride>=0){
  c.save();c.translate(W*.5,H+sin(player.bob)*5);
  let s=Math.min(W/650,H/600);c.scale(s,s);
  if(vehicles[ride].kind==='horse'){
   c.fillStyle='#6b3c2b';c.beginPath();c.ellipse(0,12,68,104,0,0,TAU);c.fill();
   for(let a of[-1,1]){
    c.fillStyle='#8f5131';c.beginPath();c.moveTo(a*21,-72);c.lineTo(a*53,-133);c.lineTo(a*63,-64);c.fill();
    c.fillStyle='#553426';c.beginPath();c.moveTo(a*33,-73);c.lineTo(a*52,-117);c.lineTo(a*53,-70);c.fill();
   }
   c.strokeStyle='#e2aa5d';c.lineWidth=5;c.beginPath();c.moveTo(-60,-28);c.quadraticCurveTo(0,-50,60,-28);c.stroke();
  }else{
   c.fillStyle='#b57b43';c.fillRect(-220,-38,440,41);
   c.fillStyle='#71442e';c.fillRect(-220,-12,440,12);
   c.fillStyle='#f5c568';c.fillRect(-16,-46,32,13);
  }
  c.restore();
 }
 const edge=LIMIT-Math.max(abs(player.x),abs(player.z));
 if(edge<9){
  c.fillStyle=`rgba(111,224,231,${(1-edge/9)*.135})`;c.fillRect(0,0,W,H);
  for(let i=0;i<18;i++){let x=mod(i*117+sin(time+i)*24,W);c.fillStyle=`rgba(175,254,246,${(1-edge/9)*.12})`;c.fillRect(x,0,2,H)}
 }
 let vignette=c.createRadialGradient(W/2,H*.5,Math.min(H,W)*.25,W/2,H/2,hypot(W,H)*.58);
 vignette.addColorStop(0,'#061c2300');vignette.addColorStop(1,'#041a293e');c.fillStyle=vignette;c.fillRect(0,0,W,H);
}
function renderWorld(){if(!active||!player)return;setupCamera();drawSky();drawScene();drawEffects()}
function setText(id,v){if($(id).textContent!==v)$(id).textContent=v}
function setHtml(id,v){if($(id)._html!==v){$(id)._html=v;$(id).innerHTML=v}}
function refreshHUD(){
 if(!active||!player)return;
 setText('area-chapter','Глава '+roman[level]+' / XII');
 setText('area-name',C.name);
 let phase=mod(.29+D.time/480,1),day=phase<.2||phase>.76?'Ночь':phase<.39?'Утро':phase<.62?'День':'Вечер';
 if(level===10&&!D.fire)day='Звёздная ночь';
 setHtml('area-day',I(day.includes('ночь')||day==='Ночь'?'moon':'sun',13)+day+' · день '+(1+Math.floor(D.time/480)));
 setText('lamp-count',Math.min(3,lights())+' / 3'+(lights()>3?' +'+(lights()-3):''));
 setText('hearts','♥'.repeat(D.hp)+'♡'.repeat(3-D.hp));
 setHtml('score',I('spark',16)+scoreAll());
 setHtml('food',I('bread',17)+D.food);
 $('stamina').style.width=player.stamina+'%';
 $('ride-note').hidden=ride<0;
 if(ride>=0)setText('ride-note',(vehicles[ride].kind==='horse'?'В седле':'Ветряная повозка')+' · E — сойти');
 let heading,sub;
 if(D.watch){heading='Пройдите через ворота';sub='Дорога открыта. Можно задержаться и собрать оставшиеся страницы.'}
 else if(D.fire){heading='Поговорите с Элиасом';sub='Он ждёт у северных ворот, за деревянным мостом.'}
 else if(lights()>=3&&level>=6&&!(D.puz&4)){heading='Настройте зеркало';sub='Разгадайте механизм «'+MECH[level%4]+'». Он откроет путь свету.'}
 else if(lights()>=3){heading='Зажгите маяк';sub='Вернитесь к высокой башне в центре долины.'}
 else if(!D.met&&lights()===0){heading='Познакомьтесь: '+C.host;sub='Хранитель долины подскажет, где искать огоньки.'}
 else{heading='Соберите три фонарика';sub='Ищите свет у мельницы, колодца и в роще или решайте загадки.'}
 setText('objective-main',heading);setText('objective-sub',sub);
 let p=goalPoint();
 if(p){
  let x=p.x-player.x,z=p.z-player.z,a=diff(Math.atan2(x,-z),player.yaw);
  $('needle').style.transform=`rotate(${a}rad)`;
  setText('compass-name',p.name);setText('compass-dist',Math.round(hypot(x,z))+' м');
 }
 let prompt=ride>=0?'Сойти с транспорта':near?near.label():'';
 $('prompt').hidden=!prompt;$('reticle').classList.toggle('on',!!prompt);
 if(prompt)setHtml('prompt',(mobile?'':'<i class="key">E</i>')+prompt);
 setText('t-use',ride>=0?'Сойти':'Действие');
}

/* Окна и книга путешествия */
let backAction=null,enterAction=null,patternTimers=[],modalKind='',wasLocked=false;
