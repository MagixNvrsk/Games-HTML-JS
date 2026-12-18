import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

(function(root){
  "use strict";
  const VERSION="0.187.0";
  const loader=new GLTFLoader();
  function inspectGLB(buffer){
    if(!(buffer instanceof ArrayBuffer))throw new Error("Для импорта требуется ArrayBuffer файла .glb");
    if(buffer.byteLength<20)throw new Error("Файл слишком короткий для GLB 2.0");
    const view=new DataView(buffer);
    if(view.getUint32(0,true)!==0x46546c67)throw new Error("Неверная сигнатура файла: ожидается GLB");
    if(view.getUint32(4,true)!==2)throw new Error("Поддерживается только GLB версии 2");
    if(view.getUint32(8,true)!==buffer.byteLength)throw new Error("Размер GLB не совпадает с заголовком");
    let offset=12,json=null;
    while(offset+8<=buffer.byteLength){
      const length=view.getUint32(offset,true),type=view.getUint32(offset+4,true);
      offset+=8;
      if(length>buffer.byteLength-offset)throw new Error("Повреждённый GLB: chunk выходит за границы файла");
      if(type===0x4e4f534a){
        if(json)throw new Error("GLB содержит несколько JSON chunks");
        try{json=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,offset,length)).replace(/\\u0000+$/,"").trim());}
        catch(e){throw new Error("Не удалось прочитать JSON chunk GLB: "+e.message);}
      }
      offset+=length;
    }
    if(offset!==buffer.byteLength)throw new Error("Повреждённая структура GLB chunks");
    if(!json)throw new Error("В GLB отсутствует JSON chunk");
    for(const item of [...(json.buffers||[]),...(json.images||[])])
      if(item.uri)throw new Error("Внешние URI запрещены: используйте самодостаточный GLB со встроенными ресурсами");
    return {json,byteLength:buffer.byteLength};
  }
  function load(buffer,options){
    let meta;
    try{meta=inspectGLB(buffer);}catch(error){return Promise.reject(error);}
    return new Promise((resolve,reject)=>{
      loader.parse(buffer,"",gltf=>{
        try{
          const adapter=root.TANK_ARENA_GLTF_ADAPTER;
          if(!adapter||typeof adapter.convert!=="function")throw new Error("Не загружен адаптер геометрии TANK ARENA");
          const geometry=adapter.convert(gltf,options);
          resolve({format:"glb",gltfVersion:2,threeVersion:VERSION,byteLength:meta.byteLength,geometry});
        }catch(error){reject(error);}
      },error=>reject(new Error("GLTFLoader: "+(error&&error.message||error))));
    });
  }
  root.TANK_ARENA_GLB_IMPORTER={version:VERSION,three:THREE.REVISION,inspectGLB,load};
})(window);
