const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("function botPositionPenalty(");
const end = source.indexOf("function stepBot(", start);
assert.ok(start >= 0 && end > start, "production cover selector exists");

function segmentHitsBox(a, b, box) {
  const dx=b.x-a.x, dz=b.z-a.z;
  let lo=0, hi=1;
  for (const [origin, delta, min, max] of [[a.x,dx,box.x-box.w,box.x+box.w],[a.z,dz,box.z-box.d,box.z+box.d]]) {
    if (Math.abs(delta)<1e-9) { if(origin<min||origin>max)return false; }
    else {
      let x=(min-origin)/delta,y=(max-origin)/delta;
      if(x>y)[x,y]=[y,x];
      lo=Math.max(lo,x);hi=Math.min(hi,y);
      if(lo>hi)return false;
    }
  }
  return hi>=0&&lo<=1;
}
function makeSelector(obstacles, tanks=[]) {
  const blocked=(x,z,pad)=>Math.abs(x)>100||Math.abs(z)>100||obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<(o.r||0)+pad);
  const clearLine=(a,b)=>!obstacles.some(o=>segmentHitsBox(a,b,o));
  return new Function("solids","TAU","sin","cos","abs","hypot","blocked","clearLine","tanks",
    source.slice(start,end)+"return botCoverPoint;")(
      obstacles,Math.PI*2,Math.sin,Math.cos,Math.abs,Math.hypot,blocked,clearLine,tanks
    );
}

test("damaged bot can select a reachable-side position hidden behind a static building",()=>{
  const building={x:0,z:0,w:2,d:2,h:5,box:true};
  const select=makeSelector([building]);
  const point=select({x:0,z:-12},{x:0,z:12});
  assert.ok(point,"a cover point should be found");
  assert.ok(Math.hypot(point.x,point.z)<20);
  assert.equal(segmentHitsBox(point,{x:0,z:12},building),true,"the building must block enemy line of fire");
  assert.ok(Math.hypot(point.x,point.z+12)<34,"the selected point must stay within the navigation range");
});

test("destructible obstacles are not accepted as reliable cover",()=>{
  const destructible={x:0,z:0,w:2,d:2,h:5,box:true,brk:{kind:"barrel"}};
  assert.equal(makeSelector([destructible])({x:0,z:-12},{x:0,z:12}),null);
});

test("cover behavior is limited to exposed damaged bots and uses navigation waypoints",()=>{
  const step=source.slice(source.indexOf("function stepBot("),source.indexOf("function simulate("));
  assert.match(step,/direct&&t\.hp\/\(t\.stats\?\.hp\|\|100\)<\.62\?botCoverPoint/);
  assert.match(step,/t\.coverTarget!==other\|\|t\.coverTime<=0/);
  assert.match(step,/t\.waypoint=route\(t,t\.coverPoint\)/);
  assert.match(step,/navigationActive=true/);
});


test("cover candidates are distance-filtered before expensive obstacle and line-of-sight scans", () => {
  const coverStart=source.indexOf("function botCoverPoint("),coverEnd=source.indexOf("function botRetreatPoint(",coverStart);
  const cover=source.slice(coverStart,coverEnd);
  assert.match(cover,/hypot\(o\.x-t\.x,o\.z-t\.z\)>38\+/);
  assert.ok(cover.indexOf("if(travel>34||targetDistance<8||targetDistance>48)continue;")<cover.indexOf("if(blocked(x,z,2.12,localSolids)||clearLine"));
});

test("support cover and retreat points are cached instead of recalculated every frame", () => {
  const step=source.slice(source.indexOf("function stepBot("),source.indexOf("function simulate("));
  assert.match(step,/t\.supportPointTime<=worldTime/);
  assert.match(step,/t\.supportPointTime=worldTime\+\.9/);
  assert.match(step,/const supportPoint=t\.supportPoint/);
  assert.doesNotMatch(step,/const supportPoint=support\?\.role===\\"retreat\\"\?botRetreatPoint/);
});


