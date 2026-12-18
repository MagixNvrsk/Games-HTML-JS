const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.join(__dirname, "..");
const helperSource = fs.readFileSync(path.join(root, "js/custom-model.js"), "utf8");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const editor = fs.readFileSync(path.join(root, "editor.html"), "utf8");
const standalone = fs.readFileSync(path.join(root, "standalone.html"), "utf8");
function api() {
  const window = {};
  vm.runInNewContext(helperSource, { window, Number, Math, String, Error });
  return window.TANK_ARENA_CUSTOM_MODELS;
}
const legacy = { name: "Legacy bunker", boxes: [
  { x: 0, y: 1, z: 0, w: 4, h: 2, d: 6, color: "#52616b" },
  { x: 2, y: 2, z: -1, w: 1, h: 1, d: 2, color: 0xabcdef }
] };

test("legacy JSON without schemaVersion remains valid and is normalized as v1", () => {
  const model = api().validate(legacy);
  assert.equal(model.schemaVersion, 1);
  assert.equal(model.boxes.length, 2);
  assert.equal(model.boxes[0].color, "#52616b");
  assert.equal(model.boxes[1].color, 0xabcdef);
});

test("model bounds and collision radius are derived from box geometry", () => {
  const model = api().validate(legacy);
  assert.deepEqual(JSON.parse(JSON.stringify(model.bounds)), {
    minX: -2, minY: 0, minZ: -3, maxX: 2.5, maxY: 2.5, maxZ: 3
  });
  assert.ok(model.radius >= Math.hypot(2, 0) + Math.hypot(1, 2) / 2);
});

test("unknown schema versions and malformed box arrays are rejected", () => {
  assert.throws(() => api().validate({ schemaVersion: 2, boxes: legacy.boxes }), /schemaVersion/);
  assert.throws(() => api().validate({ boxes: [] }), /непустой массив/);
  assert.throws(() => api().validate({ boxes: Array(251).fill(legacy.boxes[0]) }), /250/);
});

test("non-finite coordinates and non-positive or oversized dimensions are rejected", () => {
  for (const value of [NaN, Infinity, "1", null]) {
    const model = { boxes: [{ ...legacy.boxes[0], x: value }] };
    assert.throws(() => api().validate(model), /конечным числом/);
  }
  assert.throws(() => api().validate({ boxes: [{ ...legacy.boxes[0], w: 0 }] }), /Размеры блока/);
  assert.throws(() => api().validate({ boxes: [{ ...legacy.boxes[0], h: 101 }] }), /Размеры блока/);
  assert.throws(() => api().validate({ boxes: [{ ...legacy.boxes[0], z: 101 }] }), /Координаты/);
});

test("invalid colors are rejected instead of silently reaching the renderer", () => {
  assert.throws(() => api().validate({ boxes: [{ ...legacy.boxes[0], color: "red" }] }), /Цвет блока/);
  assert.throws(() => api().validate({ boxes: [{ ...legacy.boxes[0], color: -1 }] }), /RGB-числом/);
});

test("placement transform validates finite values and safe ranges", () => {
  const validate = api().validatePlacement;
  assert.deepEqual(JSON.parse(JSON.stringify(validate({ x: 4, z: -3, scale: 1.5, height: 6, rotation: 90, elevation: 2 }))),
    { x: 4, z: -3, scale: 1.5, height: 6, rotation: 90, elevation: 2 });
  assert.throws(() => validate({ x: NaN }), /конечными числами/);
  assert.throws(() => validate({ scale: 9 }), /Масштаб/);
  assert.throws(() => validate({ height: 0 }), /Высота/);
  assert.throws(() => validate({ elevation: -1 }), /Подъём/);
});

