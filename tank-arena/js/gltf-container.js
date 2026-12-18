(function(root){
  "use strict";
  function inspect(buffer){
    if(!(buffer instanceof ArrayBuffer))throw new Error("Для импорта требуется ArrayBuffer файла .glb");
    if(buffer.byteLength<20)throw new Error("Файл слишком короткий для GLB 2.0");
    const view=new DataView(buffer);
    if(view.getUint32(0,true)!==0x46546c67)throw new Error("Неверная сигнатура файла: ожидается GLB");
    if(view.getUint32(4,true)!==2)throw new Error("Поддерживается только GLB версии 2");
    if(view.getUint32(8,true)!==buffer.byteLength)throw new Error("Размер GLB не совпадает с заголовком");
    let offset=12,json=null,binChunks=0,binLength=0;
    while(offset+8<=buffer.byteLength){
      const length=view.getUint32(offset,true),type=view.getUint32(offset+4,true);
      if(offset===12&&type!==0x4e4f534a)throw new Error("Первым chunk GLB должен быть JSON");
      offset+=8;
      if(length%4!==0)throw new Error("Длина GLB chunk должна быть кратна четырём байтам");
      if(length>buffer.byteLength-offset)throw new Error("Повреждённый GLB: chunk выходит за границы файла");
      if(type===0x4e4f534a){
        if(json)throw new Error("GLB содержит несколько JSON chunks");
        try{
          const text=new TextDecoder("utf-8",{fatal:true}).decode(new Uint8Array(buffer,offset,length));
          json=JSON.parse(text.trim());
        }catch(e){throw new Error("Не удалось прочитать JSON chunk GLB: "+e.message);}
      }else if(type===0x004e4942){binChunks++;binLength=length;}
      offset+=length;
    }
    if(offset!==buffer.byteLength)throw new Error("Повреждённая структура GLB chunks");
    if(!json)throw new Error("В GLB отсутствует JSON chunk");
    if(!json.asset||json.asset.version!=="2.0")throw new Error("В GLB должен быть asset.version 2.0");
    if((json.images||[]).length||(json.textures||[]).length)throw new Error("GLB с текстурами пока не поддерживается; используйте модель с однотонными материалами");
    if((json.extensionsRequired||[]).length)throw new Error("Обязательные GLB extensions пока не поддерживаются: "+json.extensionsRequired.join(", "));
    if((json.buffers||[]).length>1)throw new Error("Поддерживается один встроенный GLB buffer");
    if(binChunks>1)throw new Error("GLB содержит несколько BIN chunks; этот профиль не поддерживается");
    for(const item of [...(json.buffers||[]),...(json.images||[])])
      if(item.uri)throw new Error("Внешние URI запрещены: используйте самодостаточный GLB со встроенными ресурсами");
    if((json.buffers||[]).some(b=>b.byteLength>0)&&binChunks!==1)throw new Error("GLB с бинарными данными должен содержать BIN chunk");
    if((json.buffers||[]).length&&binChunks===1){const declared=json.buffers[0].byteLength;if(declared>binLength||binLength-declared>3)throw new Error("Размер BIN chunk не соответствует объявленной длине буфера");}
    return {json,byteLength:buffer.byteLength,binChunks,binLength};
  }
  root.TANK_ARENA_GLB_CONTAINER={inspect};
})(typeof window!=="undefined"?window:globalThis);
