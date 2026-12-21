/* ===================== NOTES SIGNÉES ET PARTAGÉES =====================
   Une note par auteur et par décision (table `notes`, voir notes-schema.sql),
   visible par la rédaction, modifiable par son seul auteur, actualisée en direct.
   Tant que la table n'existe pas, ready() renvoie false et le module garde
   l'ancien champ unique des annotations.

   Dépend des globaux du module : _sb, _currentUser, currentLang, escHtml,
   renderResults. */
(function(){
  'use strict';
  var PAGE = 1000;
  var NOTES = {};          /* decision_id → { auteur → {body, updated_at} } */
  var _ready = false, _channel = null, _timers = {};

  function me(){ return ((_currentUser && _currentUser.email) || '').toLowerCase(); }
  function de(){ return currentLang === 'de'; }

  function put(r){
    (NOTES[r.decision_id] = NOTES[r.decision_id] || {})[r.author] = { body: r.body || '', updated_at: r.updated_at };
  }

  function list(id){
    var m = NOTES[id] || {};
    return Object.keys(m).map(function(a){ return { author: a, body: m[a].body, updated_at: m[a].updated_at }; })
      .filter(function(n){ return n.body.trim(); })
      .sort(function(a, b){ return String(a.updated_at).localeCompare(String(b.updated_at)); });
  }

  function cards(notes){
    return notes.map(function(n){
      var when = n.updated_at ? new Date(n.updated_at).toLocaleString(de() ? 'de-LU' : 'fr-LU') : '';
      return '<div style="border:1px solid var(--card-border);border-radius:var(--radius-lg);padding:8px 10px;margin-bottom:8px;">'
        + '<div style="font-size:12px;color:var(--text-faint);">' + escHtml(n.author) + (when ? ' · ' + escHtml(when) : '') + '</div>'
        + '<div style="white-space:pre-wrap;text-wrap:pretty;">' + escHtml(n.body) + '</div></div>';
    }).join('');
  }

  function others(id){ return list(id).filter(function(n){ return n.author !== me(); }); }

  /* Rafraîchit les notes affichées sans toucher à la zone en cours de saisie. */
  function redraw(){
    Array.prototype.forEach.call(document.querySelectorAll('[data-notes-of]'), function(el){
      var id = el.getAttribute('data-notes-of');
      el.innerHTML = cards(el.getAttribute('data-notes-scope') === 'others' ? others(id) : list(id));
    });
    if(typeof renderResults === 'function') renderResults();
    if(typeof renderDashboard === 'function') renderDashboard();
  }

  async function load(){
    if(!_sb || !_currentUser) return;
    try {
      var rows = [];
      for(var from = 0; ; from += PAGE){
        var res = await _sb.from('notes').select('decision_id,author,body,updated_at')
          .order('decision_id', { ascending: true }).order('author', { ascending: true })
          .range(from, from + PAGE - 1);
        if(res.error) throw res.error;
        rows = rows.concat(res.data || []);
        if(!res.data || res.data.length < PAGE) break;
      }
      NOTES = {};
      rows.forEach(put);
      _ready = true;
      redraw();
      subscribe();
    } catch(e){ console.warn('[notes] chargement impossible', e); }
  }

  function subscribe(){
    if(_channel || !_sb.channel) return;
    _channel = _sb.channel('notes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notes' }, function(p){
        if(p.new && p.new.decision_id){ put(p.new); redraw(); }
      })
      .subscribe();
  }

  /* Ne renvoie true que si la base a confirmé l'écriture. */
  async function save(id, body){
    if(!_ready || !me()) return false;
    var mine = (NOTES[id] || {})[me()];
    if(!mine && !body.trim()) return true;
    if(mine && mine.body === body) return true;
    var row = { decision_id: id, author: me(), body: body, updated_at: new Date().toISOString() };
    try {
      var res = await _sb.from('notes').upsert(row, { onConflict: 'decision_id,author' });
      if(res.error) throw res.error;
      put(row);
      redraw();
      return true;
    } catch(e){ console.warn('[notes] sauvegarde échouée', e); return false; }
  }

  function status(ok){
    var el = document.getElementById('annot-autosave-msg');
    if(!el) return;
    el.textContent = ok ? (de() ? '✓ Gespeichert' : '✓ Enregistré')
      : (de() ? 'Nicht gespeichert, bitte Text kopieren und erneut versuchen' : 'Non enregistré, copiez votre texte et réessayez');
    el.style.color = ok ? 'var(--success-icon-bg)' : 'var(--accent-red)';
    el.style.opacity = '1';
    if(ok) setTimeout(function(){ el.style.opacity = '0'; }, 1500);
  }

  function formHtml(id){
    var mine = ((NOTES[id] || {})[me()] || {}).body || '';
    return '<label>' + (de() ? 'Notizen der Redaktion' : 'Notes de la rédaction') + '</label>'
      + '<div data-notes-of="' + escHtml(id) + '" data-notes-scope="others">' + cards(others(id)) + '</div>'
      + '<label for="annot-notes">' + (de() ? 'Meine Notiz' : 'Ma note') + '</label>'
      + '<textarea class="input" id="annot-notes" placeholder="' + (de() ? 'Kontext, Verbindungen…' : 'Contexte, liens avec d’autres affaires…')
      + '" style="height:80px;resize:vertical;width:100%;">' + escHtml(mine) + '</textarea>';
  }

  /* Enregistrement automatique ; la frappe en attente part aussi si la fenêtre se ferme. */
  function bind(id){
    var area = document.getElementById('annot-notes');
    if(!area) return;
    area.addEventListener('input', function(){
      clearTimeout(_timers[id]);
      _timers[id] = setTimeout(function(){ save(id, area.value).then(status); }, 800);
    });
    area.addEventListener('blur', function(){ clearTimeout(_timers[id]); save(id, area.value).then(status); });
  }

  /* Repli si Realtime est indisponible : relire au retour sur l'onglet. */
  var _last = 0;
  window.addEventListener('focus', function(){
    if(_ready && Date.now() - _last > 30000){ _last = Date.now(); load(); }
  });

  window.NotesPartagees = {
    load: load, save: save, status: status, formHtml: formHtml, bind: bind,
    ready: function(){ return _ready; },
    count: function(id){ return list(id).length; },
    recent: function(n){
      return Object.keys(NOTES).reduce(function(tout, id){
        return tout.concat(list(id).map(function(x){ return { decision_id: id, author: x.author, body: x.body, updated_at: x.updated_at }; }));
      }, []).sort(function(a, b){ return String(b.updated_at).localeCompare(String(a.updated_at)); }).slice(0, n);
    },
    text: function(id){ return list(id).map(function(n){ return n.body; }).join(' '); },
    readerHtml: function(id){ return '<div data-notes-of="' + escHtml(id) + '" style="margin-top:10px;">' + cards(list(id)) + '</div>'; }
  };
})();
