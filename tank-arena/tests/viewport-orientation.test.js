const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");

test("orientation and viewport changes schedule a coalesced canvas resize", () => {
  assert.match(game, /function scheduleResize\(settle=false\)/);
  assert.match(game, /if\(!resizeFrame\)resizeFrame=requestAnimationFrame\(\(\)=>\{resizeFrame=0;resize\(\)\}\)/);
  assert.match(game, /window\.addEventListener\("resize",\(\)=>scheduleResize\(\),\{passive:true\}\)/);
  assert.match(game, /window\.addEventListener\("orientationchange",\(\)=>scheduleResize\(true\),\{passive:true\}\)/);
  assert.match(game, /window\.visualViewport\?\.addEventListener\("resize",\(\)=>scheduleResize\(\),\{passive:true\}\)/);
  assert.match(game, /window\.screen\?\.orientation\?\.addEventListener\?\.\("change",\(\)=>scheduleResize\(true\)\)/);
  assert.match(game, /orientationResizeTimer=setTimeout\([\s\S]*?\},180\)/);
});

test("active split-screen recalculates player viewports from the latest width and height", () => {
  assert.match(game, /function splitScreenViewports\(width,height\)/);
  assert.match(game, /const viewports=splitScreenViewports\(W,H\)/);
  assert.match(game, /W=Math\.max\(1,window\.innerWidth\);H=Math\.max\(1,window\.innerHeight\)/);
  assert.match(game, /view\.width=Math\.max\(1,Math\.round\(W\*screenScale\)\);view\.height=Math\.max\(1,Math\.round\(H\*screenScale\)\)/);
  assert.match(game, /hud\.width=Math\.round\(W\*pixelRatio\);hud\.height=Math\.round\(H\*pixelRatio\)/);
});

test("portrait and landscape layouts keep both players' HUD and touch controls in their own halves", () => {
  assert.match(css, /@media\(orientation:portrait\)\{[\s\S]*?body\.local-duel #status\{top:var\(--edge\);bottom:auto/);
  assert.match(css, /body\.local-duel\.touch\.playing #joystick\{left:var\(--edge\);bottom:calc\(50% \+ var\(--edge\)\)\}/);
  assert.match(css, /\.playerJoystick\{left:var\(--edge\);bottom:var\(--edge\)\}/);
  assert.match(css, /@media\(orientation:landscape\)\{[\s\S]*?body\.local-duel \.playerStatus\{left:calc\(50% \+ var\(--edge\)\);right:auto\}/);
  assert.match(css, /body\.local-duel\.touch\.playing \.playerJoystick\{left:calc\(50% \+ var\(--edge\) \+ var\(--ta-joystick-x,7px\)\)/);
});
