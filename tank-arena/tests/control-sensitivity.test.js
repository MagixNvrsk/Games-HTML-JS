const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const normalizerStart = source.indexOf("const normalizeControlSensitivity=");
const normalizerEnd = source.indexOf(";\nconst CONTROL_SETTINGS", normalizerStart);
assert.ok(normalizerStart >= 0 && normalizerEnd > normalizerStart, "production sensitivity normalizer exists");
const normalize = new Function(source.slice(normalizerStart, normalizerEnd + 1) + "; return normalizeControlSensitivity;")();

test("control sensitivity values are clamped to a safe 50–200 percent range", () => {
  assert.equal(normalize(undefined), 1);
  assert.equal(normalize(0), .5);
  assert.equal(normalize(.25), .5);
  assert.equal(normalize(1), 1);
  assert.equal(normalize(1.75), 1.75);
  assert.equal(normalize(3), 2);
});

test("aim sensitivity is shared by mouse, touch and gamepad look input", () => {
  const start = source.indexOf("function turnLook(");
  const end = source.indexOf("\nfunction aimPointer(", start);
  const turnLook = source.slice(start, end);
  assert.match(turnLook, /CONTROL_SETTINGS\.look\*clamp\(860\/H/);
  assert.match(source, /turnLook\(dx,dy,1\.68\)/);
  assert.match(source, /turnLook\(dx,dy,1\)/);
  assert.match(source, /turnLook\(input\.gamepadLook\.x\*dt\*1070,input\.gamepadLook\.y\*dt\*1050,1\)/);
});

test("turret sensitivity changes turret rotation without scaling tank movement", () => {
  const start = source.indexOf("function stepPlayer(dt,player=primaryPlayerContext)");
  const end = source.indexOf("function stepBot(", start);
  const player = source.slice(start, end);
  assert.match(player, /arrow\*dt\*2\.26\*CONTROL_SETTINGS\.turret/);
  assert.match(player, /dt\*4\.6\*CONTROL_SETTINGS\.turret/);
  assert.match(player, /hullTurn\*dt\*1\.72/);
  assert.match(player, /targetSpeed=forward\*\(forward>=0\?CONFIG\.playerForwardSpeed/);
  assert.doesNotMatch(player, /targetSpeed=.*CONTROL_SETTINGS\.turret/);
});

test("pause/help panel exposes both live sensitivity sliders and persists changes", () => {
  assert.match(source, /id="lookSensitivity" type="range" min="\.5" max="2" step="\.05"/);
  assert.match(source, /id="turretSensitivity" type="range" min="\.5" max="2" step="\.05"/);
  assert.match(source, /localStorage\.setItem\("ta_control_sensitivity",JSON\.stringify\(CONTROL_SETTINGS\)\)/);
  assert.match(source, /bindControlSettings\(\)/);
});

test("standalone bundle includes the same sensitivity controls", () => {
  const html = fs.readFileSync(path.join(__dirname, "../standalone.html"), "utf8");
  assert.match(html, /const normalizeControlSensitivity=/);
  assert.match(html, /function controlSettingsHTML\(/);
  assert.match(html, /CONTROL_SETTINGS\.look\*clamp\(860\/H/);
  assert.match(html, /id="turretSensitivity"/);
});
