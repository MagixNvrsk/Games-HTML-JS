const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");\nconst vm=require("node:vm");
const editor=fs.readFileSync(path.join(__dirname,"../editor.html"),"utf8");
test("editor exposes a GLB file picker and loads parser/adapter locally",()=>{
 assert.match(editor,/id="inspectGlb"/);
 assert.match(editor,/id="glbFile" type="file" accept="\.glb,model\/gltf-binary"/);
 assert.match(editor,/js\/gltf-container\.js/);
 assert.match(editor,/js\/gltf-adapter\.js/);
});
test("Three.js importer is loaded lazily from the local bundle, never a CDN",()=>{
 assert.match(editor,/vendor\/tank-arena-gltf-importer\.js\?v=three-0\.187\.0/);
 assert.match(editor,/function loadGlbImporter\(\)/);
 assert.doesNotMatch(editor,/https?:\/\/(?:unpkg|cdn\.jsdelivr|cdnjs)\.com\/.*three/i);
});
test("editor clearly labels GLB as inspect-only until level runtime support is added",()=>{
 assert.match(editor,/Размещение на карте и экспорт GLB будут подключены следующим этапом/);
});

// The GLB editor entry remains intentionally inspect-only until runtime mesh serialization is implemented.

test("all inline editor scripts are syntactically valid JavaScript",()=>{
 const scripts=[...editor.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)].filter(m=>!/\\bsrc\\s*=/.test(m[1])).map(m=>m[2].trim()).filter(Boolean);
 assert.ok(scripts.length>0,"editor should contain inline scripts");
 for(let i=0;i<scripts.length;i++)assert.doesNotThrow(()=>new vm.Script(scripts[i],{filename:"editor-inline-"+i+".js"}));
});
