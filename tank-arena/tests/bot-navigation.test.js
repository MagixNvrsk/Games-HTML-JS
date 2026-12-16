const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("function route(");
const end = source.indexOf("/* Звук создаётся", start);
assert.ok(start >= 0 && end > start, "production route() exists");
const routeSource = source.slice(start, end).trim();

function runRoute(nodes, src, end, startPoint, goalPoint) {
  const nearestNode = (x, z) => x === startPoint.x && z === startPoint.z ? src : end;
  const clearLine = () => true;
  const route = new Function("nodes", "nearestNode", "clearLine", "hypot", routeSource + "; return route;")(
    nodes, nearestNode, clearLine, Math.hypot
  );
  return route(startPoint, goalPoint);
}

test("disconnected navigation graph returns a reachable waypoint that advances toward target", () => {
  const nodes = [
    { idx: 0, x: 0, z: 0, links: [1] },
    { idx: 1, x: 5, z: 0, links: [0] },
    { idx: 2, x: 20, z: 0, links: [] }
  ];
  const start = { x: 0, z: 0 }, goal = { x: 20, z: 0 };
  const waypoint = runRoute(nodes, 0, 2, start, goal);
  assert.equal(waypoint, nodes[1]);
  assert.ok(Math.hypot(goal.x - waypoint.x, goal.z - waypoint.z) < 20);
  assert.ok(Math.hypot(start.x - waypoint.x, start.z - waypoint.z) > 2.2);
});

test("route keeps using the normal shortest-path branch when nodes are connected", () => {
  const nodes = [
    { idx: 0, x: 0, z: 0, links: [1] },
    { idx: 1, x: 5, z: 0, links: [0, 2] },
    { idx: 2, x: 10, z: 0, links: [1] }
  ];
  const start = { x: 0, z: 0 }, goal = { x: 10, z: 0 };
  const waypoint = runRoute(nodes, 0, 2, start, goal);
  assert.equal(waypoint, nodes[2]);
});

test("bot steering contains a local obstacle-avoidance fallback instead of aiming at its own waypoint", () => {
  assert.match(source, /Локальный обход остаётся[\s\S]*?if\(bestAngle===null\)/);
  assert.match(source, /t\.waypoint&&hypot\(t\.x-t\.waypoint\.x,t\.z-t\.waypoint\.z\)>1\.8/);
});


test("bot shots do not trigger the player's first-person screen muzzle flash", () => {
  const shootStart = source.indexOf("function shoot(");
  const raycastStart = source.indexOf("function raycastShot(", shootStart);
  const shootSource = source.slice(shootStart, raycastStart);
  assert.match(shootSource, /if\(t===me\)flash=\.114/);
  assert.doesNotMatch(shootSource, /t\.recoil=1;flash=/);
  assert.match(shootSource, /if\(t===me\)flash=\.114;[\s\S]*?for\(let i=0;i<5;i\+\+\)addParticle/);
});

test("tactical escape selector chooses a clear heading with forward progress", () => {
  const helperStart = source.indexOf("function botEscapeAngle(");
  const helperEnd = source.indexOf("function botTargetScore(", helperStart);
  const helper = source.slice(helperStart, helperEnd).trim();
  const blocked = (x, z) => x > 4 && z < -3;
  const fn = new Function("sin", "cos", "wrap", "abs", "blocked", "PI", helper + "; return botEscapeAngle;")(
    Math.sin, Math.cos, a => Math.atan2(Math.sin(a), Math.cos(a)), Math.abs, blocked, Math.PI
  );
  const tank = { x: 0, z: 0, body: 0, side: 1 };
  const angle = fn(tank, 0);
  assert.notEqual(angle, null);
  assert.ok(Math.cos(angle) > -0.5);
});

test("target selection penalizes allies focusing the same enemy and rewards threats", () => {
  const helperStart = source.indexOf("function botTargetScore(");
  const helperEnd = source.indexOf("function stepBot(", helperStart);
  const helper = source.slice(helperStart, helperEnd).trim();
  const tanks = [], me = {};
  const score = new Function("tanks", "me", helper + "; return botTargetScore;")(tanks, me);
  const bot = { team: 0 }, enemy = { team: 1, hp: 100, stats: { hp: 100 } };
  const baseline = score(bot, enemy, 20, true);
  tanks.push({ team: 0, alive: true, target: enemy });
  assert.equal(score(bot, enemy, 20, true), baseline + 22);
  enemy.target = bot;
  assert.equal(score(bot, enemy, 20, true), baseline + 17);
});

