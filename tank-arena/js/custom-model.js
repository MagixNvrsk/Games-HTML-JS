/* Shared validation and normalization for editor JSON models and GLB-derived vertex models. */
(function(root){
  "use strict";
  const MAX_BOXES=250,MAX_ABS_COORD=100,MAX_DIMENSION=100,MAX_MESHES=64,MAX_VERTICES=20000,MAX_MESH_COORD=1000;
  function finite(value){return typeof value==="number"&&Number.isFinite(value)}
  function modelName(input){return String(input.name||"Custom model").replace(/[<>]/g,"").trim().slice(0,60)||"Custom model"}
  function validateVertexModel(input){
    if(!Array.isArray(input.meshes)||input.meshes.length===0)throw new Error("Для schemaVersion 2 требуется непустой массив meshes");
    if(input.meshes.length>MAX_MESHES)throw new Error("Не более 64 mesh в одной GLB-модели");
    const meshes=[],bounds={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity};
    let vertexCount=0,radius=1;
    for(let mi=0;mi<input.meshes.length;mi++){
      const mesh=input.meshes[mi];
      if(!mesh||typeof mesh!=="object"||!Array.isArray(mesh.vertices)||mesh.vertices.length<27||mesh.vertices.length%9!==0)throw new Error("Mesh #"+(mi+1)+": требуется массив вершин (9 чисел на вершину, минимум один треугольник)");
      const count=mesh.vertices.length/9;
      vertexCount+=count;
      if(vertexCount>MAX_VERTICES)throw new Error("GLB-модель превышает лимит 20000 вершин");
      const vertices=new Array(mesh.vertices.length);
      for(let i=0;i<mesh.vertices.length;i+=9){
        const x=mesh.vertices[i],y=mesh.vertices[i+1],z=mesh.vertices[i+2];
        const nx=mesh.vertices[i+3],ny=mesh.vertices[i+4],nz=mesh.vertices[i+5];
        const r=mesh.vertices[i+6],g=mesh.vertices[i+7],b=mesh.vertices[i+8];
        if(![x,y,z,nx,ny,nz,r,g,b].every(finite))throw new Error("Mesh #"+(mi+1)+": все компоненты вершины должны быть конечными числами");
        if(Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>MAX_MESH_COORD)throw new Error("GLB-модель содержит координаты за пределами ±1000");
        if(Math.max(r,g,b)<0||Math.min(r,g,b)<0||Math.max(r,g,b)>1)throw new Error("Цвет вершины должен находиться в диапазоне 0…1");
        const nl=Math.hypot(nx,ny,nz);
        if(nl<1e-8)throw new Error("Нормаль вершины не может быть нулевой");
        vertices[i]=x;vertices[i+1]=y;vertices[i+2]=z;
        vertices[i+3]=nx/nl;vertices[i+4]=ny/nl;vertices[i+5]=nz/nl;
        vertices[i+6]=r;vertices[i+7]=g;vertices[i+8]=b;
        bounds.minX=Math.min(bounds.minX,x);bounds.maxX=Math.max(bounds.maxX,x);
        bounds.minY=Math.min(bounds.minY,y);bounds.maxY=Math.max(bounds.maxY,y);
        bounds.minZ=Math.min(bounds.minZ,z);bounds.maxZ=Math.max(bounds.maxZ,z);
        radius=Math.max(radius,Math.hypot(x,z));
      }
      meshes.push({name:String(mesh.name||("Mesh "+(mi+1))).replace(/[<>]/g,"").slice(0,80),vertices});
    }
    return {schemaVersion:2,name:modelName(input),meshes,bounds,radius,vertexCount};
  }
  function validate(input){
    if(!input||typeof input!=="object"||Array.isArray(input))throw new Error("Модель должна быть JSON-объектом");
    if(input.schemaVersion===2)return validateVertexModel(input);
    if(input.schemaVersion!==undefined&&input.schemaVersion!==1)throw new Error("Неподдерживаемая версия модели; поддерживаются schemaVersion: 1 и 2");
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
    return {schemaVersion:1,name:modelName(input),boxes,bounds,radius};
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
  root.TANK_ARENA_CUSTOM_MODELS={validate,validatePlacement,limits:{maxBoxes:MAX_BOXES,maxMeshes:MAX_MESHES,maxVertices:MAX_VERTICES,maxCoordinate:MAX_ABS_COORD,maxDimension:MAX_DIMENSION}};
})(typeof window!=="undefined"?window:globalThis);
