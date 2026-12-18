const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");

test("single-player render path remains unchanged", () => {
  const start = game.indexOf("function renderPlayerViews(");
  const end = game.indexOf("\nlet oldTimer", start);
  assert.ok(start >= 0 && end > start);
  const calls = [];
  const renderPlayerViews = new Function("playerContexts", "W", "H", "splitScreenViewports", "renderWorld", "drawEffects", game.slice(start, end) + ";return renderPlayerViews;")(
    [{ slot: 1 }], 1280, 720, () => { throw new Error("split helper must not run in solo mode"); },
    () => calls.push("world"), () => calls.push("effects")
  );
  renderPlayerViews(123);
  assert.deepEqual(calls, ["world", "effects"]);
});

test("two-player renderer runs isolated world and overlay passes in matching viewport order", () => {
  const start = game.indexOf("function renderPlayerViews(");
  const end = game.indexOf("\nlet oldTimer", start);
  const players = [{ slot: 1 }, { slot: 2 }];
  const viewports = [{ x: 0, y: 0, width: 640, height: 720 }, { x: 640, y: 0, width: 640, height: 720 }];
  const calls = [];
  const renderPlayerViews = new Function("playerContexts", "W", "H", "splitScreenViewports", "renderWorld", "drawEffects", game.slice(start, end) + ";return renderPlayerViews;")(
    players, 1280, 720, (w, h) => { assert.equal(w, 1280); assert.equal(h, 720); return viewports; },
    (stamp, player, viewport) => calls.push(["world", stamp, player.slot, viewport]),
    (player, viewport) => calls.push(["effects", player.slot, viewport])
  );
  renderPlayerViews(456);
  assert.deepEqual(calls, [
    ["world", 456, 1, viewports[0]], ["effects", 1, viewports[0]],
    ["world", 456, 2, viewports[1]], ["effects", 2, viewports[1]]
  ]);
});

test("render pipeline rejects unsupported player counts instead of overlapping views", () => {
  const start = game.indexOf("function renderPlayerViews(");
  const end = game.indexOf("\nlet oldTimer", start);
  const renderPlayerViews = new Function("playerContexts", "W", "H", "splitScreenViewports", "renderWorld", "drawEffects", game.slice(start, end) + ";return renderPlayerViews;")(
    [{ slot: 1 }, { slot: 2 }, { slot: 3 }], 1280, 720, () => [], () => {}, () => {}
  );
  assert.throws(() => renderPlayerViews(0), /не более двух/);
});

test("crosshair receives the active viewport explicitly and has no implicit viewport variable", () => {
  assert.match(game, /function crosshair\(x,y,player=primaryPlayerContext,viewport=null\)/);
  assert.match(game, /crosshair\(x,y,player,vp\)/);
  const start = game.indexOf("function crosshair(");
  const end = game.indexOf("\nfunction drawEffects(", start);
  const source = game.slice(start, end);
  assert.match(source, /normalizeViewport\(viewport\|\|camera\?\.viewport\)/);
  assert.match(source, /const vp=normalizeViewport\(viewport\|\|camera\?\.viewport\)/);
});

test("main frame loop delegates rendering to the per-player render orchestrator", () => {
  assert.match(game, /renderPlayerViews\(stamp\);updateHUD\(\);updateMotor\(\)/);
  assert.doesNotMatch(game, /renderWorld\(stamp\);drawEffects\(\);updateHUD\(\)/);
});

test("portrait duel HUD and touch controls stay inside their own vertical halves", () => {
  const start = css.indexOf("@media(orientation:portrait){");
  const end = css.indexOf("\n}", start);
  assert.ok(start >= 0 && end > start, "portrait duel layout rules must exist");
  const rules = css.slice(start, end);
  for (const fragment of [
    "body.local-duel #status{top:var(--edge);bottom:auto",
    "body.local-duel #combatInfo{top:calc(50% - 52px)",
    ".playerStatus{bottom:calc(var(--edge) + 145px)",
    ".playerNotice{top:calc(50% + 17%)",
    "body.local-duel.touch.playing #joystick{left:var(--edge);bottom:calc(50% + var(--edge))}",
    ".playerJoystick{left:var(--edge);bottom:var(--edge)}",
    ".playerAimPad{left:0;right:0;top:50%;bottom:0"
  ]) assert.ok(rules.includes(fragment), "missing portrait layout rule: " + fragment);
});
