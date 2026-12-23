/* Export des audiences au format .ics (RFC 5545), à importer dans un calendrier partagé ou personnel.
   Le fichier est fabriqué dans le navigateur, rien n'est envoyé. Les préventions n'y figurent pas. */
(function(racine){
  'use strict';

  function echapper(t){ return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }

  /* Lignes de 75 octets au plus, la suite précédée d'une espace. */
  function plier(ligne){
    var sortie = '', taille = 0;
    Array.from(ligne).forEach(function(c){
      var o = encodeURIComponent(c).replace(/%../g, 'x').length;
      if(taille + o > 75){ sortie += '\r\n '; taille = 1; }
      sortie += c; taille += o;
    });
    return sortie;
  }

  /* Identifiant stable : réimporter le même cas ne doit pas le doubler. */
  function empreinte(t){
    var h = 2166136261;
    for(var i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16);
  }

  var FUSEAU = ['BEGIN:VTIMEZONE', 'TZID:Europe/Luxembourg',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE'];

  /* cas : { cle, date 'AAAA-MM-JJ', heure 'HH:MM', titre, lieu, description } */
  function fabriquer(cas, maintenant){
    var tampon = (maintenant || new Date()).toISOString().replace(/[-:]|\.\d+/g, '');
    var l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Veille judiciaire//FR', 'CALSCALE:GREGORIAN'].concat(FUSEAU);
    cas.forEach(function(c){
      var jour = c.date.replace(/-/g, ''), h = /^(\d{1,2})\s*[:h]\s*(\d{2})?/.exec(c.heure || '');
      l.push('BEGIN:VEVENT', 'UID:' + empreinte(c.cle) + '@veille-judiciaire', 'DTSTAMP:' + tampon);
      if(h){
        l.push('DTSTART;TZID=Europe/Luxembourg:' + jour + 'T' + ('0' + h[1]).slice(-2) + (h[2] || '00') + '00', 'DURATION:PT1H');
      } else l.push('DTSTART;VALUE=DATE:' + jour);
      l.push('SUMMARY:' + echapper(c.titre));
      if(c.lieu) l.push('LOCATION:' + echapper(c.lieu));
      if(c.description) l.push('DESCRIPTION:' + echapper(c.description));
      l.push('CLASS:CONFIDENTIAL', 'END:VEVENT');
    });
    l.push('END:VCALENDAR');
    return l.map(plier).join('\r\n') + '\r\n';
  }

  function telecharger(cas, nom){
    var url = URL.createObjectURL(new Blob([fabriquer(cas)], { type: 'text/calendar;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = nom;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  }

  var api = { fabriquer: fabriquer, telecharger: telecharger };
  if(typeof module === 'object' && module.exports) module.exports = api;
  else racine.IcsPrevenus = api;
})(this);
