const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const spawnStart = source.indexOf("function spawnPositions(");
const spawnEnd = source.indexOf("function respawnTank(", spawnStart);
const genStart = source.indexOf("function generateRandomArena(");
const genEnd = source.indexOf("function rebuildGeneratedMap(", genStart);
const navStart = source.indexOf("let GRID=40,CELL=120/GRID;");
const navEnd = source.indexOf("function nearestNode(", navStart);
const routeStart = navEnd;
const routeEnd = source.indexOf("/* Звук создаётся", routeStart);
assert.ok(spawnStart >= 0 && spawnEnd > spawnStart && genStart >= 0 && genEnd > genStart);
assert.ok(navStart >= 0 && navEnd > navStart && routeEnd > routeStart);

const spawnHelpers = new Function(source.slice(spawnStart, spawnEnd) + "return {spawnPositions};")();
function makeGenerator() {
  let randomState = 0x71a2c39d;
  const seededMath = Object.create(Math);
  seededMath.random = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  return new Function("Math", "THEMES", "TAU", "clamp",
    source.slice(spawnStart, spawnEnd) + source.slice(genStart, genEnd) + "return generateRandomArena;"
  )(seededMath, [{}, {}, {}, {}], Math.PI * 2, (v, lo, hi) => Math.max(lo, Math.min(hi, v)));
}
function obstaclesFor(level) {
  const out = [];
  for (const [x, z, w, d] of level.buildings) out.push({x, z, w:w/2+.12, d:d/2+.12, box:true});
  for (const [x, z, h] of level.trees) out.push({x, z, r:Math.max(.28,h*.04)});
  for (const [x, z, r] of level.rocks) out.push({x, z, r:r*.88});
  for (const [x, z] of level.crates) out.push({x, z, w:.92, d:.92, box:true});
  for (const [x, z] of level.barrels) out.push({x, z, r:.945});
  for (const [x, z] of level.sandbags) out.push({x, z, r:2.25});
  for (const [x, z, r] of level.containers) out.push({x, z, w:r, d:r, box:true});
  for (const [x, z, r] of level.wrecks) out.push({x, z, r:r*.8});
  for (const [x, z, r] of level.bunkers) out.push({x, z, w:r, d:r, box:true});
  for (const [x, z, r] of level.barriers) out.push({x, z, w:r, d:r*.35, box:true});
  for (const [x1, z1, x2, z2] of level.fences) out.push({
    x:(x1+x2)/2, z:(z1+z2)/2, w:Math.abs(x2-x1)/2+.22, d:Math.abs(z2-z1)/2+.22, box:true
  });
  return out;
}
function makeNav(half, obstacles) {
  const blocked = (x,z,pad) => {
    if (Math.abs(x)>half-pad || Math.abs(z)>half-pad) return true;
    return obstacles.some(o => o.box
      ? Math.max(Math.abs(x-o.x)-o.w,0)**2 + Math.max(Math.abs(z-o.z)-o.d,0)**2 < pad*pad
      : (x-o.x)**2+(z-o.z)**2 < (o.r+pad)**2);
  };
  const clearLine = (a,b,pad=0) => {
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),steps=Math.max(1,Math.ceil(d/1.1));
    for(let i=1;i<steps;i++)if(blocked(a.x+dx*i/steps,a.z+dz*i/steps,pad))return false;
    return true;
  };
  const code=source.slice(navStart,navEnd)+"return {buildNav:buildNav,getNodes:()=>nodes,getComponents:()=>navComponents,getSizes:()=>navComponentSizes,getGrid:()=>({GRID,CELL})};";
  const nav=new Function("HALF","blocked","clearLine",code)(half,blocked,clearLine);
  nav.buildNav();
  return nav;
}

test("production navigation grid is rebuilt cleanly and labels every reachable component", () => {
  const nav=makeNav(60,[]);
  const firstCount=nav.getNodes().length;
  assert.equal(firstCount,nav.getGrid().GRID**2);
  assert.equal(nav.getSizes().length,1);
  nav.buildNav();
  assert.equal(nav.getNodes().length,firstCount);
  assert.equal(nav.getSizes().length,1);
  assert.equal(nav.getSizes()[0],nav.getNodes().filter(node=>node.free).length);
});

test("generated arenas keep both bases and every respawn lane in one traversable navigation component", () => {
  const generate=makeGenerator();
  for(const half of [60,80,100,140]){
    for(let seed=0;seed<18;seed++){
      const level=generate(half),nav=makeNav(half,obstaclesFor(level));
      const nodes=nav.getNodes(),components=nav.getComponents();
      const nearest=(x,z)=>{
        let id=-1,distance=Infinity;
        for(const node of nodes)if(node.free){
          const d=(node.x-x)**2+(node.z-z)**2;
          if(d<distance){distance=d;id=node.idx}
        }
        return id;
      };
      const spawns=[0,1].flatMap(team=>spawnHelpers.spawnPositions(half,team));
      const basePoints=[[-half*.72,half*.72],[half*.72,-half*.72],...spawns];
      const ids=basePoints.map(([x,z])=>nearest(x,z));
      assert.ok(ids.every(id=>id>=0),`no walkable nav cell near a base/spawn: HALF=${half}, seed=${level.seed}`);
      const component=components[ids[0]];
      for(let i=1;i<ids.length;i++){
        assert.equal(components[ids[i]],component,
          `base/spawn route disconnected: HALF=${half}, seed=${level.seed}, point=${basePoints[i].join(",")}, components=${nav.getSizes().length}`);
      }
    }
  }
});

test("empty navigation graph returns no node instead of silently selecting blocked cell zero", () => {
  const nav=makeNav(60,[]);
  const nodes=nav.getNodes();
  for(const node of nodes)node.free=false;
  const nearestSource=source.slice(navEnd,routeEnd);
  const nearestAndRoute=nearestSource.slice(0,nearestSource.indexOf("/* Звук"));
  const fn=new Function("nodes","hypot","Int32Array","clearLine",nearestAndRoute+";return {nearestNode,route};");
  const api=fn(nodes,Math.hypot,Int32Array,()=>true);
  assert.equal(api.nearestNode(0,0),-1);
  assert.equal(api.route({x:0,z:0},{x:10,z:10}),null);
});
