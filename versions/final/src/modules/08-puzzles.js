function openRiddle(){
 const [q,opts,ok,hint]=C.riddle;
 panel(`<div class="badge">${I('rune',35)}</div><div class="eyebrow">Камень загадок · ${roman[level]}</div><h2>Голос камня</h2><p class="lead">«${q}»</p>
 <div class="stack">${opts.map((v,i)=>`<button class="option" id="answer-${i}"><i>${'АБВ'[i]}</i>${v}</button>`).join('')}</div>
 <p id="puzzle-message">${D.tries>=2?hint:''}</p><button class="subtle" id="riddle-hint">${I('spark',17)} Подсказка</button>`,'center',resume,null,'riddle');
 opts.forEach((_,i)=>{
  $('answer-'+i).onclick=()=>{
   if(i===ok){solvePuzzle(1,'Камень принял ответ!');return}
   D.tries++;persist();tone(185,.33,'triangle',.12,0,94);
   $('answer-'+i).classList.add('wrong');$('answer-'+i).disabled=true;
   $('puzzle-message').textContent=D.tries>=2?hint:'Камень молчит. Попробуйте другой ответ.';
  };
 });
 $('riddle-hint').onclick=()=>$('puzzle-message').textContent=hint;
}
function mechanismHeader(text){
 return `<div class="eyebrow">Механизм ${roman[level]} · ${level>=6?'Зеркало рассвета':'Дополнительный огонёк'}</div><h2>${MECH[level%4]}</h2><p>${text}</p>`;
}
function mechanismFooter(){
 return `<p id="puzzle-message"></p><div class="row centered"><button class="subtle" id="mech-hint">${I('spark',16)} Подсказка</button><button class="subtle" id="mech-reset">${I('reset',16)} Сначала</button></div>`;
}
function openMechanism(){
 audio();
 [openChimes,openRays,openLights,openScales][level%4]();
}
function openChimes(){
 let patterns=[[0,2,1],[1,3,0,2],[2,0,3,1,2]],seq=patterns[Math.floor(level/4)],cur=0,busy=false;
 panel(mechanismHeader('Послушайте и запомните порядок вспышек. Затем коснитесь колоколов в той же последовательности.')+
 `<div class="chimes">${['leaf','sun','water','moon'].map((icon,i)=>`<button class="chime" id="bell-${i}">${I(icon,30)}<span>${i+1}</span></button>`).join('')}</div>
 <div class="note-track" id="track"></div><button class="primary" id="listen">${I('bell',18)} Слушать мелодию</button>`+mechanismFooter(),'center',resume,null,'mechanism');
 const update=()=>$('track').innerHTML=seq.map((n,i)=>`<i class="${i<cur?'filled':''}">${i<cur?n+1:'·'}</i>`).join('');
 function flash(i){
  bell(i);let b=$('bell-'+i);if(!b)return;b.classList.add('ring');
  patternTimers.push(setTimeout(()=>b.classList.remove('ring'),385));
 }
 function listen(){
  if(busy)return;clearPattern();busy=true;cur=0;update();
  $('listen').disabled=true;$('puzzle-message').textContent='Смотрите на огни…';
  seq.forEach((n,i)=>patternTimers.push(setTimeout(()=>flash(n),i*680+120)));
  patternTimers.push(setTimeout(()=>{busy=false;$('listen').disabled=false;$('puzzle-message').textContent='Теперь ваша очередь.'},seq.length*680+90));
 }
 for(let i=0;i<4;i++)$('bell-'+i).onclick=()=>{
  if(busy)return;
  flash(i);
  if(seq[cur]===i){
   cur++;update();$('puzzle-message').textContent='Верно: '+cur+' / '+seq.length;
   if(cur===seq.length)solvePuzzle(4,'Колокола поют вместе!');
  }else{
   cur=0;update();$('puzzle-message').textContent='Немного иначе. Начните с первого звука или послушайте ещё раз.';tone(156,.26,'triangle',.08);
  }
 };
 $('listen').onclick=listen;$('mech-hint').onclick=()=>$('puzzle-message').textContent='Порядок колоколов: '+seq.map(i=>i+1).join(' → ');
 $('mech-reset').onclick=()=>{clearPattern();busy=false;$('listen').disabled=false;for(let i=0;i<4;i++)$('bell-'+i).classList.remove('ring');cur=0;update();$('puzzle-message').textContent='Мелодия начинается сначала.'};
 update();listen();
}
function openRays(){
 const paths=[[0,1,4,7,8],[0,3,6,7,4,5,8],[0,1,2,5,4,3,6,7,8]];
 const route=paths[Math.floor(level/4)],solution=Array(9).fill(0);
 const dir=(a,b)=>b-a===1?2:b-a===-1?8:b-a===3?4:1;
 route.forEach((v,i)=>{solution[v]=(i?dir(v,route[i-1]):8)|(i===route.length-1?2:dir(v,route[i+1]))});
 const rot=m=>((m<<1)|(m>>3))&15;
 let tiles=solution.map((m,i)=>{
  if(!m)m=i%2?3:5;
  let n=1+(i+level)%3;while(n--)m=rot(m);return m;
 });
 const initial=tiles.slice();
 panel(mechanismHeader('Поворачивайте плитки. Проведите золотой луч от стрелки слева вверху к выходу справа внизу.')+
 `<div class="puzzle-grid" id="rays"></div>`+mechanismFooter(),'center',resume,null,'mechanism');
 function trace(){
  let idx=0,inc=8,seen=new Set();
  while(idx>=0&&idx<9&&!seen.has(idx)){
   let m=tiles[idx];if(!(m&inc))break;
   seen.add(idx);let out=m^inc;
   if(idx===8&&out===2)return {seen,ok:true};
   if(out===2&&idx%3===2||out===8&&idx%3===0)break;
   idx+=out===1?-3:out===2?1:out===4?3:-1;
   inc=out===1?4:out===2?8:out===4?1:2;
  }
  return {seen,ok:false};
 }
 function draw(){
  const t=trace();
  if(t.ok){solvePuzzle(4,'Луч нашёл выход!');return}
  $('rays').innerHTML=tiles.map((v,i)=>{
   let p='';
   for(let [bit,x,y] of [[1,50,0],[2,100,50],[4,50,100],[8,0,50]])if(v&bit)p+=`M50 50L${x} ${y}`;
   return `<button class="tile ${t.seen.has(i)?'lit':''}" data-tile="${i}" aria-label="Повернуть плитку ${i+1}"><svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round"><path d="${p}"/><circle cx="50" cy="50" r="12" fill="currentColor" stroke="none"/></svg></button>`;
  }).join('')+'<span class="path-in">→</span><span class="path-out">→</span>';
  document.querySelectorAll('[data-tile]').forEach(b=>b.onclick=()=>{
   const i=+b.dataset.tile;tiles[i]=rot(tiles[i]);tone(383+i*21,.13,'triangle',.08);draw();
  });
 }
 $('mech-hint').onclick=()=>{
  let i=route.find(i=>tiles[i]!==solution[i]);
  if(i===undefined)return;
  tiles[i]=solution[i];draw();
  if($('puzzle-message'))$('puzzle-message').textContent='Одно зеркало настроено. Продолжайте линию света.';
 };
 $('mech-reset').onclick=()=>{tiles=initial.slice();draw();$('puzzle-message').textContent='Начальное положение восстановлено.'};
 draw();
}
function openLights(){
 const sets=[[0,4,8],[1,3,5,8],[0,1,4,5,6,8]];
 const initial=sets[Math.floor(level/4)].reduce((m,i)=>m|(1<<i),0);
 let remaining=initial,hint=-1;
 function toggleMask(i){
  let m=1<<i;
  if(i>2)m|=1<<(i-3);if(i<6)m|=1<<(i+3);
  if(i%3)m|=1<<(i-1);if(i%3<2)m|=1<<(i+1);
  return m;
 }
 panel(mechanismHeader('Зажгите все девять окон. Каждый выбор переключает само окно и его соседей сверху, снизу, слева и справа.')+
 `<div class="puzzle-grid" id="lights-grid"></div>`+mechanismFooter(),'center',resume,null,'mechanism');
 function draw(){
  let mask=511;
  for(let i=0;i<9;i++)if(remaining&(1<<i))mask^=toggleMask(i);
  if(mask===511){solvePuzzle(4,'Все окна засияли!');return}
  $('lights-grid').innerHTML=Array.from({length:9},(_,i)=>`<button class="tile bulb ${mask&(1<<i)?'lit':''} ${hint===i?'hint':''}" data-light="${i}" aria-label="Окно ${i+1}">${I(mask&(1<<i)?'sun':'moon',40)}</button>`).join('');
  $('puzzle-message').textContent='Горит окон: '+bits(mask)+' / 9';
  document.querySelectorAll('[data-light]').forEach(b=>b.onclick=()=>{
   let i=+b.dataset.light;remaining^=1<<i;hint=-1;tone(294+i*36,.29,'triangle',.09);draw();
  });
 }
 $('mech-hint').onclick=()=>{
  hint=0;while(hint<9&&!(remaining&(1<<hint)))hint++;draw();
  $('puzzle-message').textContent='Попробуйте окно в светлой рамке.';
 };
 $('mech-reset').onclick=()=>{remaining=initial;hint=-1;draw()};draw();
}
function openScales(){
 const cases=[
  {v:[2,3,5,8,12,14],ids:[0,3,4]},
  {v:[2,4,7,9,12,16],ids:[1,3,5]},
  {v:[3,5,8,11,15,19,24],ids:[0,1,5,6]}
 ];
 const {v,ids}=cases[Math.floor(level/4)],goal=ids.reduce((s,i)=>s+v[i],0);
 let chosen=new Set(),hint=false;
 panel(mechanismHeader('Выберите ровно '+ids.length+' солнечных печати, чтобы сумма их значений была равна '+goal+'. Повторное нажатие снимает печать.')+
 `<div class="seals" id="seals"></div><div id="sum"></div>`+mechanismFooter(),'center',resume,null,'mechanism');
 function draw(){
  let sum=Array.from(chosen).reduce((s,i)=>s+v[i],0);
  if(sum===goal&&chosen.size===ids.length){solvePuzzle(4,'Весы в равновесии!');return}
  $('seals').innerHTML=v.map((n,i)=>`<button class="seal ${chosen.has(i)?'chosen':''} ${hint&&ids.includes(i)?'hint':''}" data-seal="${i}">${n}</button>`).join('');
  $('sum').textContent=sum+' / '+goal;
  $('puzzle-message').textContent=chosen.size===ids.length?'Сумма не совпадает. Замените одну из печатей.':'Выбрано: '+chosen.size+' / '+ids.length;
  document.querySelectorAll('[data-seal]').forEach(b=>b.onclick=()=>{
   let i=+b.dataset.seal;
   if(chosen.has(i))chosen.delete(i);
   else if(chosen.size<ids.length)chosen.add(i);
   else{tone(132,.15,'triangle',.1);$('puzzle-message').textContent='Сначала снимите одну печать.';return}
   tone(250+v[i]*17,.3,'triangle',.09);draw();
  });
 }
 $('mech-hint').onclick=()=>{hint=true;draw();$('puzzle-message').textContent='Светлые рамки отмечают одно из решений.'};
 $('mech-reset').onclick=()=>{chosen.clear();hint=false;draw()};draw();
}

/* Концовки */