test("editor and runtime both use the shared schema validator", () => {
  assert.match(editor, /js\/custom-model\.js\?v=asset-schema-v1/);
  assert.match(editor, /TANK_ARENA_CUSTOM_MODELS\.validate\(data\)/);
  assert.match(game, /api\.validatePlacement\(entry\),model=api\.validate\(entry\.model\)/);
  assert.match(game, /boxSolid\(cx,cz,colliderW,colliderD/);
  assert.doesNotMatch(game.slice(game.indexOf("function renderCustomModel(entry)"), game.indexOf("\nfunction makeWorld()")), /roundSolid\(/);
  assert.match(standalone, /TANK_ARENA_CUSTOM_MODELS=\{validate,validatePlacement/);
  assert.match(standalone, /boxSolid\(cx,cz,colliderW,colliderD/);
});

const vertexModel = { schemaVersion: 2, name: "Blender tank", meshes: [
  { name: "Hull", vertices: [
    -2,0,-1, 0,1,0, .4,.5,.6,
     2,0,-1, 0,1,0, .4,.5,.6,
     0,2, 1, 0,1,0, .4,.5,.6
  ] }
] };

test("GLB vertex schema v2 validates static mesh arrays and derives bounds",()=>{
 const model=api().validate(vertexModel);
 assert.equal(model.schemaVersion,2);
 assert.equal(model.vertexCount,3);
 assert.equal(model.meshes[0].name,"Hull");
 assert.deepEqual(JSON.parse(JSON.stringify(model.bounds)),{minX:-2,minY:0,minZ:-1,maxX:2,maxY:2,maxZ:1});
 assert.ok(model.radius>=Math.hypot(2,1));
 assert.ok(Math.abs(Math.hypot(...model.meshes[0].vertices.slice(3,6))-1)<1e-9);
});

test("GLB vertex schema v2 rejects malformed arrays, zero normals and invalid colors",()=>{
 assert.throws(()=>api().validate({schemaVersion:2,meshes:[]}),/непустой массив meshes/);
 assert.throws(()=>api().validate({schemaVersion:2,meshes:[{vertices:[0,1,2]}]}),/9 чисел на вершину/);
 const zeroNormal={schemaVersion:2,meshes:[{vertices:[0,0,0,0,0,0,1,1,1,1,0,0,0,1,0,1,1,1,0,1,0,0,1,0,1,1,1]}]};
 assert.throws(()=>api().validate(zeroNormal),/Нормаль/);
 const badColor={schemaVersion:2,meshes:[{vertices:[0,0,0,0,1,0,2,0,0,1,0,0,0,1,0,1,0,0,0,1,0,0,1,0,1,0,0]}]};
 assert.throws(()=>api().validate(badColor),/Цвет вершины/);
});

test("GLB vertex schema v2 enforces vertex and mesh limits and finite coordinates",()=>{
 const triangle=vertexModel.meshes[0].vertices;
 assert.throws(()=>api().validate({schemaVersion:2,meshes:[{vertices:Array(20001*9).fill(0).map((v,i)=>i%9===4?1:v)}]}),/лимит 20000/);
 assert.throws(()=>api().validate({schemaVersion:2,meshes:Array(65).fill({vertices:triangle})}),/64 mesh/);
 const bad=vertexModel.meshes[0].vertices.slice();bad[0]=Infinity;
 assert.throws(()=>api().validate({schemaVersion:2,meshes:[{vertices:bad}]}),/конечными числами/);
});

test("game and standalone render vertex schema v2 with bounds colliders",()=>{
 assert.match(game,/if\(model\.schemaVersion===2\)/);
 assert.match(game,/props\.a\.push\(wx,wy,wz,wnx,wny,wnz,v\[i\+6\]/);
 assert.match(game,/boxSolid\(cx,cz,colliderW,colliderD,colliderHeight,colliderBase\)/);
 assert.match(standalone,/if\(model\.schemaVersion===2\)/);
 assert.match(standalone,/props\.a\.push\(wx,wy,wz,wnx,wny,wnz,v\[i\+6\]/);
});

test("standalone inline validator accepts the same schema v2 model",()=>{
 const start=standalone.indexOf("/* Inline copy of js/custom-model.js for the standalone build. */");
 const close=standalone.indexOf("})(window);",start);
 assert.ok(start>=0&&close>start,"standalone must contain the shared model validator");
 const source=standalone.slice(start,close+"})(window);".length);
 const window={};
 vm.runInNewContext(source,{window,Math,Number,String,Array,Error});
 const model=window.TANK_ARENA_CUSTOM_MODELS.validate(vertexModel);
 assert.equal(model.schemaVersion,2);
 assert.equal(model.vertexCount,3);
});