test("bot navigation has stuck recovery and class-specific combat spacing", () => {
  assert.match(source, /t\.stuck>1\.05[\s\S]*?botEscapeAngle/);
  assert.match(source, /t\.tankClass==="light"/);
  assert.match(source, /t\.tankClass==="heavy"/);
  assert.match(source, /t\.tankClass==="sniper"/);
});


test("vertical aiming can raise the camera well above the horizon and lower it", () => {
  const start = source.indexOf("function turnLook(");
  const end = source.indexOf("function aimPointer(", start);
  assert.ok(start >= 0 && end > start, "production look controller exists");
  const controller = new Function(
    "me", "wrap", "clamp", "H", "CONTROL_SETTINGS",
    "let look=0;" + source.slice(start, end) + ";return { turnLook, getLook: () => look };"
  )({ alive: true, gun: 0 }, a => Math.atan2(Math.sin(a), Math.cos(a)), (v, lo, hi) => Math.max(lo, Math.min(hi, v)), 815, { look: 1, turret: 1 });
  controller.turnLook(0, -1000, 1);
  assert.equal(controller.getLook(), 0.48);
  controller.turnLook(0, 1000, 1);
  assert.equal(controller.getLook(), -0.42);
});

test("class combat steering cannot overwrite an active obstacle waypoint", () => {
  const start = source.indexOf("function stepBot(");
  const end = source.indexOf("function simulate(", start);
  const bot = source.slice(start, end);
  const waypoint = bot.indexOf("moveAngle=bearing(t.x,t.z,t.waypoint.x,t.waypoint.z)");
  const tactical = bot.indexOf("if(!navigationActive)");
  const classOverride = bot.indexOf('t.tankClass==="light"');
  assert.ok(waypoint >= 0 && tactical > waypoint && classOverride > tactical);
  assert.match(bot, /let moveAngle=targetAngle,want=0,navigationActive=false/);
  assert.match(bot, /const groundClear=clearLine\(t,other,1\.91,0\)/);
});

test("production navigation rebuild clears stale nodes and safely handles maps without walkable cells", () => {
  const start = source.indexOf("let GRID=40,CELL=120/GRID;");
  const end = source.indexOf("function nearestNode(", start);
  const code = source.slice(start, end);
  assert.match(code, /nodes=\[\];navComponents=new Int32Array\(0\)/);
  assert.match(code, /navComponentSizes\.push\(tail\)/);
  const nearestStart = end;
  const routeEnd = source.indexOf("/* Звук создаётся", nearestStart);
  const routeCode = source.slice(nearestStart, routeEnd);
  assert.match(routeCode, /let id=-1,dist=Infinity/);
  assert.match(routeCode, /if\(src<0\|\|end<0\)return null/);
});

