import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

(function(root){
  "use strict";
  const VERSION="0.187.0";
  const loader=new GLTFLoader();
  const inspectGLB=buffer=>root.TANK_ARENA_GLB_CONTAINER.inspect(buffer);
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
