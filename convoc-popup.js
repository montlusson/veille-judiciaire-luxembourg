/* Fenêtre du document déposé : lecture, zoom, impression et note, ouverte au clic sur un fichier.
   Le PDF reste dans le navigateur ; sans lui (dépôt d'un autre compte), la fenêtre ne s'ouvre pas.
   Dépend des globaux du module : depositedConvocFiles, currentLang, openAnnotModal, pdfjsLib. */
(function(racine){
  'use strict';

  var PAS = 0.25, MIN = 0.5, MAX = 3;
  var zoom = 1, tour = 0, fichier = null, nom = '', url = '', retour = null, fond, pages, taux, titre, lien, cadre;
  function L(fr, de){ return currentLang === 'de' ? de : fr; }
  function el(balise, classe, texte){
    var e = document.createElement(balise);
    if(classe) e.className = classe;
    if(texte != null) e.textContent = texte;
    return e;
  }
  function bouton(cle, action){
    var b = el('button', 'btn btn-secondary');
    b.type = 'button';
    b.dataset.cle = cle;
    b.addEventListener('click', action);
    return b;
  }

  function construire(){
    fond = el('div', 'legal-modal-overlay');
    fond.id = 'convoc-popup';
    var boite = el('div', 'fulltext-modal'), barre = el('div', 'cp-barre'), outils = el('div', 'cp-outils');
    boite.setAttribute('role', 'dialog');
    boite.setAttribute('aria-modal', 'true');
    boite.setAttribute('aria-labelledby', 'cp-titre');
    titre = el('strong', 'cp-titre');
    titre.id = 'cp-titre';
    taux = el('span', 'cp-taux');
    taux.setAttribute('aria-live', 'polite');
    lien = el('a', 'btn btn-secondary');
    lien.dataset.cle = 'dl';
    outils.appendChild(bouton('moins', function(){ regler(zoom - PAS); }));
    outils.appendChild(taux);
    outils.appendChild(bouton('plus', function(){ regler(zoom + PAS); }));
    outils.appendChild(bouton('imprimer', imprimer));
    outils.appendChild(bouton('note', function(){ openAnnotModal('convoc:' + nom); }));
    outils.appendChild(lien);
    outils.appendChild(bouton('fermer', fermer));
    barre.appendChild(titre);
    barre.appendChild(outils);
    pages = el('div', 'cp-pages');
    pages.tabIndex = 0;
    boite.appendChild(barre);
    boite.appendChild(pages);
    fond.appendChild(boite);
    fond.addEventListener('click', function(e){ if(e.target === fond) fermer(); });
    /* Avant la fenêtre des notes dans le document, pour que celle-ci s'ouvre par-dessus. */
    var notes = document.getElementById('annot-modal-overlay');
    notes.parentNode.insertBefore(fond, notes);
  }

  function libeller(){
    var t = { moins: ['−', L('Réduire', 'Verkleinern')], plus: ['+', L('Agrandir', 'Vergrößern')], imprimer: [L('Imprimer', 'Drucken')],
      note: [L('Ajouter une note', 'Notiz hinzufügen')], fermer: ['×', L('Fermer', 'Schließen')] };
    Object.keys(t).forEach(function(k){
      var b = fond.querySelector('[data-cle="' + k + '"]');
      b.textContent = t[k][0];
      if(t[k][1]) b.setAttribute('aria-label', t[k][1]);
    });
    lien.textContent = L('Télécharger', 'Herunterladen');
  }

  function regler(z){
    zoom = Math.min(MAX, Math.max(MIN, z));
    dessiner();
  }

  /* Chaque page est dessinée par pdf.js : le zoom marche aussi sur téléphone, toutes les pages visibles. */
  async function dessiner(){
    var moi = ++tour;
    taux.textContent = Math.round(zoom * 100) + ' %';
    fond.querySelector('[data-cle="moins"]').disabled = zoom <= MIN;
    fond.querySelector('[data-cle="plus"]').disabled = zoom >= MAX;
    pages.textContent = L('Chargement…', 'Wird geladen…');
    try {
      for(var i = 0; typeof racine.pdfjsLib === 'undefined' && i < 50; i++) await new Promise(function(r){ setTimeout(r, 100); });
      var doc = await racine.pdfjsLib.getDocument({ data: await fichier.arrayBuffer() }).promise;
      var large = Math.max(pages.clientWidth - 32, 200), net = Math.min(racine.devicePixelRatio || 1, 2);
      for(var n = 1; n <= doc.numPages; n++){
        var page = await doc.getPage(n);
        var vue = page.getViewport({ scale: zoom * large / page.getViewport({ scale: 1 }).width });
        var toile = el('canvas');
        toile.width = Math.floor(vue.width * net);
        toile.height = Math.floor(vue.height * net);
        toile.style.width = Math.floor(vue.width) + 'px';
        toile.setAttribute('role', 'img');
        toile.setAttribute('aria-label', L('Page ', 'Seite ') + n + L(' sur ', ' von ') + doc.numPages);
        if(moi !== tour) return;
        if(n === 1) pages.textContent = '';
        pages.appendChild(toile);
        await page.render({ canvasContext: toile.getContext('2d'), viewport: vue, transform: [net, 0, 0, net, 0, 0] }).promise;
        if(moi !== tour) return;
      }
    } catch(e){
      if(moi !== tour) return;
      console.warn('[document] affichage impossible', e);
      pages.textContent = L('Affichage impossible, utilisez «Télécharger»', 'Anzeige nicht möglich, bitte «Herunterladen» verwenden');
    }
  }

  function imprimer(){
    if(cadre) cadre.remove();
    cadre = el('iframe', 'cp-impression');
    cadre.setAttribute('aria-hidden', 'true');
    cadre.onload = function(){
      try { cadre.contentWindow.focus(); cadre.contentWindow.print(); }
      catch(e){ racine.open(url, '_blank', 'noopener'); }
    };
    cadre.src = url;
    document.body.appendChild(cadre);
  }

  function ouvrir(idx){
    var entry = depositedConvocFiles[idx];
    if(!entry || !entry.file) return;
    if(!fond) construire();
    if(url) URL.revokeObjectURL(url);
    fichier = entry.file;
    nom = entry.name;
    url = URL.createObjectURL(fichier);
    retour = document.activeElement;
    zoom = 1;
    libeller();
    titre.textContent = nom;
    lien.href = url;
    lien.download = /\.pdf$/i.test(nom) ? nom : nom + '.pdf';
    fond.classList.add('open');
    document.body.style.overflow = 'hidden';
    fond.querySelector('[data-cle="fermer"]').focus();
    dessiner();
  }

  function fermer(){
    tour++;
    fond.classList.remove('open');
    document.body.style.overflow = '';
    pages.textContent = '';
    if(cadre){ cadre.remove(); cadre = null; }
    URL.revokeObjectURL(url);
    url = '';
    /* La liste est redessinée à la sélection : on revient sur la ligne choisie. */
    var ligne = retour && retour.isConnected && retour !== document.body ? retour : document.querySelector('#convoc-files-list .cp-choisi');
    if(ligne) ligne.focus();
  }

  document.addEventListener('keydown', function(e){
    if(e.key !== 'Escape' || !fond || !fond.classList.contains('open')) return;
    if(document.getElementById('annot-modal-overlay').classList.contains('open')) closeAnnotModal();
    else fermer();
  });

  var style = el('style');
  style.textContent = '#convoc-popup .fulltext-modal{max-width:1000px}.cp-barre{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;padding:10px 16px;border-bottom:1px solid var(--card-border)}'
    + '.cp-titre{min-width:0;overflow-wrap:anywhere;font-size:14px}.cp-outils{display:flex;flex-wrap:wrap;align-items:center;gap:6px}.cp-outils .btn{min-height:36px;min-width:36px;padding:6px 12px;font-size:13px;text-decoration:none}.cp-outils .btn:disabled{opacity:.4}'
    + '.cp-taux{min-width:48px;text-align:center;font-size:13px}.cp-pages{flex:1;overflow:auto;padding:16px;background:#525659;color:#fff;text-align:center}'
    + '.cp-pages canvas{display:block;margin:0 auto 12px;background:#fff}.cp-impression{position:fixed;width:0;height:0;border:0;left:-9999px}'
    /* Sur téléphone, la page de dépôt n'est plus coupée en deux. */
    + '@media (max-width:760px){#agendapanel-deposit .recherche-split{flex-direction:column;height:auto;min-height:0}#agendapanel-deposit .recherche-left{flex:none;border-right:0;overflow:visible}#agendapanel-deposit .recherche-right{flex:none;overflow:visible}}';
  document.head.appendChild(style);

  racine.ConvocPopup = { ouvrir: ouvrir };
})(this);
