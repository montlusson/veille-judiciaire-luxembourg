/* ===================== TABLEAU DE BORD =====================
   Fraîcheur des décisions, recherche unique, puis quatre blocs : audiences (à venir et décisions rendues), derniers éléments publiés,
   mes sujets (recherches du Radar, propres à ce navigateur) et notes. Les décisions rendues sont
   celles arrivées pour un dossier déjà connu par sa convocation (lien par numéro de rôle).
   Les anciens compteurs et tuiles sont seulement masqués : le script principal continue
   de les mettre à jour sans erreur.

   Dépend des globaux du module : DECISIONS, ALERTS, AUDIENCES, AFFAIRES_DATA, Dossiers, NotesPartagees,
   radarMatchingIds, saveAlerts, renderAlerts, renderDashboard, showScreen, openReader,
   currentLang. */
(function(){
  'use strict';
  var ecran = document.querySelector('.screen[data-screen="dashboard"]');
  if(!ecran) return;

  function de(){ return currentLang === 'de'; }
  function L(fr, al){ return de() ? al : fr; }
  function el(tag, attrs, enfants){
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function(k){
      if(k === 'text') e.textContent = attrs[k];
      else if(k === 'click') e.addEventListener('click', attrs[k]);
      else e.setAttribute(k, attrs[k]);
    });
    (enfants || []).forEach(function(c){ if(c) e.append(c); });
    return e;
  }
  function jour(v){
    var d = new Date(v);
    return isNaN(d) ? String(v || '') : d.toLocaleDateString(de() ? 'de-LU' : 'fr-LU', { day: 'numeric', month: 'long' });
  }
  function reelles(){ return DECISIONS.filter(function(d){ return !d._demo; }); }
  /* Une nouveauté est aussi récente par sa propre date (nouveautes.js) : pas de rattrapage d'archives. */
  function recente(d){ return typeof Nouveautes === 'undefined' || Nouveautes.estRecente(d); }
  /* Arrivées de l'extraction automatique : les collages administratifs ne disent rien de sa fraîcheur. */
  function derniereArrivee(){
    return reelles().reduce(function(max, d){ return !d._admin && d.created_at > max ? d.created_at : max; }, '');
  }

  var style = el('style', { text:
    '.tb-q{display:flex;gap:10px;margin:18px 0}.tb-q input{flex:1;min-width:0;min-height:52px;font-size:16px}'
    /* Recherche de la Une : l'outil principal, seul objet franchement encadré de la page. */
    + '.tb-une{margin:28px 0 24px}.tb-trait{display:flex;align-items:center;gap:14px;background:var(--card-bg);border:2px solid var(--text);border-radius:var(--radius-lg);padding:8px 8px 8px 18px;transition:border-color .15s cubic-bezier(.23,1,.32,1)}'
    + '.tb-trait:focus-within{border-color:var(--accent-blue)}.tb-trait svg{flex:none}'
    + '.tb-trait input{flex:1;min-width:0;border:0;outline:0;background:none;color:var(--text);padding:0;min-height:48px;font-family:Georgia,\'Times New Roman\',serif;font-size:clamp(19px,2.6vw,27px)}'
    + '.tb-chercher{all:unset;box-sizing:border-box;flex:none;cursor:pointer;min-height:48px;padding:0 26px;border-radius:6px;background:var(--text);color:var(--card-bg);font-weight:700;font-size:15px;transition:transform .1s cubic-bezier(.23,1,.32,1)}'
    + '.tb-chercher:active{transform:scale(0.97)}.tb-chercher:focus-visible{outline:2px solid var(--accent-blue);outline-offset:2px}'
    + '@media(max-width:520px){.tb-trait{gap:8px;padding:5px 5px 5px 10px}.tb-trait svg{display:none}.tb-trait input{font-size:16px}.tb-chercher{padding:0 12px;font-size:14px}}'
    + '.tb-reperes{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.tb-reperes span{font-size:12px;color:var(--text-muted);border:1px solid var(--card-border);border-radius:999px;padding:2px 11px}'
    + '.tb-grille{display:grid;gap:16px;grid-template-columns:1fr}@media(min-width:900px){.tb-grille{grid-template-columns:1fr 1fr}}'
    + '.tb-bloc{display:flex;flex-direction:column;min-width:0;background:var(--card-bg);border:1px solid var(--card-border);border-radius:var(--radius-lg);overflow:hidden;padding:0 16px 16px}'
    + '.tb-bloc h2{font-size:17px;margin:0;white-space:nowrap}'
    /* Bandeaux aux couleurs de Reporter : bleu = les tribunaux, jaune du bouton Abo = mon suivi et l’équipe. */
    + '.tb-tete{display:flex;align-items:center;gap:10px;margin:0 -16px 6px;padding:9px 16px;background:#5E71A1;color:#fff;min-width:0}.tb-tete svg{flex:none}'
    + '.tb-tete h2{color:inherit}.tb-tete small{min-width:0;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.tb-perso .tb-tete{background:#FBC86D;color:#222}.tb-corps .tb-bloc .tb-tete h2{margin:0}'
    + '.tb-ligne{all:unset;box-sizing:border-box;display:flex;justify-content:space-between;align-items:center;gap:12px;width:100%;min-height:66px;padding:8px 0;border-top:1px solid var(--row-sep);overflow-wrap:anywhere}'
    + 'button.tb-ligne{cursor:pointer}button.tb-ligne:hover strong{text-decoration:underline}button.tb-ligne:focus-visible{outline:2px solid var(--accent-blue)}'
    + '.tb-ligne small{display:block;color:var(--text-muted)}.tb-n{color:var(--accent-red);font-weight:700;white-space:nowrap}'
    + '.tb-pied{margin-top:auto;padding-top:12px;border-top:1px solid var(--row-sep)}.tb-vide{margin:6px 0 14px;text-wrap:pretty}'
    + '.tb-aide{font-size:13px;color:var(--text-muted);margin:8px 0 0;text-wrap:pretty}'
    + '.tb-volet{font-size:12px;font-weight:700;color:var(--text-muted);margin:12px 0 4px}'
    /* Date de collecte : une mention discrète dans le bloc de recherche, plus de bandeau. */
    + '.tb-sous{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 16px;margin-top:12px}.tb-sous .tb-reperes{margin:0}'
    + '.tb-une .index-update-strip{background:none;border:0;padding:0;margin:0}.tb-une .index-update-strip[hidden]{display:none}.tb-une .index-update-info{gap:7px}'
    + '.tb-une .index-update-dot{width:7px;height:7px;flex-basis:7px}.tb-une .index-update-label,.tb-une .index-update-sub{display:inline;font-size:12px;font-weight:400;color:var(--text-muted);margin:0 4px 0 0}'
    /* La Une tient dans la hauteur de la fenêtre : marges réduites, blocs ajustés (ajuster()). */
    + 'main:has(.screen[data-screen=dashboard].active){padding-top:12px;padding-bottom:12px}'
    /* Grands écrans : texte et marges suivent la largeur. */
    + '@media(min-width:1700px) and (min-height:900px){.tb-grille{gap:18px}.tb-ajuste .tb-bloc{padding:0 16px 20px}.tb-ajuste .tb-bloc h2{font-size:20px}.tb-ajuste .tb-ligne{min-height:60px}'
    + '.tb-ajuste .tb-ligne strong{font-size:16px}.tb-ajuste .tb-ligne small,.tb-ajuste .tb-ligne>span+span{font-size:14px}.tb-ajuste .tb-vide{font-size:15.5px}}'
    + '@media(min-width:900px){.screen[data-screen=dashboard] .intro{margin:2px 0 0}.screen[data-screen=dashboard] .tb-une{margin:22px 0}.tb-sous{margin-top:8px}'
    + '.screen[data-screen=dashboard].active.tb-ajuste{display:flex;flex-direction:column}.tb-ajuste>*{flex:none}.tb-ajuste>.tb-corps{flex:1;min-height:0;display:flex;flex-direction:column}'
    + '.tb-ajuste .tb-grille{flex:1;min-height:0;grid-auto-rows:minmax(0,1fr);gap:14px}.tb-ajuste .tb-bloc{min-height:0;overflow:hidden;padding:0 16px 12px}.tb-ajuste .tb-bloc>*{flex:none}'
    + '.tb-ajuste .tb-ligne{min-height:48px;padding:5px 0;line-height:1.35}.tb-ajuste .tb-pied{padding-top:8px}.tb-ajuste .tb-pied .btn{padding:5px 9px;font-size:12px;min-height:32px}.tb-ajuste .tb-q .input{min-width:0}}'
    + '@media(min-width:900px) and (max-height:860px){.screen[data-screen=dashboard] .tb-une{margin:16px 0}.screen[data-screen=dashboard] .intro{display:none}.screen[data-screen=dashboard] h1.title{font-size:22px}.screen[data-screen=dashboard] .eyebrow{margin-bottom:2px}.tb-ajuste .tb-trait input,.tb-ajuste .tb-chercher{min-height:40px}.tb-ajuste .tb-trait input{font-size:19px}.tb-ajuste .tb-trait{padding:5px 5px 5px 14px}}'
    /* Deux blocs par rangée. Titre et détail sur deux lignes aérées ; un bloc qui manque de
       place passe en « tb-compact » (une ligne par élément, texte entier au survol). */
    + '@media(min-width:900px){.tb-ajuste .tb-bloc{padding:0 16px 12px}.tb-ajuste .tb-bloc h2{margin:0 0 6px;font-size:17px}'
    + '.tb-ajuste .tb-ligne{min-height:52px;padding:8px 0;line-height:1.4}.tb-ajuste .tb-ligne>span:first-child{min-width:0;flex:1}'
    + '.tb-ajuste .tb-ligne strong,.tb-ajuste .tb-ligne small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tb-ajuste .tb-ligne strong{display:block;font-size:14.5px}.tb-ajuste .tb-ligne small{font-size:12.5px;margin-top:2px}'
    + '.tb-ajuste .tb-ligne>span+span{font-size:12.5px;white-space:nowrap}.tb-ajuste .tb-volet{margin:10px 0 4px}.tb-ajuste .tb-vide{margin:6px 0;line-height:1.55}.tb-ajuste .tb-aide{margin:6px 0 0}'
    + '.tb-ajuste .tb-compact .tb-ligne{min-height:34px;padding:4px 0}.tb-ajuste .tb-compact .tb-ligne>span:first-child{display:flex;align-items:baseline;gap:8px;white-space:nowrap}'
    + '.tb-ajuste .tb-compact .tb-ligne strong{flex:0 1 auto;min-width:0}.tb-ajuste .tb-compact .tb-ligne small{flex:1 1 0;min-width:0;margin:0}.tb-ajuste .tb-compact h2{margin:0 0 2px}.tb-ajuste .tb-compact .tb-volet{margin:6px 0 2px}}'
    + '.tb-ligne>span+span:not(.tb-n){color:var(--text-muted)}'
    + '.tb-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.tb-actions .tb-q{flex:1;min-width:220px;margin:0}.tb-ajuste .tb-actions .input{min-height:32px;padding:4px 9px;font-size:13px}'
    /* Le bandeau d'alerte ne coiffe plus la Une : son message prend la place de la date de collecte. */
    + 'body:has(.screen[data-screen=dashboard].active) #json-banner{display:none!important}'
    + '.tb-bloc [data-cache]{display:none!important}' });
  document.head.append(style);

  /* Garde le titre (et la FAQ) puis l'introduction ; masque le reste. */
  Array.prototype.forEach.call(ecran.children, function(c, i){ if(i > 0 && !c.classList.contains('intro')) c.style.display = 'none'; });
  var bandeau = el('div', { class: 'index-update-strip', role: 'status' });
  var corps = el('div', { class: 'tb-corps' });
  ecran.append(corps);

  var saisie = el('input', { type: 'search', autocomplete: 'off' });
  var loupe = document.createElement('span');
  var menuLoupe = document.querySelector('.navbtn[data-target="recherche"] svg');
  if(menuLoupe){ loupe = menuLoupe.cloneNode(true); loupe.setAttribute('width', '22'); loupe.setAttribute('height', '22'); loupe.setAttribute('aria-hidden', 'true'); }
  var chercher = el('button', { class: 'tb-chercher', type: 'submit' });
  var barre = el('form', { class: 'tb-trait', role: 'search' }, [loupe, saisie, chercher]);
  var grille = el('div', { class: 'tb-grille' });
  var reperes = el('div', { class: 'tb-reperes' });
  corps.append(el('div', { class: 'tb-une' }, [barre, el('div', { class: 'tb-sous' }, [reperes, bandeau])]), grille);

  /* La recherche reste à portée depuis tous les écrans avec la touche « / ». */
  function allerChercher(){ showScreen('dashboard'); window.scrollTo(0, 0); saisie.focus(); }
  document.addEventListener('keydown', function(ev){
    if(ev.key !== '/' || ev.metaKey || ev.ctrlKey || ev.altKey || !_currentUser) return;
    var t = ev.target;
    if(t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    ev.preventDefault();
    allerChercher();
  });
  var curseurPose = false;

  barre.addEventListener('submit', function(ev){
    ev.preventDefault();
    var q = saisie.value.trim();
    var cle = document.getElementById('rt-cle'), nom = document.getElementById('rt-nom');
    showScreen('recherche');
    if(!cle) return;
    /* Des mots à majuscule, sans chiffre : un nom. Le reste décrit les faits. */
    var estNom = /^(?:(?:de|du|da|van|von|der|le|la)\s+|d['’])?\p{Lu}[\p{L}'’.-]*(?:\s+(?:(?:de|du|da|des|van|von|der|le|la|et|&)\s+)*(?:d['’])?\p{Lu}[\p{L}'’.-]*){0,4}$/u.test(q);
    nom.value = estNom ? q : '';
    cle.value = estNom ? '' : q;
    cle.form.requestSubmit();
    cle.form.scrollIntoView({ block: 'start' });
  });

  var ICONES = { publications: 'publications', sujets: 'veille', audiences: 'agenda' };
  function icone(nom){
    var menu = document.querySelector('.navbtn[data-target="' + ICONES[nom] + '"] svg');
    if(!menu) return el('span', { text: '✎', 'aria-hidden': 'true' });
    var s = menu.cloneNode(true);
    s.setAttribute('width', '20'); s.setAttribute('height', '20'); s.setAttribute('aria-hidden', 'true');
    return s;
  }
  function bloc(cle, titre, contenu, pied){
    var sous = { audiences: L('Ce qui passe bientôt au tribunal', 'Was bald verhandelt wird'),
      publications: L('Les derniers jugements parus', 'Die neuesten Urteile'),
      sujets: L('Les noms que je surveille', 'Namen, die ich verfolge') }[cle] || L('Ce que les collègues ont noté', 'Was die Kollegen notiert haben');
    var perso = cle !== 'audiences' && cle !== 'publications';
    var tete = el('div', { class: 'tb-tete' }, [icone(cle), el('h2', { text: titre }), el('small', { text: sous })]);
    return el('section', { class: perso ? 'tb-bloc tb-perso' : 'tb-bloc' }, [tete].concat(contenu, [pied ? el('div', { class: 'tb-pied' }, [pied]) : null]));
  }
  function bouton(texte, action){ return el('button', { class: 'btn btn-secondary', type: 'button', text: texte, click: action }); }
  function ligne(titre, detail, droite, action){
    return el(action ? 'button' : 'div', action ? { class: 'tb-ligne', type: 'button', click: action, title: titre + ' · ' + detail } : { class: 'tb-ligne', title: titre + ' · ' + detail },
      [el('span', {}, [el('strong', { text: titre }), el('small', { text: detail })]), droite ? el('span', { class: droite.fort ? 'tb-n' : '', text: droite.texte }) : null]);
  }
  function vide(texte){ return el('p', { class: 'tb-vide', text: texte }); }
  function ouvrir(id){ return function(){ if(window.lireDepuisUne) return window.lireDepuisUne(id); showScreen('recherche'); openReader(id); }; }

  function publications(liste){
    var rows = liste.slice().sort(function(a, b){
      return String(b.date || '').localeCompare(String(a.date || '')) || String(b.created_at || '').localeCompare(String(a.created_at || ''));
    }).slice(0, 8).map(function(d){
      var societe = d.entities && d.entities.societes && d.entities.societes[0];
      return ligne(societe ? societe + ' · ' + d.ref : d.ref, [d.jur, d.type].filter(Boolean).join(' · '), { texte: jour(d.date) }, ouvrir(d.id));
    });
    return bloc('publications', L('Derniers éléments publiés', 'Zuletzt veröffentlicht'),
      rows.length ? rows : [vide(L('Chargement des décisions…', 'Entscheidungen werden geladen…'))],
      bouton(L('Voir toutes les publications', 'Alle Veröffentlichungen'), function(){ showScreen('publications'); }));
  }

  function suivre(mot){
    mot = mot.trim();
    if(mot.length < 3) return;
    if(!ALERTS.some(function(a){ return a.kw.toLowerCase() === mot.toLowerCase(); })){
      ALERTS.unshift({ kw: mot, freq: 'instant', on: true, matches: 0, seen: radarMatchingIds(mot), ack: Date.now(), ftsSince: new Date().toISOString() });
      saveAlerts();
      renderAlerts();
    }
    dessiner();
  }

  function sujets(liste){
    var titre = L('Mes sujets', 'Meine Themen');
    var note = el('p', { class: 'tb-aide', text: L('Vos sujets restent dans ce navigateur. Vos collègues ne les voient pas.', 'Ihre Themen bleiben in diesem Browser. Kollegen sehen sie nicht.') });
    var champ = el('input', { class: 'input', minlength: '3', required: '', 'aria-label': L('Nom ou sujet à suivre', 'Name oder Thema'), placeholder: L('ex. une société, un sujet', 'z. B. eine Firma, ein Thema') });
    var form = el('form', { class: 'tb-q', style: 'margin:4px 0;' }, [champ, el('button', { class: 'btn btn-primary', type: 'submit', text: L('Suivre', 'Folgen') })]);
    form.addEventListener('submit', function(ev){ ev.preventDefault(); suivre(champ.value); });
    var radar = bouton(L('Gérer mes sujets', 'Themen verwalten'), function(){ showScreen('veille'); });
    if(!ALERTS.length)
      return bloc('sujets', titre, [vide(L('Suivez un nom ou un sujet\u00a0: ses décisions s’afficheront ici.', 'Folgen Sie einem Namen oder Thema: Treffer erscheinen hier.')), note],
        el('div', { class: 'tb-actions' }, [form, bouton(L('Choisir un thème du Radar', 'Radar-Thema wählen'), function(){ showScreen('veille'); })]));
    var depuis = new Date(Date.now() - 7 * 86400000).toISOString();
    var rows = ALERTS.slice(0, 8).map(function(a){
      var ids = new Set(radarMatchingIds(a.kw));
      var neuves = liste.filter(function(d){ return ids.has(String(d.id)) && d.created_at >= depuis && recente(d); }).length;
      return ligne(a.kw.split('|')[0], ids.size + L(' décision(s) au total', ' Entscheidung(en) insgesamt'),
        neuves ? { texte: neuves + L('\u00a0nouvelle(s)', '\u00a0neu'), fort: true } : { texte: L('rien depuis 7\u00a0jours', 'nichts seit 7\u00a0Tagen') },
        function(){ saisie.value = a.kw.split('|')[0]; barre.requestSubmit(); });
    });
    return bloc('sujets', titre, rows.concat([note]), el('div', { class: 'tb-actions' }, [form, radar]));
  }

  /* Audiences encore à venir : celles d'aujourd'hui sortent de la liste une fois leur heure passée.
     Sans heure connue, elles restent jusqu'au soir. */
  function jourLocal(d){ return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function prochaines(){
    var maintenant = new Date(), auj = jourLocal(maintenant), minutes = maintenant.getHours() * 60 + maintenant.getMinutes();
    function debut(e){ var h = /(\d{1,2})\s*[:hH]\s*(\d{2})?/.exec(e.horaire || ''); return h ? Number(h[1]) * 60 + Number(h[2] || 0) : 24 * 60; }
    return (AUDIENCES || []).concat(_audiencesDeposees())
      .filter(function(e){ return e.date > auj || (e.date === auj && debut(e) > minutes); })
      .sort(function(a, b){ return a.date.localeCompare(b.date) || debut(a) - debut(b); })
      .slice(0, 8);
  }
  function quand(date){
    var demain = new Date(); demain.setDate(demain.getDate() + 1);
    if(date === jourLocal(new Date())) return L('aujourd’hui', 'heute');
    return date === jourLocal(demain) ? L('demain', 'morgen') : jour(date);
  }
  var montrees = '';
  function empreinte(){ return jourLocal(new Date()) + JSON.stringify(prochaines().map(function(e){ return [e.date, e.horaire, e.juridiction, e.chambre]; })); }
  /* Chaque minute, et au retour sur l'onglet : on ne redessine que si la liste a changé. */
  function actualiser(){ if(!document.hidden && ecran.classList.contains('active') && empreinte() !== montrees) dessiner(); }
  setInterval(actualiser, 60000);
  document.addEventListener('visibilitychange', actualiser);

  function volet(texte){ return el('h3', { class: 'tb-volet', text: texte }); }
  function audiences(liste){
    montrees = empreinte();
    var rows = prochaines().map(function(e){
        return ligne(e.juridiction, [e.chambre, e.horaire, e.habituel ? L('créneau habituel, à confirmer', 'üblicher Termin, unbestätigt') : ''].filter(Boolean).join(' · '), { texte: quand(e.date) });
      });
    var aVenir = rows.length ? rows : [vide(L('Aucune audience annoncée. Vous pouvez déposer une feuille pénale dans l’écran Audiences.', 'Keine Sitzung angekündigt. Strafsitzungslisten können unter Sitzungen hochgeladen werden.'))];
    return bloc('audiences', L('Audiences', 'Sitzungen'),
      [volet(L('À venir', 'Kommende'))].concat(aVenir, [volet(L('Décisions rendues', 'Ergangene Entscheidungen'))], decisionsRendues(liste)),
      el('div', {}, [bouton(L('Voir le calendrier', 'Zum Kalender'), function(){ showScreen('agenda'); }), ' ',
        bouton(L('Affaires en cours', 'Laufende Verfahren'), function(){ showScreen('affaires'); })]));
  }

  /* Décisions administratives ajoutées ces 14 derniers jours dont le numéro de rôle est celui d'une convocation déposée :
     l'audience a eu lieu, la décision est publiée. Lien par numéro de dossier, jamais par nom. */
  function decisionsPourDossiers(liste){
    if(typeof Dossiers === 'undefined' || typeof AFFAIRES_DATA === 'undefined' || !AFFAIRES_DATA.length) return [];
    var depuis = new Date(Date.now() - 14 * 86400000).toISOString();
    var recentes = liste.filter(function(d){ return d._admin && d.created_at >= depuis && (!d.date || recente(d)); });
    return Dossiers.construire({ decisions: recentes, affaires: AFFAIRES_DATA }, recentes, [])
      .map(function(x){
        /* Seules les décisions qui ne précèdent pas l'audience en sont l'issue. */
        var depuisAudience = x.affaire.date_audience;
        return { num: x.num, affaire: x.affaire, decisions: x.decisions.filter(function(d){ return !depuisAudience || !d.date || d.date >= depuisAudience; }) };
      })
      .filter(function(x){ return x.decisions.length; });
  }
  function decisionsRendues(liste){
    var trouves = decisionsPourDossiers(liste);
    var rows = trouves.slice(0, 3).map(function(x){
      var d = x.decisions[0], a = x.affaire;
      return ligne(L('Dossier ', 'Akte ') + x.num,
        [a.juridiction, a.date_audience ? L('audience du ', 'Sitzung vom ') + jour(a.date_audience) : '', d.date ? L('décision du ', 'Entscheidung vom ') + jour(d.date) : ''].filter(Boolean).join(' · '),
        { texte: L('Décision publiée', 'Entscheidung veröffentlicht'), fort: true }, ouvrir(d.id));
    });
    return rows.length ? rows : [vide(L('Aucune décision récente ne correspond à une convocation déposée.', 'Keine neue Entscheidung passt zu einer hinterlegten Ladung.'))];
  }

  function notes(){
    var np = window.NotesPartagees;
    var recentes = np && np.ready() ? np.recent(5) : [];
    var rows = recentes.map(function(n){
      var d = DECISIONS.find(function(x){ return String(x.id) === n.decision_id; });
      return ligne(n.body.length > 70 ? n.body.slice(0, 70) + '…' : n.body,
        [d ? d.ref : '', n.author, jour(n.updated_at)].filter(Boolean).join(' · '), null, d ? ouvrir(d.id) : null);
    });
    return bloc('notes', L('Notes de la rédaction', 'Notizen der Redaktion'),
      rows.length ? rows : [vide(L('Aucune note pour l’instant. Ouvrez une décision, puis cliquez sur «Ajouter une note»\u00a0: elle apparaîtra ici, signée.', 'Noch keine Notiz. Öffnen Sie eine Entscheidung und klicken Sie auf «Notiz hinzufügen».')),
        el('p', { class: 'tb-vide' }, [el('strong', { text: L('Une note est visible par toute la rédaction.', 'Eine Notiz sieht die ganze Redaktion.') })])],
      bouton(L('Choisir une décision', 'Entscheidung wählen'), function(){ showScreen('recherche'); }));
  }

  var alerte = document.getElementById('json-banner');
  function fraicheur(){
    if(alerte && alerte.style.display !== 'none' && alerte.textContent.trim()){
      bandeau.hidden = false;
      bandeau.replaceChildren(el('div', { class: 'index-update-info' }, [
        el('div', { class: 'index-update-dot', style: 'background:' + (alerte.style.background || 'var(--accent-gold)') }),
        el('div', { class: 'index-update-label', text: alerte.textContent })]));
      return;
    }
    var derniere = derniereArrivee();
    var n = derniere ? Math.floor((Date.now() - new Date(derniere)) / 86400000) : 0;
    bandeau.hidden = !derniere;
    if(!derniere) return;
    var vieux = n >= 7;
    bandeau.replaceChildren(el('div', { class: 'index-update-info' }, [
      el('div', { class: 'index-update-dot', style: 'background:' + (vieux ? 'var(--accent-gold)' : 'var(--success-icon-bg)') }),
      el('div', {}, [
        el('div', { class: 'index-update-label', text: L('Décisions collectées le ', 'Entscheidungen erfasst am ') + jour(derniere)
          + (vieux ? L(', il y a ' + n + '\u00a0jours', ', vor ' + n + '\u00a0Tagen') : '') }),
        el('div', { class: 'index-update-sub', text: vieux ? L('Rien de plus récent n’est cherchable.', 'Neueres ist nicht durchsuchbar.') : L('Collecte quotidienne.', 'Tägliche Erfassung.') })
      ])
    ]));
  }

  function dessiner(){
    /* Ne pas redessiner pendant une saisie dans « Mes sujets ». */
    var actif = document.activeElement;
    if(actif && grille.contains(actif) && actif.tagName === 'INPUT' && actif.value) return;
    var liste = reelles();
    fraicheur();
    chercher.textContent = L('Chercher', 'Suchen');
    saisie.placeholder = L('Un nom, une société, un numéro de dossier…', 'Name, Firma, Aktenzeichen…');
    saisie.setAttribute('aria-label', L('Chercher dans les décisions, notes, affaires et feuilles pénales', 'Entscheidungen, Notizen, Verfahren und Listen durchsuchen'));
    reperes.replaceChildren.apply(reperes, [L('Décisions', 'Entscheidungen'), L('Dossiers', 'Akten'), L('Audiences', 'Sitzungen'), L('Notes', 'Notizen')]
      .map(function(t){ return el('span', { text: t }); }));
    /* Curseur dans la recherche à l'arrivée, une fois connecté (jamais sur l'écran de connexion). */
    if(!curseurPose && _currentUser && ecran.classList.contains('active') && document.activeElement === document.body){ curseurPose = true; saisie.focus({ preventScroll: true }); }
    grille.replaceChildren(audiences(liste), publications(liste), sujets(liste), notes());
    ajuster();
  }

  /* Hauteur de la fenêtre : on retire d'abord les explications, puis les dernières lignes
     (au moins une par bloc). Les boutons « Voir… » restent toujours visibles. */
  function ajuster(){
    if(!ecran.classList.contains('active')) return;
    var large = window.matchMedia('(min-width:900px)').matches;
    ecran.classList.toggle('tb-ajuste', large);
    ecran.style.height = '';
    grille.querySelectorAll('[data-cache]').forEach(function(x){ x.removeAttribute('data-cache'); });
    if(!large) return;
    var haut = ecran.getBoundingClientRect().top + window.scrollY;
    ecran.style.height = Math.max(360, window.innerHeight - haut - 12) + 'px';
    grille.querySelectorAll('.tb-bloc').forEach(function(b){
      b.classList.remove('tb-compact');
      var total = b.querySelectorAll('.tb-ligne').length;
      /* Moins de trois éléments lisibles en aéré : on resserre ce bloc et on recommence. */
      if(elaguer(b) < Math.min(3, total)){ b.classList.add('tb-compact'); elaguer(b); }
    });
  }
  /* Retire ce qui ne tient pas dans le bloc ; renvoie le nombre de lignes restantes. */
  function elaguer(b){
    function deborde(){ return b.scrollHeight > b.clientHeight + 1; }
    function cacher(x){ if(x && deborde()) x.setAttribute('data-cache', ''); }
    b.querySelectorAll('[data-cache]').forEach(function(x){ x.removeAttribute('data-cache'); });
    b.querySelectorAll('.tb-aide').forEach(cacher);
    /* La rubrique vide « Décisions rendues » part avant les audiences à venir. */
    var rien = b.querySelector('.tb-volet ~ .tb-volet ~ .tb-vide');
    if(rien && deborde()){ b.querySelector('.tb-volet ~ .tb-volet').setAttribute('data-cache', ''); rien.setAttribute('data-cache', ''); }
    var lignes = Array.prototype.slice.call(b.querySelectorAll('.tb-ligne'));
    for(var i = lignes.length - 1; i > 0 && deborde(); i--) cacher(lignes[i]);
    b.querySelectorAll('p.tb-vide + p.tb-vide').forEach(cacher);
    return b.querySelectorAll('.tb-ligne:not([data-cache])').length;
  }
  window.addEventListener('resize', plusTard);

  var attente = null;
  function plusTard(){ clearTimeout(attente); attente = setTimeout(dessiner, 150); }
  ['renderDashboard', 'renderResults', 'renderAlerts', 'showScreen'].forEach(function(nom){
    var origine = window[nom];
    if(typeof origine !== 'function') return;
    window[nom] = function(){ var r = origine.apply(this, arguments); plusTard(); return r; };
  });
  /* Audiences et session arrivent après le chargement sans toujours appeler ces fonctions. */
  [1500, 4000, 10000].forEach(function(ms){ setTimeout(dessiner, ms); });

  /* « Suivre cette recherche » sous la recherche croisée. */
  var cle = document.getElementById('rt-cle');
  if(cle){
    var b = bouton(L('Suivre cette recherche', 'Dieser Suche folgen'), function(){
      var mot = (document.getElementById('rt-nom').value.trim() || cle.value.trim());
      if(mot.length < 3) return;
      suivre(mot);
      b.textContent = L('✓ Ajoutée à mes sujets', '✓ Zu meinen Themen hinzugefügt');
    });
    b.style.marginTop = '10px';
    cle.form.addEventListener('input', function(){ b.textContent = L('Suivre cette recherche', 'Dieser Suche folgen'); });
    cle.form.append(b);
  }
  if(alerte) new MutationObserver(plusTard).observe(alerte, { attributes: true, childList: true, subtree: true });
  dessiner();
})();
