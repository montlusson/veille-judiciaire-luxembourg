/* ===================== ARRIVÉE SUR LE NOM DANS UNE FEUILLE =====================
   Depuis un résultat de recherche : ouvre la bonne feuille d'audience, défile jusqu'à la
   personne et la surligne. S'il y a plusieurs occurrences, on passe de l'une à l'autre.

   Dépend des globaux du module : depositedConvocFiles, showScreen, switchAgendaTab,
   openConvocFileDetail, currentLang. */
(function(){
  'use strict';
  function L(fr, al){ return currentLang === 'de' ? al : fr; }

  var style = document.createElement('style');
  style.textContent = '#convoc-detail-zone .nom-trouve{background:#FFF1B8;box-shadow:inset 4px 0 var(--accent-blue);padding-left:12px;border-radius:4px}'
    + '#convoc-detail-zone .nom-actuel{outline:2px solid var(--accent-blue)}'
    + '.nom-barre{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:8px;align-items:center;padding:10px 12px;margin-bottom:8px;background:var(--card-bg);border:1px solid var(--accent-blue);border-radius:8px}'
    + '.nom-barre strong{margin-right:auto}.nom-barre button{min-height:36px}';
  document.head.append(style);

  function bouton(texte, action){
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'btn btn-secondary'; b.textContent = texte;
    b.addEventListener('click', action);
    return b;
  }

  /* Depuis les correspondances whoswho : même arrivée sur le nom, à la bonne date. */
  document.addEventListener('click', function(ev){
    var b = ev.target.closest && ev.target.closest('[data-ww-voir]');
    if(!b) return;
    window.ouvrirPrevenu(depositedConvocFiles[Number(b.dataset.wwVoir)], b.dataset.nom,
      { date: b.dataset.date, texte: L('← Retour aux correspondances', '← Zurück zu den Treffern'), action: openWhoswhoSummary });
  });

  window.ouvrirPrevenu = function(entry, nom, depuis){
    var idx = depositedConvocFiles.indexOf(entry);
    if(idx < 0) return;
    showScreen('agenda');
    switchAgendaTab('deposit');
    if(window.PrevenusAgenda) PrevenusAgenda.ouvrirDepot();
    openConvocFileDetail(idx);
    var zone = document.getElementById('convoc-detail-zone');
    var lignes = Array.prototype.filter.call(zone.querySelectorAll('[data-prevenu]'), function(l){ return l.dataset.prevenu === nom; });
    if(!lignes.length) return;
    lignes.forEach(function(l){ l.classList.add('nom-trouve'); });

    var rang = 0;
    var barre = document.createElement('div');
    barre.className = 'nom-barre';
    var titre = document.createElement('strong');
    function aller(i){
      lignes[rang].classList.remove('nom-actuel');
      rang = (i + lignes.length) % lignes.length;
      lignes[rang].classList.add('nom-actuel');
      titre.textContent = nom + (lignes.length > 1 ? ' · ' + (rang + 1) + L(' sur ', ' von ') + lignes.length : '');
      lignes[rang].scrollIntoView({ block: 'center' });
    }
    barre.append(titre);
    if(lignes.length > 1) barre.append(bouton(L('‹ Précédent', '‹ Zurück'), function(){ aller(rang - 1); }),
      bouton(L('Suivant ›', 'Weiter ›'), function(){ aller(rang + 1); }));
    barre.append(depuis ? bouton(depuis.texte, depuis.action)
      : bouton(L('← Retour à la recherche', '← Zurück zur Suche'), function(){ showScreen('recherche'); }));
    zone.prepend(barre);
    var voulu = depuis ? lignes.findIndex(function(l){ return l.dataset.date === depuis.date; }) : 0;
    aller(Math.max(voulu, 0));
  };
})();
