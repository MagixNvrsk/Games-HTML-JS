const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("const ARMOR_ZONES=");
const end = source.indexOf("const PI=Math.PI", start);
assert.ok(start >= 0 && end > start, "production armor resolver exists");
const armorApi = new Function("cos", "sin", "abs", "rand",
  source.slice(start, end) + "return {ARMOR_ZONES,SHELL_PENETRATION,resolveTankImpact};"
)(Math.cos, Math.sin, Math.abs, () => .5);
const {resolveTankImpact:resolve,ARMOR_ZONES,SHELL_PENETRATION}=armorApi;

function tank(body=0,stats={scale:1,armor:1}) {
  return {x:0,z:0,body,stats};
}
function impact(x,y,z,dy=0) { return {x,y,z,dy}; }

test("front armor is thicker than side and rear armor", () => {
  assert.ok(ARMOR_ZONES.front > ARMOR_ZONES.side);
  assert.ok(ARMOR_ZONES.side > ARMOR_ZONES.rear);
  assert.ok(SHELL_PENETRATION.sniper > SHELL_PENETRATION.medium);
});

test("a direct hit on thick frontal armor can be non-penetrating", () => {
  const result=resolve(tank(),36,0,1,impact(0,1.5,-2.62),90,.9);
  assert.equal(result.zone,"front");
  assert.equal(result.kind,"non-penetration");
  assert.equal(result.module,null);
});

test("a high penetration shell penetrates the frontal plate", () => {
  const result=resolve(tank(),36,0,1,impact(0,1.5,-2.62),180,.9);
  assert.equal(result.zone,"front");
  assert.equal(result.kind,"penetration");
  assert.ok(result.damage>0);
});

test("an oblique hit on thick armor ricochets without hull damage", () => {
  const result=resolve(tank(),36,.98,.2,impact(0,1.5,-2.62),180,.9);
  assert.equal(result.kind,"ricochet");
  assert.equal(result.damage,0);
});


test("side armor is penetrated by standard shells even at shallow impact angles", () => {
  const result=resolve(tank(),36,1,.05,impact(1.8,1.5,0),118,.9);
  assert.equal(result.zone,"side");
  assert.equal(result.kind,"penetration");
  assert.ok(result.damage>0);
});
test("track hits always penetrate and still damage the track module", () => {
  const result=resolve(tank(),36,1,.02,impact(1.8,.8,0),92,.9);
  assert.equal(result.zone,"track");
  assert.equal(result.kind,"penetration");
  assert.equal(result.module,"track");
});
test("the front of the turret is the most heavily armored area", () => {
  assert.ok(ARMOR_ZONES.turret>ARMOR_ZONES.front);
  const turretFront=resolve(tank(),36,0,1,impact(0,2.6,-1.1),118,.9);
  assert.equal(turretFront.zone,"turret");
  assert.equal(turretFront.kind,"non-penetration");
  const turretSide=resolve(tank(),36,1,0,impact(1.1,2.6,0),118,.9);
  assert.equal(turretSide.kind,"penetration");
});
test("rear hull penetration damages the engine and side lower hull hits the track", () => {
  const engine=resolve(tank(),36,0,-1,impact(0,1.0,2.62),180,.9);
  const track=resolve(tank(),36,1,0,impact(1.8,.8,0),180,.9);
  assert.equal(engine.zone,"engine");
  assert.equal(engine.module,"engine");
  assert.equal(track.zone,"track");
  assert.equal(track.module,"track");
});

test("turret and ammunition rack are separate hit zones", () => {
  const turret=resolve(tank(),36,1,0,impact(0,2.6,-.2),180,.9);
  const ammo=resolve(tank(),36,0,-1,impact(0,2.6,1.2),180,.9);
  assert.equal(turret.zone,"turret");
  assert.equal(turret.module,"turret");
  assert.equal(ammo.zone,"ammo");
  assert.equal(ammo.module,"ammo");
});

test("penetrating an ammunition rack is classified as a catastrophic detonation", () => {
  const result=resolve(tank(),36,0,-1,impact(0,2.6,1.2),180,.9);
  assert.equal(result.kind,"penetration");
  assert.equal(result.module,"ammo");
});

test("critical penetrations increase damage and are distinct from ordinary penetrations", () => {
  const critical=resolve(tank(),36,0,1,impact(0,1.5,-2.62),180,.01);
  const normal=resolve(tank(),36,0,1,impact(0,1.5,-2.62),180,.9);
  assert.equal(critical.kind,"critical");
  assert.equal(critical.critical,true);
  assert.ok(critical.damage>normal.damage);
});

test("runtime applies temporary immobilization and turret lock timers", () => {
  const simulate=source.slice(source.indexOf("function simulate(dt){"),source.indexOf("function renderWorld("));
  assert.match(source,/engineDisabled:0,trackDisabled:0,turretDisabled:0/);
  assert.match(source,/if\(result\.module==="engine"\)\{t\.engineDisabled=Math\.max\(t\.engineDisabled,4\.6\);t\.speed=0\}/);
  assert.match(source,/if\(result\.module==="track"\)\{t\.trackDisabled=Math\.max\(t\.trackDisabled,3\.8\);t\.speed=0\}/);
  assert.match(source,/if\(t\.engineDisabled>0\|\|t\.trackDisabled>0\)targetSpeed=0/);
  assert.match(source,/if\(t\.engineDisabled>0\|\|t\.trackDisabled>0\)want=0/);
  assert.match(source,/if\(t\.turretDisabled>0\)t\.gun=gunBefore/);
  assert.match(source,/if\(t\.turretDisabled<=0\)t\.gun=turn\(t\.gun,gunTargetAngle/);
  assert.match(simulate,/t\.engineDisabled=Math\.max\(0,t\.engineDisabled-dt\)/);
  assert.match(simulate,/t\.trackDisabled=Math\.max\(0,t\.trackDisabled-dt\)/);
  assert.match(simulate,/t\.turretDisabled=Math\.max\(0,t\.turretDisabled-dt\)/);
});

test("projectile impact position, elevation and penetration reach the damage resolver", () => {
  assert.match(source,/hitTank\(collision\.obj,b\.owner,b\.damage,b\.dx,b\.dz,\{x:b\.x,y:b\.y,z:b\.z,dy:b\.dy,penetration:b\.penetration\}\)/);
  assert.match(source,/shots\.push\(\{x:sx,z:sz,y:shotY,dx,dz,dy,vel,owner:t,damage,penetration,travel:0,angle\}\)/);
});

test("ricochet result includes the armor surface normal for physical reflection", () => {
  const result=resolve(tank(),36,.98,.2,impact(0,1.5,-2.62),180,.9);
  assert.equal(result.kind,"ricochet");
  assert.ok(result.normal);
  assert.ok(Math.abs(Math.hypot(result.normal.x,result.normal.y,result.normal.z)-1)<1e-9);
});

test("production projectile step reflects one ricochet and reduces its energy", () => {
  const stepStart=source.indexOf("function stepShots(");
  const stepEnd=source.indexOf("function stepPlayer(",stepStart);
  const step=source.slice(stepStart,stepEnd);
  assert.match(step,/impactResult\?\.kind==="ricochet"/);
  assert.match(step,/b\.dx=rx\/horizontal;b\.dz=rz\/horizontal;b\.dy=ry\/horizontal/);
  assert.match(step,/b\.vel\*=\.72;b\.damage\*=\.45;b\.penetration\*=\.55/);
  assert.match(step,/b\.ricochets=1/);
});
