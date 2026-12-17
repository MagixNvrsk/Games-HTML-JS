const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");

test("terrain height field is deterministic and bounded for configured features", () => {
  assert.match(source, /function configureTerrain\(seedValue,half,level\)/);
  assert.match(source, /function terrainHeightAt\(x,z\)/);
  assert.match(source, /function terrainSlopeAt\(x,z\)/);
  assert.match(source, /function terrainNormalAt\(x,z\)/);
  const rawStart = source.indexOf("function terrainRawHeightAt(x,z){");
  const heightStart = source.indexOf("function terrainHeightAt(x,z){");
  const heightEnd = source.indexOf("\nfunction terrainSlopeAt", heightStart);
  assert.ok(rawStart >= 0 && heightStart > rawStart && heightEnd > heightStart);
  const features = [{x:0,z:0,r:20,h:.7}];
  const lerp = (a,b,t)=>a+(b-a)*t;
  const heightFns = new Function("terrainFeatures", "terrainPads", "sin", "cos", "lerp",
    source.slice(rawStart, heightEnd) + ";return {terrainHeightAt,terrainRawHeightAt};")(
      features, [], Math.sin, Math.cos, lerp);
  const heightAt = heightFns.terrainHeightAt;
  const center = heightAt(0,0);
  assert.ok(center > heightAt(35,0), "hill center is higher than its surrounding plain");
  assert.equal(heightAt(7,-4), heightAt(7,-4), "same coordinates return identical height");
  for (const [x,z] of [[-60,-60],[-20,15],[0,0],[34,-42],[60,60]]) {
    assert.ok(Number.isFinite(heightAt(x,z)));
    assert.ok(Math.abs(heightAt(x,z)) < 1.5, "terrain relief stays within the intended low-hill range");
  }
});

