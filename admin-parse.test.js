/* Lecture du collage des décisions administratives. */
const assert = require('assert');
const { parse } = require('./admin-parse.js');

const liste = `55948C.pdf
(PDF, nouvelle fenêtre)

Date de la décision :
17/12/2026

Juridiction
Cour

49971.pdf
(PDF, nouvelle fenêtre)

Date de la décision :
11/12/2026

Juridiction
4`;
const [a, b] = parse(liste).entries.sort((x, y) => y.role.localeCompare(x.role));
assert.strictEqual(a.role, '55948C'); assert.strictEqual(a.date, '2026-12-17'); assert.strictEqual(a.resume, null);
assert.strictEqual(a.url, 'https://ja.public.lu/55001-60000/55948C.pdf'); assert.strictEqual(a.juridiction, 'Cour administrative');
assert.strictEqual(b.date, '2026-12-11'); assert.strictEqual(b.chambre, '4'); assert.strictEqual(b.juridiction, 'Tribunal administratif');

const source = `<a class="decision-link" href="https://ja.public.lu/55001-60000/54968C.pdf">54968C.pdf<span class="at"> (PDF, nouvelle fenêtre)</span></a></h2><p class="decision-date"><span class="at">Date de la décision : </span><time datetime="2026-12-15">15/12/2026</time></p>`;
const [c] = parse(source).entries;
assert.strictEqual(c.date, '2026-12-15'); assert.strictEqual(c.url, 'https://ja.public.lu/55001-60000/54968C.pdf');

const ancien = parse('49856.pdf 30/10/2026').entries[0];
assert.strictEqual(ancien.date, '2026-10-30'); assert.strictEqual(ancien.url, null);
console.log('admin-parse.test.js : OK');
