/* Bandeau sur le tableau de bord quand un site source bloque la collecte
   (lignes `alerte_*` de la table files, écrites par lib/blocage.py). */
(function(){
  'use strict';
  async function verifier(){
    if(typeof _sb === 'undefined' || !_sb || !_currentUser) return false;
    var res = await _sb.from('files').select('key,content').in('key', ['alerte_decisions', 'alerte_audiences']);
    if(res.error) return true;
    var lignes = (res.data || []).filter(function(r){ return r.content && Object.keys(r.content.sites || {}).length; });
    var ecran = document.querySelector('.screen[data-screen="dashboard"]');
    if(!lignes.length || !ecran) return true;
    var de = currentLang === 'de';
    var boite = document.createElement('div');
    boite.setAttribute('role', 'alert');
    boite.style.cssText = 'border:2px solid var(--accent-red);border-radius:var(--radius-lg);padding:10px 14px;margin-bottom:14px;text-wrap:pretty;';
    boite.textContent = (de ? 'Datenerfassung blockiert. Neue Daten können fehlen. ' : 'Collecte bloquée. Des nouveautés peuvent manquer. ')
      + lignes.map(function(r){
          var quand = new Date(r.content.date).toLocaleString(de ? 'de-LU' : 'fr-LU');
          return Object.keys(r.content.sites).map(function(h){ return h + ' (' + r.content.sites[h] + ', ' + quand + ')'; }).join(', ');
        }).join(' · ');
    ecran.insertBefore(boite, ecran.firstChild);
    return true;
  }
  /* La session arrive après le chargement : quelques essais, puis abandon. */
  var essais = 0;
  var minuteur = setInterval(function(){
    essais++;
    if(typeof _currentUser !== 'undefined' && _currentUser){ clearInterval(minuteur); verifier(); }
    else if(essais > 60) clearInterval(minuteur);
  }, 1000);
})();
