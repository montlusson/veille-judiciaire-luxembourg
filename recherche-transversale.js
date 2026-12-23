/* ===================== RECHERCHE PAR INDICES ET PAR ISSUE =====================
   Deux critères combinés en ET sur une même pièce : décision (texte, entités, notes,
   parties et tags), affaire en cours, prévenu d'une feuille pénale déposée.
   Rien n'est enregistré et aucune fiche n'est constituée par personne.

   Dépend des globaux du module : DECISIONS, ANNOTATIONS, AFFAIRES_DATA,
   depositedConvocFiles, notesText, ftsIds, openReader, showScreen, escHtml. */
(function(root){
  'use strict';
  var MAX = 50;

  function norm(s){
    return ' ' + String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  }
  function words(q){ return norm(q).trim().split(' ').filter(Boolean); }

  /* Nom : mots entiers. 2 = expression exacte (dans un sens ou l'autre), 1 = mots dispersés. */
  function nameScore(hay, w){
    if(!w.length) return 2;
    if(!w.every(function(t){ return hay.indexOf(' ' + t + ' ') >= 0; })) return 0;
    var a = ' ' + w.join(' ') + ' ', b = ' ' + w.slice().reverse().join(' ') + ' ';
    return hay.indexOf(a) >= 0 || hay.indexOf(b) >= 0 ? 2 : 1;
  }
  /* Mot-clé : début de mot, pour accepter pluriels et dérivés. */
  function keyOk(hay, w){ return w.every(function(t){ return hay.indexOf(' ' + t) >= 0; }); }

  /* data = { decisions, annotations, notes(id), affaires, feuilles } ;
     fts = { name: Set|null, key: Set|null } (index serveur, facultatif). */
  function search(data, name, key, fts){
    var n = words(name), k = words(key), out = { decisions: [], affaires: [], prevenus: [] };
    if(!n.length && !k.length) return out;
    fts = fts || {};

    data.decisions.forEach(function(d){
      if(d._demo) return;
      var a = data.annotations[d.id], e = d.entities || {};
      var hay = norm([d.ref, d.jur, d.type, d.fulltext || d.excerpt, (e.societes || []).join(' '),
        (e.lawyers || []).join(' '), a ? (a.parties || []).join(' ') + ' ' + (a.tags || []).join(' ') : '',
        data.notes(d.id)].join(' '));
      var score = nameScore(hay, n), id = String(d.id);
      var inName = score || (fts.name && fts.name.has(id));
      var inKey = keyOk(hay, k) || (fts.key && fts.key.has(id));
      if(inName && inKey) out.decisions.push({ d: d, score: score, server: !score || !keyOk(hay, k) });
    });
    out.decisions.sort(function(x, y){
      return y.score - x.score || String(y.d.date || '').localeCompare(String(x.d.date || ''));
    });

    data.affaires.forEach(function(r){
      var hay = norm([r.num, r.juridiction, r.matiere, r.demandeur, r.defendeur, r.avocat, r.stade].join(' '));
      var score = nameScore(hay, n);
      if(score && keyOk(hay, k)) out.affaires.push({ r: r, score: score });
    });

    data.feuilles.forEach(function(f){
      if(!f.feuille || !f.feuille.audiences) return;
      f.feuille.audiences.forEach(function(au){
        (au.prevenus || []).forEach(function(p){
          var score = nameScore(norm(p.nom), n);
          var rest = norm([p.nom, p.preventions, p.jugement, f.jur, au.chambre || f.chambre, au.salle, f.name,
            data.marques ? data.marques(p) : '', data.notes ? data.notes('convoc:' + f.name) : ''].join(' '));
          if(score && keyOk(rest, k)) out.prevenus.push({ p: p, au: au, f: f, score: score });
        });
      });
    });
    return out;
  }

  if(typeof module === 'object' && module.exports){ module.exports = { search: search }; return; }

  /* ---------- Interface ---------- */
  var MAX_TEXTES = 120, LOT = 40;
  var VIDES = ['les','des','une','pour','avec','dans','sur','aux','par','der','die','das','und','mit'];
  var textes = [];   /* libellés à rafraîchir quand la langue change */

  function de(){ return currentLang === 'de'; }
  function L(fr, al){ return de() ? al : fr; }
  /* Les pastilles de l'onglet « Prévenus » : accusations relevées et qualités des fiches. */
  function marques(p){
    var m = window.Accusations ? window.Accusations.de(p.preventions, p.nom, de()) : [];
    if(window.FichesAffaires) whoswhoMatches(p.nom).forEach(function(x){
      window.FichesAffaires.qualites(x.f).forEach(function(q){ if(m.indexOf(q) === -1) m.push(q); });
    });
    return m.join(' · ');
  }
  function data(){
    return { decisions: DECISIONS, annotations: ANNOTATIONS, notes: notesText, marques: marques,
      affaires: AFFAIRES_DATA, feuilles: depositedConvocFiles.filter(function(e){ return e.kind === 'feuille'; }) };
  }
  function el(tag, attrs, kids){
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function(k){
      if(k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function(k){ if(k) e.append(k); });
    return e;
  }
  function T(e, fr, al, attr){
    textes.push({ e: e, fr: fr, al: al, attr: attr });
    if(attr) e.setAttribute(attr, L(fr, al)); else e.textContent = L(fr, al);
    return e;
  }
  function euros(v){ return v.toLocaleString(de() ? 'de-LU' : 'fr-LU', { maximumFractionDigits: 2 }) + '\u00a0€'; }
  function jourFr(d){ var p = String(d || '').split('-'); return p.length === 3 ? p[2] + (de() ? '.' : '/') + p[1] + (de() ? '.' : '/') + p[0] : ''; }

  var section = document.querySelector('.screen[data-screen="recherche"]');
  var anchor = section && section.querySelector('.controlbar');
  var gauche = section && section.querySelector('.recherche-left');
  if(!anchor || !gauche) return;

  document.head.append(el('style', { text:
    '[data-screen=recherche] .controlbar,[data-screen=recherche] #results-count,[data-screen=recherche] table.results{display:none}'
    + '.rc-form{margin-top:20px;border:1px solid var(--card-border);border-radius:var(--radius-lg);padding:16px}'
    + '.rc-l1{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}.rc-l1 label{flex:1;min-width:220px}.rc-l1 .input{font-size:18px;min-height:52px}.rc-l1 .btn{min-height:52px;padding:0 28px}'
    + '.rc-l2{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin-top:12px}'
    + '.rc-form label{font-size:12.5px;font-weight:600;color:var(--text-muted)}.rc-form .input,.rc-form select{display:block;width:100%;margin-top:4px;min-height:44px}'
    + '.rc-dos{border:1px solid var(--card-border);border-left:4px solid var(--accent-blue);border-radius:var(--radius-md);padding:12px 14px;margin-bottom:12px}'
    + '.rc-dos>strong{display:block;font:700 17px/1.3 \'Roboto Condensed\',\'Arial Narrow\',sans-serif}.rc-dos>small{display:block;margin:4px 0 8px;color:var(--text-muted);font-size:12.5px}.rc-dos .rc-res{margin:8px 0 0}'
    + '.rc-etat{margin:14px 0 8px;font-size:13.5px;color:var(--text-muted);text-wrap:pretty}'
    + '.rc-onglets{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.rc-onglets button{min-height:36px}.rc-onglets [aria-pressed=true]{background:var(--sidebar-bg);color:#fff;border-color:var(--sidebar-bg)}'
    + '.rc-res{display:block;width:100%;text-align:left;background:var(--card-bg);border:1px solid var(--card-border);border-radius:var(--radius-md);padding:15px 16px;margin-bottom:10px;cursor:pointer;color:var(--text);font-size:13.5px}'
    + '.rc-res[aria-current=true]{border-color:var(--accent-blue);box-shadow:inset 3px 0 var(--accent-blue)}'
    + '.rc-res strong{display:block;font:700 17px/1.3 \'Roboto Condensed\',\'Arial Narrow\',sans-serif;text-wrap:pretty}'
    + '.rc-res .x{display:block;max-width:80ch;margin:6px 0 10px;font-size:15px;line-height:1.55;text-wrap:pretty;overflow-wrap:anywhere}.rc-res mark{background:#FFE9A8}'
    + '.rc-res small{display:block;color:var(--text-muted);font-size:12.5px}.rc-res small.non{color:var(--accent-red-hover)}'
    /* La liste occupe toute la largeur ; une décision ouverte s'affiche dans une fenêtre. */
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split{display:block;height:auto;min-height:0}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-left{width:auto;max-height:none;overflow:visible;border-right:0}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-right{display:none}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .recherche-right{display:flex;position:fixed;top:4vh;bottom:4vh;left:50%;transform:translateX(-50%);width:min(980px,96vw);height:auto;max-height:none;z-index:8001;overflow:hidden;border-radius:var(--radius-lg);box-shadow:0 24px 80px rgba(0,0,0,.3)}'
    + '.rc-fond,.rc-tete{display:none}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .rc-fond{display:block;position:fixed;inset:0;z-index:8000;background:rgba(28,27,25,.55)}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .rc-tete{display:flex;justify-content:flex-end;padding:10px 12px;border-bottom:1px solid var(--card-border)}'
    + '.rc-tete button{min-height:44px}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .detail-text-zone{flex:1;overflow-y:auto}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .detail-text-zone{padding:0 clamp(14px,4vw,40px) 40px}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .detail-full-ref{padding-top:20px}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .jr-bar{padding-top:10px;flex-wrap:wrap}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .jr-plan{flex-basis:260px}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .jr-tools button{min-width:44px;height:36px}'
    + '[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .detail-full-text:not(:has(.jr-doc)){font-size:17px;line-height:1.7;max-width:75ch;margin:0 auto}'
    + '@media(max-width:600px){[data-screen=recherche]:not(.focus-mode) .recherche-split:has(.detail-full-ref,.jr-doc) .recherche-right{top:0;bottom:0;width:100vw;border-radius:0}}' }));

  function champ(id, fr, al, attrs, tag){
    var c = el(tag || 'input', Object.assign({ class: tag ? '' : 'input', id: id }, tag ? {} : { autocomplete: 'off' }, attrs || {}));
    return { champ: c, label: el('label', {}, [T(el('span'), fr, al), c]) };
  }
  var cle = champ('rt-cle', 'Ce que vous savez des faits', 'Was Sie über den Fall wissen');
  T(cle.champ, 'ex. chauffeur, permis retiré, faute grave', 'z. B. Fahrer, Führerschein, fristlose Kündigung', 'placeholder');
  var jur = champ('rc-jur', 'Juridiction', 'Gericht', {}, 'select');
  var an = champ('rc-an', 'Année', 'Jahr', {}, 'select');
  var montant = champ('rc-montant', 'Montant approximatif en euros', 'Ungefährer Betrag in Euro', { inputmode: 'numeric' });
  var nom = champ('rt-nom', 'Nom d’avocat, de juge ou noté', 'Name (Anwalt, Richter oder notiert)');
  var envoyer = T(el('button', { class: 'btn btn-primary', type: 'submit' }), 'Chercher', 'Suchen');
  var form = el('form', { class: 'rc-form', role: 'search' }, [
    el('div', { class: 'rc-l1' }, [cle.label, envoyer]),
    el('div', { class: 'rc-l2' }, [jur.label, an.label, montant.label, nom.label])]);
  section.insertBefore(form, anchor);

  var etat = el('p', { class: 'rc-etat', role: 'status' });
  var dossiersZone = el('div');
  var feuillesZone = el('div');
  var onglets = el('div', { class: 'rc-onglets' });
  var liste = el('div');
  var autres = el('div');
  gauche.prepend(etat, dossiersZone, feuillesZone, onglets, liste, autres);

  function options(select, valeurs, tous){
    var garde = select.value;
    select.replaceChildren(el('option', { value: '', text: tous }));
    valeurs.forEach(function(v){ select.append(el('option', { value: v, text: v })); });
    select.value = valeurs.indexOf(garde) >= 0 ? garde : '';
  }
  function reelles(){ return DECISIONS.filter(function(d){ return !d._demo; }); }
  function remplir(){
    var js = new Set(), ans = new Set();
    reelles().forEach(function(d){ if(d.jur) js.add(d.jur); if(d.date) ans.add(d.date.slice(0, 4)); });
    options(jur.champ, Array.from(js).sort(), L('Toutes', 'Alle'));
    options(an.champ, Array.from(ans).sort().reverse(), L('Toutes', 'Alle'));
  }

  function foin(d){
    var a = ANNOTATIONS[d.id], e = d.entities || {};
    return norm([d.ref, d.jur, d.type, d.fulltext || d.excerpt, (e.societes || []).join(' '), (e.lawyers || []).join(' '),
      a ? (a.parties || []).join(' ') + ' ' + (a.tags || []).join(' ') : '', notesText(d.id)].join(' '));
  }

  async function chargerTextes(ds){
    var manquants = ds.filter(function(d){ return !d.fulltext; });
    if(!manquants.length) return true;
    if(typeof _sb === 'undefined' || !_sb) return false;
    for(var i = 0; i < manquants.length; i += LOT){
      var lot = manquants.slice(i, i + LOT);
      var r = await _sb.from('decisions').select('id,fulltext').in('id', lot.map(function(d){ return d.id; }));
      if(r.error) return false;
      var par = new Map((r.data || []).map(function(x){ return [String(x.id), x.fulltext]; }));
      lot.forEach(function(d){ var t = par.get(String(d.id)); if(t) d.fulltext = t; });
    }
    return true;
  }

  var etatCourant = null, filtre = '', tour = 0;

  async function chercher(){
    var mine = ++tour;
    var bruts = cle.champ.value.split(/[\s,;’']+/).filter(function(m){ return m.length >= 3 && VIDES.indexOf(m.toLowerCase()) < 0; }).slice(0, 8);
    var n = nom.champ.value.trim(), somme = Number(montant.champ.value.replace(/,\d*$/, '').replace(/\D/g, ''));
    if(n.length < 3) n = '';
    if(!bruts.length && !n && !somme && !jur.champ.value && !an.champ.value){
      etatCourant = null; etat.textContent = L('Saisissez au moins un indice.', 'Bitte mindestens einen Hinweis eingeben.');
      dossiersZone.replaceChildren(); feuillesZone.replaceChildren(); onglets.replaceChildren(); liste.replaceChildren(); autres.replaceChildren(); return;
    }
    etat.textContent = L('Recherche…', 'Suche…');
    var avert = [];
    var termes = bruts.map(function(m){ return { mot: m, cle: words(m)[0] || '', ids: null }; });
    var idsNom = null;
    if(typeof ftsIds === 'function'){
      for(var t of termes) t.ids = await ftsIds(t.mot);
      if(n) idsNom = await ftsIds('"' + n.replace(/"/g, '') + '"');
    }
    if(mine !== tour) return;
    if((termes.length && termes.some(function(t){ return !t.ids; })) || (n && !idsNom))
      avert.push(L('Index du serveur indisponible, seuls les extraits ont été fouillés.', 'Serverindex nicht verfügbar, nur Auszüge durchsucht.'));

    var motsNom = words(n);
    function indices(d){
      var h = foin(d), id = String(d.id);
      var mots = termes.map(function(t){ return { mot: t.mot, cle: t.cle, ok: h.indexOf(' ' + t.cle) >= 0 || !!(t.ids && t.ids.has(id)) }; });
      var okNom = n ? nameScore(h, motsNom) > 0 || !!(idsNom && idsNom.has(id)) : false;
      return { d: d, mots: mots, okNom: okNom, pre: mots.filter(function(m){ return m.ok; }).length + (okNom ? 1 : 0) };
    }
    var cand = reelles().filter(function(d){
      return (!jur.champ.value || d.jur === jur.champ.value) && (!an.champ.value || String(d.date || '').indexOf(an.champ.value) === 0);
    }).map(indices);
    if(termes.length || n) cand = cand.filter(function(c){ return c.pre > 0; });
    var tri = function(a, b){ return b.pre - a.pre || String(b.d.date || '').localeCompare(String(a.d.date || '')); };
    cand.sort(tri);
    var total = cand.length;
    cand = cand.slice(0, MAX_TEXTES);
    var charge = await chargerTextes(cand.map(function(c){ return c.d; }));
    if(mine !== tour) return;
    if(!charge) avert.push(L('Texte intégral non chargé, l’issue reste souvent inconnue.', 'Volltext nicht geladen, der Ausgang bleibt oft unbekannt.'));
    if(total > MAX_TEXTES) avert.push(L('Seules les ' + MAX_TEXTES + ' meilleures sur ' + total + ' sont analysées. Ajoutez un indice.',
      'Nur die ' + MAX_TEXTES + ' besten von ' + total + ' werden ausgewertet. Fügen Sie einen Hinweis hinzu.'));

    var nb = termes.length + (n ? 1 : 0) + (somme ? 1 : 0);
    cand = cand.map(function(c){
      var r = indices(c.d), texte = c.d.fulltext || c.d.excerpt || '';
      r.issue = IssueDecision.analyser(c.d.fulltext || '');
      r.montant = null;
      if(somme){
        var v = IssueDecision.montants(texte).concat((c.d.entities && c.d.entities.montants) || [])
          .filter(function(x){ return Math.abs(x - somme) <= somme * 0.1; })
          .sort(function(a, b){ return Math.abs(a - somme) - Math.abs(b - somme); });
        r.montant = v.length ? v[0] : null;
      }
      r.score = r.mots.filter(function(m){ return m.ok; }).length + (r.okNom ? 1 : 0) + (r.montant !== null ? 1 : 0);
      return r;
    });
    if(somme && !termes.length && !n) cand = cand.filter(function(c){ return c.montant !== null; });
    cand.sort(function(a, b){ return b.score - a.score || String(b.d.date || '').localeCompare(String(a.d.date || '')); });

    var croise = n || bruts.length ? search(data(), n, bruts.join(' '), {}) : null;
    var dossiers = croise && typeof Dossiers !== 'undefined'
      ? Dossiers.construire(data(), cand.map(function(c){ return c.d; }), croise.affaires.map(function(x){ return x.r; })) : [];
    etatCourant = { res: cand, nb: nb, n: n, somme: somme, avert: avert, croise: croise, dossiers: dossiers };
    filtre = '';
    montrer();
  }

  var ISSUES = [['somme', 'Somme accordée', 'Betrag zugesprochen'], ['accueil', 'Autre demande accueillie', 'Sonstiger Antrag stattgegeben'],
    ['rejet', 'Demandes rejetées', 'Abgewiesen'], ['sans_fond', 'Pas de décision au fond', 'Keine Sachentscheidung'], ['inconnue', 'Issue non reconnue', 'Ausgang nicht erkannt']];

  /* Passage qui correspond, coupé entre deux mots, avec chaque indice surligné. */
  function extrait(d, cherches){
    var t = String(d.fulltext || d.excerpt || '').replace(/\s+/g, ' ').trim();
    var bas = t.toLowerCase(), pos = -1;
    cherches.some(function(m){ pos = bas.indexOf(m); return pos >= 0; });
    var a = pos > 90 ? t.indexOf(' ', pos - 90) + 1 : 0;
    var b = a + 230 < t.length ? t.lastIndexOf(' ', a + 230) : t.length;
    var bout = t.slice(a, b), b2 = bout.toLowerCase(), i = 0, x = el('span', { class: 'x' }, [a ? '«… ' : '« ']);
    while(i < bout.length){
      var p = -1, long = 0;
      cherches.forEach(function(m){ var j = b2.indexOf(m, i); if(j >= 0 && (p < 0 || j < p || (j === p && m.length > long))){ p = j; long = m.length; } });
      if(p < 0){ x.append(bout.slice(i)); break; }
      x.append(bout.slice(i, p), el('mark', { text: bout.slice(p, p + long) }));
      i = p + long;
    }
    x.append(b < t.length ? '… »' : ' »');
    return x;
  }

  /* Ce que le tribunal a décidé, en une phrase. Sans issue reconnue, aucun verdict inventé. */
  function verdict(r){
    var i = r.issue, somme = i.somme ? L('jusqu’à ', 'bis ') + euros(i.somme) : '';
    if(i.abusif !== null){
      var v = i.abusif ? L('Licenciement jugé abusif', 'Kündigung missbräuchlich') : L('Licenciement jugé non abusif', 'Kündigung nicht missbräuchlich');
      return somme ? v + ', ' + somme + L(' accordés', ' zugesprochen') : v;
    }
    if(i.issue === 'somme') return L('Somme accordée, ', 'Betrag zugesprochen, ') + somme;
    if(i.issue === 'inconnue') return (r.d.type || L('Décision', 'Entscheidung')) + L(', issue non reconnue', ', Ausgang nicht erkannt');
    var lib = ISSUES.find(function(x){ return x[0] === i.issue; });
    return L(lib[1], lib[2]);
  }

  function carte(r, s){
    var d = r.d;
    var tous = r.mots.map(function(m){ return [m.ok, m.mot]; });
    if(s.n) tous.push([r.okNom, s.n]);
    if(s.somme) tous.push([r.montant !== null, L('montant d’environ ', 'Betrag von etwa ') + euros(s.somme)]);
    var absents = tous.filter(function(x){ return !x[0]; }).map(function(x){ return x[1]; });
    var indices = !tous.length ? null : !absents.length
      ? el('small', { text: tous.length > 1 ? L('Vos ' + tous.length + ' indices sont présents', 'Alle ' + tous.length + ' Hinweise gefunden') : L('Votre indice est présent', 'Ihr Hinweis wurde gefunden') })
      : el('small', { class: 'non', text: L(absents.length > 1 ? 'Indices absents\u00a0: ' : 'Indice absent\u00a0: ', 'Nicht gefunden: ') + absents.join(', ') });
    var cherches = r.mots.filter(function(m){ return m.ok; }).map(function(m){ return m.mot.toLowerCase(); });
    if(s.n && r.okNom) cherches.push(s.n.toLowerCase());
    return el('button', { type: 'button', class: 'rc-res', 'data-dec': d.id }, [
      el('strong', { text: verdict(r) }),
      extrait(d, cherches),
      el('small', { text: [d.jur, jourFr(d.date), d.ref, r.montant !== null ? L('montant trouvé ', 'gefundener Betrag ') + euros(r.montant) : ''].filter(Boolean).join(' · ') }),
      indices]);
  }

  /* Un dossier réunit ce que l'on sait d'un numéro de rôle : convocation déposée et décision(s) anonymisée(s). */
  function carteDossier(x){
    var a = x.affaire;
    var detail = [a.juridiction, a.date_audience ? L('audience du ', 'Sitzung vom ') + jourFr(a.date_audience) : '', a.stade, a.matiere, a.defendeur, a.avocat].filter(Boolean).join(' · ');
    var kids = [el('strong', { text: L('Dossier ', 'Akte ') + x.num }),
      el('small', { text: L('Convocation déposée', 'Hinterlegte Ladung') + (detail ? ' · ' + detail : '') })];
    var decs = x.decisions.map(function(d){
      return el('button', { type: 'button', class: 'rc-res', 'data-dec': d.id }, [
        el('strong', { text: L('Décision anonymisée · ', 'Anonymisierte Entscheidung · ') + [d.jur, jourFr(d.date)].filter(Boolean).join(' · ') }),
        el('small', { text: (d.ref || '') + ' — ' + L('ouvrir', 'öffnen') })]);
    });
    if(!decs.length) kids.push(el('small', { class: 'non', text: L('Aucune décision enregistrée pour ce numéro. Les décisions administratives s’ajoutent à la main (Publications récentes).', 'Keine Entscheidung zu dieser Nummer erfasst. Verwaltungsentscheidungen werden manuell hinzugefügt (Neueste Veröffentlichungen).') }));
    kids.push.apply(kids, decs);
    kids.push(el('button', { type: 'button', class: 'rc-res', 'data-go': 'affaires' }, [el('small', { text: L('Voir dans « Affaires en cours »', 'In „Laufende Verfahren“ ansehen') })]));
    return el('div', { class: 'rc-dos' }, kids);
  }

  function montrer(){
    var s = etatCourant; if(!s) return;
    var nd = (s.dossiers || []).length;
    etat.textContent = [s.res.length + '\u00a0' + L(s.res.length > 1 ? 'décisions' : 'décision', s.res.length === 1 ? 'Entscheidung' : 'Entscheidungen')]
      .concat(nd ? [nd + '\u00a0' + L(nd > 1 ? 'dossiers' : 'dossier', nd > 1 ? 'Akten' : 'Akte')] : []).concat(s.avert).join(' · ');
    dossiersZone.replaceChildren.apply(dossiersZone, nd
      ? [el('h3', { text: L('Dossiers (convocations déposées)', 'Akten (hinterlegte Ladungen)') })].concat(s.dossiers.map(carteDossier)).concat(s.res.length ? [el('h3', { text: L('Décisions anonymisées', 'Anonymisierte Entscheidungen') })] : [])
      : []);
    var puces = [['', L('Toutes', 'Alle'), s.res.length]].concat(ISSUES.map(function(i){
      return [i[0], L(i[1], i[2]), s.res.filter(function(r){ return r.issue.issue === i[0]; }).length];
    }).filter(function(p){ return p[2]; }));
    onglets.replaceChildren.apply(onglets, s.res.length ? puces.map(function(p){
      return el('button', { type: 'button', class: 'btn btn-secondary', 'data-issue': p[0], 'aria-pressed': String(filtre === p[0]), text: p[1] + '\u00a0(' + p[2] + ')' });
    }) : []);
    var vues = s.res.filter(function(r){ return !filtre || r.issue.issue === filtre; }).slice(0, MAX);
    liste.replaceChildren.apply(liste, vues.map(function(r){ return carte(r, s); }));
    var note = el('p', { class: 'rc-etat', text: L('L’issue est lue automatiquement dans le dispositif, vérifiez-la dans le texte. Une concordance ne prouve pas qu’il s’agit de la même affaire, et recouper des indices peut réidentifier une personne. Aucun résultat ne prouve rien.',
      'Der Ausgang wird automatisch aus dem Urteilstenor gelesen, bitte im Text prüfen. Eine Übereinstimmung beweist nicht, dass es derselbe Fall ist, und das Zusammenführen von Hinweisen kann eine Person identifizierbar machen. Kein Treffer beweist nichts.') });
    /* Les feuilles d'audience passent avant les décisions : on voit tout sans les ouvrir. */
    var prevenus = s.croise ? s.croise.prevenus : [];
    var lignes = prevenus.slice(0, 10).map(function(x, i){
      var quand = [jourFr(x.au.dateAudience || x.f.dateAudience), x.au.heure, x.au.salle ? L('salle ', 'Saal ') + x.au.salle : '', x.au.chambre || x.f.chambre, x.f.jur].filter(Boolean).join(' · ');
      var carteFeuille = el('button', { type: 'button', class: 'rc-res', 'data-prev': String(i) }, [
        el('strong', { text: x.p.nom || '' }), el('small', { text: quand }),
        x.p.preventions ? el('span', { class: 'x', text: x.p.preventions }) : null,
        x.p.jugement ? el('small', { text: x.p.jugement }) : null,
        marques(x.p) ? el('small', { text: marques(x.p) }) : null,
        el('small', { text: L('Homonyme possible · ouvrir la feuille sur ce nom', 'Namensgleichheit möglich · Liste bei diesem Namen öffnen') })]);
      /* Lien vers la fiche, hors du bouton (un lien ne s'imbrique pas dans un bouton). */
      var fiches = el('div'); fiches.innerHTML = _wwPills(x.p.nom || '');
      return el('div', {}, [carteFeuille, fiches]);
    });
    feuillesZone.replaceChildren.apply(feuillesZone, lignes.length
      ? [el('h3', { text: L('Feuilles d’audience', 'Sitzungslisten') + ' (' + prevenus.length + ')' })].concat(lignes) : []);
    autres.replaceChildren(note);
    marquer();
  }
  function marquer(){
    liste.querySelectorAll('.rc-res').forEach(function(b){ b.setAttribute('aria-current', String(b.dataset.dec === String(selectedDecisionId))); });
  }

  /* ---------- Fenêtre de lecture ---------- */
  var panneau = document.getElementById('detail-panel'), origine = null, retour = null, inertes = [];
  if(panneau){
    var vide = document.getElementById('detail-text-zone').innerHTML;
    var fermerBtn = T(el('button', { type: 'button', class: 'btn btn-secondary' }), '✕ Fermer', '✕ Schliessen');
    var fond = el('div', { class: 'rc-fond' });
    panneau.prepend(el('div', { class: 'rc-tete' }, [fermerBtn]));
    panneau.parentNode.insertBefore(fond, panneau);
    fermerBtn.addEventListener('click', fermerFenetre);
    fond.addEventListener('click', fermerFenetre);
    document.addEventListener('keydown', function(ev){
      if(ev.key === 'Escape' && panneau.getAttribute('role') === 'dialog' && !document.querySelector('.legal-modal-overlay.open')) fermerFenetre();
    });
  }
  function ouvrirFenetre(depuis){
    if(!panneau || section.classList.contains('focus-mode')) return;
    origine = depuis; retour = null;
    panneau.setAttribute('role', 'dialog'); panneau.setAttribute('aria-modal', 'true');
    inertes = [gauche, form, document.querySelector('aside')].filter(Boolean);
    inertes.forEach(function(x){ x.inert = true; });
    document.body.style.overflow = 'hidden';
    fermerBtn.focus();
  }
  function fermerFenetre(){
    var zone = document.getElementById('detail-text-zone');
    if(zone) zone.innerHTML = vide;
    selectedDecisionId = null;
    history.replaceState(null, '', location.pathname + location.search);
    panneau.removeAttribute('role'); panneau.removeAttribute('aria-modal');
    inertes.forEach(function(x){ x.inert = false; });
    document.body.style.overflow = '';
    marquer();
    if(origine){ origine.focus(); origine = null; }
    if(retour){ var ecran = retour; retour = null; showScreen(ecran); }
  }

  /* Ouverture depuis la Une : fermer la fenêtre ramène au tableau de bord. */
  root.lireDepuisUne = function(id){
    showScreen('recherche'); openReader(id); ouvrirFenetre(null); retour = 'dashboard';
  };

  /* Surligne les mots cherchés dans le texte ouvert. */
  function surligner(){
    var corps = document.getElementById('detail-fulltext-body'), s = etatCourant;
    if(!corps || !s || !s.res.length) return;
    var mots = s.res[0].mots.map(function(m){ return m.mot; }).concat(s.n ? [s.n] : [])
      .map(function(m){ return m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    if(!mots.length) return;
    var re = new RegExp('(' + mots.join('|') + ')', 'i'), coupe = new RegExp(re.source, 'gi');
    var it = document.createTreeWalker(corps, NodeFilter.SHOW_TEXT), noeuds = [], n;
    while((n = it.nextNode())) if(!n.parentElement.closest('button, mark, .jr-bar') && re.test(n.data)) noeuds.push(n);
    noeuds.forEach(function(x){
      x.replaceWith.apply(x, x.data.split(coupe).map(function(b, i){ return i % 2 ? el('mark', { text: b }) : document.createTextNode(b); }));
    });
  }

  form.addEventListener('submit', function(ev){ ev.preventDefault(); chercher(); });
  root.viderRechercheTransversale = function(){
    form.reset(); tour++; etatCourant = null; filtre = ''; etat.textContent = '';
    [dossiersZone, feuillesZone, onglets, liste, autres].forEach(function(z){ z.replaceChildren(); });
  };
  onglets.addEventListener('click', function(ev){
    var b = ev.target.closest('button'); if(!b) return;
    filtre = b.dataset.issue; montrer();
  });
  gauche.addEventListener('click', function(ev){
    var b = ev.target.closest('.rc-res'); if(!b) return;
    if(b.dataset.prev){
      var x = etatCourant.croise.prevenus[Number(b.dataset.prev)];
      ouvrirPrevenu(x.f, x.p.nom);
    } else if(b.dataset.dec){
      openReader(b.dataset.dec); marquer(); ouvrirFenetre(b); surligner();
    } else if(b.dataset.go) showScreen(b.dataset.go);
  });

  /* Les liens «ouvrir dans la recherche» (affaires, publications) passent par ce formulaire. */
  window.openSearchFor = function(q){
    showScreen('recherche'); remplir();
    jur.champ.value = an.champ.value = montant.champ.value = nom.champ.value = '';
    cle.champ.value = q; chercher();
  };
  form.addEventListener('focusin', remplir);
  var afficher = window.showScreen;
  if(typeof afficher === 'function') window.showScreen = function(){ var r = afficher.apply(this, arguments); remplir(); return r; };
  new MutationObserver(function(){
    textes.forEach(function(x){ if(x.attr) x.e.setAttribute(x.attr, L(x.fr, x.al)); else x.e.textContent = L(x.fr, x.al); });
    remplir(); montrer();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
  remplir();
})(this);
