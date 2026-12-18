const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const runtime = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");

test("camera accepts a player context and builds its projection for that viewport", () => {
  assert.match(runtime, /function currentCamera\(player=primaryPlayerContext,viewport=null\)/);
  assert.match(runtime, /const t=player\?\.tank\|\|me,camState=player\?\.camera\|\|\{\}/);
  assert.match(runtime, /const vp=normalizeViewport\(viewport\),aspect=vp\.width\/vp\.height/);
  assert.match(runtime, /const yawOffset=camState\.yawOffset\|\|0/);
  assert.match(runtime, /const pitchOffset=camState\.pitchOffset\|\|0/);
});

test("world render pass can target an explicit player context and viewport", () => {
  assert.match(runtime, /function renderWorld\(stamp,player=primaryPlayerContext,viewport=null\)/);
  assert.match(runtime, /camera=currentCamera\(player,viewport\)/);
  assert.match(runtime, /t===player\?\.tank/);
  assert.match(runtime, /clip\.x\+clip\.width/);
  assert.match(runtime, /engine\.render\(camera,sky,batches,hands,handCam,stamp,shadowDirty,camera\.viewport\)/);
});

test("primary player retains legacy camera controls while secondary camera offsets are isolated", () => {
  assert.match(runtime, /const camLook=camState\.look\|\|0/);
  assert.match(runtime, /const yawOffset=camState\.yawOffset\|\|0/);
  assert.match(runtime, /const pitchOffset=camState\.pitchOffset\|\|0/);
});


test("floating combat feedback belongs to the attacking player's render context", () => {
  assert.match(runtime, /function createPlayerContext\(tank,slot=1\)[\s\S]*?floaters:\[\]/);
  assert.match(runtime, /attackerPlayer\?\.floaters\.push\(\{x:t\.x,z:t\.z,y:3\.7/);
  assert.match(runtime, /for\(const player of playerContexts\)for\(let i=player\.floaters\.length-1;i>=0;i--\)/);
  assert.match(runtime, /for\(let f of player\?\.floaters\|\|\[\]\)/);
  assert.doesNotMatch(runtime, /\bfloaters\s*=/);
});


test("camera look and optic state are isolated per player context", () => {
  const start = runtime.indexOf("function createPlayerContext(");
  const end = runtime.indexOf("\nfunction bindPrimaryPlayerContext", start);
  assert.ok(start >= 0 && end > start);
  const create = new Function("W", "H", runtime.slice(start, end) + ";return createPlayerContext;")(1280, 720);
  const first = create({ alive: true }, 1);
  const second = create({ alive: true }, 2);
  first.camera.independent = true;
  first.camera.opticActive = false;
  second.camera.opticActive = true;
  assert.equal(first.camera.independent, true);
  assert.equal(first.camera.opticActive, false);
  assert.equal(second.camera.independent, false);
  assert.equal(second.camera.opticActive, true);
  assert.notEqual(first.camera, second.camera);
});

test("optic magnification and overlay read only the current player's camera state", () => {
  assert.match(runtime, /mode===2&&camState\.opticActive\?\.42:1/);
  assert.match(runtime, /if\(camState\.opticActive&&mode===2&&tank\.alive&&!camState\.independent\)/);
  assert.doesNotMatch(runtime, /let state="menu",started=false,mode=2,[^;]*(?:opticActive|cameraLookActive)/);
});
