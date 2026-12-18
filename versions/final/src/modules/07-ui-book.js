function clearPattern(){patternTimers.forEach(clearTimeout);patternTimers=[]}
function panel(html,classes='',back=null,enter=null,kind=''){
 playing=false;clearControls();clearPattern();modalKind=kind;
 if(document.pointerLockElement===worldCanvas){wasLocked=true;document.exitPointerLock?.()}
 $('hud').hidden=true;$('modal').hidden=false;$('modal').className='layer'+(kind==='talk'?' talk':'');
 $('panel').className='panel '+classes;
 $('panel').innerHTML=(back?`<button class="close" id="panel-close" aria-label="Закрыть">${I('close',19)}</button>`:'')+html;
 $('panel').scrollTop=0;backAction=back;enterAction=enter;
 if(back)$('panel-close').onclick=back;
}
function closePanel(){
 clearPattern();$('modal').hidden=true;$('panel').innerHTML='';backAction=null;enterAction=null;modalKind='';
}
function resume(){
 if(!active){closePanel();return}
 closePanel();playing=true;clearControls();$('hud').hidden=false;$('touch').hidden=!mobile;
 near=findNear();refreshHUD();frameTime=performance.now();
}
function titleUpdate(){
 const d=save.levels[save.current],started=save.levels.some(d=>d.started);
 $('start-label').textContent=started?'Продолжить':'Начать путь';
 $('saved-note').hidden=!started;
 $('saved-note').textContent='Глава '+roman[save.current]+' · '+CH[save.current].name+' · '+total('page')+' из 36 страниц';
 $('intro-copy').textContent=started&&save.current>=6?'Поверните забытые зеркала и доставьте последнее письмо за горизонт.':'Зажгите погасшие маяки и узнайте, почему Ночной Сторож остановил рассвет.';
}
function goHome(){
 if(active)persist();
 playing=false;active=false;loading=false;clearControls();closePanel();
 if(document.pointerLockElement)document.exitPointerLock?.();
 $('game').hidden=true;$('home').hidden=false;$('hud').hidden=true;$('loading').hidden=true;
 $('toast').classList.remove('show');titleUpdate();paintCover();paintFx(performance.now()*.001);
}
function startChapter(n){
 if(loading)return;
 audio();if(active)persist();
 playing=false;loading=true;closePanel();clearControls();
 $('loading-name').textContent=CH[n].name;
 $('loading').hidden=false;$('hud').hidden=true;
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  try{
   initRenderer();level=n;save.current=n;C=CH[n];D=save.levels[n];B=PAL[n];
   if(D.hp<=0){D.hp=3;D.pos=null}
   const first=!D.started;D.started=true;
   createWorld();active=true;loading=false;$('home').hidden=true;$('game').hidden=false;$('loading').hidden=true;
   resizeGame();renderWorld();persist();updateTools();ambientTimer=4;
   if(first)chapterIntro();
   else{resume();banner(C.name,C.sub)}
  }catch(e){
   console.error(e);loading=false;active=false;$('loading').hidden=true;$('home').hidden=false;
   const startupError=String(e?.message||e||'Неизвестная ошибка').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
   panel(`<div class="badge">${I('sun',36)}</div><h2>Долина ещё спит</h2><p>Не удалось запустить игровой мир. Техническая причина:</p><p class="small" style="overflow-wrap:anywhere;user-select:text">${startupError}</p><div class="stack"><button class="primary" id="reload">Обновить страницу</button></div>`,'center',closePanel);
   $('reload').onclick=()=>location.reload();
  }
 }));
}
function storyBook(kicker,title,pages,finish,icon='book',endLabel='В путь'){
 let i=0;
 function page(){
  const advance=()=>{hiss(.16,.065,2300);if(i+1<pages.length){i++;page()}else finish()};
  panel(`<div class="badge">${I(icon,35)}</div><div class="eyebrow">${kicker}</div><h2>${title}</h2><p class="lead">${pages[i]}</p>
  <div class="dots">${pages.map((_,k)=>`<i class="${k===i?'on':''}"></i>`).join('')}</div>
  <div class="spread">${pages.length>1?'<button class="subtle" id="skip">Пропустить</button>':'<span></span>'}<button class="primary" id="next-page">${i===pages.length-1?endLabel:'Далее'} ${I('arrow',19)}</button></div>`,'paper',null,advance,'story');
  $('next-page').onclick=advance;if($('skip'))$('skip').onclick=finish;
 }
 page();
}
function chapterIntro(){
 let text=[C.intro];
 if(level===0)text=[
  'Рюкзак сорвался с обрыва, когда тропинка осыпалась под ногами. Карта, компас и запечатанное письмо канули в туман. Остались только дорога и вы.',
  'Ночной Сторож погасил шесть маяков, желая остановить время. Но без света долины погрузились в сон. И где-то за горами перестали приходить письма…',
  C.intro
 ];
 if(level===6)text=['Шесть маяков снова горят. Но солнце не отражается в воде. На обороте старой карты проступают ещё шесть долин — и печать Лады, матери Элиаса.',C.intro];
 storyBook((level===0?'Пролог':level===6?'Книга II':'Глава '+roman[level])+' · '+BOOKS[level<6?0:1],level===0?'Потерянное письмо':C.name,text,()=>{
  resume();banner(C.name,C.sub);chord([392,523,659],.15,.75);
  if(level===0)setTimeout(()=>{if(playing&&level===0&&!D.met)toast(gamepadConnected?'Левый стик — движение · правый — обзор · A — действие · B — цель · Start — пауза':mobile?'Левый круг — движение. Ведите пальцем по миру, чтобы смотреть вокруг.':'WASD — идти · Тяните мышью для обзора · Q — повернуться к цели · E — действие',6000)},3300);
 },level>=6?'feather':'lantern','Войти в долину');
}
function talk(name,role,lines,onDone=resume){
 let i=0;
 function draw(){
  const next=()=>{if(++i<lines.length){tone(430+i*25,.09,'triangle',.06);draw()}else onDone()};
  panel(`<div class="speaker"><div class="badge">${I('person',27)}</div><div><h2>${name}</h2><div class="eyebrow">${role}</div></div></div>
  <p class="lead">${lines[i]}</p><div class="spread"><span class="muted small">${i+1} / ${lines.length} · Запись в дневнике</span><button class="primary" id="talk-next">${i===lines.length-1?'Закончить':'Дальше'} ${gamepadConnected?'<span>· A</span>':mobile?I('arrow',17):'<span>· E</span>'}</button></div>`,'',onDone,next,'talk');
  $('talk-next').onclick=next;
 }
 tone(415,.1,'triangle',.06);draw();
}
function showPage(l,i,back){
 const num=l*3+i+1;
 panel(`<div class="badge">${I('feather',35)}</div><div class="eyebrow">${l<6?'Дневник Элиаса':'Письма Лады'} · ${num} / 36</div><h2>${CH[l].name}</h2><p class="lead">«${CH[l].pages[i]}»</p><p class="small">${l<6?'Элиас, Ночной Сторож':'Лада, смотрительница дальних огней'}</p><div class="stack"><button class="primary" id="page-ok">Сохранить в дневнике ${I('check',18)}</button></div>`,'paper',back,back,'page');
 $('page-ok').onclick=back;
}
function stats(){
 return `<div class="stats"><div><b>${scoreAll()}</b><small>Искр</small></div><div><b>${total('puz')}/36</b><small>Загадок</small></div><div><b>${total('page')}/36</b><small>Страниц</small></div></div>`;
}
function pause(){
 if(!active)return;
 persist();
 panel(`<div class="badge">${I('sun',34)}</div><div class="eyebrow">Глава ${roman[level]} · ${C.name}</div><h2>Небольшой привал</h2><p class="small">${storageOK?'Путешествие сохранено на этом устройстве.':'Путешествие хранится до закрытия страницы.'}</p>
 <div class="stack"><button class="primary" id="continue">Продолжить путь ${I('arrow',18)}</button><button class="soft" id="pause-map">${I('map',18)} Карта и дневник</button><button class="soft" id="pause-chapters">${I('book',18)} Книга глав</button><button class="soft" id="pause-help">${I('help',18)} Как играть</button></div>
 <div class="row centered"><button class="subtle" id="pause-sound"></button><button class="subtle" id="pause-full">${I('full',17)} Во весь экран</button></div>
 <hr><button class="subtle" id="pause-home">${I('home',17)} Главное меню</button>`,'center',resume,resume,'pause');
 $('continue').onclick=resume;$('pause-map').onclick=()=>openMap(pause);$('pause-chapters').onclick=()=>chapterMenu(pause);
 $('pause-help').onclick=()=>openHelp(pause);$('pause-sound').onclick=toggleSound;$('pause-full').onclick=fullscreen;$('pause-home').onclick=goHome;updateTools();
}
function openHelp(back=closePanel){
 panel(`<div class="eyebrow">Памятка путнику</div><h2>Дорога найдётся</h2>
 <p>В двенадцати долинах нужно вернуть свет маякам и доставить потерянное письмо. Путешествуйте по сюжету или выберите любую главу в книге.</p>
 <div class="help-grid keyboard-controls">
 <div><i class="key">WASD</i> Движение</div><div><i class="key">Мышь</i> Тянуть для обзора, щелчок — захват</div>
 <div><i class="key">← →</i> Поворот камеры</div><div><i class="key">Q</i> Повернуться к выбранной цели</div>
 <div><i class="key">E</i> Взаимодействие, разговор, транспорт</div><div><i class="key">Shift</i> Бег или галоп</div>
 <div><i class="key">Space</i> Прыжок</div><div><i class="key">Tab</i> Карта, сумка и дневник</div>
 <div><i class="key">B</i> Оставить хлеб</div><div><i class="key">Esc</i> Пауза или закрыть окно</div>
 <div><i class="key">M</i> Звук</div><div><i class="key">F</i> Во весь экран</div>
 </div>
 <div class="help-block gamepad-controls"><h3>Геймпад (Gamepad API)</h3><p>Левый стик или крестовина — движение; правый стик — обзор камеры. A / крест — прыжок; X / квадрат — действие и разговор; Y / треугольник — оставить хлеб; B / круг — повернуться к цели. LB / RB / RT / нажатие левого стика — бег или галоп. View / Back — карта и дневник; Start / Menu — пауза. В окнах A подтверждает выбранную кнопку, B возвращает назад.</p><p>Используется стандартная раскладка браузерного Gamepad API (Standard mapping).</p></div>
 <div class="help-block"><h3>На телефоне</h3><p>Передвигайтесь левым джойстиком. Ведите пальцем по свободной части экрана для обзора. Справа — действие, прыжок и переключатель бега. Нажмите на компас, чтобы повернуться к цели, или на хлеб, чтобы угостить гусей.</p></div>
 <div class="help-block"><h3>Три огонька</h3><p>В каждой долине есть шесть источников света. Возьмите любые три: фонарик на балконе мельницы, на скамье у колодца, в роще гусей или награды за три загадки. Принесите свет к центральному маяку. После этого поговорите с Элиасом за мостом и пройдите в северные ворота.</p></div>
 <div class="help-block"><h3>36 загадок</h3><p>Камень задаёт вопрос с тремя ответами. Круг статуй нужно обойти в правильном порядке — его знает хранитель. Третье испытание меняется: повторите мелодию, соедините путь луча, зажгите девять огней или уравновесьте весы. Каждая загадка даёт фонарик и 25 искр.</p>
 <p>В книге II, начиная с Лавандовых холмов, третий механизм обязателен: он настраивает отражение маяка. Его огонёк тоже засчитывается.</p></div>
 <div class="help-block"><h3>Жители и транспорт</h3><p>У начала пути ждёт ветряная повозка, у фермы — конь. Нажмите E, чтобы сесть или сойти. На ферме можно пополнить запас хлеба. Угостите гусей неподалёку от рощи. Погладьте овечку или отдохните у костра, чтобы вернуть сердца.</p></div>
 <div class="help-block"><h3>Тайна последнего письма</h3><p>Ищите три записи в каждой главе. Травница у колодца укажет тайники за хлеб. В домах открываются двери, а ферма впустит вас после первого огонька. Соберите хотя бы 30 из 36 записей для истинного финала. Решив все загадки, вы получите особую концовку путешествия.</p></div>
 <div class="help-block"><h3>Карта и сохранения</h3><p>Карта отмечает дороги, жителей и тайники. Нажмите на значок или название, чтобы направить компас. Прогресс каждой главы сохраняется независимо. Любую долину можно посетить повторно.</p></div>
 <div class="stack"><button class="primary" id="help-ok">Понятно ${I('check',18)}</button></div>`,'medium',back,back,'help');
 $('help-ok').onclick=back;
}
function preview(canvas,i){
 const c=canvas.getContext('2d'),p=PAL[i],r=rng(save.seed+i*733);
 let g=c.createLinearGradient(0,0,0,160);g.addColorStop(0,hex(p[7]));g.addColorStop(.73,hex(p[8]));g.addColorStop(1,hex(p[1]));c.fillStyle=g;c.fillRect(0,0,440,160);
 c.fillStyle=i===10?'#e7f6ff':'#fff4c5';c.beginPath();c.arc(264,59,27,0,TAU);c.fill();
 function tri(x,y,w,h,color){c.fillStyle=color;c.beginPath();c.moveTo(x-w,y);c.lineTo(x,y-h);c.lineTo(x+w,y);c.fill()}
 for(let k=0;k<16;k++)tri(k*35,137,38+r()*45,48+r()*55,hex(blend(p[4],p[8],.28)));
 c.fillStyle=hex(p[0]);c.beginPath();c.moveTo(0,100);
 for(let x=0;x<=450;x+=5)c.lineTo(x,103+sin(x*.021+i)*15);
 c.lineTo(450,160);c.lineTo(0,160);c.fill();
 for(let k=0;k<53;k++){
  let x=r()*450,y=126+sin(x*.019+i)*12,h=8+r()*32;
  tri(x,y,h*.32,h,hex(k%2?p[2]:p[3]));
 }
 let x=335,y=120;
 c.fillStyle='#f4e6c0';c.fillRect(x-11,y-66,22,66);c.fillStyle=hex(p[6]);c.fillRect(x-11,y-45,22,15);
 c.fillStyle='#614d3a';c.fillRect(x-15,y-68,30,5);c.fillRect(x-10,y-83,20,15);
 c.fillStyle='#ffdc72';c.fillRect(x-7,y-81,14,11);tri(x,y-82,17,19,hex(p[6]));
 c.fillStyle=hex(blend(p[2],0x123d35,.3));c.beginPath();c.moveTo(0,139);c.quadraticCurveTo(130,112,230,144);c.quadraticCurveTo(320,99,450,126);c.lineTo(450,160);c.lineTo(0,160);c.fill();
}
function chapterMenu(back=closePanel,book=level>=6?1:0){
 let list=CH.slice(book*6,book*6+6).map((c,j)=>{
  let i=book*6+j,d=save.levels[i];
  return `<button class="chapter-card ${save.current===i&&d.started?'current':''}" data-chapter="${i}">
  <div class="preview"><canvas width="440" height="160" id="preview-${i}"></canvas><span class="card-number">${roman[i]}</span>${d.done?`<span class="card-check">${I('check',17)}</span>`:''}</div>
  <div class="card-info"><b>${c.name}</b><small>${c.sub}</small><div class="card-stats"><span>${I('lantern',14)}${Math.min(3,bits(d.lam)+bits(d.puz))}/3</span><span>${I('rune',14)}${bits(d.puz)}/3</span><span>${I('feather',14)}${bits(d.page)}/3</span></div></div></button>`;
 }).join('');
 panel(`<div class="eyebrow">Две книги · двенадцать долин</div><h2>Книга глав</h2>
 <p class="small">Можно начать с любой главы. Прогресс в других долинах сохранится.</p>
 <div class="tabs"><button id="book-one" class="${book===0?'selected':''}">I. Погасшие маяки</button><button id="book-two" class="${book===1?'selected':''}">II. Письма за горизонтом</button></div>
 <div class="chapter-grid">${list}</div>
 <div class="spread"><p class="small">Завершено: ${save.levels.filter(d=>d.done).length} / 12 · Искр: ${scoreAll()}</p><button class="subtle" id="book-journal">${I('feather',17)} Дневник · ${total('page')}/36</button></div>`,'wide',back,null,'chapters');
 $('book-one').onclick=()=>chapterMenu(back,0);$('book-two').onclick=()=>chapterMenu(back,1);
 $('book-journal').onclick=()=>journal(()=>chapterMenu(back,book),book);
 document.querySelectorAll('[data-chapter]').forEach(b=>{
  let i=+b.dataset.chapter;preview($('preview-'+i),i);
  b.onclick=()=>{if(active&&level===i)resume();else startChapter(i)};
 });
}
function journal(back,book=level>=6?1:0){
 const entries=CH.slice(book*6,book*6+6).map((c,k)=>{
  const i=k+book*6,d=save.levels[i];
  let pages=c.pages.map((p,j)=>d.page&(1<<j)?`<p>«${p}»</p>`:`<p class="missing">◇ Запись ${i*3+j+1} пока не найдена.</p>`).join('');
  return `<article class="journal-entry"><h3>${roman[i]}. ${c.name}</h3>${d.met?`<p class="story-note">${c.host}: ${c.say[0]}</p><p class="story-note"><b>Статуи:</b> ${c.order.map(n=>c.statues[n]).join(' → ')}</p>`:''}${d.watch?`<p class="story-note"><b>Элиас:</b> ${c.watch}</p>`:''}${pages}<div class="card-stats"><span>${I('rune',15)} ${bits(d.puz)}/3 загадок</span><span>${I('spark',15)} ${chapterScore(d)} искр</span></div></article>`;
 }).join('');
 panel(`<div class="eyebrow">Собрано ${total('page')} из 36 записей</div><h2>Путевой дневник</h2>
 <p class="small">${total('page')>=30?'Все слова последнего письма доступны.':'Для истинного рассвета не хватает записей: '+(30-total('page'))+'.'}</p>
 <div class="tabs"><button id="journal-one" class="${!book?'selected':''}">Дневник Элиаса</button><button id="journal-two" class="${book?'selected':''}">Письма Лады</button></div>${entries}
 <div class="stack"><button class="soft" id="journal-ok">${I('left',18)} Назад</button></div>`,'medium',back,null,'journal');
 $('journal-one').onclick=()=>journal(back,0);$('journal-two').onclick=()=>journal(back,1);$('journal-ok').onclick=back;
}
function openMap(back=resume){
 const target=goalPoint();
 const ids=['keeper','tower','ramp','lamp1','lamp2','stone','statues','gear','bread','herb','horse','cart','camp','house','shrine','gate'];
 if(D.fire)ids.unshift('watch');
 if(D.reveal)ids.push('page0','page1','page2');
 let buttons=ids.map(id=>{
  let q=getPoint(id);if(!q)return '';
  return `<button class="destination ${q.done()?'done':''} ${target.id===id?'selected':''}" data-dest="${id}">${I(q.done()?'check':q.icon,16)}${q.name}</button>`;
 }).join('');
 panel(`<div class="eyebrow">Карта долины · Глава ${roman[level]}</div><h2>${C.name}</h2>
 <div class="map-layout"><div><div class="map-wrap"><canvas id="map" width="720" height="720"></canvas><div class="legend">▲ Вы · ◆ Цель · ● Ориентир · ✦ Огонёк · ◇ Загадка<br>Нажмите на карту, чтобы выбрать ориентир.</div></div>
 <p class="small">${D.met?'Статуи: '+orderText():C.clue}</p>
 <p class="small">Мир № ${save.seed.toString(16).toUpperCase()} · Север наверху</p>
 </div><div>
 <div class="inventory"><span>${I('lantern',17)}${lights()} огоньков</span><span>${I('bread',17)}${D.food}</span><span>${I('rune',17)}${bits(D.puz)}/3</span><span>${I('feather',17)}${bits(D.page)}/3</span></div>
 <div class="eyebrow">Указать путь</div><div class="destinations">${buttons}</div>
 <div class="map-actions"><button class="soft" id="map-drop">${I('bread',17)} Хлеб</button><button class="soft" id="map-journal">${I('book',17)} Дневник</button></div>
 <p class="small">Свет можно получить за любую загадку.${level>=6?' Для открытия маяка обязательно настройте зеркало.':''}</p>
 <button class="subtle" id="map-auto">${I('needle',17)} Автоматическая цель</button>
 </div></div>`,'wide',back,null,'map');
 function choose(p){
  if(!p)return;
  if(p.done()&&p.id.startsWith('lamp')){toast('Этот фонарик уже у вас.');return}
  if(p.id==='ramp'&&D.lam&1){toast('Фонарик на мельнице уже собран.');return}
  targetId=p.id;
  if(p.done()){pinnedOverride=p.id}
  resume();faceTarget();toast('Компас: '+p.name);
 }
 document.querySelectorAll('[data-dest]').forEach(b=>b.onclick=()=>choose(getPoint(b.dataset.dest)));
 $('map-drop').onclick=()=>{resume();dropBread()};
 $('map-journal').onclick=()=>journal(()=>openMap(back));
 $('map-auto').onclick=()=>{targetId='';pinnedOverride='';resume()};
 drawMap(choose);
}
let pinnedOverride='';
function drawMap(choose){
 const map=$('map'),c=map.getContext('2d'),r=rng(seed),s=3.12,X=x=>360+x*s,Y=z=>360+z*s;
 c.fillStyle='#e8dcb8';c.fillRect(0,0,720,720);
 for(let j=0;j<5000;j++){
  c.fillStyle=r()<.5?'#778c5021':'#ffc67025';
  c.fillRect(r()*720,r()*720,1+r()*4,1+r()*4);
 }
 for(let x=-108;x<108;x+=4)for(let z=-108;z<108;z+=4){
  let a=clamp((baseHeight(x,z)-.9)/18,0,.43);
  c.fillStyle=`rgba(94,119,67,${a*.48})`;c.fillRect(X(x),Y(z),13,13);
 }
 c.fillStyle='#80bcbc';c.beginPath();c.ellipse(X(lake.x),Y(lake.z),lake.r*s,lake.r*s/1.2,0,0,TAU);c.fill();
 c.beginPath();for(let x=-109;x<110;x+=2){if(x===-109)c.moveTo(X(x),Y(riverZ(x)));else c.lineTo(X(x),Y(riverZ(x)))}
 c.lineWidth=26;c.strokeStyle='#80babb';c.stroke();
 c.lineCap='round';
 for(let q of roads){
  c.beginPath();c.moveTo(X(q.a.x),Y(q.a.z));c.lineTo(X(q.b.x),Y(q.b.z));c.strokeStyle='#b79157';c.lineWidth=q.w*2.45;c.stroke();
  c.strokeStyle='#f9e4b9';c.lineWidth=q.w*1.64;c.stroke();
 }
 for(let [x,z] of treeDots){
  c.fillStyle='#4e7949a6';c.beginPath();c.moveTo(X(x),Y(z)-5);c.lineTo(X(x)-4,Y(z)+4);c.lineTo(X(x)+4,Y(z)+4);c.fill();
 }
 c.strokeStyle='#477e76a8';c.lineWidth=3;c.strokeRect(24,24,672,672);
 c.fillStyle='#254c43';c.font='bold 19px Arial';c.textAlign='center';c.fillText('С',660,47);
 c.beginPath();c.moveTo(660,55);c.lineTo(652,78);c.lineTo(660,73);c.lineTo(668,78);c.fill();
 let selectable=[];
 const names={tower:'Маяк',ramp:'Мельница',lamp1:'Колодец',lamp2:'Роща',statues:'Статуи',stone:'Камень',gear:'Зеркало',farmhouse:'Ферма',house:'Дом',shrine:'Уступ',gate:'Ворота',keeper:C.host};
 const target=goalPoint();
 for(let p of points){
  if(!p.visible()||p.id==='lamp0'||p.id==='ramp'&&D.lam&1&&target.id!=='ramp')continue;
  let x=X(p.x),y=Y(p.z);selectable.push({p,x,y});
  let main=p.id===target.id;
  let color=p.done()?'#72886a':p.icon==='lantern'?'#ba641e':p.icon==='rune'||p.icon==='wheel'?'#86609c':p.icon==='feather'?'#246c9c':'#2e6555';
  if(main){c.fillStyle='#e89d47';c.beginPath();c.arc(x,y,16,0,TAU);c.fill()}
  c.fillStyle=color;c.strokeStyle='#fff7d9';c.lineWidth=2.5;
  c.beginPath();
  if(p.icon==='rune'||p.icon==='wheel'||main){c.moveTo(x,y-10);c.lineTo(x+10,y);c.lineTo(x,y+10);c.lineTo(x-10,y);c.closePath()}
  else c.arc(x,y,p.icon==='tower'?12:8,0,TAU);
  c.fill();c.stroke();
  if(p.icon==='lantern'||p.icon==='tower'||p.icon==='feather'){
   c.font='bold 15px Arial';c.fillStyle='#fff7d9';c.fillText(p.icon==='feather'?'▤':'✦',x,y+5);
  }
  if(names[p.id]){
   c.font='bold 15px Arial';c.lineWidth=4;c.strokeStyle='#e9dfba';c.strokeText(names[p.id],x,y-15);
   c.fillStyle='#254735';c.fillText(names[p.id],x,y-15);
  }
 }
 c.save();c.translate(X(player.x),Y(player.z));c.rotate(player.yaw);
 c.fillStyle='#c23f2f';c.strokeStyle='#fff7dc';c.lineWidth=3;c.beginPath();c.moveTo(0,-17);c.lineTo(11,11);c.lineTo(0,6);c.lineTo(-11,11);c.closePath();c.fill();c.stroke();c.restore();
 map.onclick=e=>{
  const rect=map.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width*720,y=(e.clientY-rect.top)/rect.height*720;
  let near=selectable.map(q=>({...q,d:hypot(x-q.x,y-q.y)})).sort((a,b)=>a.d-b.d)[0];
  if(near&&near.d<55)choose(near.p);
  else{
   const xx=clamp((x-360)/s,-105,105),zz=clamp((y-360)/s,-105,105);
   points=points.filter(p=>p.id!=='custom');
   choose(point('custom',xx,floorY(xx,zz),zz,'Моя отметка','pin',()=>hypot(player.x-xx,player.z-zz)<2.5));
  }
 };
}

/* Загадки */