test("ground mesh, roads and terrain patches conform to the shared height field", () => {
  assert.match(source, /row\.push\(\[x,terrainHeightAt\(x,z\),z\]\)/);
  assert.match(source, /terrainNormalAt\(/);
  assert.match(source, /terrainHeightAt\(Number\(v\[0\]\),Number\(v\[1\]\)\)\+\.012/);
  assert.match(source, /y=terrainHeightAt\(x,z\)\+\.014\+ri\*\.004/);
  assert.match(source, /configureTerrain\(level\.seed\?\?randomSeed,HALF,level\)/);
});

test("terrain affects navigation, line of sight, tank motion and rendering", () => {
  assert.match(source, /if\(terrainSlopeAt\(x,z\)>\.24\)return true/);
  assert.match(source, /!terrainBlocksLine\(a,b,h\)&&rayObstacles/);
  assert.match(source, /const grade=\(terrainHeightAt\(t\.x\+sin\(t\.body\),t\.z-cos\(t\.body\)\)-terrainHeightAt\(t\.x,t\.z\)\)/);
  assert.match(source, /model\(t\.x,terrainHeightAt\(t\.x,t\.z\),t\.z,t\.body/);
  assert.match(source, /terrainHeightAt\\(t\\.x,t\\.z\\)\\+3\\.18/);
});

test("projectiles collide with the sampled terrain surface rather than a flat y=0 plane", () => {
  assert.match(source, /const samples=Math\.max\(1,Math\.ceil\(limit\/\.7\)\)/);
  assert.match(source, /y-groundAt\(x,z\)-\.045/);
  assert.match(source, /type:"ground"/);
});

test("generated props and their vertical collision ranges follow terrain elevation", () => {
  assert.match(source, /function shiftMeshY\(mesh,offset,start=0\)/);
  assert.match(source, /const groundY=terrainBaseAt\(x,z\),r=h\*range/);
  assert.match(source, /h:groundY\+h\*\.85,yMin:groundY/);
  assert.match(source, /function roundSolid\(x,z,r,h,base=terrainBaseAt\(x,z\)\)/);
  assert.match(source, /function boxSolid\(x,z,w,d,h,base=terrainBaseAt\(x,z\)\)/);
  assert.match(source, /const ground=terrainBaseAt\(x,z\),objectBase=base\+ground/);
  assert.match(source, /ground\+h\/2,z/);
  assert.match(source, /y:base\+15\.94/);
  assert.match(source, /y0=terrainBaseAt\(x0,z0\)\+\(Number\(entry\.elevation\)\|\|0\)/);
});

test("building and tower construction pads flatten the shared terrain surface", () => {
  assert.match(source, /terrainPads=\[\]/);
  assert.match(source, /terrainPads\.push\(\{x,z,w:w\*\.5\+1\.6,d:d\*\.5\+1\.6,fade:4,y:terrainRawHeightAt\(x,z\)\}\)/);
  assert.match(source, /terrainPads\.push\(\{x,z,w:3\.6,d:3\.6,fade:4,y:terrainRawHeightAt\(x,z\)\}\)/);
  assert.match(source, /const dx=Math\.max\(Math\.abs\(x-pad\.x\)-pad\.w,0\),dz=Math\.max\(Math\.abs\(z-pad\.z\)-pad\.d,0\),dist=Math\.hypot\(dx,dz\)/);
  const padFns = new Function("terrainFeatures", "terrainPads", "sin", "cos", "lerp",
    source.slice(source.indexOf("function terrainRawHeightAt(x,z){"), source.indexOf("\nfunction terrainSlopeAt")) +
    ";return terrainHeightAt;")(
      [{x:3,z:-2,r:22,h:.65}], [{x:0,z:0,w:8,d:6,fade:4,y:.24}],
      Math.sin, Math.cos, (a,b,t)=>a+(b-a)*t);
  assert.equal(padFns(0,0), .24, "construction pad center is level");
  assert.equal(padFns(7,4), .24, "full pad footprint remains level through its corners");
});

test("small vegetation and decorative stones conform to local terrain height", () => {
  const tuftStart = source.indexOf("function addTuft(x,z,size,flowers=false){");
  const tuftEnd = source.indexOf("\n}\n\nfunction editorProp", tuftStart);
  assert.ok(tuftStart >= 0 && tuftEnd > tuftStart);
  const tuft = source.slice(tuftStart, tuftEnd);
  assert.match(tuft, /bladeY=terrainBaseAt\(xx,zz\)/);
  assert.match(tuft, /bladeY\+\.026/);
  assert.match(tuft, /flowerY=terrainBaseAt\(xx,zz\)/);
  assert.match(tuft, /flowerY\+h\+\.025/);
  assert.match(source, /const groundY=terrainBaseAt\(x,z\);\s*details\.tube\(\[x,groundY\+\.012,z\],\[x\+r\*\.09,groundY\+r\*\.58\+\.035,z\]/);
});

test("terrain generation includes deterministic shallow valleys away from team spawns", () => {
  assert.match(source, /Broad shallow depressions add valleys between the positive hill forms/);
  assert.match(source, /h:-\(\.22\+next\(\)\*\.18\)/);
  const rawStart=source.indexOf("function terrainRawHeightAt(x,z){");
  const rawEnd=source.indexOf("\nfunction terrainHeightAt",rawStart);
  const rawFns=new Function("terrainFeatures","sin","cos",
    source.slice(rawStart,rawEnd)+";return terrainRawHeightAt;")(
      [{x:0,z:0,r:12,h:-.3}],Math.sin,Math.cos);
  assert.ok(rawFns(0,0)<rawFns(24,0),"valley center is lower than surrounding ground");
  for(const [x,z] of [[0,0],[12,0],[24,0],[-18,9]]){
    assert.ok(Number.isFinite(rawFns(x,z)));
    assert.ok(Math.abs(rawFns(x,z))<1.5,"depression remains within the bounded terrain range");
  }
});


test("navigation rejects steep terrain edges and penalizes rougher traversable slopes", () => {
  assert.match(source, /function terrainEdgeMetrics\(a,b\)/);
  assert.match(source, /function terrainEdgeCost\(a,b\)/);
  assert.match(source, /if\(metrics\.maxSlope>\.285\)return Infinity/);
  assert.match(source, /n\.linkCosts\.push\(cost\)/);
  assert.match(source, /terrain-aware/i);
  const edgeStart=source.indexOf("function terrainEdgeMetrics(a,b){");
  const edgeEnd=source.indexOf("\nfunction blocked(",edgeStart);
  assert.ok(edgeStart>=0&&edgeEnd>edgeStart);
  const edgeFns=new Function("terrainHeightAt","terrainSlopeAt","hypot","abs",
    source.slice(edgeStart,edgeEnd)+";return {terrainEdgeMetrics,terrainEdgeCost};");
  const flat=edgeFns(()=>0,()=>0,Math.hypot,Math.abs);
  assert.ok(Number.isFinite(flat.terrainEdgeCost({x:0,z:0},{x:3,z:0})));
  const gentle=edgeFns(x=>x*.12,()=>.12,Math.hypot,Math.abs);
  const steep=edgeFns(x=>x*.4,()=>.4,Math.hypot,Math.abs);
  assert.ok(gentle.terrainEdgeCost({x:0,z:0},{x:3,z:0})>flat.terrainEdgeCost({x:0,z:0},{x:3,z:0}));
  assert.equal(steep.terrainEdgeCost({x:0,z:0},{x:3,z:0}),Infinity);
});


test("generated ponds are impassable except across their bridge corridors", () => {
  assert.match(source, /function bridgeContains\(x,z,bridge\)/);
  assert.match(source, /function isWaterAt\(x,z\)/);
  assert.match(source, /function waterEdgeClear\(a,b\)/);
  assert.match(source, /if\(isWaterAt\(x,z\)\)return true/);
  assert.match(source, /waterEdgeClear\(n,q\)/);
  assert.match(source, /scene\.water=waterMesh\.done\(\);scene\.bridges=bridgeMesh\.done\(\)/);
  const start=source.indexOf("function bridgeContains(x,z,bridge){");
  const end=source.indexOf("\nfunction terrainRawHeightAt",start);
  assert.ok(start>=0&&end>start);
  const helpers=new Function("bridges","waterBodies","hypot",
    source.slice(start,end)+";return {bridgeContains,isBridgeAt,isWaterAt,waterEdgeClear};");
  const body={x:0,z:0,r:10},bridge={x:0,z:0,length:27,width:4.8,rotation:0};
  const water=helpers([bridge],[body],Math.hypot);
  assert.equal(water.isWaterAt(5,5),true,"water outside the bridge corridor is blocked");
  assert.equal(water.isWaterAt(0,0),false,"the bridge deck is traversable");
  assert.equal(water.waterEdgeClear({x:-12,z:0},{x:12,z:0}),true,"path along bridge stays clear");
  assert.equal(water.waterEdgeClear({x:0,z:-12},{x:0,z:12}),false,"path crossing open water is blocked");
});

test("generated pond reserves its footprint before procedural houses and props", () => {
  const reserve = source.indexOf('addObject("water",reservedPondSite.x,reservedPondSite.z,reservedPondRadius+3)');
  const houses = source.indexOf('const houses=[],target=', reserve);
  const addHouse = source.indexOf('const addHouse=', reserve);
  assert.ok(reserve >= 0 && houses > reserve && addHouse > reserve,
    "pond footprint must be reserved before houses are generated");
  assert.match(source.slice(addHouse, addHouse + 700), /objects\.some/,
    "house placement must consult the shared occupancy index");
  assert.match(source, /occupied\(x,z,r,2\)/,
    "small props must consult the shared occupancy index");
});


test("ground perimeter apron seals the map edge against the surrounding terrain ring", () => {
  assert.match(source, /i===0\?-HALF:i===N\?HALF/);
  assert.match(source, /j===0\?-HALF:j===N\?HALF/);
  assert.match(source, /const perimeter=groundPerimeter\(rows,N\),outerRing=groundPerimeterRing\(perimeter,HALF,3\)/);
  assert.match(source, /ground\.tri\(a,b,c,color,UP\);ground\.tri\(a,c,d,tint\(color,\.97\),UP\)/);
  assert.match(source, /if\(level===0\)r=outerRing/);
  const start=source.indexOf("function groundPerimeter(rows,N){");
  const end=source.indexOf("\nfunction makeGround()",start);
  assert.ok(start>=0&&end>start);
  const helpers=new Function(source.slice(start,end)+";return {groundPerimeter,groundPerimeterRing};")();
  const N=3,half=6,rows=[];
  for(let j=0;j<=N;j++){
    const row=[];
    for(let i=0;i<=N;i++)row.push([-half+i*(2*half/N),0,-half+j*(2*half/N)]);
    rows.push(row)
  }
  const edge=helpers.groundPerimeter(rows,N),outer=helpers.groundPerimeterRing(edge,half,3);
  assert.equal(edge.length,4*N,"perimeter contains each boundary vertex exactly once");
  assert.equal(outer.length,edge.length,"outer ring shares the same topology as the map edge");
  for(let i=0;i<edge.length;i++){
    const p=edge[i],q=outer[i];
    assert.ok(Math.abs(p[0])===half||Math.abs(p[2])===half,"every edge vertex lies on the square map boundary");
    assert.ok(Math.abs(Math.abs(q[0])-Math.abs(p[0])*1.5)<1e-9);
    assert.ok(Math.abs(Math.abs(q[2])-Math.abs(p[2])*1.5)<1e-9);
    assert.equal(q[1],-.6)
  }
});


test("random arena water and bridge generation stays reproducible across seeds and map sizes", () => {
  const start = source.indexOf("function generateRandomArena(half,seedOverride){");
  const end = source.indexOf("\nfunction rebuildGeneratedMap()", start);
  assert.ok(start >= 0 && end > start, "seedable arena generator must be available");
  const spawnPoints = [
    [[0,45],[-29,46],[32,45],[-43,25],[33,24],[0,26]],
    [[1,-49],[-31,-47],[31,-48],[-44,-21],[37,-10],[-3,-25]]
  ];
  const spawnProtected = (x,z,half,pad=0) => {
    const radius = Math.max(7.5,half*.085)+pad;
    return spawnPoints.some(team => team.some(p =>
      Math.hypot(x-p[0]*half/60,z-p[1]*half/60)<radius));
  };
  const generate = new Function("spawnProtected","clamp","TAU",
    source.slice(start,end)+";return generateRandomArena;")(
      spawnProtected,(v,a,b)=>Math.max(a,Math.min(b,v)),Math.PI*2);
  for (const half of [60,80,100,140]) {
    let withPond = 0;
    for (let seed=1;seed<=40;seed++) {
      const level = generate(half,seed*7919);
      const again = generate(half,seed*7919);
      assert.deepEqual(level,again,"the same seed must produce the same water layout");
      assert.ok(level.waterBodies.length<=1 && level.bridges.length===level.waterBodies.length);
      if (!level.waterBodies.length) continue;
      withPond++;
      const pond=level.waterBodies[0],bridge=level.bridges[0];
      assert.equal(pond.shoreline.length,40);
      assert.ok(pond.shoreline.every(v=>Number.isFinite(v)&&v>=.79&&v<=1.21));
      assert.ok(["cove","rocky","marsh","natural"].includes(pond.shoreType));
      assert.ok(["timber","stone","military"].includes(bridge.style));
      assert.ok(bridge.length>=pond.r*2.7 && bridge.width>=3.4);
      for(const building of level.buildings) {
        assert.ok(Math.hypot(building[0]-pond.x,building[1]-pond.z)>
          pond.r+Math.max(building[2],building[3])*.42+3,
          "reserved water footprint must stay clear of later houses");
      }
      const roadDistance=(x,z)=>{
        let best=Infinity;
        for(const road of level.roads)for(let i=1;i<road.points.length;i++){
          const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dz=b[1]-a[1];
          const f=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1)));
          best=Math.min(best,Math.hypot(x-a[0]-f*dx,z-a[1]-f*dz)-road.width*.5);
        }
        return best;
      };
      assert.ok(roadDistance(pond.x,pond.z)>pond.r+2,"pond must not cover a road");
    }
    assert.equal(withPond,40,"every tested seed should contain a safe pond on every map size");
  }
});

