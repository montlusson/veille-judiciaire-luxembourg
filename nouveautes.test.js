/* node nouveautes.test.js */
var assert = require('assert');
var N = require('./nouveautes.js');
var now = Date.UTC(2026, 11, 22);

assert.strictEqual(N.estRecente({ date: '2026-12-20' }, now), true);
assert.strictEqual(N.estRecente({ date: '2026-09-30' }, now), true, 'septembre publié en décembre : encore nouveau');
assert.strictEqual(N.estRecente({ date: '2024-05-14' }, now), false, 'archive 2024 : jamais nouvelle');
assert.strictEqual(N.estRecente({ date: '2026-09-01' }, now), false, 'plus de 90 jours');
assert.strictEqual(N.estRecente({ date: '' }, now), false, 'sans date : pas prouvé récent');
assert.strictEqual(N.estRecente({ date: 'hier' }, now), false);
assert.strictEqual(N.estRecente({}, now), false);
assert.strictEqual(N.estRecente({ date: '2027-01-05' }, now), true, 'date future tolérée');
assert.strictEqual(N.dateSure('2026-26-08'), '2026-08-26', 'jour et mois inversés');
assert.strictEqual(N.dateSure('2026-12-08'), '2026-12-08', 'date valide intacte');
assert.strictEqual(N.dateSure(''), '');
var liste = [{ date: '2026-12-17' }, { date: '2026-26-08' }];
N.corrigerDates(liste);
assert.strictEqual(liste.map(function(d){ return d.date; }).sort().reverse()[0], '2026-12-17', 'le 17 décembre passe devant');
console.log('nouveautes.test.js : OK');
