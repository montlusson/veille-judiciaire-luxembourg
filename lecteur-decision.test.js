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

/* Lettres espacées au fil d'une phrase : recollées si ce sont des formules connues. */
const espace = parse(`Par ces motifs:
le tribunal d o n n e a c t e à PERSONNE1.) de son accord, c o n d a m n e PERSONNE1.), se déclare c o m p é t e n t,
déclare la demande r e c e v a b l e, la d i t fondée et laisse les points a b c d inchangés.`);
const rendu = JSON.stringify(espace);
assert(rendu.includes('donne acte à') && rendu.includes('condamne') && rendu.includes('compétent') && rendu.includes('recevable') && rendu.includes('la dit fondée'));
assert(rendu.includes('a b c d'), 'une suite inconnue reste telle quelle');
console.log('OK espaces');

/* Puces illisibles et mots composés coupés. */
const abime = JSON.stringify(parse(`Par ces motifs:
le tribunal condamne lui-
même la société, ci- après désignée, pour les frais de soins- und Heilkosten et les points suivants :
\uF0B7 loyer de mars ;
\uF0D8 arriérés de charges.`));
assert(abime.includes('lui-même') && abime.includes('ci-après') && abime.includes('soins- und'), 'mots composés');
assert(!/[\uE000-\uF8FF]/.test(abime) && abime.includes('loyer de mars'), 'puces');
console.log('OK symboles');

/* Un intertitre piégé ne doit pas sortir de l'attribut title du plan. */
const long = (c) => 'Le tribunal relève ' + c.repeat(300) + ' et statue sur ce point.';
const piege = html(['Par ces motifs', long('a'), 'A. Premier titre', long('b'), 'B. Titre " onmouseover="alert(1)', long('c'),
  'C. Troisième titre', long('d'), 'D. Quatrième titre', long('e')].join('\n\n')) || '';
assert(piege.includes('jr-plan'), 'le plan doit exister');
assert(piege.includes('onmouseover'), 'le cas doit être couvert');
assert(!/<[^>]*\son\w+="/.test(piege), 'aucun attribut d’événement');
console.log('OK attributs');

/* Décision administrative (fictive) : les grandes parties deviennent des raccourcis. */
const p = (d) => d + ' ' + 'texte '.repeat(60) + 'fin.';
const adm = html(['COUR ADMINISTRATIVE', 'ECLI:LU:CADM:2026:59999', p('Vu l’acte d’appel inscrit sous le numéro 59999C ;'),
  p('Sur le rapport du magistrat rapporteur, l’affaire a été prise en délibéré.'), p('Le 1er mai 2024, Monsieur (A) introduisit une demande.'),
  p('Par requête déposée au greffe du tribunal administratif le 2 juin 2024, il introduisit un recours.'),
  p('Par requête déposée au greffe de la Cour administrative le 3 juillet 2026, il a relevé appel.'),
  p('A l’appui de son appel, l’appelant expose les faits.'), p('Le délégué du gouvernement conclut au rejet de l’appel.'),
  p('La Cour constate que l’appel n’est pas fondé.'), 'Par ces motifs', p('la Cour administrative reçoit l’appel.')].join('\n\n'));
for (const nom of ['Procédure', 'Faits', '1re instance', 'L’appel', 'Les moyens', 'L’État', 'Appréciation', 'Par ces motifs']) {
  assert(adm.includes('>' + nom + '<'), 'raccourci manquant : ' + nom);
}
console.log('OK administratif');
