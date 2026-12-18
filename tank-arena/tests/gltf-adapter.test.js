const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(path.join(__dirname,"../js/gltf-adapter.js"),"utf8");
function adapter(){const window={};vm.runInNewContext(source,{window,Math,Number,Array,Error});return window.TANK_ARENA_GLTF_ADAPTER}
function mesh({matrix=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1],indices=[0,1,2],positions=[0,0,0,1,0,0,0,1,0],normals=[0,0,1,0,0,1,0,0,1],colors=null}={}){
 const attrs={position:{array:positions,itemSize:3,count:positions.length/3},normal:{array:normals,itemSize:3,count:normals.length/3}};
 if(colors)attrs.color={array:colors,itemSize:3,count:colors.length/3};
 return {isMesh:true,visible:true,name:"test",geometry:{attributes:attrs,index:{array:indices}},matrixWorld:{elements:matrix},material:{color:{r:.5,g:.75,b:1}},children:[]};
}
test("converts indexed triangle and applies node world translation",()=>{
 const node=mesh({matrix:[1,0,0,0,0,1,0,0,0,0,1,0,4,2,-3,1]});
 const result=adapter().convert({scene:{children:[node],updateMatrixWorld(){}}});
 assert.equal(result.vertexCount,3);
 assert.deepEqual(Array.from(result.meshes[0].vertices.slice(0,9)),[4,2,-3,0,0,1,.5,.75,1]);
 assert.deepEqual(JSON.parse(JSON.stringify(result.bounds)),{minX:4,minY:2,minZ:-3,maxX:5,maxY:3,maxZ:-3});
});
test("supports non-indexed geometry and multiplies vertex color by material color",()=>{
 const node=mesh({indices:null,colors:[1,.5,.25,1,1,1,.2,.4,.6]});
 const result=adapter().convert({scene:{children:[node]}});
 assert.equal(result.vertexCount,3);
 assert.deepEqual(Array.from(result.meshes[0].vertices.slice(6,9)),[.5,.375,.25]);
});
test("normal transform is normalized and handles non-uniform node scale",()=>{
 const node=mesh({matrix:[2,0,0,0,0,1,0,0,0,0,.5,0,0,0,0,1]});
 const result=adapter().convert({scene:{children:[node]}});
 const normal=Array.from(result.meshes[0].vertices.slice(3,6));
 assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-9);
});
test("rejects malformed or unsupported geometry and enforces vertex budget",()=>{
 assert.throws(()=>adapter().convert({}),/не вернул сцену/);
 const missing=mesh();delete missing.geometry.attributes.normal;
 assert.throws(()=>adapter().convert({scene:{children:[missing]}}),/normals/);
 assert.throws(()=>adapter().convert({scene:{children:[mesh({indices:[0,1,9]})]}}),/вне диапазона/);
 assert.throws(()=>adapter().convert({scene:{children:[mesh()] }},{maxVertices:2}),/лимит вершин/);
});
test("ignores invisible nodes and rejects singular transforms",()=>{
 const hidden=mesh();hidden.visible=false;
 assert.throws(()=>adapter().convert({scene:{children:[hidden]}}),/не найдено/);
 const singular=mesh({matrix:[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1]});
 assert.throws(()=>adapter().convert({scene:{children:[singular]}}),/вырожденную/);
});

test("rejects skinned, instanced and multi-material meshes instead of importing them incorrectly",()=>{
 const skinned=mesh();skinned.isSkinnedMesh=true;
 assert.throws(()=>adapter().convert({scene:{children:[skinned]}}),/skinning/);
 const instanced=mesh();instanced.isInstancedMesh=true;
 assert.throws(()=>adapter().convert({scene:{children:[instanced]}}),/instancing/);
 const multi=mesh();multi.material=[multi.material,{color:{r:1,g:0,b:0}}];
 assert.throws(()=>adapter().convert({scene:{children:[multi]}}),/несколькими материалами/);
});
