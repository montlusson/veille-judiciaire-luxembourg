/* Découpage de l’en-tête et des parties. Textes entièrement fictifs. */
const assert = require('assert');
const { parse, html } = require('./lecteur-decision.js');

const travail = parse(`Rép.No 1/26
TRIBUNAL DU TRAVAIL
AUDIENCE PUBLIQUE DU 2 MARS 2026
Le Tribunal du travail de et à Luxembourg
DANS LA COMPOSITION:
Jeanne EXEMPLE, juge de paix
Paul MODELE, assesseur
a rendu le jugement qui suit dans la cause
ENTRE:
PERSONNE1.), demeurant à L-ADRESSE1.),
partie demanderesse, comparant par Maître Anne FICTIVE, avocat à la Cour,
demeurant à Luxembourg,
ET:
la société anonyme SOCIETE1.) SA, établie et ayant son siège social à L-ADRESSE2.),
partie défenderesse,
défaillante.
PROCEDURE:
L’affaire fut introduite par requête.`);
assert.deepStrictEqual(travail.parties.map((p) => p.role), ['Partie demanderesse', 'Partie défenderesse']);
assert(travail.parties[0].text.join(' ').startsWith('PERSONNE1.)'), 'l’en-tête ne doit pas être dans la partie');
assert(travail.parties[1].text.join(' ').startsWith('la société anonyme'), 'chaque partie garde son nom');
assert(travail.parties[1].extra.join(' ').includes('défaillante'));
assert.strictEqual(travail.intro.length, 0, 'rien d’orphelin sous les parties');
assert(travail.entete.join(' ').includes('TRIBUNAL DU TRAVAIL'));

/* Sans « Entre : », la composition s’arrête au récit, qui reste visible. */
const faillite = html(`Jugement commercial N° 1/26
Composition :
Jeanne EXEMPLE, juge,
Paul MODELE, greffier.
--------------------------------------------
Le Tribunal :
En date du 2 mars 2026, Monsieur PERSONNE1.) a fait l’aveu de la cessation des paiements et de l’ébranlement du crédit.
Par ces motifs:
déclare la société en état de faillite ;`, {});
assert(faillite.includes('cessation des paiements'), 'aucune phrase ne doit disparaître');
console.log('OK');
