const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");

test("P1 and P2 accept independent simultaneous joystick, fire and aim pointers", () => {
  const secondaryStart = game.indexOf("function attachSecondaryTouchControls(player,root){");
  const secondaryEnd = game.indexOf("\nfunction actor(", secondaryStart);
  assert.ok(secondaryStart >= 0 && secondaryEnd > secondaryStart);
  const secondary = game.slice(secondaryStart, secondaryEnd);

  assert.match(game, /let pointer=\{[\s\S]*?drags=new Map\(\),stickID=null,fireID=null/);
  assert.match(secondary, /let stickId=null,fireId=null,aimId=null/);
  assert.match(game, /if\(state!==\"run\"\|\|stickID!==null\)return/);
  assert.match(game, /if\(state!==\"run\"\|\|fireID!==null\)return/);
  assert.match(secondary, /e\.pointerType===\"mouse\"\|\|stickId!==null/);
  assert.match(secondary, /e\.pointerType===\"mouse\"\|\|fireId!==null/);
  assert.match(secondary, /e\.pointerType===\"mouse\"\|\|aimId!==null/);

  for (const [element, id] of [["stick", "stickId"], ["fire", "fireId"], ["aim", "aimId"]]) {
    assert.ok(secondary.includes(element + ".setPointerCapture(" + id + ")"));
  }
  assert.match(secondary, /turnPlayerLook\(player,[\s\S]*?1\.68\)/);
  assert.match(secondary, /turnPlayerLook\(player,e\.clientX-lastFire\.x,e\.clientY-lastFire\.y,1\.4\)/);
  assert.match(game, /turnLook\(e\.clientX-fireLast\.x,e\.clientY-fireLast\.y,1\.4\)/);
});

test("lost pointer capture releases only the matching player's held touch control", () => {
  const start = game.indexOf("function attachSecondaryTouchControls(player,root){");
  const end = game.indexOf("\nfunction actor(", start);
  const secondary = game.slice(start, end);
  assert.match(secondary, /stick\.addEventListener\(\"lostpointercapture\",clearStick\)/);
  assert.match(secondary, /fire\.addEventListener\(\"lostpointercapture\",clearFire\)/);
  assert.match(secondary, /aim\.addEventListener\(\"lostpointercapture\",clearAim\)/);
  assert.match(game, /window\.addEventListener\(\"lostpointercapture\",pointUp\)/);
  assert.match(game, /\$\(\"joystick\"\)\.addEventListener\(\"lostpointercapture\"/);
  assert.match(game, /\$\(\"fireButton\"\)\.addEventListener\(\"lostpointercapture\"/);
  assert.match(game, /\$\(\"aimPad\"\)\.addEventListener\(\"lostpointercapture\",endAimTouch\)/);
  assert.match(secondary, /if\(e\.pointerId!==stickId\)return/);
  assert.match(secondary, /if\(e\.pointerId!==fireId\)return/);
  assert.match(secondary, /if\(e\.pointerId===aimId\)aimId=null/);
});

test("orientation change clears both players' held touch, fire and aim state", () => {
  const start = game.indexOf("function releaseTouchInputs(){");
  const end = game.indexOf("\nfunction pointUp(", start);
  const release = game.slice(start, end);
  assert.match(release, /const captures=\[\[\s*\$\(\"joystick\"\),stickID\s*\],[\s\S]*?\$\(\"aimPad\"\),aimTouch\?\.id\s*\]\]/);
  assert.match(release, /stickID=fireID=null;aimTouch=null/);
  assert.match(release, /joystick\.x=joystick\.y=0;fireInput\.held=false;fireInput\.queued=0;pointer\.valid=false/);
  assert.match(release, /for\(const player of playerContexts\)\{\s*player\.input\.pointer\.valid=false;\s*player\.hud\.clearTouch\?\.\(\)/);
  assert.match(secondaryClearBlock(), /input\.move\.x=input\.move\.y=0;input\.fire\.held=false;input\.fire\.queued=0;input\.pointer\.valid=false/);
  assert.match(release, /for\(const \[element,id\] of captures\)[\s\S]*?releasePointerCapture\(id\)/);
  assert.match(game, /if\(viewportLandscape!==lastViewportLandscape\)releaseTouchInputs\(\)/);
});

function secondaryClearBlock() {
  const start = game.indexOf("function attachSecondaryTouchControls(player,root){");
  const end = game.indexOf("\nfunction actor(", start);
  return game.slice(start, end);
}

test("portrait and landscape touch aim zones remain aligned with each player's viewport", () => {
  assert.match(css, /body\.local-duel\.touch\.playing #aimPad\{right:50%;width:50%\}/);
  assert.match(css, /body\.local-duel\.touch\.playing \.playerTouchControls\{display:block\}/);
  assert.match(css, /\.playerAimPad\{position:absolute;left:50%;[\s\S]*?width:50%/);
  assert.match(css, /@media\(orientation:portrait\)\{[\s\S]*?body\.local-duel\.touch\.playing #aimPad\{left:0;right:0;top:0;bottom:50%;width:100%/);
  assert.match(css, /@media\(orientation:portrait\)\{[\s\S]*?\.playerAimPad\{left:0;right:0;top:50%;bottom:0;width:100%/);
  assert.match(css, /@media\(orientation:landscape\)\{[\s\S]*?body\.local-duel\.touch\.playing \.playerJoystick\{left:calc\(50%/);
});

test("standalone bundle embeds the exact multiplayer touch-control implementation", () => {
  const html = fs.readFileSync(path.join(root, "standalone.html"), "utf8");
  const open = html.lastIndexOf("<script>");
  const start = open + 8;
  const end = html.indexOf("</script>", start);
  assert.ok(open >= 0 && end > start);
  assert.equal(html.slice(start, end), game);
});
