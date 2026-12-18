/* Load shared asset validation before starting the game runtime. */
(function(){
  function showLoadError(message){
    document.body.insertAdjacentHTML("beforeend",'<div style="position:fixed;inset:0;z-index:99999;background:#111;color:#fff;padding:24px;font:16px sans-serif">'+message+'</div>');
  }
  const models=document.createElement("script");
  models.src="js/custom-model.js?v=asset-schema-v1";
  models.onerror=()=>showLoadError("Не удалось загрузить валидатор 3D-моделей TANK ARENA.");
  models.onload=()=>{
    const engine=document.createElement("script");
    const build=new URLSearchParams(location.search).get("build");
    engine.src="js/game.js?v="+encodeURIComponent((build||"release")+"-custom-model-schema-v1");
    engine.onerror=()=>showLoadError("Не удалось загрузить игровой движок TANK ARENA.");
    document.body.appendChild(engine);
  };
  document.body.appendChild(models);
})();
