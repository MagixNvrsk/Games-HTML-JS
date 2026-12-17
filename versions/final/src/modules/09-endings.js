function finishChapter(){
 if(!playing)return;
 if(ride>=0)dismount();
 D.done=true;player.z=gateSite.z+5.7;player.x=gateSite.x;player.y=floorY(player.x,player.z);
 player.eye=player.y+1.68;player.vx=player.vz=0;persist();
 chord([262,330,392,523,659,784,1047],.15,1.1);
 if(level===11){endingChoice();return}
 const next=()=>startChapter(level+1);
 panel(`<div class="badge">${I(level===5?'feather':'sun',36)}</div>
 <div class="eyebrow">${level===5?'Книга I завершена':'Глава '+roman[level]+' завершена'}</div>
 <h2>${level===5?'За горизонтом':C.name}</h2><p class="lead">${C.end}</p>
 ${level===5?'<p>Ваш компас разворачивается. За морем ждут шесть зеркал и потерянные письма Лады. Элиас просит взять его с собой.</p>':''}
 ${stats()}<div class="stack">
 <button class="primary" id="next-level">${level===5?'Книга II · Письма за горизонтом':CH[level+1].name} ${I('arrow',18)}</button>
 <button class="soft" id="stay">Ещё немного погулять</button><button class="subtle" id="end-home">${I('home',16)} Главное меню</button></div>`,'center',null,next,'complete');
 $('next-level').onclick=next;$('stay').onclick=resume;$('end-home').onclick=goHome;
}
function endingChoice(){
 panel(`<div class="badge">${I('feather',35)}</div><div class="eyebrow">Последние ворота · XII</div><h2>Ответ Элиаса</h2>
 <p class="lead">${C.end}</p><p>«Мама, я больше не буду гасить свет. Теперь я знаю, для кого его зажигать». Элиас складывает письмо и смотрит на вас.</p>
 <div class="stack"><button class="primary" id="ending-sea">${I('water',18)} Отправить кораблик в море</button><button class="soft" id="ending-home">${I('home',18)} Оставить письмо у яблони</button><button class="subtle" id="ending-back">Вернуться в сад</button></div>`,'center',null,null,'complete');
 $('ending-sea').onclick=()=>finale('sea');$('ending-home').onclick=()=>finale('home');$('ending-back').onclick=resume;
}
function finale(choice){
 const truth=total('page')>=30,complete=total('puz')===36&&truth;
 save.ending=choice;persist();
 let story=[
  choice==='sea'?'Бумажный кораблик ложится на воду. Волна подхватывает его, и в первый раз за долгие годы Элиас не пытается вернуть то, что отпустил.':'Вы прячете письмо под корнями яблони. Ветер срывает с ветки первый золотой лист. Элиас улыбается: теперь ему есть куда возвращаться.',
  'В один миг все огни соединяются тонкой золотой нитью. Туман расступается. Над долинами поднимается солнце, а под ним — его отражение в море.',
  truth?'Вы читаете вслух собранные страницы. В конце письма проступают невидимые прежде слова: «Я всегда буду с тобой — не во вчерашнем дне, а в каждом новом утре». Элиас берёт вас за руку.':'Элиас смотрит на горизонт. В письме остались бледные строки, которые пока не удалось прочитать. Ещё не все истории нашли дорогу домой.',
  'Вечером солнце заходит за горы. Никто не пытается его остановить. Элиас зажигает на подоконнике маленький фонарик — для следующего путника.'
 ];
 if(complete)story.push('Все тридцать шесть загадок отозвались единым звоном. В небе вспыхнул тринадцатый огонёк — не маяк и не зеркало, а новая звезда. Её назвали именем Путника.');
 storyBook('Эпилог',complete?'Звезда Путника':truth?'Истинный рассвет':'Новое утро',story,()=>finalStats(truth,complete),'sun','К итогам');
}
function finalStats(truth,complete){
 const title=complete?'Звезда Путника':truth?'Истинный рассвет':'Дорога продолжается';
 panel(`<div class="badge">${I(complete?'star':'sun',38)}</div><div class="eyebrow">Конец второй книги</div><h2>${title}</h2>
 <p>${truth?'Письмо доставлено. Элиас снова встречает утро с открытыми ставнями.':'Утро вернулось. Соберите 30 записей и снова посетите последние ворота, чтобы прочитать письмо целиком.'}</p>
 ${stats()}<p class="small">Завершено глав: ${save.levels.filter(d=>d.done).length} из 12</p>
 <div class="stack"><button class="primary" id="final-chapters">${I('book',19)} Вернуться к главам</button><button class="soft" id="final-continue">Остаться в саду</button><button class="subtle" id="final-home">Главное меню</button></div>`,'center',null,null,'final');
 $('final-chapters').onclick=()=>chapterMenu(()=>finalStats(truth,complete),1);
 $('final-continue').onclick=resume;$('final-home').onclick=goHome;
}
function newWorld(){
 const started=save.levels.some(d=>d.started);
 const reset=()=>{
  const sound=save.sound;active=false;save=fresh();save.sound=sound;level=0;D=save.levels[0];C=CH[0];B=PAL[0];player=null;persist();goHome();toast('Новая карта создана. Мир № '+save.seed.toString(16).toUpperCase());
 };
 if(!started){reset();return}
 panel(`<div class="badge">${I('reset',31)}</div><div class="eyebrow">Новая карта</div><h2>Начать заново?</h2><p>Долины изменят очертания. Собранные страницы, искры и прогресс всех глав будут сброшены. Вы также можете продолжить старое путешествие через книгу глав.</p><div class="stack"><button class="primary" id="confirm-reset">Создать новый мир</button><button class="soft" id="cancel-reset">Оставить прежний</button></div>`,'center',closePanel);
 $('confirm-reset').onclick=reset;$('cancel-reset').onclick=closePanel;
}

/* Ввод */
