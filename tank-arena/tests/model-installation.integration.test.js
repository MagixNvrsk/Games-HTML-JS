const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const http=require("node:http");
const vm=require("node:vm");

function makeTriangleGlb(){
 const json={asset:{version:"2.0"},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2}]}],buffers:[{byteLength:78}],bufferViews:[{buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:36},{buffer:0,byteOffset:72,byteLength:6}],accessors:[{bufferView:0,componentType:5126,count:3,type:"VEC3",min:[0,0,0],max:[1,1,0]},{bufferView:1,componentType:5126,count:3,type:"VEC3"},{bufferView:2,componentType:5123,count:3,type:"SCALAR"}]};
 const raw=new TextEncoder().encode(JSON.stringify(json)),jsonLength=(raw.length+3)&~3,binLength=80,total=12+8+jsonLength+8+binLength,buffer=new ArrayBuffer(total),view=new DataView(buffer),bytes=new Uint8Array(buffer);
 view.setUint32(0,0x46546c67,true);view.setUint32(4,2,true);view.setUint32(8,total,true);view.setUint32(12,jsonLength,true);view.setUint32(16,0x4e4f534a,true);bytes.set(raw,20);bytes.fill(0x20,20+raw.length,20+jsonLength);
 const binOffset=20+jsonLength;view.setUint32(binOffset,binLength,true);view.setUint32(binOffset+4,0x004e4942,true);
 new Float32Array(buffer,binOffset+8,18).set([0,0,0,1,0,0,0,1,0,0,0,1,0,0,1,0,0,1]);
 new Uint16Array(buffer,binOffset+8+72,3).set([0,1,2]);return buffer;
}
function read(root,file){return fs.readFileSync(path.join(root,file),"utf8")}
function loadBrowserModules(root,window){
 const context={window,globalThis:window,URL,Promise,Map,Array,ArrayBuffer,DataView,Uint8Array,TextEncoder,TextDecoder,Math,Number,String,Error,Object,JSON};
 for(const file of ["js/custom-model.js","js/model-binary.js","js/model-export.js","js/model-assets.js"])vm.runInNewContext(read(root,file),context,{filename:file});
 return context;
}

test("installed GLB → TAM1 package → static same-origin HTTP → registered runtime level",async()=>{
 const root=path.join(__dirname,".."),temp=fs.mkdtempSync(path.join(os.tmpdir(),"tank-arena-tam1-")),site=path.join(temp,"tank-arena");
 fs.mkdirSync(path.join(site,"levels"),{recursive:true});fs.mkdirSync(path.join(site,"assets","models"),{recursive:true});
 const window={};const helper={window,Math,Number,String,Array,Error,ArrayBuffer,DataView,TextDecoder,Uint8Array,JSON};
 vm.runInNewContext(read(root,"js/gltf-container.js"),helper);
 vm.runInNewContext(read(root,"js/gltf-adapter.js"),helper);
 const previous=global.window;let server;
 try{
  global.window=window;delete require.cache[require.resolve(path.join(root,"vendor/tank-arena-gltf-importer.js"))];require(path.join(root,"vendor/tank-arena-gltf-importer.js"));
  const imported=await window.TANK_ARENA_GLB_IMPORTER.load(makeTriangleGlb(),{maxVertices:20});
  const validationContext={window,globalThis:window,Math,Number,String,Array,Error,ArrayBuffer,DataView,TextDecoder,Uint8Array,TextEncoder,Map,Promise,Object};
  vm.runInNewContext(read(root,"js/custom-model.js"),validationContext);
  const model=window.TANK_ARENA_CUSTOM_MODELS.validate({schemaVersion:2,name:"GLB triangle",meshes:imported.geometry.meshes});
  assert.equal(model.vertexCount,3);

  vm.runInNewContext(read(root,"js/model-binary.js"),validationContext);
  vm.runInNewContext(read(root,"js/model-export.js"),validationContext);
  const prepared=window.TANK_ARENA_MODEL_EXPORT.prepare("installed-glb",[model],[{modelIndex:0,x:12,z:-4,scale:1.5,rotation:90}],window.TANK_ARENA_MODEL_BINARY);
  assert.equal(prepared.binaryFiles.length,1);
  const asset=prepared.binaryFiles[0],descriptor=prepared.modelAssets[0];
  fs.writeFileSync(path.join(site,"assets","models",asset.filename),Buffer.from(asset.buffer));
  const level={id:"installed-glb",name:"Installed GLB",modelAssets:prepared.modelAssets,customModels:prepared.customModels};
  fs.writeFileSync(path.join(site,"levels","installed-glb.js"),"window.TANK_ARENA_LEVELS=window.TANK_ARENA_LEVELS||{};window.TANK_ARENA_LEVELS['installed-glb']="+JSON.stringify(level)+";");
  fs.writeFileSync(path.join(site,"levels","registry.js"),"window.TANK_ARENA_LEVEL_FILES=[{id:'installed-glb',src:'levels/installed-glb.js'}];");

  server=http.createServer((req,res)=>{
   const pathname=new URL(req.url,"http://localhost").pathname;
   const file=pathname==="/tank-arena/assets/models/"+asset.filename?path.join(site,"assets","models",asset.filename):pathname==="/tank-arena/levels/installed-glb.js"?path.join(site,"levels","installed-glb.js"):pathname==="/tank-arena/levels/registry.js"?path.join(site,"levels","registry.js"):null;
   if(!file||!fs.existsSync(file)){res.writeHead(404);res.end("not found");return}
   res.writeHead(200,{"content-type":file.endsWith(".tam")?"application/octet-stream":"text/javascript"});res.end(fs.readFileSync(file));
  });
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  const origin="http://127.0.0.1:"+server.address().port;
  window.document={baseURI:origin+"/tank-arena/index.html"};window.location={origin};
  window.fetch=global.fetch.bind(global);
  loadBrowserModules(root,window);
  const registryResponse=await fetch(origin+"/tank-arena/levels/registry.js");assert.equal(registryResponse.status,200);
  vm.runInNewContext(await registryResponse.text(),{window});
  const entry=window.TANK_ARENA_LEVEL_FILES[0];
  assert.deepEqual(JSON.parse(JSON.stringify(entry)),{id:"installed-glb",src:"levels/installed-glb.js"});
  const levelResponse=await fetch(origin+"/tank-arena/"+entry.src);assert.equal(levelResponse.status,200);
  vm.runInNewContext(await levelResponse.text(),{window});
  await window.TANK_ARENA_MODEL_ASSETS.resolveAll(window.TANK_ARENA_LEVELS);
  const resolved=window.TANK_ARENA_LEVELS["installed-glb"].customModels[0];
  assert.equal(resolved.model.schemaVersion,2);assert.equal(resolved.model.vertexCount,3);
  assert.equal(resolved.x,12);assert.equal(resolved.z,-4);assert.equal(resolved.scale,1.5);assert.equal(resolved.rotation,90);
  assert.equal(descriptor.src,"assets/models/"+asset.filename);
 }finally{
  if(server)await new Promise(resolve=>server.close(resolve));
  delete require.cache[require.resolve(path.join(root,"vendor/tank-arena-gltf-importer.js"))];
  if(previous===undefined)delete global.window;else global.window=previous;
  fs.rmSync(temp,{recursive:true,force:true});
 }
});
