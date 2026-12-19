// Laadt de chemische motor (chem.js, layout.js, namer.js, rules.js) in Node, zonder browser.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
function load(files) {
  const ctx = { console, Math, JSON, Set, Map, Array, Object, String, Number, RegExp, Error };
  ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  return ctx;
}
const ctx = load(['chem.js', 'layout.js', 'namer.js', 'rules.js', 'game.js', 'mol3d.js', 'lab.js']);
module.exports = { Chem: ctx.Chem, RULES: ctx.RULES, ctx, ROOT, json: f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8')) };