test("shoreline profile drives both rendered water radius and collision boundary", () => {
  const start=source.indexOf("function bridgeContains(x,z,bridge){");
  const end=source.indexOf("\nfunction terrainRawHeightAt",start);
  const helpers=new Function("bridges","waterBodies","hypot","TAU","lerp",
    source.slice(start,end)+";return {waterRadiusAt,isWaterAt};")(
      [],[],Math.hypot,Math.PI*2,(a,b,t)=>a+(b-a)*t);
  const body={x:0,z:0,r:10,shoreline:Array(40).fill(1)};
  const varied={...body,shoreline:Array.from({length:40},(_,i)=>i<20?.8:1.2)};
  const radius=helpers.waterRadiusAt(0,body);
  assert.ok(Math.abs(radius-9.2)<1e-9);
  assert.ok(helpers.waterRadiusAt(0,varied)<helpers.waterRadiusAt(Math.PI,varied));
  const water=new Function("bridges","waterBodies","hypot","TAU","lerp",
    source.slice(start,end)+";return {waterRadiusAt,isWaterAt};")(
      [],[varied],Math.hypot,Math.PI*2,(a,b,t)=>a+(b-a)*t);
  assert.equal(water.isWaterAt(6,0),true);
  assert.equal(water.isWaterAt(9,0),false);
  assert.ok(source.includes("scene.shore=shoreMesh.done();scene.water=waterMesh.done();scene.bridges=bridgeMesh.done()"));
  assert.ok(source.includes('bridge.style||"timber"'));
});


