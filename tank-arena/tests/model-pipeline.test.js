const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.join(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
test("editor export → TAM1 encode → runtime fetch/decode resolves a playable model descriptor",async()=>{
  let storedBuffer=null,fetchCount=0;
  const window={
    document:{baseURI:"https://example.test/tank-arena/"},
    location:{origin:"https://example.test"},
    fetch:async url=>{
      fetchCount++;
      assert.equal(url,"https://example.test/tank-arena/assets/models/pipeline-m1.tam");
      return {ok:true,status:200,arrayBuffer:async()=>storedBuffer};
    }
  };
  const context={window,globalThis:window,URL,Promise,Map,Array,ArrayBuffer,DataView,Uint8Array,TextEncoder,TextDecoder,Math,Number,String,Error,Object};
  for(const file of ["js/custom-model.js","js/model-binary.js","js/model-export.js","js/model-assets.js"])vm.runInNewContext(read(file),context,{filename:file});
  const sourceModel={schemaVersion:2,name:"Pipeline hull",meshes:[{name:"Hull",vertices:[
    -1,0,-1,0,1,0,.4,.5,.6,
     1,0,-1,0,1,0,.4,.5,.6,
     0,2,1,0,1,0,.4,.5,.6
  ]}]};
  const exported=window.TANK_ARENA_MODEL_EXPORT.prepare("pipeline",[sourceModel],[
    {modelIndex:0,x:12,z:-4,scale:1.5,rotation:90},
    {modelIndex:0,x:20,z:8,scale:2}
  ],window.TANK_ARENA_MODEL_BINARY);
  assert.equal(exported.binaryFiles.length,1);
  storedBuffer=exported.binaryFiles[0].buffer;
  const level={id:"pipeline",modelAssets:exported.modelAssets,customModels:exported.customModels};
  await window.TANK_ARENA_MODEL_ASSETS.resolveLevel(level);
  assert.equal(fetchCount,1);
  assert.equal(level.customModels[0].model.schemaVersion,2);
  assert.equal(level.customModels[0].model.name,"Binary model");
  assert.equal(level.customModels[0].model.meshes[0].name,"Hull");
  assert.equal(level.customModels[0].x,12);
  assert.equal(level.customModels[0].rotation,90);
  assert.equal(level.customModels[1].model.vertexCount,3);
  assert.equal(level.customModels[1].z,8);
});
