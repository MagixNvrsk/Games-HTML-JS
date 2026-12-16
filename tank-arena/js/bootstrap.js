/* Игровой запуск больше не загружает готовые карты: арена строится игровым генератором. */
(function(){
  const engine=document.createElement("script");
  const build=new URLSearchParams(location.search).get("build");
  engine.src="js/game.js?v="+encodeURIComponent((build||"release")+"-procedural-maps-20261216-final2");
  engine.onerror=()=>document.body.insertAdjacentHTML("beforeend",'<div style="position:fixed;inset:0;z-index:99999;background:#111;color:#fff;padding:24px;font:16px sans-serif">Не удалось загрузить игровой движок TANK ARENA.</div>');
  document.body.appendChild(engine);
})();
