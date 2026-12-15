/* Загружает все файлы уровней из реестра, затем запускает игровой движок. */
(async function(){
  const files=window.TANK_ARENA_LEVEL_FILES;
  if(!Array.isArray(files)||!files.length)throw new Error("Реестр уровней пуст");
  for(const item of files){
    if(!item||!item.id||!item.src)throw new Error("Некорректная запись в levels/registry.js");
    await new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src=item.src;script.onload=resolve;script.onerror=()=>reject(new Error("Не удалось загрузить уровень: "+item.src));
      document.head.appendChild(script);
    });
    if(!window.TANK_ARENA_LEVELS||!window.TANK_ARENA_LEVELS[item.id])throw new Error("Файл "+item.src+" не зарегистрировал уровень "+item.id);
  }
  const engine=document.createElement("script");const build=new URLSearchParams(location.search).get("build");engine.src="js/game.js"+(build?"?v="+encodeURIComponent(build):"");document.body.appendChild(engine);
})().catch(error=>{console.error(error);document.body.insertAdjacentHTML("beforeend",'<div style="position:fixed;inset:0;z-index:99999;background:#111;color:#fff;padding:24px;font:16px sans-serif">Ошибка загрузки игры: '+String(error.message).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</div>');});
