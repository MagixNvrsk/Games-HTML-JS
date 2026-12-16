const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const themeSource = fs.readFileSync(path.join(__dirname, "../js/themes.js"), "utf8");
const sandbox = { window: {} };
vm.runInNewContext(themeSource, sandbox);
const themes = sandbox.window.TANK_ARENA_THEMES;
const game = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");

test("all seven arena biomes have a complete visual profile", () => {
  assert.equal(themes.length, 7);
  assert.deepEqual(Array.from(themes, theme => theme.name), ["Поля", "Зимний лес", "Пустыня", "Каньон", "Лес", "Город", "Промзона"]);
  for (const theme of themes) {
    for (const key of ["g", "hills", "hillFar", "leaves", "trunks", "rocks", "tufts", "mapBg", "mapSpots", "mapTree", "dust", "tries", "treeRate", "treeH", "rockR", "extraCrates"]) {
      assert.ok(theme[key] !== undefined, theme.name + " missing " + key);
    }
    assert.ok(theme.treeRate >= 0 && theme.treeRate <= 1, theme.name + " treeRate out of range");
    assert.ok(theme.tries > 0, theme.name + " must generate environmental detail");
  }
});

test("procedural map profiles are bound to their matching biome themes", () => {
  const start = game.indexOf("const BIOME_THEME_INDEX=");
  const end = game.indexOf("let themeIndex=0", start);
  assert.ok(start >= 0 && end > start, "biome mapping exists in production runtime");
  const helper = game.slice(start, end);
  const themeIndexForMapType = new Function(helper + "; return themeIndexForMapType;")();
  const expected = { village: 0, mixed: 3, forest: 4, city: 5, industrial: 6, desert: 2, snow: 1 };
  for (const [type, index] of Object.entries(expected)) assert.equal(themeIndexForMapType(type), index, type);
  assert.equal(themeIndexForMapType("unknown"), 0);
  assert.match(game, /choose\(\["village","village","mixed","forest","city","industrial","desert","snow"\]\)/);
});
