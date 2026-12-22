/* Lecture d'un PDF de décision administrative déposé à la main. Texte entièrement fictif. */
const assert = require('assert');
const { bloc } = require('./admin-pdf.js');
const { parse, rangeDir } = require('./admin-parse.js');

const texte = `Tribunal administratif N° 49999 du rôle
du Grand-Duché de Luxembourg ECLI:LU:TADM:2026:49999
4e chambre Inscrit le 3 janvier 2025
Audience publique du 8 décembre 2026
Recours formé par la société EXEMPLE, contre une décision du ministre fictif en matière d'urbanisme
-----------------------------
JUGEMENT
Vu la requête inscrite sous le numéro 49999 du rôle ; récit qui ne doit pas entrer dans le résumé.`;
const b = bloc(texte, '49999.pdf', rangeDir);
assert(b.date);
const { entries } = parse(b.texte);
assert.strictEqual(entries.length, 1);
const e = entries[0];
assert.strictEqual(e.role, '49999'); assert.strictEqual(e.date, '2026-12-08'); assert.strictEqual(e.juridiction, 'Tribunal administratif');
assert.strictEqual(e.url, 'https://ja.public.lu/45001-50000/49999.pdf'); assert.strictEqual(e.ecli, 'ECLI:LU:TADM:2026:49999');
assert(e.resume.startsWith('Recours formé par la société EXEMPLE') && !e.resume.includes('récit'), e.resume);

assert.strictEqual(parse(bloc('texte sans date', '55948C.pdf', rangeDir).texte).entries[0].url, 'https://ja.public.lu/55001-60000/55948C.pdf');
assert.strictEqual(bloc('rien', 'lettre.pdf', rangeDir), null);
/* Présentation réelle d'un arrêt d'appel (contenu fictif). */
const appel = `GRAND-DUCHE DE LUXEMBOURG
COUR ADMINISTRATIVE
Numéro du rôle : 59999C
ECLI:LU:CADM:2026:59999
Inscrit le 2 octobre 2026
Audience publique du 10 décembre 2026
Appel formé par
Monsieur (A), …,
contre un jugement du tribunal administratif
du 1er septembre 2026 (n° 41111 du rôle)
en matière de protection internationale
Vu l’acte d’appel, inscrit sous le numéro 59999C du rôle ; récit.`;
const [c] = parse(bloc(appel, 'sans-numero.pdf', rangeDir).texte).entries;
assert.strictEqual(parse(bloc(appel, 'sans-numero.pdf', rangeDir).texte).entries.length, 1);
assert.strictEqual(c.role, '59999C', 'pas le numéro du jugement attaqué');
assert.strictEqual(c.juridiction, 'Cour administrative');
assert.strictEqual(c.date, '2026-12-10'); assert.strictEqual(c.contentieux, 'Protection internationale'); assert.strictEqual(c.instance, 'Cour');
assert(c.resume.startsWith('Appel formé par Monsieur (A)') && c.resume.includes('n° 41111') && !c.resume.includes('récit'), c.resume);
console.log('admin-pdf.test.js : OK');
