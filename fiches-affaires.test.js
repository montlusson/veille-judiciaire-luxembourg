/* Test de fiches-affaires.js : node fiches-affaires.test.js */
var assert = require('assert');
var f = require('./fiches-affaires.js');
assert.deepStrictEqual(f.noms('DUPONT Jean, Me MARTIN Anne'), ['DUPONT Jean', 'MARTIN Anne']);
assert.deepStrictEqual(f.noms('Étude X (Me MARTIN Anne)'), ['MARTIN Anne']);
assert.deepStrictEqual(f.noms('Monsieur DUPONT Jean et consorts'), ['DUPONT Jean']);
assert.deepStrictEqual(f.noms(''), []);
assert.strictEqual(f.genre('DUPONT Jean'), 'personne');
assert.strictEqual(f.genre('la société EXEMPLE SARL'), 'societe');
assert.strictEqual(f.genre('Commune de Exemple'), 'societe');
assert.strictEqual(f.genre('Exemple S.A.'), 'societe');
assert.strictEqual(f.genre('Jean Dupont'), 'autre');
assert.strictEqual(f.genre('DUPONT'), 'autre');
assert.strictEqual(f.reglementee({ cat: 'Justice', headline: 'Avocat à la Cour' }), true);
assert.strictEqual(f.reglementee({ cat: 'Médecins', headline: '' }), true);
assert.strictEqual(f.reglementee({ cat: 'Politique', headline: 'Députée' }), false);
console.log('ok');