test("bots receive deterministic left, right and support flank roles by team",()=>{
  const start=source.indexOf("function actor(");
  const end=source.indexOf("function resetMatch(",start);
  const actorSource=source.slice(start,end);
  assert.match(actorSource,/flankSlot=id===0\?-1:id-\(team\?4:1\)/);
  assert.match(actorSource,/flankSide=id===0\?0:\(flankSlot===0\?-1:flankSlot===1\?1:0\)/);
});
test("flank point selector places assigned bots on opposite sides of the target",()=>{
  const helperStart=source.indexOf("function botFlankPoint(");
  const helperEnd=source.indexOf("function botCoverPoint(",helperStart);
  const helper=source.slice(helperStart,helperEnd);
  const fn=new Function("PI","sin","cos","blocked","botPositionPenalty",helper+";return botFlankPoint;")(
    Math.PI,Math.sin,Math.cos,()=>false,()=>0
  );
  const target={x:0,z:0,body:0};
  const left=fn({flankSide:-1},target),right=fn({flankSide:1},target);
  assert.ok(left&&right);
  assert.ok(left.x*right.x<0,"flankers must approach opposite sides");
  assert.equal(fn({flankSide:0},target),null,"support role does not reserve a flank");
});
test("flank point selector avoids blocked or ally-reserved positions",()=>{
  const helperStart=source.indexOf("function botFlankPoint(");
  const helperEnd=source.indexOf("function botCoverPoint(",helperStart);
  const helper=source.slice(helperStart,helperEnd);
  let calls=0;
  const fn=new Function("PI","sin","cos","blocked","botPositionPenalty",helper+";return botFlankPoint;")(
    Math.PI,Math.sin,Math.cos,()=>{calls++;return true},()=>0
  );
  assert.equal(fn({flankSide:1},{x:0,z:0,body:0}),null);
  const reserved=new Function("PI","sin","cos","blocked","botPositionPenalty",helper+";return botFlankPoint;")(
    Math.PI,Math.sin,Math.cos,()=>false,()=>34
  );
  assert.equal(reserved({flankSide:-1},{x:0,z:0,body:0}),null);
});
test("bots navigate to flank waypoints without allowing class steering to overwrite them",()=>{
  const start=source.indexOf("function stepBot("),end=source.indexOf("function simulate(",start);
  const bot=source.slice(start,end);
  assert.match(bot,/t\.flankPoint=botFlankPoint\(t,other\)/);
  assert.match(bot,/t\.waypoint=route\(t,t\.flankPoint\)/);
  assert.match(bot,/want=4\.9;navigationActive=true/);
  assert.ok(bot.includes("if(!navigationActive)"));
});

test("flank reservations are included in ally position deconfliction",()=>{
  const helperStart=source.indexOf("function botPositionPenalty(");
  const helperEnd=source.indexOf("function botFlankPoint(",helperStart);
  const helper=source.slice(helperStart,helperEnd);
  const bot={team:0},ally={team:0,alive:true,flankPoint:{x:12,z:8}};
  const penalty=new Function("tanks","hypot",helper+";return botPositionPenalty;")([bot,ally],Math.hypot);
  assert.equal(penalty(bot,12.5,8),34);
  assert.equal(penalty(bot,30,30),0);
});

