/* Essai (?essai=fiches) : un onglet « Prévenus » de la page Audiences les montre par date, comme les
   affaires en cours ; la page de dépôt ne change pas.
   Dépend des globaux du module : currentLang, depositedConvocFiles, whoswhoMatches, _wwState,
   switchAgendaTab, _wwSummary, _wwSyncInfo, retryWhoswhoIndex, FichesAffaires, AgendaRepartir, WHOSWHOLU_URL, escHtml. */
(function(racine){
  'use strict';
  if(!racine.FichesAffaires || !racine.FichesAffaires.actif) return;

  var etat = { texte: '', filtre: 'tous', ouvert: {}, detail: {}, page: {}, mois: '', jour: '', parJour: 10 };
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
            preventions: p.preventions || '', jugement: p.jugement || '', entry: entry, fiches: whoswhoMatches(p.nom),
            acc: racine.Accusations.de(p.preventions, p.nom, currentLang === 'de') };
        });
      });
    });
    return Object.keys(vus).map(function(k){ return vus[k]; });
  }

  /* Pastilles rondes pour les qualités du who's who (professions réglementées en trait épais),
     rectangles à filet pour les accusations relevées dans la prévention. */
  function cartouche(x){
    var fiches = x.fiches, droite = el('span', 'pa-droite'), vues = [];
    fiches.forEach(function(m){
      racine.FichesAffaires.qualites(m.f).forEach(function(t){
        if(vues.indexOf(t) !== -1) return;
        vues.push(t);
        droite.appendChild(el('span', 'fa-puce' + (reglee(m.f) ? ' fa-pro' : ''), t));
      });
    });
    if(fiches.length && !vues.length) droite.appendChild(el('span', 'fa-puce', L('Fiche', 'Karte')));
    x.acc.forEach(function(t){ droite.appendChild(el('span', 'pa-acc', t)); });
    if(fiches.length) droite.appendChild(el('span', 'ag-s', fiches.length > 1
      ? fiches.length + L(' personnes possibles', ' mögliche Personen') : L('à vérifier', 'zu prüfen')));
    return droite;
  }

  function ligne(x, avecDate, zoneCle){
    var id = zoneCle + x.cle, ouvert = !!etat.detail[id], bloc = el('div', 'ag-ligne'), tete = el('button', 'ag-tete pa-tete');
    tete.type = 'button';
    tete.dataset.cle = id;
    tete.setAttribute('aria-expanded', ouvert);
    var gauche = el('span', 'pa-gauche'), titre = el('span', 'ag-titre');
    titre.appendChild(el('strong', '', x.num));
    gauche.appendChild(titre);
    var date = avecDate && x.date_audience ? quand(x.date_audience, { day: 'numeric', month: 'long', year: 'numeric' }) : '';
    gauche.appendChild(el('span', 'ag-s', [date, x.chambre, x.heure].filter(Boolean).join(' · ')));
    tete.appendChild(gauche);
    if(potentiel(x)) tete.appendChild(cartouche(x));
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
        p.appendChild(el('div', 'ag-s', [racine.FichesAffaires.qualites(m.f).join(', '), m.f.headline].filter(Boolean).join(' · ')));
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
      if(potentiel(x) && x.date_audience)
        zone.appendChild(exporter([x], L('Ajouter au calendrier (.ics)', 'Zum Kalender hinzufügen (.ics)'), 'audience-' + x.date_audience + '.ics', 'ics' + id));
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

  /* Dix cas par page, avec « Retour » et « Suivant ». */
  var PAR_PAGE = 10;
  function pages(zone, cle, liste, avecDate, zoneCle, taille){
    var par = taille || PAR_PAGE, n = Math.max(1, Math.ceil(liste.length / par)), p = Math.min(etat.page[cle] || 0, n - 1);
    liste.slice(p * par, (p + 1) * par).forEach(function(x){ zone.appendChild(ligne(x, avecDate, zoneCle)); });
    if(n === 1) return;
    var nav = el('div', 'pa-pages');
    function bouton(texte, vers, nom){
      var b = el('button', 'fa-b', texte);
      b.type = 'button';
      b.dataset.cle = 'g' + cle + nom;
      b.disabled = vers < 0 || vers >= n;
      b.addEventListener('click', function(){ etat.page[cle] = vers; dessiner(); });
      return b;
    }
    nav.appendChild(bouton(L('‹ Retour', '‹ Zurück'), p - 1, 'r'));
    nav.appendChild(el('span', 'ag-s', L('Page ', 'Seite ') + (p + 1) + L(' sur ', ' von ') + n));
    nav.appendChild(bouton(L('Suivant ›', 'Weiter ›'), p + 1, 's'));
    zone.appendChild(nav);
  }

  function aFiche(x){ return x.fiches.length > 0; }
  function aAccusation(x){ return x.acc.length > 0; }
  function potentiel(x){ return aFiche(x) || aAccusation(x); }
  function autre(x){ return !potentiel(x); }

  /* Calendrier du mois : tous les cas potentiels, ● fiche who's who, ■ accusation relevée. */
  function calendrier(zone, tous){
    var aujourdhui = iso(new Date()), parDate = {};
    tous.forEach(function(x){ if(x.date_audience) (parDate[x.date_audience] = parDate[x.date_audience] || []).push(x); });
    var dates = Object.keys(parDate).sort(), suivies = dates.filter(function(d){ return parDate[d].some(potentiel); });
    /* Le calendrier s'ouvre sur aujourd'hui et ne remonte pas avant le mois en cours. */
    var courant = aujourdhui.slice(0, 7), mois = etat.mois > courant ? etat.mois : courant;
    var jour = etat.jour && etat.jour.slice(0, 7) === mois ? etat.jour
      : mois === courant ? aujourdhui
      : (suivies.concat(dates).filter(function(d){ return d.slice(0, 7) === mois; })[0] || '');

    titre(zone, L('Calendrier des cas potentiels', 'Kalender der möglichen Fälle'));
    var tete = el('div', 'pa-mois'), premier = new Date(mois + '-01T12:00:00');
    function aller(pas, texte, nom){
      var b = el('button', 'fa-b', pas < 0 ? '‹' : '›');
      b.type = 'button';
      b.dataset.cle = 'm' + pas;
      b.setAttribute('aria-label', nom);
      b.disabled = pas < 0 && mois <= courant;
      b.addEventListener('click', function(){
        var d = new Date(premier); d.setMonth(d.getMonth() + pas);
        etat.mois = iso(d).slice(0, 7); etat.jour = ''; etat.page.jour = etat.page.autres = 0; dessiner();
      });
      return b;
    }
    tete.appendChild(aller(-1, '‹', L('Mois précédent', 'Voriger Monat')));
    tete.appendChild(el('strong', '', quand(mois + '-01', { month: 'long', year: 'numeric' })));
    tete.appendChild(aller(1, '›', L('Mois suivant', 'Nächster Monat')));
    zone.appendChild(tete);

    var grille = el('div', 'pa-grille');
    for(var j = 0; j < 7; j++) grille.appendChild(el('span', 'pa-sem', quand('2027-02-0' + (j + 1), { weekday: 'short' })));
    for(var v = (premier.getDay() + 6) % 7; v > 0; v--) grille.appendChild(el('span'));
    var nb = new Date(premier.getFullYear(), premier.getMonth() + 1, 0).getDate();
    for(var k = 1; k <= nb; k++){
      var d = mois + '-' + String(k).padStart(2, '0'), l = parDate[d];
      var classe = 'pa-jour' + (d === aujourdhui ? ' pa-auj' : '');
      if(!l){ grille.appendChild(el('span', classe, String(k))); continue; }
      var n = l.filter(aFiche).length, m = l.filter(aAccusation).length, b = el('button', classe + (n || m ? ' pa-suivi' : ''));
      b.type = 'button';
      b.dataset.cle = 'j' + d;
      b.dataset.jour = d;
      b.setAttribute('aria-pressed', d === jour);
      b.setAttribute('aria-label', quand(d, { day: 'numeric', month: 'long' }) + ', ' + (n || m
        ? [n ? n + L(' avec fiche', ' mit Karte') : '', m ? m + L(' avec accusation', ' mit Vorwurf') : ''].filter(Boolean).join(', ')
        : L('audience sans cas à suivre', 'Verhandlung ohne Fall im Blick')));
      b.appendChild(el('span', '', String(k)));
      if(n) b.appendChild(el('span', 'pa-nb', '●' + n));
      if(m) b.appendChild(el('span', 'pa-nb', '■' + m));
      if(!n && !m) b.appendChild(el('span', 'pa-nb', '–'));
      b.addEventListener('click', function(){
        etat.mois = mois; etat.jour = this.dataset.jour; etat.page.jour = etat.page.autres = 0; dessiner();
      });
      grille.appendChild(b);
    }
    zone.appendChild(grille);
    zone.appendChild(el('p', 'ag-s', L('● fiche personnalités · ■ accusation à\u00a0relever', '● Persönlichkeitenkarte · ■\u00a0Vorwurf')));

    if(jour){
      var duJour = parDate[jour] || [], avec = duJour.filter(potentiel), autres = duJour.filter(autre);
      titre(zone, quand(jour, { weekday: 'long', day: 'numeric', month: 'long' }));
      if(!duJour.length) zone.appendChild(el('p', 'ag-vide', L('Aucune audience connue ce\u00a0jour', 'Keine bekannte Verhandlung an diesem\u00a0Tag')));
      pages(zone, 'jour', avec, false, 'j', etat.parJour);
      if(autres.length) repli(zone, 'autres' + jour, autres.length + ' ' + (autres.length > 1
        ? L('autres prévenus', 'weitere Angeklagte') : L('autre prévenu', 'weiterer Angeklagter')), false,
        function(){ pages(zone, 'autres', autres, false, 'j', etat.parJour); });
    } else zone.appendChild(el('p', 'ag-vide', L('Aucune audience connue ce\u00a0mois', 'Keine bekannte Verhandlung in diesem\u00a0Monat')));

    var sansDate = tous.filter(function(x){ return !x.date_audience; });
    if(sansDate.length) repli(zone, 'sansDate', L('Date non renseignée', 'Ohne Datum') + ' · ' + sansDate.length, false,
      function(){ pages(zone, 'sansDate', sansDate.filter(potentiel).concat(sansDate.filter(autre)), false, 'j'); });
    var aVenir = tous.filter(function(x){ return potentiel(x) && x.date_audience >= aujourdhui; });
    var pied = el('div', 'pa-pied');
    pied.appendChild(exporter(aVenir, L('Exporter les cas à venir (.ics) · ', 'Kommende Fälle exportieren (.ics) · ') + aVenir.length,
      'cas-potentiels-' + aujourdhui + '.ics', 'ics'));
    zone.appendChild(pied);
  }

  /* Calendrier .ics, partagé ou personnel. Chaque entrée dit que le rapprochement reste à vérifier. */
  function exporter(rangees, texte, fichier, cle){
    var b = el('button', 'fa-b', texte);
    b.type = 'button';
    b.dataset.cle = cle;
    b.disabled = !rangees.length;
    b.addEventListener('click', function(){
      racine.IcsPrevenus.telecharger(rangees.map(function(x){
        var qui = x.fiches.map(function(m){ return (m.f.first + ' ' + m.f.last).trim() + ', ' + racine.FichesAffaires.qualites(m.f).join(', '); });
        /* Les accusations restent hors du fichier, comme les préventions. */
        return { cle: x.cle, date: x.date_audience, heure: x.heure, lieu: x.chambre,
          titre: L('Audience à vérifier · ', 'Verhandlung, zu prüfen · ') + x.num,
          description: qui.length
            ? L('Cas potentiel, un même nom ne prouve pas qu\u2019il s\u2019agit de la même personne', 'Möglicher Fall, ein gleicher Name beweist nicht, dass es dieselbe Person ist') + '\n' + qui.join('\n')
            : L('Cas potentiel, à vérifier sur la feuille d\u2019audience', 'Möglicher Fall, im Sitzungsblatt zu prüfen') };
      }), fichier);
    });
    return b;
  }

  function liste(zone){
    /* Tout part du jour de consultation : les audiences passées restent dans « Recherche ». */
    var jourJ = iso(new Date()), tous = prevenus().filter(function(x){ return !x.date_audience || x.date_audience >= jourJ; });
    var mot = etat.texte.trim().toLowerCase();
    var vus = tous.filter(function(x){ return !mot || (x.num + ' ' + x.preventions + ' ' + x.chambre).toLowerCase().indexOf(mot) !== -1; });
    var info = el('p', 'ag-s', vus.length + ' ' + L(vus.length > 1 ? 'prévenus à venir' : 'prévenu à venir', vus.length === 1 ? 'kommender Angeklagter' : 'kommende Angeklagte'));
    if(_wwState === 'loading' || _wwState === 'idle') info.textContent += L(' · chargement des fiches…', ' · Karten werden geladen…');
    if(_wwState === 'unavailable') info.textContent += L(' · Personnalités inaccessible', ' · Persönlichkeiten nicht erreichbar');
    info.setAttribute('aria-live', 'polite');
    zone.appendChild(info);
    if(!vus.length){
      zone.appendChild(el('p', 'ag-vide', tous.length
        ? L('Aucun prévenu ne correspond à ce filtre', 'Kein Angeklagter entspricht diesem Filter')
        : L('Aucune audience à venir dans les feuilles déposées', 'Keine kommende Verhandlung in den hinterlegten Blättern')));
      return;
    }
    var g = racine.AgendaRepartir(vus, iso(new Date()));
    var tries = g.semaine.concat(g.suite, g.sansDate, g.passees);
    if(mot){
      titre(zone, L('Résultats', 'Treffer') + ' · ' + tries.length);
      pages(zone, 'mot', tries, true, 'm');
      return;
    }
    /* Grand écran : à gauche ce qu'il faut suivre, à droite le calendrier. */
    var cols = el('div', 'pa-cols'), suivre = el('div'), droite = el('div');
    cols.appendChild(suivre);
    cols.appendChild(droite);
    zone.appendChild(cols);
    colonneSuivre(suivre, tries);
    calendrier(droite, tous);
    ajuster(cols, suivre, droite, tous);
  }

  /* En deux colonnes, la droite ne descend pas plus bas que la gauche : on réduit sa liste de noms.
     Une fiche ouverte à droite ne change pas le découpage, pour ne pas la faire changer de page. */
  function ajuster(cols, suivre, droite, tous){
    var ouverte = Object.keys(etat.detail).some(function(k){ return k.charAt(0) === 'j' && etat.detail[k]; });
    if(ouverte || !suivre.offsetHeight || getComputedStyle(cols).display !== 'grid') return;
    /* On mesure les hauteurs naturelles ; ensuite la grille les étire à la même hauteur. */
    cols.style.alignItems = 'start';
    /* La mesure se fait sur la première page : une dernière page, plus courte, fausserait le compte. */
    var page = etat.page.jour, pageAutres = etat.page.autres;
    etat.page.jour = etat.page.autres = 0;
    function refaire(){ droite.textContent = ''; calendrier(droite, tous); }
    for(var n = PAR_PAGE; n >= 1; n--){
      etat.parJour = n;
      refaire();
      if(droite.offsetHeight <= suivre.offsetHeight) break;
    }
    etat.parJour = Math.max(n, 1);
    etat.page.jour = page;
    etat.page.autres = pageAutres;
    if(page || pageAutres) refaire();
    cols.style.alignItems = '';
  }

  /* Cas potentiels : audiences à venir du mois en cours seulement, professions réglementées d'abord.
     Les autres mois et le passé restent dans le calendrier et la recherche. */
  function colonneSuivre(zone, tries){
    var pro = function(x){ return x.fiches.some(function(m){ return reglee(m.f); }); };
    var jourJ = iso(new Date()), tous = tries.filter(function(x){
      return potentiel(x) && x.date_audience >= jourJ && x.date_audience.slice(0, 7) === jourJ.slice(0, 7);
    });
    var choix = [['tous', L('Tous', 'Alle'), tous], ['fiche', '● ' + L('Personnalités', 'Persönlichkeiten'), tous.filter(aFiche)],
      ['acc', '■ ' + L('Accusation', 'Vorwurf'), tous.filter(aAccusation)]];
    var avec = choix.filter(function(c){ return c[0] === etat.filtre; })[0][2];
    var rangees = avec.filter(pro).concat(avec.filter(function(x){ return !pro(x); }));
    titre(zone, L('Cas potentiels à suivre', 'Mögliche Fälle im Blick') + ' · ' + tous.length, 'ag-suivi');
    zone.appendChild(el('p', 'ag-s', L('Audiences à venir en ', 'Kommende Verhandlungen im ') + quand(jourJ, { month: 'long', year: 'numeric' })));
    var filtres = el('div', 'pa-filtres');
    choix.forEach(function(c){
      var b = el('button', 'fa-b', c[1] + ' · ' + c[2].length);
      b.type = 'button';
      b.dataset.cle = 'f' + c[0];
      b.setAttribute('aria-pressed', etat.filtre === c[0]);
      b.addEventListener('click', function(){ etat.filtre = c[0]; etat.page.suivre = 0; dessiner(); });
      filtres.appendChild(b);
    });
    zone.appendChild(filtres);
    if(!rangees.length) zone.appendChild(el('p', 'ag-vide', L('Aucun cas à venir ce\u00a0mois pour ce\u00a0choix', 'Kein kommender Fall in diesem\u00a0Monat für diese\u00a0Auswahl')));
    pages(zone, 'suivre', rangees, true, 'p');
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
    champ.addEventListener('input', function(){ etat.texte = champ.value; etat.page = {}; dessiner(); });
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
    var t = el('h3', 'ag-h', L('Personnalités', 'Persönlichkeiten'));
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
        var envoi = _wwSyncInfo.state === 'running' ? L('Transmission à Personnalités…', 'Übermittlung an Persönlichkeiten…')
          : _wwSyncInfo.state === 'error' ? L('Non transmis à Personnalités', 'Nicht an Persönlichkeiten übermittelt') + ' (' + _wwSyncInfo.msg + ')'
          : _wwSyncInfo.state === 'done' ? L('Signalé dans Personnalités, à vérifier', 'In Persönlichkeiten signalisiert, zu prüfen') : '';
        if(envoi) dire(envoi, 'ag-s');
        var voir = el('button', 'fa-b', L('Voir les prévenus', 'Angeklagte ansehen'));
        voir.type = 'button';
        voir.addEventListener('click', function(){ switchAgendaTab('prevenus'); dessiner(); });
        var lien = el('a', 'fa-b', L('Vérifier dans Personnalités', 'In Persönlichkeiten prüfen'));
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
  style.textContent = '.pa-pages{display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:1px solid var(--card-border);padding:10px 0}.pa-pages .fa-b:disabled{opacity:.4;cursor:default}'
    + '.pa-mois{display:flex;align-items:center;justify-content:space-between;margin:8px 0;text-transform:capitalize}'
    + '.pa-grille{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px}.pa-sem{font-size:12px;color:var(--text-muted);text-align:center}'
    + '.pa-jour{display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:44px;border:1px solid transparent;border-radius:8px;font:inherit;font-size:13px;color:var(--text-muted);background:none;padding:0}'
    + 'button.pa-jour{cursor:pointer;color:var(--text);border-color:var(--card-border)}button.pa-jour.pa-suivi{border:2px solid var(--filet-suivi)}'
    + '.pa-jour.pa-auj{text-decoration:underline;font-weight:700}button.pa-jour[aria-pressed="true"]{background:var(--text);color:var(--card-bg);border-color:var(--text)}.pa-nb{font-size:12px;font-weight:700;line-height:1}'
    + '#pa-vue{margin-top:20px}.pa-carte{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-end;gap:10px 16px;margin:6px 0 18px;font-size:13.5px}'
    + '.pa-carte .ag-h{margin:0 0 4px}.pa-carte-actions{display:flex;flex-wrap:wrap;gap:8px}'
    + '#pa-vue .ag-tete.pa-tete{display:grid;grid-template-columns:minmax(0,1fr) auto;column-gap:10px;align-items:start;width:100%}'
    + '.pa-gauche{display:block;min-width:0}.pa-droite{display:flex;flex-direction:column;align-items:flex-end;gap:3px;text-align:right}'
    + '.pa-acc{display:inline-block;font-size:11px;font-weight:700;padding:1px 8px;border:1px solid var(--text);border-left-width:5px;border-radius:2px}'
    + '.pa-filtres{display:flex;flex-wrap:wrap;gap:10px;margin:0 0 14px}.pa-filtres .fa-b[aria-pressed="true"]{border:2px solid var(--text);font-weight:700}'
    + '@container (max-width:380px){#pa-vue .ag-tete.pa-tete{grid-template-columns:minmax(0,1fr)}.pa-droite{flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:flex-start;margin-top:4px}}#pa-vue .fa-bloc{margin:6px 0 2px}#pa-vue .ag-ligne{padding:12px 0}'
    + '#pa-vue .pa-liste{container-type:inline-size}.pa-cols>div{min-width:0}@container (min-width:620px){.pa-cols{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:16px;align-items:stretch}}'
    + '.pa-cols>div{display:flex;flex-direction:column;border:1px solid var(--card-border);border-radius:12px;padding:14px 16px}.pa-cols>div>.ag-h{align-self:flex-start}'
    + '.pa-cols>div>.pa-pied,.pa-cols>div:first-child>.pa-pages:last-child{margin-top:auto}.pa-mois .fa-b:disabled{opacity:.3;cursor:default}.pa-pied{padding-top:12px}.pa-pied .fa-b:disabled{opacity:.4;cursor:default}@container (max-width:619px){.pa-cols>div+div{margin-top:16px}}';
  document.head.appendChild(style);

  var attente, largeur = racine.innerWidth;
  racine.addEventListener('resize', function(){
    if(racine.innerWidth === largeur) return;
    largeur = racine.innerWidth;
    clearTimeout(attente);
    attente = setTimeout(function(){ etat.parJour = PAR_PAGE; etat.page.jour = etat.page.autres = 0; dessiner(); }, 150);
  });

  racine.PrevenusAgenda = { dessiner: dessiner, carte: carte };
  installer();
})(this);
