/* ===================== QU'EST-CE QU'UNE NOUVEAUTÉ ? =====================
   Une décision n'est « nouvelle » pour les utilisateurs que si elle est arrivée dans la base
   récemment (created_at) ET si elle est elle-même récente (date de la décision, d.date).
   Un rattrapage d'archives (décisions de 2024 chargées le 21/12) arrive en masse dans la base
   mais ne doit ni notifier ni apparaître comme nouveau.

   Une décision de septembre publiée en novembre reste nouvelle : l'âge maximal laisse la place
   au délai de publication. Sans date lisible (AAAA-MM-JJ), on ne peut pas prouver qu'elle est
   récente : elle n'est pas nouvelle.

   AGE_MAX_JOURS est répété dans notify_signal.py (AGE_MAX_JOURS) : changer les deux ensemble. */
(function(root){
  'use strict';
  var AGE_MAX_JOURS = 90, DAY = 24 * 3600 * 1000;

  function estRecente(d, maintenant){
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d && d.date || ''));
    if(!m) return false;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    if(isNaN(t)) return false;
    var now = maintenant === undefined ? Date.now() : maintenant;
    return now - t <= AGE_MAX_JOURS * DAY;   /* une date future compte comme récente */
  }

  /* La source écrit parfois AAAA-JJ-MM (« 2026-26-08 ») : on permute, seulement si le « mois »
     est impossible. Corrige aussi les copies gardées dans le navigateur. */
  function dateSure(v){
    return String(v || '').replace(/^(\d{4})-(1[3-9]|2\d|3[01])-(0[1-9]|1[0-2])(?!\d)/, '$1-$3-$2');
  }
  function corrigerDates(liste){
    liste.forEach(function(d){ if(d && d.date) d.date = dateSure(d.date); });
  }

  var API = { AGE_MAX_JOURS: AGE_MAX_JOURS, estRecente: estRecente, dateSure: dateSure, corrigerDates: corrigerDates };
  if(typeof module === 'object' && module.exports) module.exports = API; else root.Nouveautes = API;
})(this);
