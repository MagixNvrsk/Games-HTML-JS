const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("const wrap=");
const end = source.indexOf("const bearing=", start);
assert.ok(start >= 0 && end > start, "production angle helpers exist");
const angles = new Function("sin", "cos", "atan2", "clamp",
  source.slice(start, end) + "; return { wrap, turn };"
)(Math.sin, Math.cos, Math.atan2, (v, a, b) => Math.max(a, Math.min(b, v)));

test("turret angle wraps smoothly through the -PI/PI boundary", () => {
  const next = angles.wrap(3.12 + .12);
  assert.ok(next < -3);
  assert.ok(next > -Math.PI);
});

test("turret can complete repeated full 360-degree rotations without a mechanical stop", () => {
  let angle = 0, sawPositiveSide = false, sawNegativeSide = false;
  const step = Math.PI / 36;
  for (let i = 0; i < 72; i++) {
    angle = angles.wrap(angle + step);
    if (angle > 3) sawPositiveSide = true;
    if (angle < -3) sawNegativeSide = true;
  }
  assert.ok(sawPositiveSide && sawNegativeSide);
  assert.ok(Math.abs(angles.wrap(angle)) < 1e-9);
});

test("turret tracking uses shortest angular direction across the wrap boundary", () => {
  const next = angles.turn(3.12, -3.12, .1);
  assert.ok(next > 3.12);
  assert.ok(next < Math.PI + .1);
});

test("all camera modes retain their aiming paths and 3D mode separates hull and turret", () => {
  const shootStart = source.indexOf("function shoot(");
  const raycastStart = source.indexOf("function raycastShot(", shootStart);
  const shootSource = source.slice(shootStart, raycastStart);
  assert.match(shootSource, /if\(mode!==0&&view&&!view\.ortho\)/);
  assert.match(shootSource, /const lockedOn=getAimTarget\(human\)/);
  assert.match(shootSource, /else if\(pointerState\.valid&&view&&view\.ortho\)/);
  const stepStart = source.indexOf("function stepPlayer(");
  const stepEnd = source.indexOf("function stepBot(", stepStart);
  const playerSource = source.slice(stepStart, stepEnd);
  assert.match(playerSource, /\/\* В 3D корпус и башня управляются независимо\. \*\//);
  assert.match(playerSource, /if\(arrow\)\{if\(player\.camera\.independent\)turnPlayerCameraLook\(player,arrow\*dt\*420,0\);else t\.gun=wrap\(t\.gun\+arrow\*dt\*2\.26\*CONTROL_SETTINGS\.turret\)\}/);
});


test("FPS keeps hull steering independent from turret aiming", () => {
  const stepStart = source.indexOf("function stepPlayer(");
  const stepEnd = source.indexOf("function stepBot(", stepStart);
  const playerSource = source.slice(stepStart, stepEnd);
  const fpsStart = playerSource.indexOf("if(mode===2){");
  const fpsEnd = playerSource.indexOf("\n    }else{", fpsStart);
  const fpsSource = playerSource.slice(fpsStart, fpsEnd);
  assert.match(playerSource, /turnLook\(input\.gamepadLook\.x\*dt\*1070,input\.gamepadLook\.y\*dt\*1050,1\)/);
  assert.match(fpsSource, /hullTurn=clamp\(horizontal\+input\.move\.x\+input\.gamepadMove\.x,-1,1\)/);
  assert.match(fpsSource, /t\.body=wrap\(t\.body\+hullTurn\*dt\*1\.72\)/);
  assert.match(fpsSource, /if\(arrow\)\{if\(player\.camera\.independent\)turnPlayerCameraLook\(player,arrow\*dt\*420,0\);else t\.gun=wrap\(t\.gun\+arrow\*dt\*2\.26\*CONTROL_SETTINGS\.turret\)\}/);
  assert.doesNotMatch(fpsSource, /t\.body=turn\(t\.body,t\.gun/);
  assert.doesNotMatch(fpsSource, /horizontal\+arrow/);
});
