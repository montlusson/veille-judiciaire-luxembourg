/* Onglets « Cour adm. » et « Tribunal adm. » des affaires en cours, en agenda : suivies en tête,
   cette semaine par date, le reste replié. Appelé par renderAffaires().
   Dépend des globaux du module : currentLang, _watchlist, toggleWatchlist, _wwAvocat, escHtml. */
(function(racine){
  'use strict';

  function iso(d){
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* Répartit les affaires par rapport à aujourd'hui ; la semaine finit le dimanche. */
  function repartir(liste, aujourdhui){
    var fin = new Date(aujourdhui + 'T12:00:00');
    fin.setDate(fin.getDate() + (7 - (fin.getDay() || 7)));
    var dimanche = iso(fin), g = { semaine: [], suite: [], sansDate: [], passees: [] };
    liste.forEach(function(a){
      var d = a.date_audience;
      (!d ? g.sansDate : d < aujourdhui ? g.passees : d <= dimanche ? g.semaine : g.suite).push(a);
    });
    var croissant = function(x, y){ return x.date_audience.localeCompare(y.date_audience) || x.num.localeCompare(y.num); };
    g.semaine.sort(croissant);
    g.suite.sort(croissant);
    g.passees.sort(function(x, y){ return croissant(y, x); });
    return g;
  }

  if(racine) racine.AgendaRepartir = repartir;

  if(typeof module !== 'undefined' && module.exports){ module.exports = { repartir: repartir }; return; }

  function L(fr, de){ return currentLang === 'de' ? de : fr; }
  function el(balise, classe, texte){
    var e = document.createElement(balise);
    if(classe) e.className = classe;
    if(texte != null) e.textContent = texte;
    return e;
  }
  function chambre(j){
    var m = /(\d+)/.exec(j || '');
    if(!m) return L('Tribunal adm.', 'Verwaltungsgericht');
    return L(m[1] + (m[1] === '1' ? 're' : 'e') + '\u00a0ch.', m[1] + '.\u00a0Kammer');
  }
  function quand(d, options){
    return new Date(d + 'T12:00:00').toLocaleDateString(currentLang === 'de' ? 'de-DE' : 'fr-FR', options);
  }
  /* La Cour n'a pas de chambres : le stade prend leur place sur la ligne. */
  function creer(cour){
  var idVue = cour ? 'affaires-view-cour' : 'affaires-view-tribunal';
  var etat = { texte: '', chambre: '', ouvert: {}, detail: {} };
  var affaires = [], message = '';

  function parties(a){
    var qui = a.demandeur || L('Affaire ', 'Sache ') + a.num;
    return { qui: qui, contre: a.defendeur ? L(' contre ', ' gegen ') + a.defendeur : '' };
  }

  function ligne(a, avecDate){
    var bloc = el('div', 'ag-ligne'), ouvert = !!etat.detail[a.num], p = parties(a);
    var tete = el('button', 'ag-tete');
    tete.type = 'button';
    tete.dataset.cle = 'd' + a.num;
    tete.setAttribute('aria-expanded', ouvert);
    var titre = el('span', 'ag-titre');
    titre.appendChild(el('strong', '', p.qui));
    titre.appendChild(document.createTextNode(p.contre));
    tete.appendChild(titre);
    var date = !avecDate ? '' : (a.date_audience
      ? quand(a.date_audience, { day: 'numeric', month: 'long', year: 'numeric' })
      : L('Sans date', 'Ohne Datum')) + ' · ';
    tete.appendChild(el('span', 'ag-s', date + [a.matiere, cour ? a.stade : chambre(a.juridiction)].filter(Boolean).join(' · ')));
    var essai = racine.FichesAffaires && racine.FichesAffaires.actif;
    if(essai) tete.appendChild(racine.FichesAffaires.puce(a));
    tete.addEventListener('click', function(){ etat.detail[a.num] = !ouvert; liste(); });

    var suivi = _watchlist.indexOf(a.num) !== -1;
    var bouton = el('button', 'watchlist-toggle' + (suivi ? ' watching' : ''), suivi ? L('✓ Suivi', '✓ Beobachtet') : L('Surveiller', 'Beobachten'));
    bouton.type = 'button';
    bouton.dataset.cle = 's' + a.num;
    bouton.setAttribute('aria-pressed', suivi);
    bouton.addEventListener('click', function(){ toggleWatchlist(a.num); });

    bloc.appendChild(tete);
    bloc.appendChild(bouton);
    if(ouvert){
      var detail = el('dl', 'ag-detail');
      [[L('Numéro', 'Nummer'), a.num], [L('Avocat', 'Anwalt'), a.avocat || L('non indiqué', 'nicht angegeben')],
       [L('Stade', 'Stand'), a.stade]].concat(cour ? [] : [[L('Chambre', 'Kammer'), chambre(a.juridiction)]]).forEach(function(c, i){
        detail.appendChild(el('dt', '', c[0]));
        var dd = el('dd', '', c[1] || '—');
        /* Rapprochement annuaire : HTML déjà échappé par _wwAvocat. */
        if(i === 1 && a.avocat && !essai) dd.insertAdjacentHTML('beforeend', _wwAvocat(a.avocat));
        detail.appendChild(dd);
      });
      bloc.appendChild(detail);
      var fiches = essai && racine.FichesAffaires.bloc(a);
      if(fiches) bloc.appendChild(fiches);
    }
    return bloc;
  }

  function titre(zone, texte, classe){
    var h = el('h3', 'ag-h' + (classe ? ' ' + classe : ''), texte);
    zone.appendChild(h);
  }

  function jours(zone, rangees){
    var groupe, date = '', annee = new Date().getFullYear();
    rangees.forEach(function(a){
      if(a.date_audience !== date){
        date = a.date_audience;
        var jour = el('div', 'ag-jour'), marge = el('div', 'ag-date');
        marge.appendChild(el('strong', '', quand(date, { day: 'numeric' }).replace('.', '')));
        var mois = quand(date, { month: 'short' });
        if(Number(date.slice(0, 4)) !== annee) mois += ' ' + date.slice(0, 4);
        marge.appendChild(el('span', '', quand(date, { weekday: 'short' })));
        marge.appendChild(el('span', '', mois));
        groupe = el('div');
        jour.appendChild(marge);
        jour.appendChild(groupe);
        zone.appendChild(jour);
      }
      groupe.appendChild(ligne(a, false));
    });
  }

  function repli(zone, cle, texte, rangees, parDate, ouvertDoffice){
    if(!rangees.length) return;
    var ouvert = cle in etat.ouvert ? etat.ouvert[cle] : !!ouvertDoffice;
    var b = el('button', 'ag-repli');
    b.type = 'button';
    b.dataset.cle = 'r' + cle;
    b.setAttribute('aria-expanded', ouvert);
    b.appendChild(el('span', '', texte + ' · ' + rangees.length));
    b.appendChild(el('span', '', ouvert ? L('Masquer', 'Ausblenden') : L('Afficher', 'Anzeigen')));
    b.addEventListener('click', function(){ etat.ouvert[cle] = !ouvert; liste(); });
    zone.appendChild(b);
    if(!ouvert) return;
    if(parDate) jours(zone, rangees);
    else rangees.forEach(function(a){ zone.appendChild(ligne(a, true)); });
  }

  function liste(){
    var racineVue = document.getElementById(idVue);
    var zone = racineVue.querySelector('.ag-liste'), info = racineVue.querySelector('.ag-info');
    var actif = zone.contains(document.activeElement) ? document.activeElement.dataset.cle : null;
    zone.textContent = '';
    info.textContent = '';
    if(message){ zone.appendChild(el('p', 'ag-vide', message)); return; }

    var mot = etat.texte.trim().toLowerCase();
    var vues = affaires.filter(function(a){
      return (!etat.chambre || (a.juridiction || '') === etat.chambre)
        && (!mot || [a.num, a.demandeur, a.defendeur, a.matiere, a.avocat].join(' ').toLowerCase().indexOf(mot) !== -1);
    });
    var depot = affaires.reduce(function(m, a){ return a.updated_at && a.updated_at > m ? a.updated_at : m; }, '');
    info.textContent = vues.length + ' ' + L(vues.length > 1 ? 'affaires' : 'affaire', vues.length === 1 ? 'Sache' : 'Sachen')
      + (depot ? L(' · dernier dépôt de convocations le ', ' · letzte Ladung hinterlegt am ')
        + quand(depot.slice(0, 10), { day: 'numeric', month: 'long' }) : '');
    if(cour){
      [['Plaidoirie', 'plaidoirie', 'plaidoiries', 'mündliche Verhandlung', 'mündliche Verhandlungen'],
       ['Mise en état', 'mise en état', 'mises en état', 'Verfahrensvorbereitung', 'Verfahrensvorbereitungen'],
       ['Délibéré', 'délibéré', 'délibérés', 'Beratung', 'Beratungen']].forEach(function(st){
        var n = vues.filter(function(a){ return a.stade === st[0]; }).length;
        if(n) info.textContent += ' · ' + n + ' ' + L(n > 1 ? st[2] : st[1], n === 1 ? st[3] : st[4]);
      });
    }

    if(racine.FichesAffaires && racine.FichesAffaires.actif)
      zone.appendChild(el('p', 'ag-s fa-bilan', racine.FichesAffaires.bilan(vues)));

    if(!vues.length){
      zone.appendChild(el('p', 'ag-vide', affaires.length
        ? L('Aucune affaire ne correspond à ce filtre', 'Keine Sache entspricht diesem Filter')
        : cour ? L('Aucune affaire de la Cour dans les convocations déposées', 'Keine Sache des Verwaltungsgerichtshofs in den hinterlegten Ladungen')
          : L('Aucune affaire du Tribunal dans les convocations déposées', 'Keine Sache des Gerichts in den hinterlegten Ladungen')));
    } else {
      var g = repartir(vues, iso(new Date()));
      if(mot){
        titre(zone, L('Résultats', 'Treffer'));
        g.semaine.concat(g.suite, g.sansDate, g.passees).forEach(function(a){ zone.appendChild(ligne(a, true)); });
      } else {
        var suivies = vues.filter(function(a){ return _watchlist.indexOf(a.num) !== -1; });
        if(suivies.length){
          titre(zone, L('Suivies par la rédaction', 'Von der Redaktion beobachtet'), 'ag-suivi');
          suivies.forEach(function(a){ zone.appendChild(ligne(a, true)); });
        }
        titre(zone, L('Cette semaine', 'Diese Woche') + ' · ' + g.semaine.length);
        if(g.semaine.length) jours(zone, g.semaine);
        else zone.appendChild(el('p', 'ag-vide', L('Aucune audience connue cette\u00a0semaine', 'Keine bekannte Verhandlung in dieser\u00a0Woche')));
        repli(zone, 'suite', L('Semaines suivantes', 'Folgende Wochen'), g.suite, true, !g.semaine.length);
        repli(zone, 'sansDate', L('Date non renseignée', 'Ohne Datum'), g.sansDate, false);
        repli(zone, 'passees', L('Audiences passées', 'Vergangene Verhandlungen'), g.passees, true);
      }
    }
    if(actif){
      var cible = zone.querySelector('[data-cle="' + CSS.escape(actif) + '"]');
      if(cible) cible.focus({ preventScroll: true });
    }
  }

  function dessiner(recues, etatChargement){
    var vue = document.getElementById(idVue);
    if(!vue) return;
    affaires = recues;
    message = etatChargement || '';
    if(!vue.querySelector('.ag-liste')){
      var barre = el('div', 'ag-barre'), champ = el('input', 'ag-filtre'), choix = el('select', 'ag-chambre');
      champ.type = 'search';
      champ.addEventListener('input', function(){ etat.texte = champ.value; liste(); });
      choix.addEventListener('change', function(){ etat.chambre = choix.value; liste(); });
      barre.appendChild(champ);
      barre.appendChild(choix);
      var info = el('p', 'ag-s ag-info'), mention = el('p', 'ag-s ag-mention');
      info.setAttribute('aria-live', 'polite');
      vue.textContent = '';
      vue.appendChild(barre);
      vue.appendChild(info);
      vue.appendChild(mention);
      vue.appendChild(el('div', 'ag-liste'));
    }
    vue.querySelector('.ag-mention').textContent = L('Surveiller une affaire la rend visible à toute la\u00a0rédaction', 'Eine beobachtete Sache ist für die ganze Redaktion\u00a0sichtbar');
    var filtre = vue.querySelector('.ag-filtre'), select = vue.querySelector('.ag-chambre');
    filtre.placeholder = L('Nom, matière, avocat ou numéro', 'Name, Sachgebiet, Anwalt oder Nummer');
    filtre.setAttribute('aria-label', L('Filtrer les affaires', 'Sachen filtern'));
    select.setAttribute('aria-label', L('Chambre', 'Kammer'));
    var chambres = cour ? [] : Array.from(new Set(recues.map(function(a){ return a.juridiction || ''; }).filter(Boolean))).sort();
    if(chambres.indexOf(etat.chambre) === -1) etat.chambre = '';
    select.textContent = '';
    [''].concat(chambres).forEach(function(c){
      var o = el('option', '', c ? chambre(c) : L('Toutes les chambres', 'Alle Kammern'));
      o.value = c;
      select.appendChild(o);
    });
    select.value = etat.chambre;
    select.hidden = cour;
    liste();
  }

  return { dessiner: dessiner };
  }

  racine.AgendaCour = creer(true);
  racine.AgendaTribunal = creer(false);
})(this);
