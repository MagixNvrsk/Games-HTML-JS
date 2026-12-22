const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");

test("HUD visibility toggle preserves camera, settings and touch controls", () => {
  assert.match(game, /function setHudVisible\(visible\)/);
  assert.match(game, /document\.body\.classList\.toggle\("hud-hidden",!hudVisible\)/);
  assert.match(game, /\$\("hudToggleButton"\)\.onclick=\(\)=>setHudVisible\(!hudVisible\)/);
  assert.match(game, /if\(k==="KeyH"\)\{setHudVisible\(!hudVisible\);return\}/);
  assert.match(game, /"KeyH"/);
  assert.match(html, /id="hudToggleButton"/);
  assert.match(html, /id="hudToggleUse" href="#i-eye-off"/);
  assert.match(css, /body\.hud-hidden #brand,body\.hud-hidden #scoreboard,body\.hud-hidden #status,body\.hud-hidden #miniFrame,body\.hud-hidden #combatInfo,body\.hud-hidden #feed,body\.hud-hidden #notice/);
  assert.doesNotMatch(css, /body\.hud-hidden #utilities|body\.hud-hidden #mobileControls|body\.hud-hidden #cameras/);
});


test("landscape split-screen keeps P2 status opposite the minimap", () => {
  assert.match(css, /body\.local-duel \.playerStatus\{left:calc\(50% \+ var\(--edge\)\);right:auto\}/);
  assert.match(css, /\.playerMiniFrame\{position:absolute;right:var\(--edge\);bottom:var\(--edge\)/);
});

test("portrait split-screen anchors P2 combat HUD just below the viewport divider", () => {
  assert.ok(css.includes(".playerCombatInfo{top:calc(50% + 52px);bottom:auto;right:25%}"));
  assert.ok(!css.includes(".playerCombatInfo{bottom:calc(var(--edge) + 94px);right:25%}"));
});


test("hiding the HUD also hides the P1 respawn card and exposes toggle state to assistive technology", () => {
  assert.match(css, /body\.hud-hidden #respawn\{display:none!important\}/);
  assert.match(game, /button\.setAttribute\("aria-pressed",String\(!hudVisible\)\)/);
  assert.match(html, /id="hudToggleButton"[^>]*aria-pressed="false"/);
});


test("compact landscape duel separates shared utilities, combat info, status cards and touch controls", () => {
  assert.ok(css.includes("@media(max-height:550px) and (orientation:landscape){"));
  assert.ok(css.includes("#utilities{left:var(--edge);right:auto;top:calc(var(--edge) + 38px)}"));
  assert.ok(css.includes("body.local-duel #combatInfo,body.local-duel .playerCombatInfo{bottom:calc(var(--edge) + 65px)}"));
  assert.ok(css.includes("body.local-duel .playerStatus{width:clamp(145px,26vw,172px);padding:9px 10px;gap:7px}"));
  assert.ok(css.includes("body.local-duel.touch.playing .playerStatus{bottom:calc(var(--edge) + 125px)}"));
  assert.ok(css.includes("body.local-duel #miniFrame{display:flex;right:calc(50% + var(--edge))"));
  assert.ok(css.includes(".playerMiniFrame{position:absolute;right:var(--edge);bottom:var(--edge)"));
});


test("narrow landscape touch duel lifts combat HUD and parks both minimaps above fire controls", () => {
  assert.ok(css.includes("@media(max-height:550px) and (max-width:900px) and (orientation:landscape){"));
  assert.ok(css.includes("body.local-duel.touch.playing #status,\n  body.local-duel.touch.playing .playerStatus{bottom:calc(var(--edge) + 180px)}"));
  assert.ok(css.includes("body.local-duel.touch.playing #combatInfo{bottom:calc(var(--edge) + 120px)}\n  body.local-duel.touch.playing .playerCombatInfo{bottom:calc(var(--edge) + 120px);right:calc(25% + 10px);padding:6px 7px;gap:6px;font-size:10px;min-height:30px}"));
  assert.ok(css.includes("body.local-duel.touch.playing .playerMiniFrame{top:calc(var(--edge) + 60px);bottom:auto;width:clamp(88px,14vw,120px)}"));
  assert.ok(css.includes("body.local-duel.touch.playing #joystick{left:var(--edge);bottom:var(--edge)}"));
  assert.ok(css.includes(".playerJoystick{left:calc(50% + var(--edge));bottom:var(--edge)"));
});

test("split-screen touch controls honor the saved per-control layout in each player's half", () => {
  assert.ok(css.includes("body.local-duel.touch.playing #joystick{left:calc(var(--edge) + var(--ta-joystick-x,7px));bottom:calc(var(--edge) + var(--ta-joystick-y,6px))}"));
  assert.ok(css.includes("body.local-duel.touch.playing #fireButton{right:calc(50% + var(--edge) + var(--ta-fire-x,12px));bottom:calc(var(--edge) + var(--ta-fire-y,18px))}"));
  assert.ok(css.includes("body.local-duel.touch.playing .playerJoystick{left:calc(50% + var(--edge) + var(--ta-joystick-x,7px));bottom:calc(var(--edge) + var(--ta-joystick-y,6px))}"));
  assert.ok(css.includes("body.local-duel.touch.playing .playerFireButton{right:calc(var(--edge) + var(--ta-fire-x,12px));bottom:calc(var(--edge) + var(--ta-fire-y,18px))}"));
  assert.ok(css.includes("body.local-duel.touch.playing #joystick{left:calc(var(--edge) + var(--ta-joystick-x,7px));bottom:calc(50% + var(--edge) + var(--ta-joystick-y,6px))}"));
  assert.ok(css.includes("body.local-duel.touch.playing #fireButton{right:calc(var(--edge) + var(--ta-fire-x,12px));bottom:calc(50% + var(--edge) + var(--ta-fire-y,18px))}"));
  assert.ok(css.includes("body.local-duel.touch.playing .playerJoystick{left:calc(var(--edge) + var(--ta-joystick-x,7px));bottom:calc(var(--edge) + var(--ta-joystick-y,6px))}"));
  assert.ok(css.includes("body.local-duel.touch.playing .playerFireButton{right:calc(var(--edge) + var(--ta-fire-x,12px));bottom:calc(var(--edge) + var(--ta-fire-y,18px))}"));
});


test("hiding informational HUD preserves P2 touch controls and aim pad", () => {
  assert.ok(css.includes("body.hud-hidden .playerStatus,body.hud-hidden .playerCombatInfo,body.hud-hidden .playerNotice,body.hud-hidden .playerRespawn,body.hud-hidden .playerMiniFrame{display:none!important}"));
  assert.ok(!css.includes("body.hud-hidden .playerHudLayer{display:none!important}"));
  assert.ok(css.includes("body.local-duel.touch.playing .playerTouchControls{display:block}"));
  assert.ok(game.includes("playerTouchControls"));
  assert.ok(game.includes("playerAimPad"));
});
