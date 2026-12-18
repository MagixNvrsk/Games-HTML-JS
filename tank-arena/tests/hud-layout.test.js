const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

test("shared scoreboard remains a single match-level HUD element", () => {
  assert.match(html, /id="scoreboard"/);
  assert.match(html, /id="blueScore"/);
  assert.match(html, /id="redScore"/);
  assert.match(html, /id="time"/);
  assert.doesNotMatch(html, /playerScoreboard/);
});

test("landscape local duel keeps utility controls and event feed inside P1 viewport", () => {
  assert.match(css, /@media\(orientation:landscape\)\{[\s\S]*?body\.local-duel #utilities\{right:calc\(50% \+ var\(--edge\)\)\}[\s\S]*?body\.local-duel #feed\{right:calc\(50% \+ var\(--edge\)\)\}/);
});

test("portrait local duel anchors P1 and P2 status panels to their own halves", () => {
  assert.match(css, /@media\(orientation:portrait\)\{[\s\S]*?body\.local-duel #status\{top:var\(--edge\);bottom:auto;left:var\(--edge\)\}/);
  assert.match(css, /\.playerStatus\{bottom:calc\(var\(--edge\) \+ 145px\);right:var\(--edge\)\}/);
});

test("portrait local duel separates minimaps, combat information and touch controls", () => {
  assert.match(css, /body\.local-duel #miniFrame\{top:calc\(50% - 166px\);bottom:auto;right:var\(--edge\)\}/);
  assert.match(css, /\.playerMiniFrame\{right:var\(--edge\);bottom:var\(--edge\)\}/);
  assert.match(css, /body\.local-duel\.touch\.playing #aimPad\{left:0;right:0;top:0;bottom:50%;width:100%/);
  assert.match(css, /\.playerAimPad\{left:0;right:0;top:50%;bottom:0;width:100%/);
});

test("result panel retains independent scrolling for player cards on short displays", () => {
  assert.match(css, /\.resultPlayerStats\{[^}]*max-height:min\(42vh,340px\)[^}]*overflow-y:auto/);
  assert.match(css, /#panel\{[^}]*max-height:calc\(100dvh - 28px\)[^}]*overflow:auto/);
});
