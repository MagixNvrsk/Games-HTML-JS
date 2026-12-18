/* Resolve optional TAM1 assets before the game runtime starts. Legacy embedded models remain untouched. */
(function(root){
  "use strict";
  const ID=/^[a-zA-Z0-9_-]{1,48}$/;
  const PATH=/^assets\/models\/([a-zA-Z0-9_-]{1,48})\.tam$/;
  const MAX_BYTES=1024*1024;
  const cache=new Map();
  function loadAsset(descriptor){
    if(!descriptor||typeof descriptor.id!=="string"||!ID.test(descriptor.id))throw new Error("Некорректный ID бинарной модели");
    if(typeof descriptor.src!=="string")throw new Error("Не указан путь бинарной модели "+descriptor.id);
    const match=PATH.exec(descriptor.src);
    if(!match||match[1]!==descriptor.id)throw new Error("Недопустимый путь бинарной модели: "+descriptor.src);
    if(!cache.has(descriptor.src)){
      const promise=(async()=>{
        const url=new URL(descriptor.src,root.document.baseURI);
        if(url.origin!==root.location.origin)throw new Error("Бинарные модели разрешено загружать только с текущего origin");
        const response=await root.fetch(url.href,{credentials:"same-origin"});
        if(!response||!response.ok)throw new Error("Не удалось загрузить модель "+descriptor.id+" (HTTP "+(response&&response.status||"network")+")");
        const buffer=await response.arrayBuffer();
        if(!(buffer instanceof ArrayBuffer)||buffer.byteLength<16||buffer.byteLength>MAX_BYTES)throw new Error("Недопустимый размер бинарной модели "+descriptor.id);
        const codec=root.TANK_ARENA_MODEL_BINARY;
        if(!codec||typeof codec.decode!=="function")throw new Error("Не загружен декодер TAM1");
        return codec.decode(buffer);
      })();
      cache.set(descriptor.src,promise);
    }
    return cache.get(descriptor.src);
  }
  async function resolveLevel(level){
    if(!level||typeof level!=="object")throw new Error("Некорректный уровень при разрешении binary assets");
    if(level.modelAssets===undefined)return level;
    if(!Array.isArray(level.modelAssets))throw new Error("modelAssets должен быть массивом в уровне "+(level.id||"unknown"));
    const assets=new Map();
    for(const descriptor of level.modelAssets){
      if(!descriptor||typeof descriptor.id!=="string"||assets.has(descriptor.id))throw new Error("Повторяющийся или некорректный ID modelAssets");
      assets.set(descriptor.id,descriptor);
    }
    const placements=level.customModels||[];
    if(!Array.isArray(placements))throw new Error("customModels должен быть массивом");
    const resolved=await Promise.all(placements.map(async entry=>{
      if(!entry||typeof entry!=="object")throw new Error("Некорректное размещение пользовательской модели");
      if(entry.modelAssetId===undefined)return entry;
      if(entry.model!==undefined)throw new Error("Размещение не должно одновременно содержать embedded model и modelAssetId");
      const descriptor=assets.get(entry.modelAssetId);
      if(!descriptor)throw new Error("Не найден asset descriptor "+entry.modelAssetId);
      const model=await loadAsset(descriptor);
      return Object.assign({},entry,{model});
    }));
    level.customModels=resolved;
    return level;
  }
  async function resolveAll(levels){
    if(!levels||typeof levels!=="object")throw new Error("Не найден реестр уровней для binary assets");
    for(const id of Object.keys(levels))await resolveLevel(levels[id]);
    return levels;
  }
  root.TANK_ARENA_MODEL_ASSETS={resolveLevel,resolveAll,loadAsset,limits:{maxBytes:MAX_BYTES}};
})(typeof window!=="undefined"?window:globalThis);
