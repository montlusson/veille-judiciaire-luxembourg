/* ===================== AUDIENCES DES DOCUMENTS DÉPOSÉS =====================
   Le calendrier automatique vient des pages de justice.public.lu ; les feuilles pénales et les
   convocations déposées à la main portent elles aussi des dates d'audience. On les ajoute au
   calendrier, pour qu'il reste utile quand la source automatique ne répond plus.

   Dépend des globaux du module : depositedConvocFiles, AFFAIRES_DATA, currentLang. */
(function(){
  'use strict';
  window._audiencesDeposees = function(){
    var de = currentLang === 'de';
    var vues = new Map();
    depositedConvocFiles.forEach(function(f){
      if(f.kind !== 'feuille') return;
      f.feuille.audiences.forEach(function(au){
        var date = au.dateAudience || f.dateAudience;
        if(!date) return;
        /* La même feuille peut être à la fois locale et partagée : une seule ligne. */
        vues.set(['f', date, au.heure, au.chambre, au.salle].join('|'), {
          date: date, horaire: au.heure || '', juridiction: f.jur || (de ? 'Strafsitzung' : 'Audience pénale'),
          chambre: au.chambre || '', salle: au.salle ? (de ? 'Saal ' : 'Salle ') + au.salle : '' });
      });
    });
    (AFFAIRES_DATA || []).forEach(function(a){
      if(!a.date_audience) return;
      var jur = a.juridiction || (de ? 'Verwaltungsgericht' : 'Juridiction administrative');
      vues.set(['a', a.date_audience, jur].join('|'), { date: a.date_audience, horaire: '', juridiction: jur, chambre: '', salle: '' });
    });
    return Array.from(vues.values());
  };
})();

/* ===================== CRÉNEAUX HABITUELS (source indisponible) =====================
   Le collecteur ne publiait déjà que des séances récurrentes (« le jeudi, 1er et 3e ») projetées sur
   10 semaines. Quand il ne trouve plus rien, on refait cette projection depuis les audiences
   archivées : même jour de semaine, même rang dans le mois. Ce ne sont pas des audiences confirmées. */
(function(){
  'use strict';
  var SEMAINES = 10;
  function iso(d){ return d.toISOString().slice(0, 10); }
  function rang(d){ return Math.ceil(d.getUTCDate() / 7); }
  function texte(v){ return String(v).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n'); }
  /* Fichier agenda des créneaux : chaque titre dit qu'ils ne sont pas confirmés. */
  window._icsCreneaux = function(events){
    var tampon = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Veille Judiciaire Luxembourg//FR'];
    events.forEach(function(e, i){
      var h = /^(\d{1,2}):(\d{2})/.exec(e.horaire) || [0, '9', '00'], jour = e.date.replace(/-/g, '');
      var debut = ('0' + h[1]).slice(-2) + h[2] + '00', fin = ('0' + Math.min(23, +h[1] + 1)).slice(-2) + h[2] + '00';
      l.push('BEGIN:VEVENT', 'UID:habituel-' + jour + '-' + i + '@vj-lux', 'DTSTAMP:' + tampon,
        'DTSTART:' + jour + 'T' + debut, 'DTEND:' + jour + 'T' + fin,
        'SUMMARY:' + texte('À confirmer — ' + (e.chambre || e.juridiction)),
        'DESCRIPTION:' + texte('Créneau habituel, non confirmé. ' + e.juridiction),
        'LOCATION:' + texte([e.salle, e.juridiction].filter(Boolean).join(' — ')), 'END:VEVENT');
    });
    l.push('END:VCALENDAR');
    return l.join('\r\n');
  };
  window._creneauxHabituels = function(archive, aujourdhui){
    var creneaux = new Map(), releve = '';
    archive.forEach(function(e){
      var d = new Date(e.date + 'T12:00:00Z');
      if(isNaN(d)) return;
      if(e.date > releve) releve = e.date;
      var cle = [e.juridiction, e.chambre, e.horaire, e.salle, d.getUTCDay()].join('|');
      var c = creneaux.get(cle);
      if(!c) creneaux.set(cle, c = { modele: e, jour: d.getUTCDay(), rangs: new Set() });
      c.rangs.add(rang(d));
    });
    var debut = new Date((aujourdhui || iso(new Date())) + 'T12:00:00Z'), sorties = [];
    for(var i = 0; i < SEMAINES * 7; i++){
      var jour = new Date(debut.getTime() + i * 86400000), date = iso(jour);
      creneaux.forEach(function(c){
        var r = rang(jour), chaqueSemaine = [1, 2, 3, 4].every(function(n){ return c.rangs.has(n); });
        if(jour.getUTCDay() !== c.jour || !(c.rangs.has(r) || (r === 5 && chaqueSemaine))) return;
        var m = c.modele;
        sorties.push({ date: date, juridiction: m.juridiction, chambre: m.chambre || '', horaire: m.horaire || '',
          salle: m.salle || '', jours_txt: m.jours_txt || '', habituel: true, releve: releve });
      });
    }
    return sorties.sort(function(a, b){ return a.date.localeCompare(b.date) || a.horaire.localeCompare(b.horaire); });
  };
})();
