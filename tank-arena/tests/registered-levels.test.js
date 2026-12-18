const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const read = file => fs.readFileSync(path.join(root, file), "utf8");

test("runtime loads the level registry and each registered script before game.js", () => {
  const bootstrap = read("js/bootstrap.js");
  assert.match(bootstrap, /await loadScript\("levels\/registry\.js"\)/);
  assert.match(bootstrap, /for\(const entry of entries\)[\s\S]*?await loadScript\(entry\.src\)/);
  assert.match(bootstrap, /await loadScript\("js\/custom-model\.js"\)[\s\S]*?js\/game\.js/);
  assert.match(bootstrap, /editorPreview/);
});

test("registered levels are validated and selected before makeWorld", () => {
  const game = read("js/game.js");
  const selection = game.indexOf('const registeredLevel=window.TANK_ARENA_LEVELS');
  const build = game.indexOf("makeWorld();makeModels();makeMapBase();buildNav();resize();resetMatch();");
  assert.ok(selection >= 0 && build > selection, "registered level must be chosen before world construction");
  assert.match(game, /function rebuildRegisteredLevel\(id\)/);
  assert.match(game, /levelSelect\.onchange/);
  assert.match(game, /localStorage\.setItem\("ta_selected_level",id\)/);
  assert.match(game, /localStorage\.removeItem\("ta_selected_level"\)/);
});

test("level selector exists in the main menu and registry contains only safe local paths", () => {
  const html = read("index.html");
  const registry = read("levels/registry.js");
  assert.match(html, /id="levelPick"/);
  assert.match(html, /value="random"/);
  assert.match(registry, /window\.TANK_ARENA_LEVEL_FILES\s*=\s*\[/);
  assert.doesNotMatch(registry, /https?:\/\//);
  assert.match(registry, /levels\/[a-zA-Z0-9_-]+\.js/);
});

test("editor export prepares a safe level filename, registry entry and install instructions", () => {
  const editor = read("editor.html");
  assert.ok(editor.includes("if(!/^[a-zA-Z0-9_-]{1,48}$/.test(id)||id==='random')"));
  assert.match(editor, /id==='random'/);
  assert.match(editor, /downloadText\(id\+'\.js',js,'text\/javascript'\)/);
  assert.match(editor, /downloadText\(id\+'\.registry-entry\.txt',registryEntry/);
  assert.match(editor, /downloadText\(id\+'\.INSTALL\.txt',instructions/);
  assert.ok(editor.includes("js/model-binary.js?v=tam1-v1"));
  assert.ok(editor.includes("js/model-export.js?v=tam1-export-v1"));
  assert.ok(editor.includes("window.TANK_ARENA_MODEL_EXPORT.prepare(id,modelLibrary"));
  const modelExport = read("js/model-export.js");
  assert.ok(modelExport.includes("codec.encode(model)"));
  assert.ok(modelExport.includes("modelAssetId:assetId"));
  assert.ok(editor.includes("downloadBinary(file.filename,file.buffer)"));
  assert.ok(editor.includes("const fileCount=3+binaryFiles.length"));
  assert.match(editor, /levels\/'\+id\+'\.js/);
  assert.match(editor, /TANK_ARENA_LEVEL_FILES/);
  assert.match(editor, /редактор не может сам записать файлы в GitHub/);
  assert.match(editor, /setTimeout\(\(\)=>URL\.revokeObjectURL\(url\),1500\)/);
  const vm = require("node:vm");
  const inlineScripts = [...editor.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(match => match[1]);
  assert.ok(inlineScripts.length > 0);
  assert.doesNotThrow(() => new vm.Script(inlineScripts.at(-1), { filename: "editor-inline.js" }));
});
