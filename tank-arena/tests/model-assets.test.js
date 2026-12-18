const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const root=path.join(__dirname,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const sample={schemaVersion:2,name:"Binary tank",meshes:[{name:"Hull",vertices:[-1,0,-1,0,1,0,.4,.5,.6,1,0,-1,0,1,0,.4,.5,.6,0,2,1,0,1,0,.4,.5,.6]}]};
function setup(fetchImpl){
  const window={document:{baseURI:"https://example.test/game/"},location:{origin:"https://example.test"},fetch:fetchImpl};
  const context={window,globalThis:window,URL,Promise,Map,Array,ArrayBuffer,DataView,Uint8Array,TextEncoder,TextDecoder,Math,Number,String,Error,Object};
  vm.runInNewContext(read("js/custom-model.js"),context);
  vm.runInNewContext(read("js/model-binary.js"),context);
  vm.runInNewContext(read("js/model-assets.js"),context);
  return {window,codec:window.TANK_ARENA_MODEL_BINARY,assets:window.TANK_ARENA_MODEL_ASSETS};
}
test("runtime resolves TAM1 references and deduplicates repeated asset fetches",async()=>{
  let calls=0;let binary;
  const env=setup(async url=>{calls++;assert.equal(url,"https://example.test/game/assets/models/tank-hull.tam");return {ok:true,status:200,arrayBuffer:async()=>binary}});
  binary=env.codec.encode(sample);
  const level={id:"binary-test",modelAssets:[{id:"tank-hull",src:"assets/models/tank-hull.tam"}],customModels:[{modelAssetId:"tank-hull",x:1,z:2},{modelAssetId:"tank-hull",x:3,z:4}]};
  await env.assets.resolveLevel(level);
  assert.equal(calls,1);
  assert.equal(level.customModels[0].model.schemaVersion,2);
  assert.equal(level.customModels[1].model.meshes[0].name,"Hull");
  assert.equal(level.customModels[0].x,1);
});
test("legacy embedded schema models and levels without binary metadata remain unchanged",async()=>{
  const env=setup(async()=>{throw new Error("legacy level must not fetch")});
  const embedded={schemaVersion:1,boxes:[{x:0,y:0,z:0,w:1,h:1,d:1}]};
  const legacy={id:"legacy",customModels:[{model:embedded,x:0,z:0}]};
  const empty={id:"empty",customModels:[]};
  const levels={legacy,empty};
  await env.assets.resolveAll(levels);
  assert.equal(legacy.customModels[0].model,embedded);
  assert.deepEqual(Object.keys(empty),["id","customModels"]);
});
test("runtime rejects unsafe paths, mismatched IDs, missing descriptors and embedded/binary ambiguity",async()=>{
  const env=setup(async()=>({ok:true,status:200,arrayBuffer:async()=>new ArrayBuffer(16)}));
  for(const src of ["../outside.tam","https://evil.test/assets/models/a.tam","assets/models/other.tam"]){
    await assert.rejects(env.assets.resolveLevel({id:"bad",modelAssets:[{id:"asset-a",src}],customModels:[{modelAssetId:"asset-a"}]}));
  }
  await assert.rejects(env.assets.resolveLevel({id:"missing",modelAssets:[],customModels:[{modelAssetId:"absent"}]}),/Не найден asset descriptor/);
  await assert.rejects(env.assets.resolveLevel({id:"ambiguous",modelAssets:[{id:"asset-a",src:"assets/models/asset-a.tam"}],customModels:[{modelAssetId:"asset-a",model:{}}]}),/одновременно/);
  await assert.rejects(env.assets.resolveLevel({id:"duplicate",modelAssets:[{id:"a",src:"assets/models/a.tam"},{id:"a",src:"assets/models/a.tam"}],customModels:[]}),/Повторяющийся/);
});
test("runtime rejects missing or oversized binary responses and decode errors",async()=>{
  const missing=setup(async()=>({ok:false,status:404}));
  await assert.rejects(missing.assets.resolveLevel({id:"missing-file",modelAssets:[{id:"a",src:"assets/models/a.tam"}],customModels:[{modelAssetId:"a"}]}),/HTTP 404/);
  const oversized=setup(async()=>({ok:true,status:200,arrayBuffer:async()=>new ArrayBuffer(1024*1024+1)}));
  await assert.rejects(oversized.assets.resolveLevel({id:"oversized",modelAssets:[{id:"b",src:"assets/models/b.tam"}],customModels:[{modelAssetId:"b"}]}),/размер/);
});
test("bootstrap resolves local binary assets before loading game.js and preserves editorPreview",()=>{
  const bootstrap=read("js/bootstrap.js");
  const model=bootstrap.indexOf('await loadScript("js/model-binary.js")');
  const registry=bootstrap.indexOf('await loadScript("levels/registry.js")');
  const resolver=bootstrap.indexOf('await loadScript("js/model-assets.js")');
  const resolve=bootstrap.indexOf("TANK_ARENA_MODEL_ASSETS.resolveAll");
  const game=bootstrap.indexOf('js/game.js?v=');
  assert.ok(model>=0&&registry>model&&resolver>registry&&resolve>resolver&&game>resolve);
  assert.match(bootstrap,/editorPreview/);
});
test("schema v2 renderer initializes rotation and terrain elevation before its early branch",()=>{
  const game=read("js/game.js");
  const start=game.indexOf("function renderCustomModel(entry)");
  const end=game.indexOf("function makeWorld()",start);
  const renderer=game.slice(start,end);
  const branch=renderer.indexOf("if(model.schemaVersion===2)");
  const transforms=renderer.indexOf("const ang=rotation*Math.PI/180,c=Math.cos(ang),s=Math.sin(ang),y0=terrainBaseAt");
  assert.ok(transforms>=0&&transforms<branch,"schema v2 uses c/s/y0 before the legacy-only mesh setup");
});
