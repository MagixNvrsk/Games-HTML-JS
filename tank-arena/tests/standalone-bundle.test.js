const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const html = fs.readFileSync(path.join(__dirname, "../standalone.html"), "utf8");
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);

test("standalone contains the three expected inline scripts and no external script or stylesheet", () => {
  assert.equal(scripts.length, 3);
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc=/i);
  assert.doesNotMatch(html, /<link\b[^>]*href="css\//i);
  assert.match(html, /<style>[\s\S]*:root\{/);
  assert.match(html, /id="tankClass"/);
});

test("all standalone inline scripts are syntactically valid JavaScript", () => {
  scripts.forEach((script, index) => {
    assert.doesNotThrow(() => new vm.Script(script, { filename: "standalone-script-" + index }));
  });
});

test("standalone bundle contains the same tank class mechanics as the runtime", () => {
  assert.match(html, /const TANK_CLASSES=/);
  assert.match(html, /function resolveTankImpact\(/);\n  assert.match(html, /const ARMOR_ZONES=/);\n  assert.match(html, /function hitTank\(/);
  assert.match(html, /localStorage\.setItem\("ta_tank_class",choice\)/);
  assert.match(html, /function raycastShot\(/);
});
