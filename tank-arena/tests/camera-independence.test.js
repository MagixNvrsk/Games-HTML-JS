const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");
const standalone = fs.readFileSync(path.join(root, "standalone.html"), "utf8");

test("independent camera look has its own yaw and pitch without changing turret aim", () => {
  assert.match(game, /let yaw=t\.gun\+yawOffset,pitch=-\.058\+camLook\+pitchOffset/);
  assert.match(game, /function turnCameraLook\(dx,dy,sensitivity=1,player=primaryPlayerContext\)/);
  assert.match(game, /cam\.yawOffset=wrap\(\(cam\.yawOffset\|\|0\)\+dx\*\.00281\*sx\)/);
  assert.match(game, /cam\.pitchOffset=clamp\(\(cam\.pitchOffset\|\|0\)-dy\*\.00171\*sx,-\.48,\.42\)/);
  assert.match(game, /if\(player\.camera\.independent\)turnPlayerCameraLook\(player,input\.gamepadLook\.x\*dt\*1070,input\.gamepadLook\.y\*dt\*1050,1\);[\s\S]*?else turnPlayerLook\(player/);
  assert.match(game, /else if\(primaryPlayerContext\?\.camera\?\.independent\)turnCameraLook\(dx,dy,1\.68\);else turnLook\(dx,dy,1\.68\)/);
  assert.match(game, /if\(k==="KeyB"\)\{toggleCameraLook\(\);return\}/);
  assert.match(html, /id="cameraLookButton"/);
  assert.match(css, /\.cam\.cameraLook\.active/);
  assert.match(game, /СВАЙП ДЛЯ ОБЗОРА КАМЕРЫ/);
  assert.match(game, /aimPad\.setAttribute\("aria-label",label\)/);
  assert.match(game, /const hint=aimPad\.querySelector\("span"\);if\(hint\)hint\.textContent=label/);
});

test("camera helpers mutate only the selected player's camera and turret", () => {
  const start = game.indexOf("function turnCameraLook(");
  const end = game.indexOf("function toggleOptic(", start);
  assert.ok(start >= 0 && end > start, "player camera helpers can be isolated");
  const createApi = new Function(
    "CONTROL_SETTINGS", "clamp", "wrap", "H", "primaryPlayerContext", "me",
    "let look=0;" +
    game.slice(start, end) +
    ";return {turnCameraLook,turnPlayerLook,read:()=>({look})};"
  );
  const first = { tank: { alive: true, gun: 0 }, camera: { look: 0, yawOffset: 0, pitchOffset: 0 } };
  const second = { tank: { alive: true, gun: 0 }, camera: { look: 0, yawOffset: 0, pitchOffset: 0 } };
  const api = createApi({ look: 1 }, (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
    value => Math.atan2(Math.sin(value), Math.cos(value)), 720, first, first.tank);
  api.turnCameraLook(100, -80, 1, second);
  assert.notEqual(second.camera.yawOffset, 0);
  assert.notEqual(second.camera.pitchOffset, 0);
  assert.equal(first.camera.yawOffset, 0);
  assert.equal(second.tank.gun, 0, "camera look must not rotate the turret");
  api.turnPlayerLook(second, 100, 100, 1);
  assert.notEqual(second.tank.gun, 0);
  assert.notEqual(second.camera.look, 0);
  assert.equal(first.tank.gun, 0);
  api.turnCameraLook(100, -80, 1, first);
});

test("target selection and firing use the human player's own tank and input context", () => {
  assert.match(game, /function getAimTarget\(player=primaryPlayerContext\)/);
  assert.match(game, /const shooter=player\?\.tank\|\|me,camLook=player\?\.camera\?\.look\|\|0/);
  assert.match(game, /function shoot\(t,botTarget=null,player=null\)/);
  assert.match(game, /const human=player\|\|playerContexts\.find\(item=>item\.tank===t\)\|\|null,isHuman=!!human/);
  assert.match(game, /const view=human\?\(human===primaryPlayerContext\?camera:currentCamera\(human\)\):null/);
  assert.match(game, /const pointerState=human\?\.input\?\.pointer\|\|pointer/);
  assert.match(game, /const lockedOn=getAimTarget\(human\)/);
  assert.match(game, /shoot\(t,null,player\)/);
  assert.match(game, /if\(!isHuman&&botTarget\)/);
  assert.match(game, /if\(human\)human\.hud\.flash=\.114/);

  const start = game.indexOf("function getAimTarget(");
  const end = game.indexOf("function shotSpawnDistance(", start);
  const getAimTarget = new Function(
    "primaryPlayerContext", "me", "tanks", "sin", "cos", "abs", "mode", "clearLine",
    game.slice(start, end) + ";return getAimTarget;"
  );
  const firstTank = { team: 0, alive: true, x: 0, z: 0, gun: 0 };
  const secondTank = { team: 1, alive: true, x: 20, z: 20, gun: 0 };
  const firstTarget = { team: 1, alive: true, x: 0, z: -12 };
  const secondTarget = { team: 0, alive: true, x: 20, z: 8 };
  const first = { tank: firstTank, camera: { look: 0 } };
  const second = { tank: secondTank, camera: { look: 0 } };
  const select = getAimTarget(first, firstTank, [firstTank, secondTank, firstTarget, secondTarget],
    Math.sin, Math.cos, Math.abs, 0, () => true);
  assert.equal(select(first), firstTarget);
  assert.equal(select(second), secondTarget);
});

test("camera look hides misleading reticle and optic overlays and resets on camera changes", () => {
  assert.match(game, /if\(tank\.alive&&!player\?\.camera\?\.independent\)/);
  assert.match(game, /if\(camState\.opticActive&&mode===2&&tank\.alive&&!camState\.independent\)/);
  assert.match(game, /mode=next;look=0;[\s\S]*?player\.camera\.opticActive=false/);
  assert.match(game, /if\(mode===0\|\|!player\?\.camera\)return;\s*const cam=player\.camera;cam\.independent=/);
});


test("local player contexts isolate keyboard, movement, gamepad and pointer state", () => {
  assert.match(game, /function createPlayerContext\(tank,slot=1\)/);
  assert.match(game, /function bindPrimaryPlayerContext\(player\)/);
  assert.match(game, /playerContexts=\[\];const primary=registerPlayerContext\(me,1\);bindPrimaryPlayerContext\(primary\)/);
  assert.match(game, /function stepPlayer\(dt,player=primaryPlayerContext\)/);
  assert.match(game, /const t=player\.tank,input=player\.input/);
  assert.match(game, /input\.keys\[k\]/);
  assert.match(game, /input\.gamepadMove\.x/);
  assert.match(game, /input\.gamepadLook\.x/);
  assert.match(game, /input\.pointer\.x/);
  assert.match(game, /fire:\{mouseDown:false,held:false,queued:0,gamepad:false\}/);
  assert.match(game, /fireInput=player\.input\.fire/);
  assert.match(game, /fireInput\.queued/);
  assert.match(game, /fireInput\.gamepad/);
  const stepStart = game.indexOf("function stepPlayer(dt,player=primaryPlayerContext)");
  const stepEnd = game.indexOf("/* Tactical AI", stepStart);
  const playerStep = game.slice(stepStart, stepEnd);
  assert.match(playerStep, /input\.fire\.mouseDown/);
  assert.match(playerStep, /input\.fire\.queued=0/);
  assert.match(game, /for\(const player of playerContexts\)player\.input\.fire\.queued=Math\.max/);
  assert.match(game, /const humanContext=playerContexts\.find\(player=>player\.tank===t\);\s*if\(humanContext\)stepPlayer\(dt,humanContext\);else stepBot\(t,dt\)/);
  assert.match(game, /keys=primaryPlayerContext\.input\.keys/);
});


test("two player contexts do not share any mutable input, camera or HUD state", () => {
  const start = game.indexOf("function createPlayerContext(");
  const end = game.indexOf("\nfunction bindPrimaryPlayerContext", start);
  assert.ok(start >= 0 && end > start, "player context factory can be isolated");
  const createPlayerContext = new Function("W", "H", game.slice(start, end) + "; return createPlayerContext;")(1280, 720);
  const first = createPlayerContext({ id: 1 }, 1);
  const second = createPlayerContext({ id: 2 }, 2);
  first.input.keys.KeyW = true;
  first.input.move.x = 1;
  first.input.gamepadLook.y = -.8;
  first.input.pointer.valid = true;
  first.input.fire.queued = .17;
  first.camera.yawOffset = .6;
  first.hud.visible = false;
  assert.equal(second.input.keys.KeyW, undefined);
  assert.equal(second.input.move.x, 0);
  assert.equal(second.input.gamepadLook.y, 0);
  assert.equal(second.input.pointer.valid, false);
  assert.equal(second.input.fire.queued, 0);
  assert.equal(second.camera.yawOffset, 0);
  assert.equal(second.hud.visible, true);
  assert.notEqual(first.tank, second.tank);
});


test("local duel keyboard profiles map controls to independent player actions", () => {
  const start = game.indexOf("const LOCAL_KEY_MAPS=");
  const end = game.indexOf("\nfunction routePlayerKey", start);
  assert.ok(start >= 0 && end > start, "local keyboard profiles exist");
  const playerKeyCode = new Function(game.slice(start, end) + "; return playerKeyCode;")();
  assert.equal(playerKeyCode(1, "KeyQ", true), "ArrowLeft");
  assert.equal(playerKeyCode(1, "KeyE", true), "ArrowRight");
  assert.equal(playerKeyCode(2, "ArrowUp", true), "KeyW");
  assert.equal(playerKeyCode(2, "ArrowLeft", true), "KeyA");
  assert.equal(playerKeyCode(2, "Numpad1", true), "ArrowLeft");
  assert.equal(playerKeyCode(2, "Numpad3", true), "ArrowRight");
  assert.equal(playerKeyCode(2, "Enter", true), "Space");
  assert.equal(playerKeyCode(1, "ArrowUp", true), null);
  assert.equal(playerKeyCode(1, "ArrowUp", true), null);
});

test("clearing controls resets every registered player input context", () => {
  assert.match(game, /for\(const player of playerContexts\)\{\s*const input=player\.input;\s*input\.keys=Object\.create\(null\)/);
  assert.match(game, /input\.fire\.mouseDown=input\.fire\.held=input\.fire\.gamepad=false/);
  assert.match(game, /window\.addEventListener\("keydown",e=>\{/);
  assert.match(game, /if\(state==="run"\)routePlayerKey\(k,true\)/);
  assert.match(game, /window\.addEventListener\("keyup",e=>\{if\(!editorPreview\)routePlayerKey\(e\.code,false\)\}\)/);
});


test("second gamepad is isolated to player two and polled only when P2 exists", () => {
  assert.match(game, /function pollSecondaryPad\(\)/);
  assert.match(game, /playerContexts\.find\(item=>item\.slot===2\)/);
  assert.match(game, /candidate\.connected&&candidate\.index!==padIdx/);
  assert.match(game, /input\.gamepadMove\.x=clamp\(padDead\(gp\.axes\[0\]\|\|0\)/);
  assert.match(game, /input\.gamepadLook\.x=padDead\(gp\.axes\[2\]\|\|0\)/);
  assert.match(game, /input\.fire\.queued=\.17/);
  assert.match(game, /pollPad\(\);pollSecondaryPad\(\)/);
  assert.match(game, /pads\.find\(item=>item&&item\.connected&&item\.index===padIdx\)/);
});


test("damage and respawn route feedback through the owning local player context", () => {
  assert.match(game, /function playerContextForTank\(tank\)/);
  assert.match(game, /const victimPlayer=playerContextForTank\(t\),attackerPlayer=playerContextForTank\(by\)/);
  assert.match(game, /victimPlayer\.hud\.hurt=/);
  assert.match(game, /attackerPlayer\.hud\.hitMarker=/);
  assert.match(game, /attackerPlayer\.hud\.killMarker=/);
  assert.match(game, /const owner=playerContextForTank\(t\)/);
  assert.match(game, /owner\.input\.pointer\.valid=false/);
});


test("match results render a separate escaped statistics card for every local player", () => {
  const start = game.indexOf("function escapeResultText(");
  const end = game.indexOf("function endMatch(", start);
  assert.ok(start >= 0 && end > start);
  const helpers = new Function("playerContexts", "me", game.slice(start, end) + ";return playerResultStatsHTML;");
  const first = { name: "Player <One>", kills: 4, damage: 123.6, deaths: 2 };
  const second = { name: "Player Two", kills: 7, damage: 456, deaths: 1 };
  const html = helpers([{ slot: 1, tank: first }, { slot: 2, tank: second }], first)();
  assert.ok(html.includes("P1 · Player &lt;One&gt;"));
  assert.ok(html.includes("P2 · Player Two"));
  assert.ok(html.includes("<b>4</b>Уничтожено"));
  assert.ok(html.includes("<b>456</b>Урон"));
  assert.equal((html.match(/class="resultPlayerCard"/g) || []).length, 2);
});

test("match result statistics retain the single-player fallback", () => {
  const start = game.indexOf("function escapeResultText(");
  const end = game.indexOf("function endMatch(", start);
  const helpers = new Function("playerContexts", "me", game.slice(start, end) + ";return playerResultStatsHTML;");
  const player = { name: "Вы", kills: 1, damage: 35, deaths: 0 };
  assert.ok(helpers([], player)().includes("P1 · Вы"));
});

test("split-screen viewport layout covers the full surface without overlap", () => {
  const start = game.indexOf("function splitScreenViewports(");
  const end = game.indexOf("\nfunction makeCamera(", start);
  assert.ok(start >= 0 && end > start, "split-screen layout helper exists");
  const layout = new Function(game.slice(start, end) + "; return splitScreenViewports;")();
  assert.deepEqual(layout(1280, 720), [
    { x: 0, y: 0, width: 640, height: 720 },
    { x: 640, y: 0, width: 640, height: 720 }
  ]);
  assert.deepEqual(layout(720, 1280), [
    { x: 0, y: 0, width: 720, height: 640 },
    { x: 0, y: 640, width: 720, height: 640 }
  ]);
  assert.deepEqual(layout(801, 600), [
    { x: 0, y: 0, width: 400, height: 600 },
    { x: 400, y: 0, width: 401, height: 600 }
  ]);
  assert.throws(() => layout(1, 720), RangeError);
  assert.throws(() => layout(1280, 0), RangeError);
});

test("split-screen viewport conversion preserves shared physical pixel boundaries", () => {
  const start = game.indexOf("function scaleViewport(");
  const end = game.indexOf("\nfunction makeCamera(", start);
  assert.ok(start >= 0 && end > start, "viewport scaling helper exists");
  const scale = new Function(
    "normalizeViewport",
    game.slice(start, end) + "; return scaleViewport;"
  )((viewport) => ({
    x: viewport && Number.isFinite(viewport.x) ? viewport.x : 0,
    y: viewport && Number.isFinite(viewport.y) ? viewport.y : 0,
    width: viewport && Number.isFinite(viewport.width) ? viewport.width : 800,
    height: viewport && Number.isFinite(viewport.height) ? viewport.height : 600
  }));
  const logical = [
    { x: 0, y: 0, width: 400, height: 600 },
    { x: 400, y: 0, width: 401, height: 600 }
  ];
  const physical = logical.map(v => scale(v, 1.25, 1.5));
  assert.deepEqual(physical, [
    { x: 0, y: 0, width: 500, height: 900 },
    { x: 500, y: 0, width: 501, height: 900 }
  ]);
  assert.equal(physical[0].x + physical[0].width, physical[1].x);
  assert.throws(() => scale(logical[0], 0, 1), RangeError);
  assert.throws(() => scale({ x: 0, y: 0, width: .1, height: .1 }, .1, .1), RangeError);
});

test("2D overlay render helpers consume an explicit player context", () => {
  assert.match(game, /function drawMarker\(t,player=primaryPlayerContext\)/);
  assert.match(game, /function crosshair\(x,y,player=primaryPlayerContext,viewport=null\)/);
  assert.match(game, /function drawEffects\(player=primaryPlayerContext,viewport=null\)/);
  const effects = game.slice(game.indexOf("function drawEffects(player=primaryPlayerContext"), game.indexOf("\nlet oldTimer"));
  assert.ok(effects.includes("drawMarker(t,player)"));
  assert.ok(effects.includes("crosshair(x,y,player,vp)"));
  assert.ok(effects.includes("player?.input?.pointer"));
  assert.ok(effects.includes("hud.flash") && effects.includes("hud.hurt"));
  const crosshair = game.slice(game.indexOf("function crosshair(x,y,player=primaryPlayerContext,viewport=null)"), game.indexOf("function drawEffects(player=primaryPlayerContext"));
  assert.ok(crosshair.includes("hud.hitMarker") && crosshair.includes("hud.killMarker"));
  assert.ok(crosshair.includes("getAimTarget(player)"));
  assert.ok(effects.includes("viewport||camera?.viewport"));
  assert.ok(effects.includes("player?.camera?.independent"));
});

test("2D effects clear and clip only their assigned logical viewport", () => {
  const start = game.indexOf("function drawEffects(player=primaryPlayerContext,viewport=null)");
  const end = game.indexOf("\nlet oldTimer", start);
  assert.ok(start >= 0 && end > start, "viewport-aware effects pass exists");
  const pass = game.slice(start, end);
  for (const fragment of [
    "ctx.rect(vp.x,vp.y,vp.width,vp.height)",
    "ctx.clip()",
    "ctx.clearRect(vp.x,vp.y,vp.width,vp.height)",
    "ctx.restore()"
  ]) assert.ok(pass.includes(fragment), "missing viewport isolation: " + fragment);
});

test("WebGL and software renderers convert logical viewports to physical canvas pixels", () => {
  assert.match(game, /const logicalVp=normalizeViewport\(viewport\|\|cam\.viewport\),vp=scaleViewport\(logicalVp,view\.width\/W,view\.height\/H\);\s*gl\.enable\(gl\.SCISSOR_TEST\);gl\.scissor\(vp\.x,view\.height-vp\.y-vp\.height,vp\.width,vp\.height\);\s*gl\.viewport\(vp\.x,view\.height-vp\.y-vp\.height,vp\.width,vp\.height\)/);
  assert.match(game, /const logicalVp=normalizeViewport\(viewport\|\|cam\.viewport\),vp=scaleViewport\(logicalVp,view\.width\/W,view\.height\/H\);\s*if\(w!==vp\.width\|\|h!==vp\.height\)/);
  assert.match(game, /g\.putImageData\(image,vp\.x,vp\.y\)/);
});


test("optic and independent-look toggles mutate only the selected player camera", () => {
  const lookStart = game.indexOf("function toggleCameraLook(");
  const lookEnd = game.indexOf("\nfunction turnCameraLook(", lookStart);
  const opticStart = game.indexOf("function toggleOptic(");
  const opticEnd = game.indexOf("\nfunction changeMode(", opticStart);
  assert.ok(lookStart >= 0 && lookEnd > lookStart);
  assert.ok(opticStart >= 0 && opticEnd > opticStart);
  const makeLook = new Function("mode", "primaryPlayerContext", "syncUI", "soundFx", game.slice(lookStart, lookEnd) + ";return toggleCameraLook;");
  const makeOptic = new Function("mode", "primaryPlayerContext", "syncUI", "soundFx", "shadowDirty", game.slice(opticStart, opticEnd) + ";return toggleOptic;");
  const first = { tank: { alive: true }, camera: { independent: false, opticActive: false } };
  const second = { tank: { alive: true }, camera: { independent: false, opticActive: false } };
  let uiUpdates = 0;
  const look = makeLook(2, first, () => uiUpdates++, () => {});
  const optic = makeOptic(2, first, () => uiUpdates++, () => {}, false);
  optic(true, second);
  assert.equal(second.camera.opticActive, true);
  assert.equal(first.camera.opticActive, false);
  look(true, second);
  assert.equal(second.camera.independent, true);
  assert.equal(second.camera.opticActive, false);
  assert.equal(first.camera.independent, false);
  assert.equal(first.camera.opticActive, false);
  assert.equal(uiUpdates, 0);
  look(true, first);
  assert.equal(uiUpdates, 1);
});

test("camera mode changes reset optic and look offsets for every registered player", () => {
  assert.match(game, /function changeMode\(next\)[\s\S]*?for\(const player of playerContexts\)\{player\.camera\.independent=false;player\.camera\.opticActive=false;player\.camera\.yawOffset=0;player\.camera\.pitchOffset=0;player\.camera\.look=0\}/);
  assert.doesNotMatch(game, /\blet\s+(?:opticActive|cameraLookActive|cameraYawOffset|cameraPitchOffset)\s*=/);
});
