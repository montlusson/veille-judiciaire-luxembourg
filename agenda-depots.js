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
