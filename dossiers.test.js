/* Test de dossiers.js : node dossiers.test.js */
var assert = require('assert');
var D = require('./dossiers.js');

assert.deepStrictEqual(D.analyser('54533C'), { chiffres: '54533', lettre: 'C' });
assert.deepStrictEqual(D.analyser('n° 54533'), { chiffres: '54533', lettre: '' });
assert.deepStrictEqual(D.analyser('2025'), { chiffres: '2025', lettre: '' }, 'quatre chiffres acceptés côté affaire');
assert.strictEqual(D.analyser('abc'), null);

var decisions = [
  { id: 'd1', ref: 'Jugement n° 54533C du 3 mars', jur: 'Trib. arr.', date: '2026-03-03', excerpt: 'Un salarié…' },
  { id: 'd2', ref: 'Arrêt 99999', jur: 'Cour', date: '2026-01-01', excerpt: 'Autre affaire, année 2025' },
  { id: 'd3', ref: 'Ordonnance', excerpt: 'Rôle n° 54533C, audience du…', date: '2026-04-01', fulltext: '' },
  { id: 'd4', ref: 'Demo 54533C', _demo: true }
];
var affaires = [
  { num: '54533C', juridiction: 'Trib. 1re ch.', defendeur: 'Société X', date_audience: '2026-02-10' },
  { num: '77777', juridiction: 'Cour adm.' },
  { num: '2025', juridiction: 'faux' }
];
var data = { decisions: decisions, affaires: affaires };

/* 1. Affaire trouvée par un nom du rôle : la décision anonymisée suit par le numéro. */
var r = D.construire(data, [], [affaires[0]]);
assert.strictEqual(r.length, 1);
assert.deepStrictEqual(r[0].decisions.map(function(d){ return d.id; }), ['d3', 'd1'], 'décisions triées par date, démo exclue');

/* 2. Décision trouvée par un mot : la convocation correspondante apparaît. */
r = D.construire(data, [decisions[0]], []);
assert.strictEqual(r.length, 1);
assert.strictEqual(r[0].affaire.defendeur, 'Société X');

/* 3. Pas de faux lien sur une année ou un autre numéro. */
r = D.construire(data, [decisions[1]], []);
assert.strictEqual(r.length, 0, 'aucune affaire 99999');
r = D.construire(data, [], [affaires[1]]);
assert.strictEqual(r.length, 1);
assert.strictEqual(r[0].decisions.length, 0, 'affaire sans décision : liste vide');

/* 4. Un numéro sans lettre côté affaire accepte la lettre côté décision. */
r = D.construire({ decisions: decisions, affaires: [{ num: '54533' }] }, [], [{ num: '54533' }]);
assert.strictEqual(r[0].decisions.length, 2);

/* 5. L'index donne les mêmes décisions que porte(), la plus récente d'abord. */
var chercher = D.indexer(decisions);
['54533C', '54533', '77777', '99999', '54533B', 'abc'].forEach(function(num){
  var n = D.analyser(num);
  var attendu = decisions.filter(function(d){ return n && !d._demo && D.porte(d, n); })
    .sort(function(a, b){ return b.date.localeCompare(a.date); });
  assert.deepStrictEqual(chercher(num), attendu, num);
});

console.log('dossiers.test.js : OK');
