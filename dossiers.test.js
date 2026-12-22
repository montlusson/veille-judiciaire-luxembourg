/* Test de dossiers.js : node dossiers.test.js */
var assert = require('assert');
var D = require('./dossiers.js');

assert.deepStrictEqual(D.analyser('54533C'), { chiffres: '54533', lettre: 'C' });
assert.deepStrictEqual(D.analyser('n° 54533'), { chiffres: '54533', lettre: '' });
assert.deepStrictEqual(D.analyser('2025'), { chiffres: '2025', lettre: '' }, 'quatre chiffres acceptés côté affaire');
assert.strictEqual(D.analyser('abc'), null);

function admin(id, num, date){ return { id: id, ref: 'Cour administrative — N° ' + num, date: date, _admin: true }; }
var decisions = [
  admin('d1', '54533C', '2026-03-03'),
  admin('d3', '54533C', '2026-04-01'),
  admin('d5', '54533', '2026-05-01'),
  { id: 'j1', ref: 'Jugement n° 54533C', excerpt: 'cite 54533C', date: '2026-06-01' },
  { id: 'd4', ref: 'Cour administrative — N° 54533C', _admin: true, _demo: true }
];
var affaires = [
  { num: '54533C', juridiction: 'Cour adm.', defendeur: 'Société X', date_audience: '2026-02-10' },
  { num: '77777', juridiction: 'Trib. 1re ch.' }
];
var data = { decisions: decisions, affaires: affaires };
function ids(l){ return l.map(function(d){ return d.id; }); }

/* 1. Seules les décisions administratives du même dossier : ni le jugement judiciaire, ni le Tribunal (sans C). */
var r = D.construire(data, [], [affaires[0]]);
assert.deepStrictEqual(ids(r[0].decisions), ['d3', 'd1']);

/* 2. Une décision administrative trouvée fait apparaître sa convocation ; pas un jugement judiciaire. */
assert.strictEqual(D.construire(data, [decisions[0]], []).length, 1);
assert.strictEqual(D.construire(data, [decisions[3]], []).length, 0);

/* 3. Affaire sans décision. */
assert.strictEqual(D.construire(data, [], [affaires[1]])[0].decisions.length, 0);

/* 4. L'index suit les mêmes règles. */
var chercher = D.indexer(decisions);
assert.deepStrictEqual(ids(chercher('54533C')), ['d3', 'd1']);
assert.deepStrictEqual(ids(chercher('54533')), ['d5']);
assert.deepStrictEqual(ids(chercher('abc')), []);

console.log('dossiers.test.js : OK');
