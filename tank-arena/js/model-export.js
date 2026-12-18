/* Build a level's embedded and TAM1 model references from editor placements. */
(function(root){
  "use strict";
  const ID=/^[a-zA-Z0-9_-]{1,48}$/;
  function prepare(levelId,modelLibrary,objects,codec){
    if(typeof levelId!=="string"||!ID.test(levelId)||levelId==="random")throw new Error("Некорректный ID уровня для экспорта моделей");
    if(!Array.isArray(modelLibrary)||!Array.isArray(objects))throw new Error("Некорректная библиотека или список размещений моделей");
    const customModels=[],modelAssets=[],binaryFiles=[],byLibraryIndex=new Map();
    for(const object of objects){
      if(!object||!Number.isInteger(object.modelIndex)||object.modelIndex<0||object.modelIndex>=modelLibrary.length)throw new Error("Размещение ссылается на отсутствующую модель библиотеки");
      const model=modelLibrary[object.modelIndex];
      if(!model||typeof model!=="object")throw new Error("Модель библиотеки повреждена");
      const placement={x:object.x,z:object.z,scale:object.scale||1,height:object.height||3,rotation:object.rotation||0,elevation:object.elevation||0};
      if(model.schemaVersion===2){
        if(!codec||typeof codec.encode!=="function")throw new Error("Не загружен TAM1 encoder");
        let assetId=byLibraryIndex.get(object.modelIndex);
        if(!assetId){
          assetId=levelId.slice(0,32)+"-m"+(binaryFiles.length+1);
          byLibraryIndex.set(object.modelIndex,assetId);
          binaryFiles.push({filename:assetId+".tam",buffer:codec.encode(model)});
          modelAssets.push({id:assetId,src:"assets/models/"+assetId+".tam"});
        }
        customModels.push(Object.assign({modelAssetId:assetId},placement));
      }else{
        customModels.push(Object.assign({model},placement));
      }
    }
    return {customModels,modelAssets,binaryFiles};
  }
  root.TANK_ARENA_MODEL_EXPORT={prepare};
})(typeof window!=="undefined"?window:globalThis);
