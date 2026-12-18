const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");

test("match results render a separate statistics card for every registered local player", () => {
  assert.match(game, /function playerResultStatsHTML\(\)/);
  assert.match(game, /const players=playerContexts\.length\?playerContexts:/);
  assert.match(game, /resultPlayerStats/);
  assert.match(game, /resultPlayerCard/);
  assert.match(game, /P\$\{slot\}/);
  assert.match(game, /Уничтожено[\s\S]*Урон[\s\S]*Потери/);
  assert.match(game, /function endMatch\(\)/);
  assert.match(game, /\$\("panel"\)\.className="resultPanel"/);
});

test("result panel and player statistics remain scrollable on short screens", () => {
  assert.match(css, /#panel\{[^}]*max-height:calc\(100dvh - 28px\)[^}]*overflow:auto/);
  assert.match(css, /#panel\.resultPanel\{width:min\(560px,100%\)/);
  assert.match(css, /\.resultPlayerStats\{[^}]*max-height:min\(42vh,340px\)[^}]*overflow-y:auto/);
  assert.match(css, /overscroll-behavior:contain/);
});

test("result statistics can use two columns when the result panel has enough width", () => {
  assert.match(css, /\.resultPlayerStats\{display:grid;grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,220px\),1fr\)\)/);
});
