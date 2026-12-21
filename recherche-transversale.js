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
      var hay = norm([r.num, r.matiere, r.defendeur, r.avocat, r.stade].join(' '));
      var score = nameScore(hay, n);
      if(score && keyOk(hay, k)) out.affaires.push({ r: r, score: score });
    });

    data.feuilles.forEach(function(f){
      if(!f.feuille || !f.feuille.audiences) return;
      f.feuille.audiences.forEach(function(au){
        (au.prevenus || []).forEach(function(p){
          var score = nameScore(norm(p.nom), n);
          var rest = norm([p.nom, p.preventions, p.jugement, f.jur, au.chambre || f.chambre, f.name].join(' '));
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
  function data(){
    return { decisions: DECISIONS, annotations: ANNOTATIONS, notes: notesText,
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
    + '.rc-etat{margin:14px 0 8px;font-size:13.5px;color:var(--text-muted);text-wrap:pretty}'
    + '.rc-onglets{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}.rc-onglets button{min-height:36px}.rc-onglets [aria-pressed=true]{background:var(--sidebar-bg);color:#fff;border-color:var(--sidebar-bg)}'
    + '.rc-res{display:block;width:100%;text-align:left;background:var(--card-bg);border:1px solid var(--card-border);border-radius:var(--radius-md);padding:11px 13px;margin-bottom:8px;cursor:pointer;color:var(--text);font-size:13.5px}'
    + '.rc-res[aria-current=true]{border-color:var(--accent-blue);box-shadow:inset 3px 0 var(--accent-blue)}'
    + '.rc-res strong{font-size:14.5px}.rc-res small{display:block;color:var(--text-muted);font-size:12.5px}.rc-res mark{background:#FFE9A8}'
    + '.rc-res span.p{display:inline-block;margin:6px 5px 0 0;padding:1px 7px;border-radius:4px;font-size:12px;background:var(--row-sep)}'
    + '.rc-res span.p.oui{background:var(--success-bg);color:var(--success-fg)}.rc-res span.p.ab{background:var(--accent-red-tint);color:var(--accent-red-hover)}'
    + '.rc-res .x{display:block;margin-top:6px;text-wrap:pretty}'
    + '@media(max-width:900px){[data-screen=recherche] .recherche-split{display:block}[data-screen=recherche] .recherche-left,[data-screen=recherche] .recherche-right{width:auto;max-height:none;overflow:visible;position:static}}' }));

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
  var onglets = el('div', { class: 'rc-onglets' });
  var liste = el('div');
  var autres = el('div');
  gauche.prepend(etat, onglets, liste, autres);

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
      onglets.replaceChildren(); liste.replaceChildren(); autres.replaceChildren(); return;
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

    etatCourant = { res: cand, nb: nb, n: n, somme: somme, avert: avert,
      croise: n || bruts.length ? search(data(), n, bruts.join(' '), {}) : null };
    filtre = '';
    montrer();
  }

  var ISSUES = [['somme', 'Somme accordée', 'Betrag zugesprochen'], ['accueil', 'Autre demande accueillie', 'Sonstiger Antrag stattgegeben'],
    ['rejet', 'Demandes rejetées', 'Abgewiesen'], ['sans_fond', 'Pas de décision au fond', 'Keine Sachentscheidung'], ['inconnue', 'Issue non reconnue', 'Ausgang nicht erkannt']];

  function extrait(d, mots){
    var t = String(d.fulltext || d.excerpt || '').replace(/\s+/g, ' ');
    var bas = t.toLowerCase(), pos = -1, mot = '';
    mots.some(function(m){ if(!m.ok) return false; var i = bas.indexOf(m.mot.toLowerCase()); if(i < 0) return false; pos = i; mot = m.mot; return true; });
    if(pos < 0) return el('span', { class: 'x', text: t.slice(0, 180) + (t.length > 180 ? '…' : '') });
    var a = Math.max(0, pos - 90), b = pos + mot.length;
    return el('span', { class: 'x' }, ['…' + t.slice(a, pos), el('mark', { text: t.slice(pos, b) }), t.slice(b, b + 110) + '…']);
  }

  function carte(r, s){
    var d = r.d, puces = [];
    var lib = ISSUES.find(function(i){ return i[0] === r.issue.issue; });
    puces.push(el('span', { class: 'p', text: L(lib[1], lib[2]) + (r.issue.somme ? L(', jusqu’à ', ', bis ') + euros(r.issue.somme) : '') }));
    if(r.issue.abusif !== null) puces.push(el('span', { class: 'p' + (r.issue.abusif ? ' ab' : ''),
      text: r.issue.abusif ? L('Licenciement jugé abusif', 'Kündigung missbräuchlich') : L('Licenciement jugé non abusif', 'Kündigung nicht missbräuchlich') }));
    var oui = r.mots.map(function(m){ return [m.ok, m.mot]; });
    if(s.n) oui.push([r.okNom, s.n]);
    if(s.somme) oui.push([r.montant !== null, r.montant !== null ? euros(r.montant) : euros(s.somme)]);
    oui.forEach(function(x){ puces.push(el('span', { class: 'p' + (x[0] ? ' oui' : ''), text: (x[0] ? '✓ ' : '✗ ') + x[1] })); });
    return el('button', { type: 'button', class: 'rc-res', 'data-dec': d.id }, [
      el('strong', { text: (s.nb > 1 ? r.score + '/' + s.nb + ' · ' : '') + d.ref }),
      el('small', { text: [d.jur, jourFr(d.date)].filter(Boolean).join(' · ') })].concat(puces, [extrait(d, r.mots)]));
  }

  function montrer(){
    var s = etatCourant; if(!s) return;
    etat.textContent = [s.res.length + '\u00a0' + L(s.res.length > 1 ? 'décisions' : 'décision', s.res.length === 1 ? 'Entscheidung' : 'Entscheidungen')]
      .concat(s.avert).join(' · ');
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
    var c = s.croise, lignes = [];
    if(c){
      c.affaires.slice(0, 10).forEach(function(x){
        lignes.push(el('button', { type: 'button', class: 'rc-res', 'data-go': 'affaires' }, [el('strong', { text: x.r.num || '' }),
          el('small', { text: L('Affaire en cours', 'Laufendes Verfahren') + ' · ' + [x.r.matiere, x.r.defendeur, x.r.avocat, x.r.stade].filter(Boolean).join(' · ') })]));
      });
      c.prevenus.slice(0, 10).forEach(function(x){
        lignes.push(el('button', { type: 'button', class: 'rc-res', 'data-go': 'agenda' }, [el('strong', { text: x.p.nom || '' }),
          el('small', { text: L('Feuille d’audience, homonyme possible', 'Sitzungsliste, Namensgleichheit möglich') + ' · ' + [x.au.dateAudience || x.f.dateAudience, x.f.jur].filter(Boolean).join(' · ') })]));
      });
    }
    autres.replaceChildren.apply(autres, (lignes.length ? [el('h3', { text: L('Aussi au rôle et dans les feuilles d’audience', 'Auch in Verfahrensliste und Sitzungslisten') })].concat(lignes) : []).concat([note]));
    marquer();
  }
  function marquer(){
    liste.querySelectorAll('.rc-res').forEach(function(b){ b.setAttribute('aria-current', String(b.dataset.dec === String(selectedDecisionId))); });
  }

  form.addEventListener('submit', function(ev){ ev.preventDefault(); chercher(); });
  onglets.addEventListener('click', function(ev){
    var b = ev.target.closest('button'); if(!b) return;
    filtre = b.dataset.issue; montrer();
  });
  gauche.addEventListener('click', function(ev){
    var b = ev.target.closest('.rc-res'); if(!b) return;
    if(b.dataset.dec){
      openReader(b.dataset.dec); marquer();
      var z = document.getElementById('detail-panel');
      if(z && z.getBoundingClientRect().top > innerHeight * 0.7) z.scrollIntoView({ block: 'start' });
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
