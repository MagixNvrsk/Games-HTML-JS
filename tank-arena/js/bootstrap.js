/* Load registered level data and shared model validation before the game runtime. */
(function(){
  function showLoadError(message){
    document.body.insertAdjacentHTML("beforeend",'<div style="position:fixed;inset:0;z-index:99999;background:#111;color:#fff;padding:24px;font:16px sans-serif">'+message+'</div>');
  }
  const version="registered-levels-v1-20261218";
  function loadScript(src){
    return new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src=src+"?v="+version;
      script.onload=resolve;
      script.onerror=()=>reject(new Error("Не удалось загрузить "+src));
      document.body.appendChild(script);
    });
  }
  async function boot(){
    try{
      if(!new URLSearchParams(location.search).has("editorPreview")){
        await loadScript("levels/registry.js");
        const entries=window.TANK_ARENA_LEVEL_FILES;
        if(!Array.isArray(entries))throw new Error("Реестр уровней не содержит список карт.");
        window.TANK_ARENA_LEVELS=window.TANK_ARENA_LEVELS||{};
        for(const entry of entries){
          if(!entry||typeof entry.id!=="string"||typeof entry.src!=="string")throw new Error("Некорректная запись в levels/registry.js");
          if(!/^levels\/[a-zA-Z0-9_-]+\.js$/.test(entry.src))throw new Error("Недопустимый путь уровня: "+entry.src);
          await loadScript(entry.src);
          if(!window.TANK_ARENA_LEVELS[entry.id])throw new Error("Файл "+entry.src+" не зарегистрировал уровень "+entry.id);
        }
      }
      await loadScript("js/custom-model.js");
      const engine=document.createElement("script");
      const build=new URLSearchParams(location.search).get("build");
      engine.src="js/game.js?v="+encodeURIComponent((build||"release")+"-"+version);
      engine.onerror=()=>showLoadError("Не удалось загрузить игровой движок TANK ARENA.");
      document.body.appendChild(engine);
    }catch(error){showLoadError("Не удалось подготовить игру TANK ARENA: "+String(error&&error.message||error));}
  }
  boot();
})();
