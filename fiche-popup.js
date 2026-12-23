/* ===================== FICHE WHOSWHO EN POP-UP =====================
   Un clic sur un lien de fiche (…/#personne=<id>) affiche la fiche ici, sans nouvel onglet ni
   seconde connexion : lecture seule par GET /api/fiche, avec le jeton de la session de Veille.
   Cmd/Ctrl-clic ouvre toujours whoswho-lu dans un nouvel onglet.

   Dépend des globaux du module : _sb, currentLang. */
(function(){
  'use strict';
  var BASE = 'https://whoswho-lu.pages.dev';
  function L(fr, al){ return currentLang === 'de' ? al : fr; }

  var style = document.createElement('style');
  /* Style Reporter : filet de marque, titres condensés, portrait rond, filets fins.
     En-tête sur une ligne et corps en colonnes : tout se lit sans défiler. Une fiche très
     chargée est resserrée (ajuster) ; le défilement ne reste qu'en dernier recours. */
  style.textContent = '.fiche{border:0;border-top:4px solid var(--reporter-brand);border-radius:14px;background:var(--card-bg);color:var(--text);width:min(880px,calc(100vw - 32px));max-height:94vh;padding:0;overflow:auto;box-shadow:0 24px 60px rgba(16,17,20,.22)}'
    + '.fiche::backdrop{background:rgba(16,17,20,.55)}.fiche[open]{animation:fiche-in .2s cubic-bezier(.23,1,.32,1)}'
    + '@keyframes fiche-in{from{opacity:0;transform:translateY(8px) scale(.98)}}@media(prefers-reduced-motion:reduce){.fiche[open]{animation:none}}'
    + '.fiche-tete{display:flex;align-items:center;gap:16px;padding:14px 14px 14px 24px;border-bottom:1px solid var(--text)}.fiche-titres{flex:1;min-width:0}'
    + '.fiche-portrait{position:relative;flex:none;width:68px;height:68px;border-radius:50%;overflow:hidden;background:var(--row-sep);box-shadow:0 0 0 1px var(--card-border)}'
    + '.fiche-portrait img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 10%}'
    + '.fiche-rubrique{font:700 11px/1.2 \'Roboto Condensed\',\'Arial Narrow\',sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--reporter-brand);margin:0 0 2px}'
    + '.fiche h2{font-size:23px;line-height:1.15;margin:0;text-wrap:balance}.fiche-intitule{color:var(--text-muted);font-size:13.5px;text-wrap:pretty}'
    + '.fiche-corps{columns:300px;column-gap:28px;column-rule:1px solid var(--row-sep);padding:12px 24px 16px;font-size:13.5px;line-height:1.35;overflow-wrap:anywhere}'
    + '.fiche h3{font:700 11px/1.2 \'Roboto Condensed\',\'Arial Narrow\',sans-serif;letter-spacing:.1em;text-transform:uppercase;color:var(--reporter-brand);margin:0;padding:6px 0 2px;break-after:avoid}'
    + '.fiche-corps p{margin:0;padding:4px 0;border-bottom:1px solid var(--row-sep);break-inside:avoid}'
    + '.fiche small{color:var(--text-muted);font-size:12px}.fiche a{color:var(--reporter-brand)}'
    + '.fiche .fiche-alerte{color:var(--accent-red);font-weight:700;column-span:all}'
    + '.fiche.serree{width:calc(100vw - 32px)}.fiche.serree .fiche-corps{columns:250px;font-size:12px;line-height:1.25}.fiche.serree .fiche-corps p{padding:2px 0}.fiche.serree small{font-size:11px}'
    + '.fiche-fermer{align-self:flex-start;flex:none;width:44px;height:44px;border:0;border-radius:50%;background:none;color:var(--text-muted);font-size:17px;cursor:pointer}'
    + '.fiche-fermer:hover{background:var(--row-sep);color:var(--text)}.fiche-fermer:active{transform:scale(.97)}';
  document.head.append(style);

  function el(tag, texte, classe){
    var e = document.createElement(tag);
    if(texte) e.textContent = texte;
    if(classe) e.className = classe;
    return e;
  }
  /* Seuls les liens http(s) des sources sont cliquables. */
  function source(url){
    if(!/^https?:\/\//i.test(url || '')) return null;
    var a = el('a', L('source', 'Quelle'));
    a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    return a;
  }
  function ligne(texte, detail, url){
    var p = el('p', texte);
    if(detail) p.append(' · ', el('small', detail));
    var a = source(url);
    if(a) p.append(' ', a);
    return p;
  }
  function section(corps, titre, lignes){
    if(lignes.length) corps.append.apply(corps, [el('h3', titre)].concat(lignes));
  }
  function liste(v){ return !v ? [] : Array.isArray(v) ? v : [v]; }

  var boite = el('dialog', '', 'fiche');
  var demande = 0;
  boite.addEventListener('click', function(ev){ if(ev.target === boite) boite.close(); });

  /* Le cadrage (calculé par whoswho-lu sur le visage) place l'image dans le rond ; sans lui,
     on garde le haut de la photo, où se trouve en général la tête. */
  function portrait(photo, cadre){
    var rond = el('div', '', 'fiche-portrait');
    var img = el('img'); img.alt = ''; img.src = BASE + '/photos/' + encodeURIComponent(photo);
    img.onerror = function(){ rond.remove(); };
    if(Array.isArray(cadre) && cadre.length === 3 && cadre.every(Number.isFinite)){
      img.style.cssText = 'position:absolute;max-width:none;height:auto;width:' + cadre[0] + '%;left:' + cadre[1] + '%;top:' + cadre[2] + '%';
    }
    rond.append(img);
    return rond;
  }
  function entete(titre, rubrique, intitule, photo, cadre){
    var tete = el('div', '', 'fiche-tete');
    if(photo) tete.append(portrait(photo, cadre));
    var titres = el('div', '', 'fiche-titres');
    if(rubrique) titres.append(el('p', rubrique, 'fiche-rubrique'));
    var h = el('h2', titre); h.id = 'fiche-titre';
    titres.append(h);
    if(intitule) titres.append(el('div', intitule, 'fiche-intitule'));
    tete.append(titres);
    var fermer = el('button', '✕', 'fiche-fermer');
    fermer.type = 'button'; fermer.setAttribute('aria-label', L('Fermer', 'Schließen'));
    fermer.addEventListener('click', function(){ boite.close(); });
    tete.append(fermer);
    return tete;
  }
  function ajuster(){
    boite.classList.remove('serree');
    if(boite.scrollHeight > boite.clientHeight + 1) boite.classList.add('serree');
  }
  function message(titre, texte){
    boite.classList.remove('serree');
    var corps = el('div', '', 'fiche-corps');
    corps.append(el('p', texte));
    boite.replaceChildren(entete(titre), corps);
  }

  function afficher(f, homonyme){
    var corps = el('div', '', 'fiche-corps');
    if(homonyme) corps.append(el('p', L('Homonyme possible : le prénom ne correspond qu’en partie.', 'Namensgleichheit möglich: Der Vorname stimmt nur teilweise überein.'), 'fiche-alerte'));
    section(corps, L('Fonctions actuelles', 'Aktuelle Funktionen'), liste(f.currentRoles).map(function(r){ return ligne(r.title, r.since); }));
    // Une période « present / depuis » contredit « Fonctions passées » : on la montre à part.
    var enCours = function(r){ var p = String(r.period || ''); return /present|présent|\bdepuis\b|\bsince\b|\bcurrent|\bconcurrent|en cours|ongoing/i.test(p) && !/\b(until|avant)\b/i.test(p); };
    var passees = function(titre, garder){ section(corps, titre, liste(f.pastRoles).filter(garder).map(function(r){ return ligne(r.title, r.period); })); };
    passees(L('En cours selon la source, à vérifier', 'Laut Quelle laufend, zu prüfen'), enCours);
    passees(L('Fonctions passées', 'Frühere Funktionen'), function(r){ return !enCours(r); });
    var appartenances = f.affiliations ? Object.keys(f.affiliations).map(function(k){ return ligne(String(f.affiliations[k]), k); }) : [];
    if(!appartenances.length && f.party) appartenances = [ligne(f.party)];
    section(corps, L('Parti et affiliations', 'Partei und Zugehörigkeiten'), appartenances);
    section(corps, L('Intérêts financiers déclarés', 'Erklärte finanzielle Interessen'), liste(f.financialInterests).map(function(i){ return ligne(i.declared || String(i), '', i.url); }));
    section(corps, L('Affaires liées', 'Verknüpfte Verfahren'), liste(f.judicialCases).map(function(c){ return ligne(c.title, c.reference, c.url); }));
    if(!corps.childElementCount) corps.append(el('p', L('La fiche ne contient pas encore de détails.', 'Die Karte enthält noch keine Details.')));
    boite.replaceChildren(entete([f.firstName, f.lastName].filter(Boolean).join(' '), f.category, f.headline, f.photoFile, f.photoCadre), corps);
    ajuster();
  }

  window.ouvrirFiche = async function(id, homonyme){
    var moi = ++demande;
    if(!boite.isConnected) document.body.append(boite);
    boite.setAttribute('aria-labelledby', 'fiche-titre');
    message(L('Fiche', 'Karte'), L('Chargement…', 'Wird geladen…'));
    if(!boite.open) boite.showModal();
    try{
      var s = (await _sb.auth.getSession()).data.session;
      if(!s) throw new Error('session');
      var res = await fetch(BASE + '/api/fiche?id=' + encodeURIComponent(id), { headers: { Authorization: 'Bearer ' + s.access_token }, cache: 'no-store' });
      if(!res.ok) throw new Error(String(res.status));
      var fiche = (await res.json()).fiche;
      if(moi === demande) afficher(fiche, homonyme);
    }catch(e){
      if(moi !== demande) return;
      message(L('Fiche indisponible', 'Karte nicht verfügbar'), e.message === '404'
        ? L('Cette fiche n’existe plus dans Personnalités.', 'Diese Karte gibt es in Persönlichkeiten nicht mehr.')
        : L('La fiche n’a pas pu être chargée. Vérifiez la connexion, puis réessayez.', 'Die Karte konnte nicht geladen werden. Verbindung prüfen und erneut versuchen.'));
    }
  };

  /* En phase de capture : certaines lignes arrêtent la propagation du clic. */
  document.addEventListener('click', function(ev){
    if(ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var lien = ev.target.closest && ev.target.closest('a[href]');
    if(!lien || lien.href.indexOf(BASE + '/#personne=') !== 0) return;
    ev.preventDefault();
    window.ouvrirFiche(decodeURIComponent(lien.href.split('#personne=')[1]), lien.classList.contains('is-probable'));
  }, true);
})();
