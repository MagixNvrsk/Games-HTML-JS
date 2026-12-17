const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const runtime = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");

test("camera accepts a player context and builds its projection for that viewport", () => {
  assert.match(runtime, /function currentCamera\(player=primaryPlayerContext,viewport=null\)/);
  assert.match(runtime, /const t=player\?\.tank\|\|me,camState=player\?\.camera\|\|\{\}/);
  assert.match(runtime, /const vp=normalizeViewport\(viewport\),aspect=vp\.width\/vp\.height/);
  assert.match(runtime, /player===primaryPlayerContext\?cameraYawOffset:\(camState\.yawOffset\|\|0\)/);
  assert.match(runtime, /player===primaryPlayerContext\?cameraPitchOffset:\(camState\.pitchOffset\|\|0\)/);
});

test("world render pass can target an explicit player context and viewport", () => {
  assert.match(runtime, /function renderWorld\(stamp,player=primaryPlayerContext,viewport=null\)/);
  assert.match(runtime, /camera=currentCamera\(player,viewport\)/);
  assert.match(runtime, /t===player\?\.tank/);
  assert.match(runtime, /clip\.x\+clip\.width/);
  assert.match(runtime, /engine\.render\(camera,sky,batches,hands,handCam,stamp,shadowDirty,camera\.viewport\)/);
});

test("primary player retains legacy camera controls while secondary camera offsets are isolated", () => {
  assert.match(runtime, /const camLook=player===primaryPlayerContext\?look:\(camState\.look\|\|0\)/);
  assert.match(runtime, /const yawOffset=player===primaryPlayerContext\?cameraYawOffset:\(camState\.yawOffset\|\|0\)/);
  assert.match(runtime, /const pitchOffset=player===primaryPlayerContext\?cameraPitchOffset:\(camState\.pitchOffset\|\|0\)/);
});
