/* Essai (?essai=fiches) : un onglet « Prévenus » de la page Audiences les montre par date, comme les
   affaires en cours ; la page de dépôt ne change pas.
   Dépend des globaux du module : currentLang, depositedConvocFiles, whoswhoMatches, _wwState,
   switchAgendaTab, _wwSummary, _wwSyncInfo, retryWhoswhoIndex, FichesAffaires, AgendaRepartir, WHOSWHOLU_URL, escHtml. */
(function(racine){
  'use strict';
  if(!racine.FichesAffaires || !racine.FichesAffaires.actif) return;

  var etat = { texte: '', ouvert: {}, detail: {} };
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

  /* Une pastille par profession ; à défaut « Fiche ». La vérification reste écrite dessous. */
  function cartouche(fiches){
    var droite = el('span', 'pa-droite'), libelles = [];
    fiches.forEach(function(m){
      var p = racine.FichesAffaires.profession(m.f);
      if(p && libelles.indexOf(p) === -1) libelles.push(p);
    });
    (libelles.length ? libelles : [fiches.length > 1
      ? fiches.length + L(' fiches', ' Karten') : L('Fiche', 'Karte')]).forEach(function(t){
      droite.appendChild(el('span', 'fa-puce' + (libelles.length ? ' fa-pro' : ''), t));
    });
    droite.appendChild(el('span', 'ag-s', L('à vérifier', 'zu prüfen')));
    return droite;
  }

  function ligne(x, avecDate, zoneCle){
    var id = zoneCle + x.cle, ouvert = !!etat.detail[id], bloc = el('div', 'ag-ligne'), tete = el('button', 'ag-tete pa-tete');
    tete.type = 'button';
    tete.dataset.cle = id;
    tete.setAttribute('aria-expanded', ouvert);
    /* « À suivre » et la recherche : cartouche à droite. Calendrier : un point devant le nom. */
    var calendrier = zoneCle === 'j', gauche = el('span', 'pa-gauche'), titre = el('span', 'ag-titre');
    if(calendrier && x.fiches.length){
      var point = el('span', 'pa-point');
      point.setAttribute('aria-hidden', 'true');
      titre.appendChild(point);
    }
    titre.appendChild(el('strong', '', x.num));
    if(calendrier && x.fiches.length) titre.appendChild(el('span', 'sr-only', L(', à suivre', ', im Blick')));
    gauche.appendChild(titre);
    var date = avecDate && x.date_audience ? quand(x.date_audience, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    gauche.appendChild(el('span', 'ag-s', [date, x.chambre, x.heure].filter(Boolean).join(' · ')));
    tete.appendChild(gauche);
    if(!calendrier && x.fiches.length) tete.appendChild(cartouche(x.fiches));
    tete.addEventListener('click', function(){ etat.detail[id] = !ouvert; dessiner(); });
    bloc.appendChild(tete);
    if(ouvert){
      var zone = el('div', 'fa-bloc');
      if(x.preventions) zone.appendChild(el('div', 'fa-p', x.preventions));
      if(x.jugement) zone.appendChild(el('div', 'ag-s', x.jugement));
      if(x.fiches.length) zone.appendChild(racine.FichesAffaires.alerte());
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
          action: function(){ switchAgendaTab('prevenus'); dessiner(); document.getElementById('pa-vue').scrollIntoView(); } });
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
    var tries = g.semaine.concat(g.suite, g.sansDate, g.passees);
    if(mot){
      titre(zone, L('Résultats', 'Treffer'));
      tries.forEach(function(x){ zone.appendChild(ligne(x, true, 'm')); });
      return;
    }
    /* Grand écran : à gauche ce qu'il faut suivre, à droite le calendrier. */
    var cols = el('div', 'pa-cols'), suivre = el('div'), calendrier = el('div');
    cols.appendChild(suivre);
    cols.appendChild(calendrier);
    zone.appendChild(cols);
    colonneSuivre(suivre, tries);
    titre(calendrier, L('Cette semaine', 'Diese Woche') + ' · ' + g.semaine.length);
    var legende = el('p', 'ag-s pa-legende');
    legende.appendChild(el('span', 'pa-point'));
    legende.appendChild(document.createTextNode(L('à suivre', 'im Blick')));
    calendrier.appendChild(legende);
    if(g.semaine.length) jours(calendrier, g.semaine);
    else calendrier.appendChild(el('p', 'ag-vide', L('Aucune audience connue cette\u00a0semaine', 'Keine bekannte Verhandlung in dieser\u00a0Woche')));
    [['suite', L('Semaines suivantes', 'Folgende Wochen'), g.suite, !g.semaine.length],
     ['sansDate', L('Date non renseignée', 'Ohne Datum'), g.sansDate, false],
     ['passees', L('Audiences passées', 'Vergangene Verhandlungen'), g.passees, false]].forEach(function(s){
      if(s[2].length) repli(calendrier, s[0], s[1] + ' · ' + s[2].length, s[3], function(){ jours(calendrier, s[2]); });
    });
  }

  /* Prévenus avec une fiche : professions réglementées d'abord, à venir avant les passées. */
  function colonneSuivre(zone, tries){
    var pro = function(x){ return x.fiches.some(function(m){ return reglee(m.f); }); };
    var avec = tries.filter(function(x){ return x.fiches.length; });
    var liste = avec.filter(pro).concat(avec.filter(function(x){ return !pro(x); }));
    titre(zone, L('À suivre', 'Im Blick') + ' · ' + liste.length, 'ag-suivi');
    if(!liste.length) zone.appendChild(el('p', 'ag-vide', L('Aucun prévenu avec une fiche', 'Kein Angeklagter mit Karte')));
    liste.slice(0, 8).forEach(function(x){ zone.appendChild(ligne(x, true, 'p')); });
    var reste = liste.slice(8);
    if(reste.length) repli(zone, 'suivre', reste.length + ' ' + L(reste.length > 1 ? 'autres à suivre' : 'autre à suivre', 'weitere'), false,
      function(){ reste.forEach(function(x){ zone.appendChild(ligne(x, true, 'p')); }); });
  }

  /* Onglet « Prévenus » à côté du dépôt, qui reste tel quel. */
  function installer(){
    var depot = document.getElementById('agendapanel-deposit'), avant = document.getElementById('subtab-agenda-deposit');
    if(!depot || !avant || document.getElementById('pa-vue')) return;
    var onglet = el('button', 'subtab subtab-agenda', L('Prévenus', 'Angeklagte'));
    onglet.type = 'button';
    onglet.id = 'subtab-agenda-prevenus';
    onglet.addEventListener('click', function(){ switchAgendaTab('prevenus'); dessiner(); });
    avant.parentNode.insertBefore(onglet, avant.nextSibling);
    var panneau = el('div'), vue = el('div'), barre = el('div', 'ag-barre'), champ = el('input', 'ag-filtre');
    panneau.id = 'agendapanel-prevenus';
    panneau.style.display = 'none';
    vue.id = 'pa-vue';
    champ.type = 'search';
    champ.addEventListener('input', function(){ etat.texte = champ.value; dessiner(); });
    barre.appendChild(champ);
    vue.appendChild(barre);
    vue.appendChild(el('div', 'pa-liste'));
    panneau.appendChild(vue);
    depot.parentNode.insertBefore(panneau, depot);
  }

  function dessiner(){
    installer();
    var vue = document.getElementById('pa-vue');
    if(!vue) return;
    document.getElementById('subtab-agenda-prevenus').textContent = L('Prévenus', 'Angeklagte');
    var f = vue.querySelector('.ag-filtre');
    f.placeholder = L('Nom, prévention ou chambre', 'Name, Vorwurf oder Kammer');
    f.setAttribute('aria-label', L('Filtrer les prévenus', 'Angeklagte filtern'));
    var zone = vue.querySelector('.pa-liste');
    var actif = zone.contains(document.activeElement) ? document.activeElement.dataset.cle : null;
    zone.textContent = '';
    liste(zone);
    if(actif){
      var cible = zone.querySelector('[data-cle="' + CSS.escape(actif) + '"]');
      if(cible) cible.focus({ preventScroll: true });
    }
  }

  /* Page de dépôt : le recoupement tient en une ligne d'état ; le détail est dans « Prévenus ». */
  function carte(zone){
    var ligneCarte = el('div', 'pa-carte'), texte = el('div'), actions = el('div', 'pa-carte-actions');
    var t = el('h3', 'ag-h', 'Who\u2019s\u00a0who');
    texte.appendChild(t);
    function dire(a, classe){ texte.appendChild(el('div', classe || '', a)); }
    var feuilles = depositedConvocFiles.filter(function(e){ return e.kind === 'feuille'; });
    if(!feuilles.length) dire(L('Aucune feuille d\u2019audience pénale à recouper', 'Kein Sitzungsblatt in Strafsachen zum Abgleich'));
    else if(_wwState === 'idle' || _wwState === 'loading') dire(L('Chargement de l\u2019annuaire…', 'Verzeichnis wird geladen…'));
    else if(_wwState === 'unavailable'){
      dire(L('Annuaire injoignable, vos feuilles ne sont pas touchées', 'Verzeichnis nicht erreichbar, Ihre Blätter bleiben unberührt'));
      var encore = el('button', 'fa-b', L('Réessayer', 'Erneut versuchen'));
      encore.type = 'button';
      encore.addEventListener('click', retryWhoswhoIndex);
      actions.appendChild(encore);
    } else {
      var groupes = _wwSummary(false), n = groupes.length, pros = groupes.filter(function(g){ return reglee(g.f); }).length;
      if(!n){
        var total = prevenus().length;
        dire(L('Aucune fiche parmi ' + total + (total > 1 ? ' prévenus' : ' prévenu'), 'Keine Karte bei ' + total + (total > 1 ? ' Angeklagten' : ' Angeklagtem')));
      } else {
        dire(n + ' ' + L(n > 1 ? 'fiches concernées' : 'fiche concernée', n > 1 ? 'Karten betroffen' : 'Karte betroffen')
          + (pros ? L(', dont ' + pros + (pros > 1 ? ' professions réglementées' : ' profession réglementée'),
              ', davon ' + pros + (pros > 1 ? ' reglementierte Berufe' : ' reglementierter Beruf')) : ''));
        var envoi = _wwSyncInfo.state === 'running' ? L('Transmission à who\u2019s\u00a0who…', 'Übermittlung an Who\u2019s\u00a0who…')
          : _wwSyncInfo.state === 'error' ? L('Non transmis à who\u2019s\u00a0who', 'Nicht an Who\u2019s\u00a0who übermittelt') + ' (' + _wwSyncInfo.msg + ')'
          : _wwSyncInfo.state === 'done' ? L('Signalé dans who\u2019s\u00a0who, à vérifier', 'In Who\u2019s\u00a0who signalisiert, zu prüfen') : '';
        if(envoi) dire(envoi, 'ag-s');
        var voir = el('button', 'fa-b', L('Voir les prévenus', 'Angeklagte ansehen'));
        voir.type = 'button';
        voir.addEventListener('click', function(){ switchAgendaTab('prevenus'); dessiner(); });
        var lien = el('a', 'fa-b', L('Vérifier dans who\u2019s\u00a0who', 'In Who\u2019s\u00a0who prüfen'));
        lien.href = WHOSWHOLU_URL + '/?cat=Justice&sub=__veille_a_verifier__';
        lien.target = '_blank';
        lien.rel = 'noopener';
        actions.appendChild(voir);
        actions.appendChild(lien);
      }
    }
    ligneCarte.appendChild(texte);
    ligneCarte.appendChild(actions);
    zone.textContent = '';
    zone.appendChild(ligneCarte);
  }

  var style = el('style');
  style.textContent = '#pa-vue{margin-top:20px}.pa-carte{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:10px 16px;margin:6px 0 18px;font-size:13.5px}'
    + '.pa-carte .ag-h{margin:0 0 4px}.pa-carte-actions{display:flex;flex-wrap:wrap;gap:8px}'
    + '#pa-vue .ag-tete.pa-tete{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:10px;align-items:start;width:100%}'
    + '.pa-gauche{display:block;min-width:0}.pa-droite{display:flex;flex-direction:column;align-items:flex-end;gap:3px;text-align:right}'
    + '.pa-point{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--filet-suivi);border:1px solid var(--text);margin-right:6px}.pa-legende{margin:4px 0 8px}'
    + '@container (max-width:380px){#pa-vue .ag-tete.pa-tete{grid-template-columns:minmax(0,1fr)}.pa-droite{flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:flex-start;margin-top:4px}}#pa-vue .fa-bloc{margin:6px 0 2px}#pa-vue .ag-ligne{padding:12px 0}'
    + '#pa-vue .pa-liste{container-type:inline-size}.pa-cols>div{min-width:0}@container (min-width:620px){.pa-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:32px;align-items:start}}';
  document.head.appendChild(style);

  racine.PrevenusAgenda = { dessiner: dessiner, carte: carte };
  installer();
})(this);
