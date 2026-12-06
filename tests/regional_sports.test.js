'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { applyFilters } = require('../public/matchora');

test('regional feed accepts Egyptian and Arab competitions without confusing similarly named leagues', () => {
  const event = (id, league, home = '', away = '') => ({ id, sport: 'Soccer', league, home, away });
  const matches = [event('eg', 'Premier League · Egypt'), event('ar', 'الدوري المصري'),
    event('sa', 'Division 1 · Saudi Arabia'), event('ae', 'Division 1 · United Arab Emirates'),
    event('caf', 'CAF Champions League · World', 'Al Ahly', 'Young Africans'), event('caf2', 'CAF Champions League · World', 'Iwacu', 'Simba'),
    event('en', 'Premier League · England'), event('wrong', 'Saudi Arabia Cup · England')];
  assert.deepEqual(applyFilters(matches, { regional: true }).map(m => m.id), ['eg', 'ar', 'sa', 'ae', 'caf']);
});
