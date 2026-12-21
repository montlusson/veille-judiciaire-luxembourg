/* ===================== RECHERCHE NOM + MOT-CLÉ =====================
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
  function de(){ return currentLang === 'de'; }
  function L(fr, al){ return de() ? al : fr; }
  function data(){
    return { decisions: DECISIONS, annotations: ANNOTATIONS, notes: notesText,
      affaires: AFFAIRES_DATA, feuilles: depositedConvocFiles.filter(function(e){ return e.kind === 'feuille'; }) };
  }

  function card(title, lines, attr){
    return '<li style="border:1px solid var(--card-border);border-radius:var(--radius-lg);padding:9px 12px;margin-bottom:8px;list-style:none;">'
      + '<button type="button" ' + attr + ' style="all:unset;cursor:pointer;font-weight:600;text-decoration:underline;">' + escHtml(title) + '</button>'
      + lines.filter(Boolean).map(function(l){
          return '<div style="font-size:12.5px;color:var(--text-faint);text-wrap:pretty;">' + escHtml(l) + '</div>';
        }).join('') + '</li>';
  }
  function group(label, items, render){
    var more = items.length > MAX ? ' (' + MAX + L('\u00a0premiers affichés', '\u00a0erste angezeigt') + ')' : '';
    return '<h3 style="margin:16px 0 8px;font-size:15px;">' + label + '\u00a0· ' + items.length + more + '</h3><ul style="margin:0;padding:0;">'
      + items.slice(0, MAX).map(render).join('') + '</ul>';
  }
  function loose(score){ return score === 1 ? L('Mots du nom trouvés séparément, à vérifier', 'Namensteile getrennt gefunden, bitte prüfen') : ''; }

  function show(box, res, warn){
    var total = res.decisions.length + res.affaires.length + res.prevenus.length;
    box.innerHTML = '<p style="margin:10px 0 0;text-wrap:pretty;">' + total + '\u00a0' + L(total > 1 ? 'résultats' : 'résultat', 'Treffer') + '</p>'
      + (warn ? '<p style="color:var(--accent-red);text-wrap:pretty;">' + warn + '</p>' : '')
      + group(L('Décisions et notes', 'Entscheidungen und Notizen'), res.decisions, function(x){
          return card(x.d.ref + ' · ' + (x.d.date || ''), [x.d.jur + ' · ' + x.d.type,
            x.server ? L('Trouvé dans le texte de la décision', 'Im Entscheidungstext gefunden') : loose(x.score),
            String(x.d.excerpt || '').slice(0, 220)], 'data-dec="' + escHtml(x.d.id) + '"');
        })
      + group(L('Affaires en cours', 'Laufende Verfahren'), res.affaires, function(x){
          return card(x.r.num || '', [[x.r.matiere, x.r.defendeur, x.r.avocat, x.r.stade].filter(Boolean).join(' · '), loose(x.score)], 'data-go="affaires"');
        })
      + group(L('Feuilles pénales déposées', 'Strafsitzungslisten'), res.prevenus, function(x){
          return card(x.p.nom || '', [[x.au.dateAudience || x.f.dateAudience, x.f.jur, x.au.chambre || x.f.chambre].filter(Boolean).join(' · '),
            x.p.preventions, x.p.jugement, L('Homonyme possible, à confirmer par une seconde source', 'Namensgleichheit möglich, zweite Quelle nötig')],
            'data-go="agenda"');
        })
      + '<p style="margin-top:14px;font-size:12px;color:var(--text-faint);text-wrap:pretty;">'
      + L('Limites\u00a0: dans les décisions, le serveur ne fouille que les 20\u00a0000 premiers caractères du texte. Une absence de résultat ne prouve rien.',
          'Grenzen: Der Server durchsucht nur die ersten 20\u00a0000 Zeichen jeder Entscheidung. Kein Treffer beweist nichts.')
      + '</p>';
  }

  var section = document.querySelector('.screen[data-screen="recherche"]');
  var anchor = section && section.querySelector('.controlbar');
  if(!anchor) return;
  var form = document.createElement('form');
  form.setAttribute('role', 'search');
  form.style.cssText = 'margin-top:20px;';
  var field = function(id, label){
    return '<label style="flex:1;min-width:200px;font-size:12.5px;">' + label
      + '<input class="input" id="' + id + '" autocomplete="off" style="width:100%;margin-top:4px;"></label>';
  };
  form.innerHTML = '<h2 style="font-size:17px;margin:0 0 8px;">' + L('Recherche croisée', 'Kombinierte Suche') + '</h2>'
    + '<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;">'
    + field('rt-nom', L('Nom (personne ou société)', 'Name (Person oder Firma)'))
    + field('rt-cle', L('Mot-clé', 'Stichwort'))
    + '<button class="btn" type="submit">' + L('Chercher', 'Suchen') + '</button></div>'
    + '<div id="rt-res" aria-live="polite"></div>';
  section.insertBefore(form, anchor);
  var box = form.querySelector('#rt-res'), turn = 0;

  form.addEventListener('submit', async function(ev){
    ev.preventDefault();
    var name = form.querySelector('#rt-nom').value.trim(), key = form.querySelector('#rt-cle').value.trim();
    var mine = ++turn;
    if(name.length < 3 && key.length < 3){ box.textContent = L('Saisissez au moins trois lettres.', 'Bitte mindestens drei Buchstaben eingeben.'); return; }
    box.textContent = L('Recherche…', 'Suche…');
    var fts = { name: null, key: null }, warn = '';
    if(typeof ftsIds === 'function'){
      fts.name = name.length >= 3 ? await ftsIds('"' + name.replace(/"/g, '') + '"') : null;
      fts.key = key.length >= 3 ? await ftsIds(key) : null;
    }
    if(mine !== turn) return;
    if((name.length >= 3 && !fts.name) || (key.length >= 3 && !fts.key))
      warn = L('Index du serveur indisponible\u00a0: le texte des décisions n’a pas été fouillé.', 'Serverindex nicht verfügbar: Texte nicht durchsucht.');
    else if((fts.name && fts.name.size >= 5000) || (fts.key && fts.key.size >= 5000))
      warn = L('Critère trop large, résultats incomplets.', 'Kriterium zu breit, unvollständige Treffer.');
    show(box, search(data(), name, key, fts), warn);
  });

  box.addEventListener('click', function(ev){
    var b = ev.target.closest('button');
    if(!b) return;
    if(b.dataset.dec){ openReader(b.dataset.dec); var z = document.getElementById('detail-panel'); if(z) z.scrollIntoView({ block: 'start' }); }
    else if(b.dataset.go) showScreen(b.dataset.go);
  });
})(this);
