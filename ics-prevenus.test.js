const assert = require('assert');
const ics = require('./ics-prevenus.js');
const t = ics.fabriquer([{ cle: 'a', date: '2027-01-11', heure: '9:00', titre: 'Audience, EXEMPLE ; à vérifier', lieu: '12e ch.', description: 'Ligne 1\nLigne 2 ' + 'é'.repeat(80) },
  { cle: 'b', date: '2027-01-12', heure: '', titre: 'Sans heure' }], new Date('2026-12-23T10:00:00Z'));
assert(t.includes('DTSTART;TZID=Europe/Luxembourg:20270111T090000\r\n'));
assert(t.includes('DTSTART;VALUE=DATE:20270112\r\n'));
assert(t.includes('SUMMARY:Audience\\, EXEMPLE \\; à vérifier'));
assert(t.includes('Ligne 1\\nLigne 2'));
assert(t.includes('DTSTAMP:20261223T100000Z'));
assert(t.split('\r\n').every(l => Buffer.byteLength(l) <= 75));
assert.strictEqual(t.match(/BEGIN:VEVENT/g).length, 2);
console.log('ok');
