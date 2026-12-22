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
  assert.match(css, /\.playerCombatInfo\\{top:calc\\(50% \\+ 52px\\);bottom:auto;right:25%\\}/);
  assert.doesNotMatch(css, /\.playerCombatInfo\\{bottom:calc\\(var\\(--edge\\) \\+ 94px\\);right:25%\\}/);
});


test("hiding the HUD also hides the P1 respawn card and exposes toggle state to assistive technology", () => {
  assert.match(css, /body\.hud-hidden #respawn\{display:none!important\}/);
  assert.match(game, /button\.setAttribute\("aria-pressed",String\(!hudVisible\)\)/);
  assert.match(html, /id="hudToggleButton"[^>]*aria-pressed="false"/);
});
