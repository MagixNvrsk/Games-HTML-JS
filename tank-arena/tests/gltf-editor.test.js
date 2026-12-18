const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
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
\n// The GLB editor entry remains intentionally inspect-only until runtime mesh serialization is implemented.\n