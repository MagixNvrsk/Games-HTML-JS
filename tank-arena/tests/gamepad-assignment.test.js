const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const runtime = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const extract = (name, next) => {
  const start = runtime.indexOf("function " + name + "(");
  const end = runtime.indexOf("\\nfunction " + next + "(", start);
  assert.ok(start >= 0 && end > start, name + " must be present");
  return runtime.slice(start, end);
};

test("primary gamepad does not claim the controller assigned to player two", () => {
  const poll = extract("pollPad", "pollSecondaryPad");
  assert.match(poll, /hasSecondary/);
  assert.match(poll, /item\\.index!==pad2Idx/);
});

test("secondary gamepad keeps its assigned index while connected", () => {
  const poll = extract("pollSecondaryPad", "setTouch");
  assert.match(poll, /pad2Idx>=0/);
  assert.match(poll, /candidate\\.index===pad2Idx/);
  assert.match(poll, /candidate\\.index!==padIdx/);
});

test("disconnect clears only the disconnected player gamepad input", () => {
  const primary = extract("pollPad", "pollSecondaryPad");
  const secondary = extract("pollSecondaryPad", "setTouch");
  assert.match(primary, /fireInput\\.gamepad=false/);
  assert.match(secondary, /input\\.fire\\.gamepad=false/);
  assert.match(secondary, /input\\.gamepadMove\\.x=input\\.gamepadMove\\.y/);
});
