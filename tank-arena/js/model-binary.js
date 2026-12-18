/* Compact offline binary codec for schema v2 vertex models. */
(function(root){
  "use strict";
  const MAGIC=[0x54,0x41,0x4d,0x31],VERSION=1,HEADER=16,MAX_MESHES=64,MAX_VERTICES=20000;
  const encoder=()=>new TextEncoder(),decoder=()=>new TextDecoder("utf-8",{fatal:true});
  function align4(n){return (n+3)&~3}
  function validateApi(){const api=root.TANK_ARENA_CUSTOM_MODELS;if(!api||typeof api.validate!=="function")throw new Error("Сначала загрузите js/custom-model.js");return api}
  function encode(input){
    const model=validateApi().validate(input);
    if(model.schemaVersion!==2)throw new Error("Бинарный формат поддерживает только schemaVersion 2");
    const enc=encoder(),records=model.meshes.map(mesh=>{const name=enc.encode(mesh.name);if(name.length>1024)throw new Error("Имя mesh превышает 1024 байта");return {name,vertices:mesh.vertices}});
    let total=HEADER;
    for(const r of records)total+=align4(8+r.name.length)+r.vertices.length*4;
    const buffer=new ArrayBuffer(total),view=new DataView(buffer);let offset=0;
    for(const b of MAGIC)view.setUint8(offset++,b);
    view.setUint16(offset,VERSION,true);offset+=2;view.setUint16(offset,HEADER,true);offset+=2;
    view.setUint32(offset,records.length,true);offset+=4;view.setUint32(offset,model.vertexCount,true);offset+=4;
    for(const r of records){
      view.setUint16(offset,r.name.length,true);view.setUint16(offset+2,0,true);view.setUint32(offset+4,r.vertices.length/9,true);offset+=8;
      new Uint8Array(buffer,offset,r.name.length).set(r.name);offset=align4(offset+r.name.length);
      for(const value of r.vertices){view.setFloat32(offset,value,true);offset+=4}
    }
    return buffer;
  }
  function decode(input){
    if(!(input instanceof ArrayBuffer))throw new Error("Ожидается ArrayBuffer бинарной модели");
    if(input.byteLength<HEADER)throw new Error("Бинарный файл модели обрезан: нет заголовка");
    const view=new DataView(input);
    for(let i=0;i<4;i++)if(view.getUint8(i)!==MAGIC[i])throw new Error("Неверная сигнатура бинарной модели");
    const version=view.getUint16(4,true),header=view.getUint16(6,true);
    if(version!==VERSION)throw new Error("Неподдерживаемая версия бинарного формата: "+version);
    if(header!==HEADER)throw new Error("Некорректный размер заголовка бинарной модели");
    const meshCount=view.getUint32(8,true),vertexCount=view.getUint32(12,true);
    if(meshCount<1||meshCount>MAX_MESHES)throw new Error("Недопустимое количество mesh в бинарной модели");
    if(vertexCount<3||vertexCount>MAX_VERTICES)throw new Error("Недопустимое число вершин в бинарной модели");
    let offset=header,sum=0;const meshes=[],dec=decoder();
    for(let i=0;i<meshCount;i++){
      if(offset+8>input.byteLength)throw new Error("Бинарный файл обрезан в таблице mesh");
      const nameLength=view.getUint16(offset,true),reserved=view.getUint16(offset+2,true),count=view.getUint32(offset+4,true);offset+=8;
      if(reserved!==0||nameLength>1024||count<3||count%3!==0)throw new Error("Некорректный дескриптор mesh");
      if(offset+nameLength>input.byteLength)throw new Error("Бинарный файл обрезан в имени mesh");
      let name;try{name=dec.decode(new Uint8Array(input,offset,nameLength))}catch(e){throw new Error("Имя mesh содержит некорректный UTF-8")}
      offset=align4(offset+nameLength);
      const components=count*9,bytes=components*4;
      if(offset+bytes>input.byteLength)throw new Error("Бинарный файл обрезан в массиве вершин");
      const vertices=new Array(components);
      for(let j=0;j<components;j++){const value=view.getFloat32(offset,true);if(!Number.isFinite(value))throw new Error("Бинарная модель содержит нечисловую вершину");vertices[j]=value;offset+=4}
      sum+=count;if(sum>MAX_VERTICES)throw new Error("Бинарная модель превышает лимит 20000 вершин");
      meshes.push({name,vertices});
    }
    if(sum!==vertexCount)throw new Error("Суммарное число вершин не совпадает с заголовком");
    if(offset!==input.byteLength)throw new Error("Бинарный файл содержит лишние или неизвестные данные");
    return validateApi().validate({schemaVersion:2,name:"Binary model",meshes});
  }
  root.TANK_ARENA_MODEL_BINARY={encode,decode,version:VERSION,limits:{maxMeshes:MAX_MESHES,maxVertices:MAX_VERTICES}};
})(typeof window!=="undefined"?window:globalThis);
