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
  style.textContent = '.fiche{border:1px solid var(--card-border);border-radius:var(--radius-lg);background:var(--card-bg);color:var(--text);width:min(620px,calc(100vw - 32px));max-height:85vh;padding:0;overflow:auto}'
    + '.fiche::backdrop{background:rgba(0,0,0,.4)}.fiche[open]{animation:fiche-in .2s cubic-bezier(.23,1,.32,1)}'
    + '@keyframes fiche-in{from{opacity:0;transform:translateY(8px) scale(.98)}}@media(prefers-reduced-motion:reduce){.fiche[open]{animation:none}}'
    + '.fiche-tete{display:flex;gap:14px;align-items:flex-start;padding:18px;border-bottom:1px solid var(--row-sep)}.fiche-tete>div{margin-right:auto}'
    + '.fiche-tete img{width:72px;height:72px;object-fit:cover;border-radius:8px}.fiche h2{font-size:20px;margin:0}.fiche h3{font-size:13px;margin:16px 0 4px;color:var(--text-muted)}'
    + '.fiche-corps{padding:4px 18px 18px;font-size:14px;overflow-wrap:anywhere}.fiche-corps p{margin:4px 0}.fiche small{color:var(--text-muted)}'
    + '.fiche-alerte{color:var(--accent-red);font-weight:700;font-size:13px}.fiche button{min-width:44px;min-height:44px}.fiche button:active{transform:scale(.97)}';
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
    if(detail) p.append(' ', el('small', detail));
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

  function entete(titre, sousTitre, photo){
    var tete = el('div', '', 'fiche-tete');
    if(photo){
      var img = el('img'); img.alt = ''; img.src = BASE + '/photos/' + encodeURIComponent(photo);
      img.onerror = function(){ img.remove(); };
      tete.append(img);
    }
    var bloc = el('div');
    var h = el('h2', titre); h.id = 'fiche-titre';
    bloc.append(h);
    if(sousTitre) bloc.append(el('small', sousTitre));
    var fermer = el('button', '✕', 'btn btn-secondary');
    fermer.type = 'button'; fermer.setAttribute('aria-label', L('Fermer', 'Schließen'));
    fermer.addEventListener('click', function(){ boite.close(); });
    tete.append(bloc, fermer);
    return tete;
  }
  function message(titre, texte){
    var corps = el('div', '', 'fiche-corps');
    corps.append(el('p', texte));
    boite.replaceChildren(entete(titre), corps);
  }

  function afficher(f, homonyme){
    var corps = el('div', '', 'fiche-corps');
    if(homonyme) corps.append(el('p', L('Homonyme possible : le prénom ne correspond qu’en partie.', 'Namensgleichheit möglich: Der Vorname stimmt nur teilweise überein.'), 'fiche-alerte'));
    section(corps, L('Fonctions actuelles', 'Aktuelle Funktionen'), liste(f.currentRoles).map(function(r){ return ligne(r.title, r.since); }));
    section(corps, L('Fonctions passées', 'Frühere Funktionen'), liste(f.pastRoles).map(function(r){ return ligne(r.title, r.period); }));
    var appartenances = f.affiliations ? Object.keys(f.affiliations).map(function(k){ return ligne(String(f.affiliations[k]), k); }) : [];
    if(!appartenances.length && f.party) appartenances = [ligne(f.party)];
    section(corps, L('Parti et affiliations', 'Partei und Zugehörigkeiten'), appartenances);
    section(corps, L('Intérêts financiers déclarés', 'Erklärte finanzielle Interessen'), liste(f.financialInterests).map(function(i){ return ligne(i.declared || String(i), '', i.url); }));
    section(corps, L('Affaires liées', 'Verknüpfte Verfahren'), liste(f.judicialCases).map(function(c){ return ligne(c.title, c.reference, c.url); }));
    if(!corps.childElementCount) corps.append(el('p', L('La fiche ne contient pas encore de détails.', 'Die Karte enthält noch keine Details.')));
    boite.replaceChildren(entete([f.firstName, f.lastName].filter(Boolean).join(' '), [f.category, f.headline].filter(Boolean).join(' · '), f.photoFile), corps);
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
        ? L('Cette fiche n’existe plus dans whoswho-lu.', 'Diese Karte gibt es in whoswho-lu nicht mehr.')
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