test("critical ally retreats when under immediate enemy pressure",()=>{
  const start=source.indexOf("let supportAssignments=new Map()");
  const end=source.indexOf("function botRetreatPoint(",start);
  const wounded={id:2,team:0,alive:true,hp:25,stats:{hp:100},x:0,z:0};
  const enemy={id:4,team:1,alive:true,hp:100,x:12,z:0};
  const fn=new Function("tanks","me","worldTime","hypot",source.slice(start,end)+"return botSupportAssignment;")(
    [wounded,enemy],{},1,Math.hypot
  );
  const assignment=fn(wounded);
  assert.equal(assignment.role,"retreat");
  assert.equal(assignment.enemy,enemy);
});
test("nearest healthy bot is assigned to protect a critically damaged ally",()=>{
  const start=source.indexOf("let supportAssignments=new Map()");
  const end=source.indexOf("function botRetreatPoint(",start);
  const code=source.slice(start,end);
  const player={id:0,team:0,alive:true,hp:100,stats:{hp:100},x:-20,z:0};
  const wounded={id:2,team:0,alive:true,hp:20,stats:{hp:100},x:0,z:0};
  const protector={id:3,team:0,alive:true,hp:100,stats:{hp:100},x:5,z:0};
  const other={id:1,team:0,alive:true,hp:100,stats:{hp:100},x:-15,z:0};
  const enemy={id:4,team:1,alive:true,hp:100,x:12,z:0};
  const fn=new Function("tanks","me","worldTime","hypot",code+"return botSupportAssignment;")(
    [player,wounded,protector,other,enemy],player,1,Math.hypot
  );
  const assignment=fn(protector);
  assert.equal(assignment.role,"protect");
  assert.equal(assignment.ally,wounded);
  assert.equal(fn(other),null,"a second bot must not duplicate the nearest protector assignment");
});
test("player can also be the damaged ally receiving bot protection",()=>{
  const start=source.indexOf("let supportAssignments=new Map()");
  const end=source.indexOf("function botRetreatPoint(",start);
  const code=source.slice(start,end);
  const player={id:0,team:0,alive:true,hp:18,stats:{hp:100},x:0,z:0};
  const bot={id:1,team:0,alive:true,hp:100,stats:{hp:100},x:4,z:0};
  const enemy={id:4,team:1,alive:true,hp:100,x:12,z:0};
  const fn=new Function("tanks","me","worldTime","hypot",code+"return botSupportAssignment;")(
    [player,bot,enemy],player,1,Math.hypot
  );
  assert.equal(fn(bot).ally,player);
});
test("retreat and guard selectors choose positions that keep the ally away from the threat",()=>{
  const start=source.indexOf("function botRetreatPoint(");
  const end=source.indexOf("function botFlankPoint(",start);
  const code=source.slice(start,end);
  const fn=new Function("solids","botCoverPoint","bearing","PI","sin","cos","blocked","botPositionPenalty","clearLine","hypot","abs",code+"return {botRetreatPoint,botGuardPoint};")(
    [],()=>null,(x,z,xx,zz)=>Math.atan2(xx-x,z-zz),Math.PI,Math.sin,Math.cos,()=>false,()=>0,()=>true,Math.hypot,Math.abs
  );
  const bot={x:0,z:0},enemy={x:0,z:12},ally={x:0,z:0};
  const retreat=fn.botRetreatPoint(bot,enemy);
  assert.ok(Math.hypot(retreat.x-enemy.x,retreat.z-enemy.z)>12);
  const guard=fn.botGuardPoint({x:-10,z:0},ally,enemy);
  assert.ok(guard);
  assert.ok(guard.z>0&&guard.z<12,"guard point should be between the ally and approaching enemy");
});
test("support retreat and escort take priority over ordinary flank and reposition movement",()=>{
  const start=source.indexOf("function stepBot("),end=source.indexOf("function simulate(",start);
  const step=source.slice(start,end);
  assert.match(step,/const support=botSupportAssignment\(t\)/);
  assert.match(step,/t\.supportRole!==supportRole\|\|t\.supportAlly!==supportAlly/);
  assert.match(step,/if\(support&&supportPoint\)[\s\S]*?navigationActive=true/);
  assert.ok(step.indexOf("if(support&&supportPoint)")<step.indexOf("if(repositionActive)"));
  assert.match(step,/t\.waypoint=route\(t,supportPoint\)/);
});


test("team target selection discourages redundant focus on a healthy enemy",()=>{
  const helperStart=source.indexOf("function botTargetScore(");
  const helperEnd=source.indexOf("function stepBot(",helperStart);
  const helper=source.slice(helperStart,helperEnd).trim();
  const tanks=[],me={};
  const score=new Function("tanks","me",helper+";return botTargetScore;")(tanks,me);
  const bot={team:0},enemy={team:1,hp:100,stats:{hp:100}};
  const baseline=score(bot,enemy,20,true);
  tanks.push({team:0,alive:true,target:enemy});
  assert.equal(score(bot,enemy,20,true)-baseline,22);
});

test("team target selection allows coordinated focus fire on a nearly destroyed enemy",()=>{
  const helperStart=source.indexOf("function botTargetScore(");
  const helperEnd=source.indexOf("function stepBot(",helperStart);
  const helper=source.slice(helperStart,helperEnd).trim();
  const tanks=[],me={};
  const score=new Function("tanks","me",helper+";return botTargetScore;")(tanks,me);
  const bot={team:0},enemy={team:1,hp:20,stats:{hp:100}};
  const baseline=score(bot,enemy,20,true);
  tanks.push({team:0,alive:true,target:enemy});
  assert.equal(score(bot,enemy,20,true)-baseline,9);
});

test("bots prioritize an enemy actively threatening a damaged teammate",()=>{
  const helperStart=source.indexOf("function botTargetScore(");
  const helperEnd=source.indexOf("function stepBot(",helperStart);
  const helper=source.slice(helperStart,helperEnd).trim();
  const me={};
  const bot={team:0},ally={team:0,alive:true,hp:35,stats:{hp:100}},enemy={team:1,hp:100,stats:{hp:100}};
  const tanks=[ally];
  const score=new Function("tanks","me",helper+";return botTargetScore;")(tanks,me);
  const baseline=score(bot,enemy,20,true);
  enemy.target=ally;
  assert.equal(score(bot,enemy,20,true),baseline-4);
});
