const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const game = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const standalone = fs.readFileSync(path.join(__dirname, "../standalone.html"), "utf8");

test("3D firing derives X, Y and Z from the active camera ray", () => {
  const start = game.indexOf("function cameraAimPoint(");
  const end = game.indexOf("\nfunction shoot(", start);
  assert.ok(start >= 0 && end > start, "camera aim point helper must exist");
  const cameraAimPoint = new Function(game.slice(start, end) + ";return cameraAimPoint;")();
  const view = { e: [12, 24, -8], f: [.3, -.4, -.8660254] };
  const point = cameraAimPoint(view, 20);
  assert.ok(Math.abs(point.x - 18) < 1e-9);
  assert.ok(Math.abs(point.y - 16) < 1e-9);
  assert.ok(Math.abs(point.z - (-25.320508)) < 1e-6);
  const shootStart = game.indexOf("function shoot(");
  const shootEnd = game.indexOf("\nfunction raycastShot(", shootStart);
  const shoot = game.slice(shootStart, shootEnd);
  assert.match(shoot, /const aimPoint=cameraAimPoint\(view,aimDistance\)/);
  assert.match(shoot, /const aimX=aimPoint\.x,aimY=aimPoint\.y,aimZ=aimPoint\.z/);
  assert.match(shoot, /hypot\(aimX-mx,aimZ-mz\)/);
});

test("standalone runtime includes the same camera aim fix", () => {
  assert.match(standalone, /function cameraAimPoint\(view,distance\)/);
  assert.match(standalone, /const aimX=aimPoint\.x,aimY=aimPoint\.y,aimZ=aimPoint\.z/);
});
