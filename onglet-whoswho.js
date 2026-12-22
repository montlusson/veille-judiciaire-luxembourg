/* ===================== UN SEUL ONGLET WHOSWHO-LU =====================
   Tous les liens vers whoswho-lu s'ouvrent dans le même onglet nommé « whoswho », au lieu
   d'un nouvel onglet à chaque clic. Le navigateur ne permet de réutiliser qu'un onglet ouvert
   depuis ce module, pas un onglet que l'on a ouvert soi-même.
   Cmd/Ctrl-clic garde le comportement habituel (nouvel onglet). */
(function(){
  'use strict';
  var BASE = 'https://whoswho-lu.pages.dev/';

  window.ouvrirWhoswho = function(url){
    var onglet = window.open(url, 'whoswho');
    if(onglet) onglet.focus();
    return !!onglet;
  };

  /* En phase de capture : certaines lignes arrêtent la propagation du clic. */
  document.addEventListener('click', function(ev){
    if(ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var lien = ev.target.closest && ev.target.closest('a[href]');
    if(!lien || lien.href.indexOf(BASE) !== 0 || lien.href.indexOf('#personne=') >= 0) return;
    if(window.ouvrirWhoswho(lien.href)) ev.preventDefault();
  }, true);
})();
