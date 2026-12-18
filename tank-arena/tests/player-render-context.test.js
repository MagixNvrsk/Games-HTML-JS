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
