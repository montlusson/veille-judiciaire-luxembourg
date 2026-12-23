/* Essai du lien affaires en cours / whoswho-lu. Invisible tant qu'on n'ajoute pas ?essai=fiches
   à l'adresse (?essai=non le retire). Les réponses « oui / non » restent dans ce navigateur.
   Dépend des globaux du module : currentLang, whoswhoMatches, loadWhoswhoIndex, _wwState,
   renderAffaires, escHtml, WHOSWHOLU_URL. */
(function(racine){
  'use strict';
  var CIVILITE = /^(Me|Maître|Monsieur|Madame|M\.|Mme|Dr\.?)\s+/i;
  var SOCIETE = /(^|\s)(s\.?à r\.?l|sàrl|sarl|s\.a\.|sa$|asbl|a\.s\.b\.l|société|commune|ville|administration|ministère|syndicat|fondation|établissement|état)(?=[\s.,]|$)/i;

  /* Noms comparables d'un champ « partie » ou « avocat » : "NOM Prénom", un ou plusieurs. */
  function noms(champ){
    return String(champ || '').split(/\s*[,;]\s*/).map(function(n){
      var par = n.match(/\((?:Me\s+|Maître\s+)([^)]+)\)/);
      return (par ? par[1] : n).replace(CIVILITE, '').replace(/\s+et consorts.*$/i, '').trim();
    }).filter(Boolean);
  }
  /* 'personne' : NOM en capitales puis prénom ; 'societe' ; 'autre' : format non reconnu. */
  function genre(nom){
    if(SOCIETE.test(nom)) return 'societe';
    var mots = nom.replace(/\([^)]*\)/g, ' ').split(/\s+/).filter(Boolean), i = 0;
    while(i < mots.length && mots[i] === mots[i].toLocaleUpperCase('fr') && /\p{L}/u.test(mots[i])) i++;
    return i > 0 && i < mots.length ? 'personne' : 'autre';
  }

  /* Professions réglementées, lues dans la catégorie et l'intitulé de la fiche. */
  var PROFESSION = /avocat|b[âa]tonnier|m[ée]decin|dentiste|pharmacien|notaire|huissier|architecte|ing[ée]nieur[- ]conseil|expert[- ]comptable|r[ée]viseur/i;
  function reglementee(f){ return f.cat === 'Professions réglementées' || PROFESSION.test((f.cat || '') + ' ' + (f.headline || '')); }

  /* Sous-catégorie du who's who → libellé [masculin, féminin]. Le féminin n'est repris que si
     la fiche l'écrit elle-même dans son intitulé ; une sous-catégorie absente d'ici est affichée telle quelle. */
  var QUALITES = {
    'Élus locaux': ['Élu local', 'Élue locale'], 'Chambre des députés': ['Député', 'Députée'], 'Gouvernement': ['Membre du gouvernement'],
    'Cabinet ministériel': ['Cabinet ministériel'], 'Chefs de service': ['Fonctionnaire · chef de service', 'Fonctionnaire · cheffe de service'],
    'Directeurs d\'administration': ['Fonctionnaire · directeur d\'administration', 'Fonctionnaire · directrice d\'administration'],
    'Premiers conseillers': ['Fonctionnaire · premier conseiller', 'Fonctionnaire · première conseillère'],
    'Conseillers': ['Conseiller', 'Conseillère'], 'Médecins': ['Médecin'], 'Avocats': ['Avocat', 'Avocate'],
    'Experts-comptables': ['Expert-comptable', 'Experte-comptable'], 'Médecins-dentistes': ['Médecin-dentiste'],
    'Architectes/Ingénieurs-conseils': ['Architecte ou ingénieur-conseil'], 'Pharmaciens': ['Pharmacien', 'Pharmacienne'],
    'Radiés': ['Radié du tableau', 'Radiée du tableau'], 'Réviseurs d\'entreprises agréés': ['Réviseur d\'entreprises', 'Réviseuse d\'entreprises'],
    'Notaires': ['Notaire'], 'Huissiers de justice': ['Huissier de justice', 'Huissière de justice'],
    'Juridictions judiciaires': ['Justice judiciaire'], 'Juridictions administratives': ['Justice administrative'],
    'Juridictions internationales': ['Juridiction internationale'], 'Syndicats': ['Syndicat'],
    'Organisations patronales': ['Organisation patronale'], 'Principaux employeurs': ['Grand employeur'],
    'Entrepreneurs': ['Entrepreneur', 'Entrepreneuse'], 'Banques/Assurances': ['Banque ou assurance']
  };
  /* Une même sous-catégorie s'écrit de deux façons dans les données. */
  QUALITES['Chambre des Députés'] = QUALITES['Chambre des députés'];

  /* Qualités à afficher, de la plus précise à défaut : sous-catégories, profession lue, catégorie. */
  function qualites(f){
    var intitule = (f.headline || '').toLowerCase(), liste = [];
    (f.sub || []).forEach(function(s){
      var q = QUALITES[s], libelle = !q ? (s === 'Institutions' || s === 'Santé' ? f.cat + ' · ' + s : s)
        : q[1] && intitule.indexOf(q[1].split(' · ').pop().split(' ')[0].toLowerCase()) !== -1 ? q[1] : q[0];
      if(liste.indexOf(libelle) === -1) liste.push(libelle);
    });
    if(!liste.length){ var repli = profession(f) || f.cat; if(repli) liste.push(repli); }
    return liste;
  }

  /* Libellé court de la profession, tel que la fiche l'écrit (« Avocate », « Médecin »). */
  function profession(f){
    var motif = new RegExp('(?:' + PROFESSION.source + ')[a-zàâéèêëîïôûùç]*', 'i');
    var m = motif.exec(f.headline || '') || motif.exec(f.cat || '');
    if(!m) return '';
    var mot = m[0].replace(/s$/i, '');
    return mot.charAt(0).toUpperCase() + mot.slice(1).toLowerCase();
  }

  if(typeof module !== 'undefined' && module.exports){ module.exports = { noms: noms, genre: genre, reglementee: reglementee, profession: profession, qualites: qualites }; return; }

  var CLE = 'vj_essai_fiches', REPONSES = 'vj_essai_reponses';
  var demande = new URLSearchParams(location.search).get('essai');
  if(demande === 'fiches') localStorage.setItem(CLE, '1');
  if(demande === 'non') localStorage.removeItem(CLE);
  var actif = localStorage.getItem(CLE) === '1';

  function L(fr, de){ return currentLang === 'de' ? de : fr; }
  function el(balise, classe, texte){
    var e = document.createElement(balise);
    if(classe) e.className = classe;
    if(texte != null) e.textContent = texte;
    return e;
  }
  function reponses(){ try{ return JSON.parse(localStorage.getItem(REPONSES)) || {}; }catch(e){ return {}; } }
  function repondre(cle, val){
    var r = reponses();
    if(val) r[cle] = val; else delete r[cle];
    localStorage.setItem(REPONSES, JSON.stringify(r));
    renderAffaires();
  }

  /* Une entrée par (personne de l'affaire, fiche possible). */
  function trouver(a){
    var r = reponses(), liste = [];
    [['demandeur', L('Partie demanderesse', 'Klägerseite')], ['defendeur', L('Partie défenderesse', 'Beklagtenseite')],
     ['avocat', L('Avocat', 'Anwalt')]].forEach(function(role){
      noms(a[role[0]]).forEach(function(n){
        if(genre(n) !== 'personne') return;
        whoswhoMatches(n).forEach(function(m){
          var cle = a.num + '|' + n + '|' + m.f.id;
          /* Un avocat qui représente un client est identifié par sa fonction : rien à vérifier. */
          var mandat = role[0] === 'avocat';
          liste.push({ cle: cle, nom: n, role: role[1], f: m.f, exact: m.exact, mandat: mandat, pro: !mandat && reglementee(m.f), etat: mandat ? '' : (r[cle] || '') });
        });
      });
    });
    return liste;
  }

  /* Marque d'un prévenu (feuilles pénales) dont le nom correspond à une profession réglementée. */
  function marquePrevenu(nom){
    if(!actif || !whoswhoMatches(nom).some(function(m){ return reglementee(m.f); })) return '';
    return '<span class="fa-puce fa-pro">' + escHtml(L('Profession réglementée, à vérifier', 'Reglementierter Beruf, zu prüfen')) + '</span>';
  }

  function puce(a){
    var t = trouver(a).filter(function(x){ return !x.mandat; }), ok = t.filter(function(x){ return x.etat === 'oui'; }).length,
        doute = t.filter(function(x){ return !x.etat; }).length, zone = el('span', 'fa-puces');
    if(t.some(function(x){ return x.pro && x.etat !== 'non'; }))
      zone.appendChild(el('span', 'fa-puce fa-pro', L('Profession réglementée partie à l\u2019affaire', 'Reglementierter Beruf als Partei')));
    if(ok) zone.appendChild(el('span', 'fa-puce ok', ok + ' ' + L(ok > 1 ? 'fiches' : 'fiche', ok > 1 ? 'Karten' : 'Karte')));
    if(doute) zone.appendChild(el('span', 'fa-puce', doute + ' ' + L(doute > 1 ? 'fiches à vérifier' : 'fiche à vérifier', doute > 1 ? 'Karten zu prüfen' : 'Karte zu prüfen')));
    return zone;
  }

  function bouton(texte, action){
    var b = el('button', 'fa-b', texte);
    b.type = 'button';
    b.addEventListener('click', action);
    return b;
  }

  /* Alerte affichée dès qu'une fiche est rapprochée par le seul nom. */
  function alerte(){
    var zone = el('div', 'fa-alerte');
    zone.setAttribute('role', 'note');
    zone.appendChild(el('strong', '', L('Vérification nécessaire', 'Prüfung erforderlich')));
    zone.appendChild(el('span', '', L('Un même nom ne prouve pas qu\u2019il s\u2019agit de la même\u00a0personne',
      'Ein gleicher Name beweist nicht, dass es dieselbe\u00a0Person ist')));
    return zone;
  }

  function bloc(a){
    var t = trouver(a);
    if(!t.length) return null;
    var vues = t.filter(function(x){ return x.etat !== 'non'; }), ecartees = t.filter(function(x){ return x.etat === 'non'; });
    var zone = el('div', 'fa-bloc');
    zone.appendChild(el('h4', 'fa-titre', L('Dans le who\u2019s\u00a0who', 'Im Who\u2019s\u00a0who')));
    if(vues.some(function(x){ return !x.mandat; })) zone.appendChild(alerte());
    vues.forEach(function(x){
      var p = el('div', 'fa-p'), tete = el('div'), actions = el('div', 'fa-actions');
      tete.appendChild(el('strong', '', x.f.first + ' ' + x.f.last));
      if(x.pro) tete.appendChild(el('span', 'fa-puce fa-pro', L('profession réglementée', 'reglementierter Beruf')));
      if(!x.mandat) tete.appendChild(el('span', 'fa-puce' + (x.etat === 'oui' ? ' ok' : ''),
        x.etat === 'oui' ? L('confirmé', 'bestätigt') : L('à vérifier', 'zu prüfen')));
      p.appendChild(tete);
      p.appendChild(el('div', 'ag-s', [x.role, qualites(x.f).join(', '), x.f.headline].filter(Boolean).join(' · ')));
      if(!x.exact && !x.mandat) p.appendChild(el('div', 'ag-s', L('Prénom proche, homonymie possible', 'Ähnlicher Vorname, Namensgleichheit möglich')));
      var lien = el('a', 'fa-b', L('Voir la fiche', 'Karte ansehen'));
      lien.href = WHOSWHOLU_URL + '/#personne=' + encodeURIComponent(x.f.id);
      actions.appendChild(lien);
      if(x.mandat){ p.appendChild(actions); zone.appendChild(p); return; }
      if(x.etat === 'oui') actions.appendChild(bouton(L('Annuler', 'Zurücknehmen'), function(){ repondre(x.cle, ''); }));
      else {
        actions.appendChild(bouton(L('Oui, même personne', 'Ja, dieselbe Person'), function(){ repondre(x.cle, 'oui'); }));
        actions.appendChild(bouton(L('Non', 'Nein'), function(){ repondre(x.cle, 'non'); }));
      }
      p.appendChild(actions);
      zone.appendChild(p);
    });
    if(ecartees.length){
      var ligne = el('div', 'fa-p ag-s', ecartees.length + ' ' + L(ecartees.length > 1 ? 'homonymes écartés' : 'homonyme écarté',
        ecartees.length > 1 ? 'Namensvettern verworfen' : 'Namensvetter verworfen') + ' ');
      ligne.appendChild(bouton(L('Revoir', 'Erneut prüfen'), function(){ ecartees.forEach(function(x){ repondre(x.cle, ''); }); }));
      zone.appendChild(ligne);
    }
    return zone;
  }

  /* Ligne de contrôle de l'essai : dit si les noms réels sont comparables. */
  function bilan(liste){
    if(_wwState === 'idle') loadWhoswhoIndex().then(renderAffaires);
    if(_wwState !== 'ready') return _wwState === 'unavailable'
      ? L('Essai, index who\u2019s who inaccessible', 'Test, Who\u2019s-who-Index nicht erreichbar')
      : L('Essai, chargement des fiches…', 'Test, Karten werden geladen…');
    var avec = 0, n = { personne: 0, societe: 0, autre: 0 };
    liste.forEach(function(a){
      if(trouver(a).length) avec++;
      ['demandeur', 'defendeur', 'avocat'].forEach(function(c){ noms(a[c]).forEach(function(x){ n[genre(x)]++; }); });
    });
    return L('Essai · affaires avec fiche possible\u00a0: ', 'Test · Sachen mit möglicher Karte: ') + avec
      + L(' · noms comparés\u00a0: ', ' · verglichene Namen: ') + n.personne
      + L(' · sociétés et organismes\u00a0: ', ' · Firmen und Stellen: ') + n.societe
      + L(' · format non reconnu\u00a0: ', ' · Format nicht erkannt: ') + n.autre;
  }

  if(actif){
    var style = el('style');
    style.textContent = '.fa-puces .fa-puce{margin-left:6px}.fa-puce{display:inline-block;font-size:11px;padding:1px 8px;border:1px dashed var(--filet-tribunaux);border-radius:999px;color:var(--text);white-space:nowrap}'
      + '.fa-puce.ok{border-style:solid}.fa-p .fa-puce{margin-left:8px}.fa-puce.fa-pro{border:2px solid var(--text);font-weight:700;white-space:normal}'
      + '.fa-bloc{grid-column:1/-1;border-left:3px solid var(--filet-tribunaux);padding:2px 0 2px 12px;margin-top:10px}'
      + '.fa-titre{display:inline-block;margin:0;font-size:14px;border-bottom:3px solid var(--filet-tribunaux);padding-bottom:2px}'
      + '.fa-p{padding:8px 0;border-top:1px solid var(--row-sep);overflow-wrap:anywhere}.fa-titre+.fa-p{border-top:0}'
      + '.fa-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:6px}'
      + '.fa-b{display:inline-flex;align-items:center;min-height:36px;padding:4px 12px;border:1px solid var(--card-border);border-radius:8px;background:var(--card-bg);color:var(--text);font:inherit;font-size:13px;text-decoration:none;cursor:pointer}'
      + '.fa-bilan{text-wrap:pretty}'
      + '.fa-alerte{border:2px solid var(--text);border-radius:8px;padding:6px 12px;margin:8px 0;font-size:13px;text-wrap:pretty}.fa-alerte strong{display:block}';
    document.head.appendChild(style);
  }

  racine.FichesAffaires = { actif: actif, puce: puce, bloc: bloc, bilan: bilan, marquePrevenu: marquePrevenu, reglementee: reglementee, profession: profession, qualites: qualites, alerte: alerte };
})(this);
