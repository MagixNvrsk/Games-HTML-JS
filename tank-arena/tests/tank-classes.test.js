const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("const TANK_CLASSES=");
const end = source.indexOf("const PI=", start);
assert.ok(start >= 0 && end > start, "production tank class definitions exist");
const classApi = new Function("sin", "cos", source.slice(start, end) +
  "; return { TANK_CLASSES, TANK_ROSTER, armorDamageMultiplier };"
)(Math.sin, Math.cos);

test("four tank classes define distinct health, speed, reload and ballistics", () => {
  const { TANK_CLASSES, TANK_ROSTER } = classApi;
  assert.deepEqual(Object.keys(TANK_CLASSES), ["light", "medium", "heavy", "sniper"]);
  assert.equal(TANK_CLASSES.light.hp, 82);
  assert.ok(TANK_CLASSES.light.speed > TANK_CLASSES.medium.speed);
  assert.ok(TANK_CLASSES.heavy.hp > TANK_CLASSES.medium.hp);
  assert.ok(TANK_CLASSES.heavy.shellSpeed < TANK_CLASSES.medium.shellSpeed);
  assert.ok(TANK_CLASSES.sniper.shellSpeed > TANK_CLASSES.medium.shellSpeed);
  assert.ok(TANK_CLASSES.sniper.damage > TANK_CLASSES.medium.damage);
  assert.deepEqual(TANK_ROSTER, ["medium", "light", "heavy", "sniper", "heavy", "sniper", "light", "medium"]);
});

test("front armor reduces incoming damage", () => {
  const target = { body: 0, stats: classApi.TANK_CLASSES.medium };
  assert.equal(classApi.armorDamageMultiplier(target, 0, 1), .78);
});

test("side armor uses normal damage", () => {
  const target = { body: 0, stats: classApi.TANK_CLASSES.medium };
  assert.equal(classApi.armorDamageMultiplier(target, 1, 0), 1);
});

test("rear armor increases incoming damage", () => {
  const target = { body: 0, stats: classApi.TANK_CLASSES.medium };
  assert.equal(classApi.armorDamageMultiplier(target, 0, -1), 1.18);
});

test("heavy armor reduces damage further than medium armor", () => {
  const heavy = { body: 0, stats: classApi.TANK_CLASSES.heavy };
  const medium = { body: 0, stats: classApi.TANK_CLASSES.medium };
  assert.ok(classApi.armorDamageMultiplier(heavy, 1, 0) <
    classApi.armorDamageMultiplier(medium, 1, 0));
});

test("class stats are wired into player, bot, projectile and tank rendering paths", () => {
  assert.match(source, /targetSpeed=CONFIG\.playerForwardSpeed\*\(t\.stats\?\.speed\|\|1\)/);
  assert.match(source, /want\*=\(\(t\.stats\?\.botSpeed\|\|5\.2\)\/5\.2\)/);
  assert.match(source, /vel=t\.stats\?\.shellSpeed/);
  assert.match(source, /t\.cd=RELOAD\*\(t\.stats\?\.reload\|\|1\)/);
  assert.match(source, /model\(t\.x,0,t\.z,t\.gun,t\.stats\?\.scale\|\|1\)/);
  assert.match(source, /hitTank\(collision\.obj,b\.owner,b\.damage,b\.dx,b\.dz\)/);
});

test("turret aiming remains independent from hull turning in 3D camera mode", () => {
  const stepStart = source.indexOf("function stepPlayer(");
  const stepEnd = source.indexOf("function stepBot(", stepStart);
  const playerSource = source.slice(stepStart, stepEnd);
  assert.match(playerSource, /\/\* В 3D корпус и башня управляются независимо\. \*\//);
  assert.match(playerSource, /if\(hullTurn\)t\.body=wrap\(t\.body\+hullTurn\*dt\*1\.72\)/);
  assert.match(playerSource, /if\(arrow\)t\.gun=wrap\(t\.gun\+arrow\*dt\*2\.26\)/);
});

test("player class selection is persisted and applied when a match is reset", () => {
  assert.match(source, /me\.tankClass=selectedTankClass;me\.stats=TANK_CLASSES\[selectedTankClass\]/);
  assert.match(source, /localStorage\.setItem\("ta_tank_class",choice\)/);
  assert.match(source, /TANK_CLASSES\[savedClass\]\)selectedTankClass=savedClass/);
  const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  for (const value of ["light", "medium", "heavy", "sniper"]) {
    assert.match(html, new RegExp('<option value="' + value + '"'));
  }
});

test("health HUD uses the selected class maximum instead of a fixed 100 HP", () => {
  assert.match(source, /const maxHp=me\.stats\?\.hp\|\|100,segment=maxHp\/10/);
  assert.match(source, /\$\("hpMax"\)\.textContent="\/ "\+maxHp/);
  assert.match(source, /clamp\(h-i\*segment,0,segment\)\/segment\*100/);
  const html = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
  assert.match(html, /id="hpMax"/);
});
