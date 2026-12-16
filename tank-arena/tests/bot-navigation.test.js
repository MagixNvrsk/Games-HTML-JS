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
  assert.match(source, /Аварийный локальный обход[\s\S]*?if\(bestAngle===null\)/);
  assert.match(source, /t\.waypoint&&hypot\(t\.x-t\.waypoint\.x,t\.z-t\.waypoint\.z\)>1\.8/);
});


test("bot shots do not trigger the player's first-person screen muzzle flash", () => {
  const shootStart = source.indexOf("function shoot(");
  const raycastStart = source.indexOf("function raycastShot(", shootStart);
  const shootSource = source.slice(shootStart, raycastStart);
  assert.match(shootSource, /if\(t===me\)flash=\.114/);
  assert.doesNotMatch(shootSource, /t\.recoil=1;flash=/);
  assert.match(shootSource, /if\(t===me\)flash=\.114;[\s\S]*?for\(let i=0;i<8;i\+\+\)particles/);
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
  assert.equal(score(bot, enemy, 20, true), baseline + 10);
  enemy.target = bot;
  assert.equal(score(bot, enemy, 20, true), baseline + 5);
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
    "me", "wrap", "clamp", "H",
    "let look=0;" + source.slice(start, end) + ";return { turnLook, getLook: () => look };"
  )({ alive: true, gun: 0 }, a => Math.atan2(Math.sin(a), Math.cos(a)), (v, lo, hi) => Math.max(lo, Math.min(hi, v)), 815);
  controller.turnLook(0, -1000, 1);
  assert.equal(controller.getLook(), 0.48);
  controller.turnLook(0, 1000, 1);
  assert.equal(controller.getLook(), -0.42);
});
