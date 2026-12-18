const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../js/gltf-container.js"),"utf8");
function inspect(){const window={};vm.runInNewContext(source,{window,ArrayBuffer,DataView,TextDecoder,Uint8Array,JSON,Error});return window.TANK_ARENA_GLB_CONTAINER.inspect}
function glb(json,bin){
 const enc=new TextEncoder(),raw=enc.encode(JSON.stringify(json)),jsonLen=(raw.length+3)&~3,binData=bin||new Uint8Array(0),binLen=binData.length?(binData.length+3)&~3:0,total=12+8+jsonLen+(binLen?8+binLen:0),buffer=new ArrayBuffer(total),view=new DataView(buffer),bytes=new Uint8Array(buffer);
 view.setUint32(0,0x46546c67,true);view.setUint32(4,2,true);view.setUint32(8,total,true);
 view.setUint32(12,jsonLen,true);view.setUint32(16,0x4e4f534a,true);bytes.set(raw,20);bytes.fill(0x20,20+raw.length,20+jsonLen);
 if(binLen){const off=20+jsonLen;view.setUint32(off,binLen,true);view.setUint32(off+4,0x004e4942,true);bytes.set(binData,off+8)}
 return buffer;
}
test("accepts a self-contained GLB 2 container with JSON and BIN chunks",()=>{
 const result=inspect()(glb({asset:{version:"2.0"},buffers:[{byteLength:4}]},new Uint8Array([1,2,3,4])));
 assert.equal(result.json.asset.version,"2.0");assert.equal(result.binChunks,1);
});
test("accepts a GLB containing JSON only",()=>{const r=inspect()(glb({asset:{version:"2.0"}}));assert.equal(r.binChunks,0)});
test("rejects wrong magic, version, declared length and truncated chunks",()=>{
 const valid=glb({asset:{version:"2.0"}});
 for(const mutate of [b=>new DataView(b).setUint32(0,0,true),b=>new DataView(b).setUint32(4,1,true),b=>new DataView(b).setUint32(8,b.byteLength+4,true),b=>new DataView(b).setUint32(12,0xfffffff0,true)]){
  const copy=valid.slice(0);mutate(copy);assert.throws(()=>inspect()(copy));
 }
});
test("rejects external buffers, embedded textures and unsupported extensions",()=>{
 assert.throws(()=>inspect()(glb({asset:{version:"2.0"},buffers:[{uri:"map.bin",byteLength:4}]})),/Внешние URI/);
 assert.throws(()=>inspect()(glb({asset:{version:"2.0"},images:[{bufferView:0,mimeType:"image/png"}]})),/текстурами/);
 assert.throws(()=>inspect()(glb({asset:{version:"2.0"},extensionsRequired:["KHR_draco_mesh_compression"]})),/extensions/);
});
test("rejects GLB with wrong asset version or non-JSON first chunk",()=>{
 assert.throws(()=>inspect()(glb({asset:{version:"1.0"}})),/asset.version 2.0/);
 const b=glb({asset:{version:"2.0"}}),bad=new ArrayBuffer(b.byteLength),bytes=new Uint8Array(bad);
 bytes.set(new Uint8Array(b));new DataView(bad).setUint32(16,0x004e4942,true);
 assert.throws(()=>inspect()(bad),/Первым chunk/);
});
test("rejects multiple binary chunks, mismatched BIN size and malformed JSON",()=>{
 const b=glb({asset:{version:"2.0"}}),bad=b.slice(0),bytes=new Uint8Array(bad);
 bytes[20]=0xff;assert.throws(()=>inspect()(bad),/JSON chunk/);
 const multi=new ArrayBuffer(b.byteLength+16),v=new DataView(multi);new Uint8Array(multi).set(new Uint8Array(b));
 v.setUint32(b.byteLength,0,true);v.setUint32(b.byteLength+4,0x004e4942,true);v.setUint32(b.byteLength+8,0,true);v.setUint32(b.byteLength+12,0x004e4942,true);v.setUint32(8,multi.byteLength,true);
 assert.throws(()=>inspect()(multi),/несколько BIN/);
 assert.throws(()=>inspect()(glb({asset:{version:"2.0"},buffers:[{byteLength:8}]},new Uint8Array([1,2,3,4]))),/Размер BIN/);
});