test("team support assignment is computed once and reused after a penetration", () => {
  const a=source.indexOf("let supportAssignments=new Map()");
  const b=source.indexOf("function botRetreatPoint(",a);
  assert.ok(a>=0&&b>a,"shared support assignment cache must exist");
  const injured={id:1,team:0,alive:true,hp:30,stats:{hp:100},x:0,z:0};
  const protector={id:2,team:0,alive:true,hp:100,stats:{hp:100},x:4,z:0};
  const enemy={id:3,team:1,alive:true,hp:100,stats:{hp:100},x:10,z:0};
  const tanks=[injured,protector,enemy];
  let now=1,calls=0;
  const api=new Function("tanks","me","worldTime","hypot",
    source.slice(a,b)+";return {get:botSupportAssignment,setTime:v=>worldTime=v};")(
      tanks,null,now,(x,z)=>{calls++;return Math.hypot(x,z)});
  const first=api.get(protector);
  assert.equal(first?.role,"protect");
  const afterFirst=calls;
  assert.ok(afterFirst>0);
  assert.equal(api.get(protector),first,"the same assignment should be served from cache");
  assert.equal(calls,afterFirst,"other bots must not repeat team-wide distance scans");
  api.setTime(1.5);
  injured.hp=80;
  assert.equal(api.get(protector),null,"expired cache should reflect recovered allies");
  injured.hp=20;api.setTime(.1);
  assert.equal(api.get(protector)?.role,"protect","round timer reset must invalidate the previous match cache");
});

test("support assignment refresh interval is bounded and does not run every frame", () => {
  const a=source.indexOf("let supportAssignments=new Map()");
  const b=source.indexOf("function botRetreatPoint(",a);
  const block=source.slice(a,b);
  assert.match(block,/worldTime-supportAssignmentsAt>=\.42/);
  assert.match(block,/supportAssignments=next/);
  assert.match(block,/return supportAssignments\.get\(t\)\|\|null/);
});


test("cover candidate validation uses a single nearby obstacle set instead of rescanning every map solid", () => {
  const coverStart=source.indexOf("function botCoverPoint("),coverEnd=source.indexOf("function botRepositionPoint(",coverStart);
  const cover=source.slice(coverStart,coverEnd);
  assert.match(cover,/const localSolids=solids\.filter\(o=>hypot\(o\.x-t\.x,o\.z-t\.z\)<=86\+/);
  assert.match(cover,/for\(const o of localSolids\)/);
  assert.match(cover,/blocked\(x,z,2\.12,localSolids\)/);
  assert.match(cover,/clearLine\(\{x,z\},other,0,1\.9,localSolids\)/);
  assert.match(source,/function blocked\(x,z,pad,obstacles=solids\)/);
  assert.match(source,/function rayObstacles\(x,z,dx,dz,limit,pad=0,height=1\.7,obstacles=solids\)/);
});


test("all damage-response AI searches use local obstacle sets for candidate checks", () => {
  const retreat=source.slice(source.indexOf("function botRetreatPoint("),source.indexOf("function botGuardPoint("));
  const guard=source.slice(source.indexOf("function botGuardPoint("),source.indexOf("function botFlankPoint("));
  const reposition=source.slice(source.indexOf("function botRepositionPoint("),source.indexOf("function stepBot("));
  assert.match(retreat,/const localSolids=solids\.filter/);
  assert.match(retreat,/blocked\(x,z,2\.2,localSolids\)/);
  assert.match(retreat,/clearLine\(\{x,z\},enemy,0,1\.9,localSolids\)/);
  assert.match(guard,/const localSolids=solids\.filter/);
  assert.match(guard,/blocked\(x,z,2\.2,localSolids\)/);
  assert.match(reposition,/const localSolids=solids\.filter/);
  assert.match(reposition,/blocked\(x,z,2\.2,localSolids\)/);
  assert.match(reposition,/clearLine\(\{x,z\},other,0,1\.9,localSolids\)/);
});
