/* Test de agenda-affaires.js : node agenda-affaires.test.js */
var assert = require('assert');
var repartir = require('./agenda-affaires.js').repartir;

function a(num, date){ return { num: num, date_audience: date }; }
function nums(l){ return l.map(function(x){ return x.num; }); }

/* Mercredi 23 décembre 2026 : la semaine va jusqu'au dimanche 27. */
var g = repartir([a('5', '2027-01-11'), a('1', '2026-12-23'), a('2', '2026-12-27'), a('3', '2026-12-28'),
  a('4', null), a('6', '2026-12-22'), a('7', '2026-11-02')], '2026-12-23');
assert.deepStrictEqual(nums(g.semaine), ['1', '2']);
assert.deepStrictEqual(nums(g.suite), ['3', '5']);
assert.deepStrictEqual(nums(g.sansDate), ['4']);
assert.deepStrictEqual(nums(g.passees), ['6', '7']);

/* Un dimanche, la semaine ne contient que le jour même. */
var d = repartir([a('1', '2026-12-27'), a('2', '2026-12-28')], '2026-12-27');
assert.deepStrictEqual(nums(d.semaine), ['1']);
assert.deepStrictEqual(nums(d.suite), ['2']);

console.log('ok');
