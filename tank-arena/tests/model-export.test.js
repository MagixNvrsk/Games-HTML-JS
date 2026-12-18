const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.join(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
function load(){
  const window={};
  vm.runInNewContext(read("js/model-export.js"),{window,globalThis:window,Map,Array,Number,String,Error,Object});
  return window.TANK_ARENA_MODEL_EXPORT;
}
test("TAM1 export deduplicates repeated placements of one schema v2 library model",()=>{
  const prepare=load().prepare;let encodes=0;
  const model={schemaVersion:2,name:"Hull",meshes:[]};
  const result=prepare("arena", [model], [
    {modelIndex:0,x:1,z:2,scale:1.5},
    {modelIndex:0,x:3,z:4,rotation:90}
  ],{encode:m=>{assert.equal(m,model);encodes++;return new ArrayBuffer(24)}});
  assert.equal(encodes,1);
  assert.deepEqual(Array.from(result.modelAssets,x=>x.id),["arena-m1"]);
  assert.deepEqual(Array.from(result.modelAssets,x=>x.src),["assets/models/arena-m1.tam"]);
  assert.deepEqual(Array.from(result.binaryFiles,x=>x.filename),["arena-m1.tam"]);
  assert.equal(result.customModels[0].modelAssetId,"arena-m1");
  assert.equal(result.customModels[1].modelAssetId,"arena-m1");
  assert.equal(result.customModels[0].scale,1.5);
  assert.equal(result.customModels[1].rotation,90);
  assert.equal("model" in result.customModels[0],false);
});
test("legacy schema v1 models remain embedded and do not require TAM1 codec",()=>{
  const legacy={schemaVersion:1,boxes:[{x:0,y:0,z:0,w:1,h:1,d:1}]};
  const result=load().prepare("legacy", [legacy], [{modelIndex:0,x:5,z:6}],null);
  assert.equal(result.binaryFiles.length,0);
  assert.equal(result.modelAssets.length,0);
  assert.equal(result.customModels[0].model,legacy);
  assert.equal(result.customModels[0].x,5);
});
test("TAM1 export validates level IDs and model library references",()=>{
  const prepare=load().prepare;
  assert.throws(()=>prepare("random",[],[],null),/ID/);
  assert.throws(()=>prepare("../escape",[],[],null),/ID/);
  assert.throws(()=>prepare("bad",[{}],[{modelIndex:2}],null),/отсутствующую/);
  assert.throws(()=>prepare("bad",[{schemaVersion:2}],[{modelIndex:0}],null),/encoder/);
});
