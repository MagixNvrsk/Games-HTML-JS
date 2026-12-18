const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const game = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");

test("keyboard events route to the correct independent player input contexts", () => {
  const start = game.indexOf("const LOCAL_KEY_MAPS=");
  const end = game.indexOf("\nlet aimTarget=", start);
  assert.ok(start >= 0 && end > start, "local keyboard routing helpers must exist");
  const source = game.slice(start, end);
  const api = new Function(
    source + ";return {playerKeyCode,routePlayerKey};"
  )();
  const first = { slot: 1, input: { keys: Object.create(null) } };
  const second = { slot: 2, input: { keys: Object.create(null) } };
  const primary = first;
  const playerContexts = [first, second];
  const routePlayerKey = new Function(
    "primaryPlayerContext", "playerContexts",
    source.slice(source.indexOf("function routePlayerKey(")) +
    ";return routePlayerKey;"
  )(primary, playerContexts);

  routePlayerKey("KeyW", true);
  routePlayerKey("ArrowUp", true);
  routePlayerKey("Space", true);
  routePlayerKey("Enter", true);
  assert.equal(first.input.keys.KeyW, true, "W moves P1 forward");
  assert.equal(first.input.keys.Space, true, "Space fires P1");
  assert.equal(second.input.keys.KeyW, true, "Up moves P2 forward");
  assert.equal(second.input.keys.Space, true, "Enter fires P2");
  assert.equal(first.input.keys.ArrowUp, undefined);
  assert.equal(second.input.keys.Enter, undefined);

  routePlayerKey("KeyW", false);
  routePlayerKey("ArrowUp", false);
  assert.equal(first.input.keys.KeyW, false);
  assert.equal(second.input.keys.KeyW, false);
  assert.equal(first.input.keys.Space, true, "releasing movement must not release P1 fire");
  assert.equal(second.input.keys.Space, true, "releasing movement must not release P2 fire");

  routePlayerKey("Space", false);
  routePlayerKey("Enter", false);
  assert.equal(first.input.keys.Space, false);
  assert.equal(second.input.keys.Space, false);
  assert.equal(api.playerKeyCode(1, "ArrowUp", true), null);
  assert.equal(api.playerKeyCode(2, "KeyW", true), null);
});

test("touch controls for each player keep pointer ownership and state local", () => {
  const start = game.indexOf("function attachSecondaryTouchControls(player,root){");
  const end = game.indexOf("\nfunction actor(", start);
  assert.ok(start >= 0 && end > start, "secondary touch controls must be isolated");
  const controls = game.slice(start, end);
  for (const fragment of [
    "const input=player.input",
    "let stickId=null,fireId=null,aimId=null",
    "if(e.pointerId!==stickId)return",
    "if(e.pointerId!==fireId)return",
    "if(e.pointerId!==aimId)return",
    "stick.setPointerCapture(stickId)",
    "fire.setPointerCapture(fireId)",
    "aim.setPointerCapture(aimId)",
    "input.move.x=input.move.y=0",
    "input.fire.held=false"
  ]) assert.ok(controls.includes(fragment), "missing isolated touch behavior: " + fragment);
  assert.match(game, /let aimTouch=null/);
  assert.match(game, /if\(!aimTouch\|\|e\.pointerId!==aimTouch\.id\)return/);
  assert.match(game, /if\(e\.pointerId===stickID\)/);
  assert.match(game, /if\(e\.pointerId===fireID\)/);
});

test("one player's touch cancellation cannot clear the other player's input context", () => {
  const start = game.indexOf("function attachSecondaryTouchControls(player,root){");
  const end = game.indexOf("\nfunction actor(", start);
  const controls = game.slice(start, end);
  assert.match(controls, /const clearStick=e=>\{\s*if\(e\.pointerId!==stickId\)return;\s*stickId=null;input\.move\.x=input\.move\.y=0/);
  assert.match(controls, /const clearFire=e=>\{\s*if\(e\.pointerId!==fireId\)return;\s*fireId=null;input\.fire\.held=false/);
  assert.match(controls, /const clearAim=e=>\{if\(e\.pointerId===aimId\)aimId=null\}/);
  assert.match(controls, /player\.hud\.clearTouch=\(\)=>\{/);
});
