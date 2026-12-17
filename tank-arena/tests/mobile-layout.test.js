const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");

const start = game.indexOf("const MOBILE_LAYOUT_DEFAULTS=");
const end = game.indexOf(";\nconst MOBILE_LAYOUT=", start);
assert.ok(start >= 0 && end > start, "mobile layout settings exist");
const normalize = new Function(game.slice(start, end) + "; return normalizeMobileLayoutValue;")();

test("mobile layout values are clamped independently and invalid values fall back safely", () => {
  assert.equal(normalize("joystickSize", 10), 88);
  assert.equal(normalize("joystickSize", 999), 176);
  assert.equal(normalize("fireSize", 1), 72);
  assert.equal(normalize("fireSize", 200), 144);
  assert.equal(normalize("joystickX", -10), 0);
  assert.equal(normalize("fireY", 500), 140);
  assert.equal(normalize("fireX", "bad"), 0);
  assert.equal(normalize("unknown", 10), undefined);
});

test("mobile layout is restored from storage and applied using CSS custom properties", () => {
  assert.match(game, /localStorage\.getItem\("ta_mobile_layout"\)/);
  assert.match(game, /root\.setProperty\("--ta-joystick-size"/);
  assert.match(game, /root\.setProperty\("--ta-fire-size"/);
  assert.match(game, /localStorage\.setItem\("ta_mobile_layout",JSON\.stringify\(MOBILE_LAYOUT\)\)/);
});

test("settings expose six independent sliders and a reset action", () => {
  for (const key of ["joystickSize","joystickX","joystickY","fireSize","fireX","fireY"]) {
    assert.match(game, new RegExp('layoutControl\\("' + key + '"'));
  }
  assert.match(game, /id="layout_\$\{key\}" type="range"/);
  assert.match(game, /id="resetMobileLayout"/);
  assert.match(game, /addEventListener\("click",resetMobileLayout\)/);
});

test("touch control geometry uses configurable size and offsets while keeping aim zone clear", () => {
  assert.match(css, /width:var\(--ta-joystick-size,132px\);height:var\(--ta-joystick-size,132px\)/);
  assert.match(css, /width:var\(--ta-fire-size,100px\);height:var\(--ta-fire-size,100px\)/);
  assert.match(css, /#stickKnob\{width:41%;height:41%/);
  assert.match(css, /#fireButton \.icon\{width:52%;height:52%/);
  assert.match(css, /var\(--ta-joystick-x, 7px\)/);
  assert.match(css, /var\(--ta-fire-y, 18px\)/);
  assert.match(css, /max\(128px, var\(--ta-fire-y, 0px\) \+ var\(--ta-fire-size, 100px\) \+ 28px\)/);
  assert.match(html, /id="joystick"/);
  assert.match(html, /id="fireButton"/);
});

test("standalone embeds the exact production CSS and JavaScript runtime", () => {
  const standalone = fs.readFileSync(path.join(root, "standalone.html"), "utf8");
  const scripts = [...standalone.matchAll(/<script\\b[^>]*>[\\s\\S]*?<\\/script>/gi)];
  assert.equal(scripts.length, 3);
  const runtime = scripts[2][0].slice(scripts[2][0].indexOf(">") + 1, scripts[2][0].lastIndexOf("</script>")).trim();
  const styleStart = standalone.indexOf("<style>");
  const styleEnd = standalone.indexOf("</style>", styleStart);
  assert.equal(standalone.slice(styleStart + 7, styleEnd), css);
  assert.equal(runtime, game.trim());
});
