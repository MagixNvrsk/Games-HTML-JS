const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

function makeTriangleGlb(){
 const json={
  asset:{version:"2.0"},
  scene:0,
  scenes:[{nodes:[0]}],
  nodes:[{mesh:0}],
  meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2}]}],
  buffers:[{byteLength:78}],
  bufferViews:[
   {buffer:0,byteOffset:0,byteLength:36},
   {buffer:0,byteOffset:36,byteLength:36},
   {buffer:0,byteOffset:72,byteLength:6}
  ],
  accessors:[
   {bufferView:0,componentType:5126,count:3,type:"VEC3",min:[0,0,0],max:[1,1,0]},
   {bufferView:1,componentType:5126,count:3,type:"VEC3"},
   {bufferView:2,componentType:5123,count:3,type:"SCALAR"}
  ]
 };
 const raw=new TextEncoder().encode(JSON.stringify(json)),jsonLength=(raw.length+3)&~3,binLength=80;
 const total=12+8+jsonLength+8+binLength,buffer=new ArrayBuffer(total),view=new DataView(buffer),bytes=new Uint8Array(buffer);
 view.setUint32(0,0x46546c67,true);view.setUint32(4,2,true);view.setUint32(8,total,true);
 view.setUint32(12,jsonLength,true);view.setUint32(16,0x4e4f534a,true);bytes.set(raw,20);bytes.fill(0x20,20+raw.length,20+jsonLength);
 const binOffset=20+jsonLength;view.setUint32(binOffset,binLength,true);view.setUint32(binOffset+4,0x004e4942,true);
 const f=new Float32Array(buffer,binOffset+8,18);
 f.set([0,0,0,1,0,0,0,1,0, 0,0,1,0,0,1,0,0,1]);
 new Uint16Array(buffer,binOffset+8+72,3).set([0,1,2]);
 return buffer;
}

test("local Three.js GLTFLoader parses an embedded triangle GLB and converts it to TANK ARENA geometry",async()=>{
 const root=path.join(__dirname,".."),window={};
 const helperContext={window,Math,Number,String,Array,Error,ArrayBuffer,DataView,TextDecoder,Uint8Array,JSON};
 vm.runInNewContext(fs.readFileSync(path.join(root,"js/gltf-container.js"),"utf8"),helperContext);
 vm.runInNewContext(fs.readFileSync(path.join(root,"js/gltf-adapter.js"),"utf8"),helperContext);
 const previous=global.window;global.window=window;
 try{
  require(path.join(root,"vendor/tank-arena-gltf-importer.js"));
  const importer=window.TANK_ARENA_GLB_IMPORTER;
  assert.ok(importer,"local importer bundle should register itself");
  assert.equal(importer.version,"0.187.0");
  const result=await importer.load(makeTriangleGlb(),{maxVertices:20});
  assert.equal(result.threeVersion,"0.187.0");
  assert.equal(result.geometry.vertexCount,3);
  assert.equal(result.geometry.meshes.length,1);
  assert.deepEqual(JSON.parse(JSON.stringify(result.geometry.bounds)),{minX:0,minY:0,minZ:0,maxX:1,maxY:1,maxZ:0});
  vm.runInNewContext(fs.readFileSync(path.join(root,"js/custom-model.js"),"utf8"),helperContext);
  const model=window.TANK_ARENA_CUSTOM_MODELS.validate({schemaVersion:2,name:"GLB triangle",meshes:result.geometry.meshes});
  assert.equal(model.vertexCount,3);
  assert.equal(model.schemaVersion,2);
 }finally{
  delete require.cache[require.resolve(path.join(root,"vendor/tank-arena-gltf-importer.js"))];
  if(previous===undefined)delete global.window;else global.window=previous;
 }
});
