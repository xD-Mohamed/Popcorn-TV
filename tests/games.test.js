'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');

test('Popcorn ships no games, game navigation or game frames', () => {
  for (const entry of ['public/classicube', 'public/omnirift']) assert.equal(fs.existsSync(path.join(root, entry)), false, entry);
  for (const file of ['public/main.js', 'public/index.html', 'public/styles.css']) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    assert.doesNotMatch(text, /gamehub|omnirift|classicube|gameframe|viewgames|ea_c_games/i, file);
  }
});
