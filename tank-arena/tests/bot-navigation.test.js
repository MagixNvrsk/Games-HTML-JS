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
