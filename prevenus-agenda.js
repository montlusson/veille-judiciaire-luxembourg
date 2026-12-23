/* Essai (?essai=fiches) : la page Audiences montre les prévenus des feuilles par date, comme les
   affaires en cours ; le dépôt des fichiers se replie dessous.
   Dépend des globaux du module : currentLang, depositedConvocFiles, whoswhoMatches, _wwState,
   loadWhoswhoIndex, FichesAffaires, AgendaRepartir, WHOSWHOLU_URL, escHtml. */
(function(racine){
  'use strict';
  if(!racine.FichesAffaires || !racine.FichesAffaires.actif) return;

  var etat = { texte: '', depot: false, ouvert: {}, detail: {} };
  function L(fr, de){ return currentLang === 'de' ? de : fr; }
  function el(balise, classe, texte){
    var e = document.createElement(balise);
    if(classe) e.className = classe;
    if(texte != null) e.textContent = texte;
    return e;
  }
  function iso(d){ return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function quand(d, o){ return new Date(d + 'T12:00:00').toLocaleDateString(currentLang === 'de' ? 'de-DE' : 'fr-FR', o); }
  function reglee(f){ return racine.FichesAffaires.reglementee(f); }

  /* Une entrée par prévenu, date et chambre : un même fichier déposé deux fois ne compte qu'une fois. */
  function prevenus(){
    var vus = {};
    depositedConvocFiles.forEach(function(entry){
      if(entry.kind !== 'feuille') return;
      entry.feuille.audiences.forEach(function(au){
        au.prevenus.forEach(function(p){
          var d = au.dateAudience || entry.dateAudience || '', cle = p.nom + '|' + d + '|' + (au.chambre || '');
          vus[cle] = { cle: cle, num: p.nom, date_audience: d, heure: au.heure || p.heure || '', chambre: au.chambre || '',
            preventions: p.preventions || '', jugement: p.jugement || '', entry: entry, fiches: whoswhoMatches(p.nom) };
        });
      });
    });
    return Object.keys(vus).map(function(k){ return vus[k]; });
  }

  function ligne(x, avecDate, zoneCle){
    var id = zoneCle + x.cle, ouvert = !!etat.detail[id], bloc = el('div', 'ag-ligne'), tete = el('button', 'ag-tete');
    tete.type = 'button';
    tete.dataset.cle = id;
    tete.setAttribute('aria-expanded', ouvert);
    var titre = el('span', 'ag-titre');
    titre.appendChild(el('strong', '', x.num));
    if(x.fiches.some(function(m){ return reglee(m.f); }))
      titre.appendChild(el('span', 'fa-puce fa-pro', L('Profession réglementée, à vérifier', 'Reglementierter Beruf, zu prüfen')));
    else if(x.fiches.length) titre.appendChild(el('span', 'fa-puce', L('fiche à vérifier', 'Karte zu prüfen')));
    tete.appendChild(titre);
    var date = avecDate && x.date_audience ? quand(x.date_audience, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    tete.appendChild(el('span', 'ag-s', [date, x.chambre, x.heure].filter(Boolean).join(' · ')));
    if(x.preventions) tete.appendChild(el('span', 'ag-s', ouvert || x.preventions.length <= 110 ? x.preventions : x.preventions.slice(0, 110) + '…'));
    tete.addEventListener('click', function(){ etat.detail[id] = !ouvert; dessiner(); });
    bloc.appendChild(tete);
    if(ouvert){
      var zone = el('div', 'fa-bloc');
      if(x.jugement) zone.appendChild(el('div', 'ag-s', x.jugement));
      x.fiches.forEach(function(m){
        var p = el('div', 'fa-p'), actions = el('div', 'fa-actions');
        p.appendChild(el('strong', '', m.f.first + ' ' + m.f.last));
        p.appendChild(el('div', 'ag-s', [m.f.cat, m.f.headline].filter(Boolean).join(' · ')));
        var lien = el('a', 'fa-b', L('Voir la fiche', 'Karte ansehen'));
        lien.href = WHOSWHOLU_URL + '/#personne=' + encodeURIComponent(m.f.id);
        actions.appendChild(lien);
        p.appendChild(actions);
        zone.appendChild(p);
      });
      var voir = el('button', 'fa-b', L('Voir la feuille', 'Blatt ansehen'));
      voir.type = 'button';
      voir.addEventListener('click', function(){
        ouvrirPrevenu(x.entry, x.num, { date: x.date_audience, texte: L('← Retour aux prévenus', '← Zurück zu den Angeklagten'),
          action: function(){ etat.depot = false; dessiner(); document.getElementById('pa-vue').scrollIntoView(); } });
      });
      zone.appendChild(voir);
      bloc.appendChild(zone);
    }
    return bloc;
  }

  function titre(zone, texte, classe){ zone.appendChild(el('h3', 'ag-h' + (classe ? ' ' + classe : ''), texte)); }

  function repli(zone, cle, texte, ouvertDoffice, remplir){
    var ouvert = cle in etat.ouvert ? etat.ouvert[cle] : ouvertDoffice;
    var b = el('button', 'ag-repli');
    b.type = 'button';
    b.dataset.cle = 'r' + cle;
    b.setAttribute('aria-expanded', ouvert);
    b.appendChild(el('span', '', texte));
    b.appendChild(el('span', '', ouvert ? L('Masquer', 'Ausblenden') : L('Afficher', 'Anzeigen')));
    b.addEventListener('click', function(){ etat.ouvert[cle] = !ouvert; dessiner(); });
    zone.appendChild(b);
    if(ouvert) remplir();
  }

  /* Par date : les prévenus avec une fiche d'abord visibles, les autres repliés. */
  function jours(zone, rangees){
    var parDate = [], index = {};
    rangees.forEach(function(x){
      if(!index[x.date_audience]) parDate.push(index[x.date_audience] = { date: x.date_audience, l: [] });
      index[x.date_audience].l.push(x);
    });
    parDate.forEach(function(j){
      var jour = el('div', 'ag-jour'), marge = el('div', 'ag-date'), corps = el('div');
      if(j.date){
        var mois = quand(j.date, { month: 'short' });
        if(j.date.slice(0, 4) !== String(new Date().getFullYear())) mois += ' ' + j.date.slice(0, 4);
        marge.appendChild(el('strong', '', quand(j.date, { day: 'numeric' }).replace('.', '')));
        marge.appendChild(el('span', '', quand(j.date, { weekday: 'short' })));
        marge.appendChild(el('span', '', mois));
      }
      var avec = j.l.filter(function(x){ return x.fiches.length; }), sans = j.l.filter(function(x){ return !x.fiches.length; });
      avec.forEach(function(x){ corps.appendChild(ligne(x, false, 'j')); });
      if(sans.length) repli(corps, 'j' + j.date, sans.length + ' ' + (sans.length > 1
        ? L(avec.length ? 'autres prévenus sans fiche' : 'prévenus sans fiche', 'Angeklagte ohne Karte')
        : L(avec.length ? 'autre prévenu sans fiche' : 'prévenu sans fiche', 'Angeklagter ohne Karte')), false,
        function(){ sans.forEach(function(x){ corps.appendChild(ligne(x, false, 'j')); }); });
      jour.appendChild(marge);
      jour.appendChild(corps);
      zone.appendChild(jour);
    });
  }

  function liste(zone){
    var tous = prevenus(), mot = etat.texte.trim().toLowerCase();
    var vus = tous.filter(function(x){ return !mot || (x.num + ' ' + x.preventions + ' ' + x.chambre).toLowerCase().indexOf(mot) !== -1; });
    var info = el('p', 'ag-s', vus.length + ' ' + L(vus.length > 1 ? 'prévenus' : 'prévenu', vus.length === 1 ? 'Angeklagter' : 'Angeklagte'));
    if(_wwState === 'loading' || _wwState === 'idle') info.textContent += L(' · chargement des fiches…', ' · Karten werden geladen…');
    if(_wwState === 'unavailable') info.textContent += L(' · who\u2019s who inaccessible', ' · Who\u2019s who nicht erreichbar');
    info.setAttribute('aria-live', 'polite');
    zone.appendChild(info);
    if(!vus.length){
      zone.appendChild(el('p', 'ag-vide', tous.length
        ? L('Aucun prévenu ne correspond à ce filtre', 'Kein Angeklagter entspricht diesem Filter')
        : L('Aucune feuille d\u2019audience pénale déposée', 'Kein Sitzungsblatt in Strafsachen hinterlegt')));
      return;
    }
    var g = racine.AgendaRepartir(vus, iso(new Date()));
    var pros = g.semaine.concat(g.suite, g.sansDate, g.passees).filter(function(x){ return x.fiches.some(function(m){ return reglee(m.f); }); });
    if(mot){
      titre(zone, L('Résultats', 'Treffer'));
      g.semaine.concat(g.suite, g.sansDate, g.passees).forEach(function(x){ zone.appendChild(ligne(x, true, 'm')); });
      return;
    }
    if(pros.length){
      titre(zone, L('Professions réglementées', 'Reglementierte Berufe') + ' · ' + pros.length, 'ag-suivi');
      pros.forEach(function(x){ zone.appendChild(ligne(x, true, 'p')); });
    }
    titre(zone, L('Cette semaine', 'Diese Woche') + ' · ' + g.semaine.length);
    if(g.semaine.length) jours(zone, g.semaine);
    else zone.appendChild(el('p', 'ag-vide', L('Aucune audience connue cette\u00a0semaine', 'Keine bekannte Verhandlung in dieser\u00a0Woche')));
    [['suite', L('Semaines suivantes', 'Folgende Wochen'), g.suite, !g.semaine.length],
     ['sansDate', L('Date non renseignée', 'Ohne Datum'), g.sansDate, false],
     ['passees', L('Audiences passées', 'Vergangene Verhandlungen'), g.passees, false]].forEach(function(s){
      if(s[2].length) repli(zone, s[0], s[1] + ' · ' + s[2].length, s[3], function(){ jours(zone, s[2]); });
    });
  }

  function dessiner(){
    var panneau = document.getElementById('agendapanel-deposit');
    if(!panneau) return;
    var vue = document.getElementById('pa-vue');
    if(!vue){
      vue = el('div');
      vue.id = 'pa-vue';
      var champ = el('input', 'ag-filtre');
      champ.type = 'search';
      champ.addEventListener('input', function(){ etat.texte = champ.value; dessiner(); });
      var barre = el('div', 'ag-barre');
      barre.appendChild(champ);
      vue.appendChild(barre);
      vue.appendChild(el('div', 'pa-liste'));
      panneau.insertBefore(vue, panneau.firstChild);
    }
    var onglet = document.getElementById('subtab-agenda-deposit');
    if(onglet){ onglet.removeAttribute('data-i18n'); onglet.textContent = L('Prévenus', 'Angeklagte'); }
    var f = vue.querySelector('.ag-filtre');
    f.placeholder = L('Nom, prévention ou chambre', 'Name, Vorwurf oder Kammer');
    f.setAttribute('aria-label', L('Filtrer les prévenus', 'Angeklagte filtern'));
    var zone = vue.querySelector('.pa-liste');
    var actif = zone.contains(document.activeElement) ? document.activeElement.dataset.cle : null;
    zone.textContent = '';
    liste(zone);
    var b = el('button', 'ag-repli');
    b.type = 'button';
    b.dataset.cle = 'depot';
    b.setAttribute('aria-expanded', etat.depot);
    b.appendChild(el('span', '', L('Déposer des feuilles d\u2019audience ou des convocations', 'Sitzungsblätter oder Ladungen hinterlegen')));
    b.appendChild(el('span', '', etat.depot ? L('Masquer', 'Ausblenden') : L('Afficher', 'Anzeigen')));
    b.addEventListener('click', function(){ etat.depot = !etat.depot; dessiner(); });
    zone.appendChild(b);
    panneau.classList.toggle('pa-replie', !etat.depot);
    if(actif){
      var cible = zone.querySelector('[data-cle="' + CSS.escape(actif) + '"]');
      if(cible) cible.focus({ preventScroll: true });
    }
    if(_wwState === 'idle') loadWhoswhoIndex();
  }

  var style = el('style');
  style.textContent = '#agendapanel-deposit.pa-replie>:not(#pa-vue){display:none !important}#pa-vue{margin-top:12px}'
    + '#pa-vue .ag-titre .fa-puce{margin-left:8px}#pa-vue .fa-bloc{margin:6px 0 2px}';
  document.head.appendChild(style);

  racine.PrevenusAgenda = { dessiner: dessiner, ouvrirDepot: function(){ etat.depot = true; dessiner(); } };
})(this);
