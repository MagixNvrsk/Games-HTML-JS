const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const game = fs.readFileSync(path.join(root, "js/game.js"), "utf8");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const css = fs.readFileSync(path.join(root, "css/game.css"), "utf8");

test("player context factory remains independent of DOM and registration attaches a HUD", () => {
  assert.match(game, /function createPlayerContext\(tank,slot=1\)\s*\{\s*return \{/);
  assert.match(game, /function registerPlayerContext\(tank,slot=playerContexts\.length\+1\)\s*\{\s*const player=createPlayerContext\(tank,slot\);attachPlayerHUD\(player\);playerContexts\.push\(player\);return player/);
  assert.match(game, /playerContexts=\[\];const primary=registerPlayerContext\(me,1\);bindPrimaryPlayerContext\(primary\)/);
});

test("each registered player receives independent HP, speed, kills, reload and respawn elements", () => {
  assert.match(game, /function attachPlayerHUD\(player\)/);
  assert.match(game, /player\.hud\.elements=\{status:/);
  assert.match(game, /playerHudSlot"\+player\.slot/);
  for (const key of ["hp", "hpMax", "speed", "healthBar", "kills", "reload", "notice", "respawn", "respawnTime"]) {
    assert.ok(game.includes('data-hud="'+key+'"'), "missing HUD field "+key);
  }
  assert.match(game, /for\(const player of playerContexts\)\{\s*const tank=player\.tank,els=player\.hud\.elements\|\|attachPlayerHUD\(player\)/);
  assert.match(game, /els\.healthBars\.forEach/);
  assert.match(game, /els\.reloadText\.textContent=reload/);
  assert.match(game, /els\.respawn\.hidden=tank\.alive/);
});

test("secondary HUD is styled inside its own viewport and does not alter the single-player layout", () => {
  assert.match(css, /\.playerHudLayer\{position:absolute;inset:0/);
  assert.match(css, /\.playerHudSlot2/);
  assert.match(css, /body\.local-duel #status/);
  assert.match(css, /body\.local-duel #combatInfo/);
  assert.match(css, /body\.hud-hidden \.playerStatus,body\.hud-hidden \.playerCombatInfo,body\.hud-hidden \.playerNotice,body\.hud-hidden \.playerRespawn,body\.hud-hidden \.playerMiniFrame/);
  assert.doesNotMatch(css, /body\.hud-hidden \.playerHudLayer/);
  assert.match(html, /id="status"/);
  assert.match(html, /id="combatInfo"/);
});

test("P2 HUD is prepared while the second player fixture stays behind an explicit E2E query gate", () => {
  assert.match(game, /playerContexts=\[\];const primary=registerPlayerContext\(me,1\)/);
  const fixtureStart=game.indexOf('if(new URLSearchParams(location.search).has("e2eTouch"))');
  const fixtureEnd=game.indexOf("\\nif(editorPreview)",fixtureStart);
  assert.ok(fixtureStart>=0&&fixtureEnd>fixtureStart,"touch E2E fixture must be explicitly gated");
  const production=game.slice(0,fixtureStart)+game.slice(fixtureEnd);
  assert.doesNotMatch(production, /registerPlayerContext\\([^\\n]*,2\\)/);
  assert.doesNotMatch(production, /playerContexts\\.push\\(createPlayerContext\\([^\\n]*,2\\)\\)/);
  assert.match(game.slice(fixtureStart,fixtureEnd), /registerPlayerContext\\(tank,2\\)/);
});

 
test("shared kill feed identifies local player attackers and victims", () => {
  assert.match(game, /const attackerPlayer=playerContextForTank\(a\),victimPlayer=playerContextForTank\(b\)/);
  assert.match(game, /item\.dataset\.attackerSlot=String\(attackerPlayer\.slot\)/);
  assert.match(game, /item\.dataset\.victimSlot=String\(victimPlayer\.slot\)/);
  assert.match(game, /aa\.dataset\.playerSlot=String\(attackerPlayer\.slot\)/);
  assert.match(game, /bb\.dataset\.playerSlot=String\(victimPlayer\.slot\)/);
  assert.match(game, /item\.setAttribute\("aria-label"/);
  assert.match(css, /\.feedPlayerName\[data-player-slot="1"\]::before\{content:"P1"\}/);
  assert.match(css, /\.feedPlayerName\[data-player-slot="2"\]::before\{content:"P2"\}/);
});


test("each local player receives a minimap centered on their own tank", () => {
  const start = game.indexOf("function drawMap(g,big=false,player=primaryPlayerContext){");
  const end = game.indexOf("\n/* Столкновения и навигация", start);
  assert.ok(start >= 0 && end > start, "player-aware drawMap function must exist");
  const drawMap = game.slice(start, end);
  assert.match(drawMap, /tank=player\?\.tank\|\|me/);
  assert.match(drawMap, /const \[px,pz\]=at\(tank\)/);
  assert.match(drawMap, /t===tank/);
  assert.match(game, /find\("minimap"\)/);
  assert.match(game, /drawMap\(player\.hud\.elements\.minimap\.getContext\("2d"\),false,player\)/);
  assert.match(css, /body\.local-duel #miniFrame\{display:flex;right:calc\(50% \+ var\(--edge\)\)/);
  assert.match(css, /\.playerMiniFrame\{position:absolute;right:var\(--edge\);bottom:var\(--edge\)/);
});


test("P2 receives independent touch controls routed into its own input context", () => {
  assert.match(game, /function attachSecondaryTouchControls\(player,root\)/);
  assert.match(game, /if\(player\.slot===2\)attachSecondaryTouchControls\(player,root\)/);
  assert.match(game, /input\.move\.x=abs\(x\/radius\)>.08\?x\/radius:0/);
  assert.match(game, /input\.fire\.held=true;input\.fire\.queued=\.16/);
  assert.match(game, /turnPlayerLook\(player,e\.clientX-lastFire\.x,e\.clientY-lastFire\.y,1\.4\)/);
  assert.match(css, /body\.local-duel\.touch\.playing \.playerTouchControls\{display:block\}/);
  assert.match(css, /\.playerJoystick\{left:calc\(50% \+ var\(--edge\)\)/);
  assert.match(css, /\.playerFireButton\{right:var\(--edge\);bottom:var\(--edge\)/);
  assert.match(css, /\.playerAimPad\{position:absolute;left:50%/);
});


test("clearing input releases P2 touch controls and resets their visual state", () => {
  const start = game.indexOf("function clearInput(){");
  const end = game.indexOf("\nfunction playerContextForTank", start);
  assert.ok(start >= 0 && end > start);
  const clearInput = game.slice(start, end);
  assert.match(clearInput, /for\(const player of playerContexts\)player\.hud\.clearTouch\?\.\(\)/);
  assert.match(game, /player\.hud\.clearTouch=\(\)=>\{/);
  assert.match(game, /knob\.style\.transform="translate\(0,0\)";fire\.classList\.remove\("pressed"\)/);
});


test("shared match utilities and kill feed stay in P1 viewport in landscape duel", () => {
  assert.match(css, /@media\(orientation:landscape\)\{[\s\S]*?body\.local-duel #utilities\{right:calc\(50% \+ var\(--edge\)\)\}[\s\S]*?body\.local-duel #feed\{right:calc\(50% \+ var\(--edge\)\)\}/);
  assert.match(css, /#scoreboard\{position:absolute;top:calc\(var\(--edge\) - 3px\);left:50%/);
});