test("generated ponds are indexed and visibly drawn on the tactical map", () => {
  const gen=source.slice(source.indexOf("function generateRandomArena("),source.indexOf("function rebuildGeneratedMap("));
  assert.match(gen,/if\(!level\.waterBodies\.length\)[\s\S]*?level\.waterBodies\.push/);
  const map=source.slice(source.indexOf("function makeMapBase("),source.indexOf("function rounded("));
  assert.match(map,/for\(const body of waterBodies\)/);
  assert.match(map,/const shoreline=\[\]/);
  assert.match(map,/waterRadiusAt\(angle,body\)/);
  assert.match(map,/shoreline\.forEach\(\(p,i\)=>i\?g\.lineTo\(p\[0\],p\[1\]\):g\.moveTo\(p\[0\],p\[1\]\)\)/);
  assert.doesNotMatch(map,/g\.arc\(body\.x,body\.z,radius,0,TAU\)/);
  assert.match(map,/for\(const bridge of bridges\)/);
  assert.match(map,/bridge\.style==="stone"/);
});

test("water surface is raised above the basin and bridge deck spans the enlarged water edge", () => {
  assert.match(source,/body\.surfaceY=terrainRawHeightAt\(body\.x,body\.z\)\+depth\*\.72/);
  assert.match(source,/return body\.r\*\.92\*lerp\(profile\[i\],profile\[\(i\+1\)%profile\.length\],t\)/);
  assert.match(source,/half=body\.r\*\.92,y=bridge\.deckY\+\.13/);
});
