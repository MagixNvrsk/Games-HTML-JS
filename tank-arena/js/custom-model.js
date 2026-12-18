/* Shared validation and normalization for editor JSON models and runtime level assets. */
(function(root){
  "use strict";
  const MAX_BOXES=250,MAX_ABS_COORD=100,MAX_DIMENSION=100;
  function finite(value){return typeof value==="number"&&Number.isFinite(value)}
  function validate(input){
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("Модель должна быть JSON-объектом");
    if(input.schemaVersion!==undefined&&input.schemaVersion!==1)throw new Error("Неподдерживаемая версия модели; поддерживается schemaVersion: 1");
    if(!Array.isArray(input.boxes)||input.boxes.length===0)throw new Error("В JSON требуется непустой массив boxes");
    if(input.boxes.length>MAX_BOXES)throw new Error("Не более 250 блоков в одной модели");
    const boxes=[],bounds={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity};
    for(let i=0;i<input.boxes.length;i++){
      const b=input.boxes[i];
      if(!b||typeof b!=="object"||Array.isArray(b))throw new Error("Блок #"+(i+1)+" должен быть объектом");
      for(const key of ["x","y","z","w","h","d"])if(!finite(b[key]))throw new Error("Блок #"+(i+1)+": поле "+key+" должно быть конечным числом");
      if(["x","y","z"].some(key=>Math.abs(b[key])>MAX_ABS_COORD))throw new Error("Координаты блока #"+(i+1)+" выходят за допустимый диапазон ±100");
      if(["w","h","d"].some(key=>b[key]<=0||b[key]>MAX_DIMENSION))throw new Error("Размеры блока #"+(i+1)+" должны быть больше 0 и не превышать 100");
      let color="#71818b";
      if(b.color!==undefined){
        if(typeof b.color==="number"){
          if(!Number.isInteger(b.color)||b.color<0||b.color>0xffffff)throw new Error("Цвет блока #"+(i+1)+" должен быть RGB-числом 0…16777215");
          color=b.color;
        }else if(typeof b.color==="string"&&/^#?[0-9a-f]{6}$/i.test(b.color)){
          color="#"+b.color.replace(/^#/,"").toLowerCase();
        }else throw new Error("Цвет блока #"+(i+1)+" должен быть HEX #RRGGBB или RGB-числом");
      }
      boxes.push({x:b.x,y:b.y,z:b.z,w:b.w,h:b.h,d:b.d,color});
      bounds.minX=Math.min(bounds.minX,b.x-b.w/2);bounds.maxX=Math.max(bounds.maxX,b.x+b.w/2);
      bounds.minY=Math.min(bounds.minY,b.y-b.h/2);bounds.maxY=Math.max(bounds.maxY,b.y+b.h/2);
      bounds.minZ=Math.min(bounds.minZ,b.z-b.d/2);bounds.maxZ=Math.max(bounds.maxZ,b.z+b.d/2);
    }
    const radius=Math.max(1,...boxes.map(b=>Math.hypot(b.x,b.z)+Math.hypot(b.w,b.d)/2));
    return {schemaVersion:1,name:String(input.name||"Custom model").trim().slice(0,60)||"Custom model",boxes,bounds,radius};
  }
  function validatePlacement(entry){
    if(!entry||typeof entry!=="object")throw new Error("Некорректное размещение пользовательской модели");
    const get=(key,fallback)=>entry[key]===undefined?fallback:entry[key];
    const x=get("x",0),z=get("z",0),scale=get("scale",1),height=get("height",3),rotation=get("rotation",0),elevation=get("elevation",0);
    if(![x,z,scale,height,rotation,elevation].every(finite))throw new Error("Параметры размещения модели должны быть конечными числами");
    if(Math.abs(x)>200||Math.abs(z)>200)throw new Error("Положение модели выходит за допустимые границы");
    if(scale<.1||scale>5)throw new Error("Масштаб модели должен быть от 0.1 до 5");
    if(height<.2||height>30)throw new Error("Высота модели должна быть от 0.2 до 30");
    if(Math.abs(rotation)>36000)throw new Error("Угол поворота модели слишком велик");
    if(elevation<0||elevation>30)throw new Error("Подъём модели должен быть от 0 до 30");
    return {x,z,scale,height,rotation,elevation};
  }
  root.TANK_ARENA_CUSTOM_MODELS={validate,validatePlacement,limits:{maxBoxes:MAX_BOXES,maxCoordinate:MAX_ABS_COORD,maxDimension:MAX_DIMENSION}};
})(typeof window!=="undefined"?window:globalThis);
