function blank(){return {started:false,lam:0,puz:0,page:0,coins:0,pet:0,hp:3,food:2,step:0,met:false,fire:false,watch:false,done:false,reveal:false,doors:0,time:0,pos:null,vehicles:null,tries:0}}
function fresh(){return {version:4,seed:makeSeed(),current:0,sound:true,levels:CH.map(blank),ending:''}}
const SAVE='valleys.dawn.letters.v4';
const saveStore=createSaveStore({
 getStorage:()=>window.localStorage,
 key:SAVE,
 validate:s=>!!(s&&s.version===4&&Array.isArray(s.levels)&&s.levels.length===12)
});
let save=saveStore.read(fresh),storageOK=saveStore.available;
let level=clamp(save.current|0,0,11),D=save.levels[level],C=CH[level],B=PAL[level];
let active=false,playing=false,loading=false,player=null,ride=-1;
let W=innerWidth,H=innerHeight,DPR=1,frameTime=0,time=0;
const total=key=>save.levels.reduce((v,d)=>v+bits(d[key]),0);
function chapterScore(d){return bits(d.lam)*10+bits(d.puz)*25+bits(d.page)*12+bits(d.coins)+bits(d.pet)*3+(d.fire?40:0)+(d.done?50:0)}
const scoreAll=()=>save.levels.reduce((n,d)=>n+chapterScore(d),0);
const lights=()=>bits(D.lam)+bits(D.puz);
const canLight=()=>lights()>=3&&(level<6||!!(D.puz&4));
const orderText=()=>C.order.map(n=>C.statues[n]).join(' → ');
let saveTimer=0;
function persist(){
 if(active&&player){
  D.pos=[player.x,player.z,player.yaw,player.pitch];
  if(vehicles.length)D.vehicles=vehicles.map(v=>[v.x,v.z]);
 }
 storageOK=saveStore.write(save);
}
let toastTimer=0;
function toast(text,ms=3300){
 $('toast').textContent=text;$('toast').classList.add('show');clearTimeout(toastTimer);
 toastTimer=setTimeout(()=>$('toast').classList.remove('show'),ms);
}
let ac=null,master=null,noiseBuffer=null;
function audio(){
 if(!save.sound)return;
 try{
  if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();master=ac.createGain();master.gain.value=.42;master.connect(ac.destination)}
  if(ac.state==='suspended')ac.resume().catch(()=>{});
 }catch(e){}
}
function tone(freq,d=.3,type='sine',volume=.1,delay=0,end=0){
 if(!ac||!save.sound)return;
 const t=ac.currentTime+delay,o=ac.createOscillator(),g=ac.createGain();
 o.type=type;o.frequency.setValueAtTime(freq,t);
 if(end)o.frequency.exponentialRampToValueAtTime(end,t+d);
 g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(volume,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(g);g.connect(master);o.start(t);o.stop(t+d+.02);
}
function hiss(d=.1,v=.08,freq=950){
 if(!ac||!save.sound)return;
 if(!noiseBuffer){noiseBuffer=ac.createBuffer(1,Math.floor(ac.sampleRate*.6),ac.sampleRate);let a=noiseBuffer.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
 let o=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter(),t=ac.currentTime;
 o.buffer=noiseBuffer;f.type='bandpass';f.frequency.value=freq;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(f);f.connect(g);g.connect(master);o.start(t);o.stop(t+d);
}
function chord(a,step=.1,d=.6){a.forEach((v,i)=>tone(v,d,'triangle',.14,i*step))}
function pickSound(){chord([523,659,784,1047],.075,.4)}
function bell(n){const f=[392,494,587,740][n];tone(f,1.1,'sine',.23);tone(f*2,1.3,'sine',.04)}
function updateTools(){
 document.querySelectorAll('.sound').forEach(b=>{b.innerHTML=I(save.sound?'sound':'mute');b.setAttribute('aria-label',save.sound?'Выключить звук':'Включить звук')});
 document.querySelectorAll('.full').forEach(b=>b.innerHTML=I(document.fullscreenElement?'shrink':'full'));
 if($('pause-sound'))$('pause-sound').innerHTML=I(save.sound?'sound':'mute')+'Звук: '+(save.sound?'включён':'выключен');
}
function toggleSound(){
 save.sound=!save.sound;if(save.sound){audio();if(master)master.gain.value=.42;tone(659,.35)}else if(master)master.gain.value=0;
 updateTools();persist();
}
async function fullscreen(){
 try{if(document.fullscreenElement)await document.exitFullscreen();else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();else if(document.documentElement.webkitRequestFullscreen)document.documentElement.webkitRequestFullscreen();else throw Error()}
 catch(e){toast('Полноэкранный режим недоступен в этом окне.')}
}
document.querySelectorAll('.sound').forEach(b=>b.onclick=toggleSound);
document.querySelectorAll('.full').forEach(b=>b.onclick=fullscreen);
document.addEventListener('fullscreenchange',updateTools);
updateTools();

