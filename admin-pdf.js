/* ===================== DÉPÔT DE PDF — DÉCISIONS ADMINISTRATIVES =====================
   La rédaction enregistre elle-même les PDF (ja.public.lu interdit les robots) puis les dépose
   dans « Ajouter des décisions administratives ». Le fichier est lu dans le navigateur, avec
   PDF.js, et le fichier n'est pas envoyé ; son texte intégral, lui, est enregistré dans la base de la
   rédaction après validation. On garde le texte entier pour le lecteur, et on en tire un bloc écrit dans la zone de collage :
   AdminParse le lit ensuite comme une liste copiée, avec le même aperçu avant enregistrement. */
(function(root){
  'use strict';

  var MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  var PAGES = 80;
  var textes = {};                     /* rôle → texte intégral, en attente d'enregistrement */
  var TAILLE_MAX = 10 * 1024 * 1024;

  /* Texte du PDF + nom du fichier → bloc à coller, ou null si aucun numéro de rôle. */
  function bloc(texte, nom, rangeDir){
    var t = String(texte || '').replace(/ /g, ' ').replace(/[ \t]+/g, ' ');
    /* L'arrêt d'appel cite aussi le « n° … du rôle » du jugement attaqué : celui-là vient en dernier. */
    var role = /Num[ée]ro du r[ôo]le\s*:\s*([0-9]{4,6}[A-Z]{0,2})/i.exec(t) || /^([0-9]{4,6}[A-Z]{0,2})(?![0-9])/i.exec(String(nom || ''))
      || /N°\s*([0-9]{4,6}[A-Z]{0,2})\s+du\s+r[ôo]le/i.exec(t);
    if(!role) return null;
    role = role[1].toUpperCase();
    var chiffres = role.replace(/[A-Z]+$/, ''), fichier = chiffres + (/C$/.test(role) ? 'C' : '');
    var url = 'https://ja.public.lu/' + rangeDir(+chiffres) + '/' + fichier + '.pdf';
    var d = /Audience publique(?:\s+[a-zé]+)?\s+du\s+(\d{1,2})(?:er)?\s+([A-Za-zéûÉ]+)\s+(\d{4})/i.exec(t);
    var mois = d ? MOIS.indexOf(d[2].toLowerCase()) + 1 : 0;
    if(!mois) return { role: role, date: false, texte: url };

    /* L'objet du recours s'arrête au début de la décision elle-même. */
    var objet = t.slice(d.index + d[0].length);
    var fin = objet.search(/\b(ARR[ÊE]T|JUGEMENT|ORDONNANCE|LA COUR|LE TRIBUNAL)\b|\bVu (la requête|l[’']acte)/);
    objet = objet.slice(0, fin < 0 ? 600 : fin).replace(/[_=*-]{3,}/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 900);

    var deux = function(n){ return (n < 10 ? '0' : '') + n; };
    var matiere = /en mati[èe]re\s+(?:de\s+|d[’'])([A-Za-zÀ-ÿ' -]{3,60}?)\s*$/i.exec(objet);
    var chambre = /\b([1-9])(?:re|e|ème)\s+chambre/i.exec(t.slice(0, d.index));
    var infos = (matiere ? 'TYPE DE CONTENTIEUX : ' + matiere[1].charAt(0).toUpperCase() + matiere[1].slice(1) + ' | ' : '') +
      'INSTANCE : ' + (/C$/.test(role) ? 'Cour' : 'Tribunal') + (chambre ? ' | CHAMBRE : ' + chambre[1] : '');
    var ecli = /ECLI:LU:[A-Z]{2,8}:[0-9]{4}:[A-Za-z0-9]{1,20}/.exec(t);
    return { role: role, date: true, texte: url + '\n' + fichier + '.pdf ' + deux(+d[1]) + '/' + deux(mois) + '/' + d[3] + '\n' +
      'N° ' + role + ' du rôle ' + (ecli ? ecli[0] : '') + ' ' + infos + ' Audience publique du ' + +d[1] + ' ' + MOIS[mois - 1] + ' ' + d[3] + '\n' + objet };
  }

  /* Morceaux de PDF.js d'une page → lignes, avec une ligne vide entre les paragraphes, ce
     qu'attend le lecteur de jugements. Le numéro de page isolé est retiré. */
  function lignes(items){
    var out = [], ligne = '', y = null, h = 0, precedent = null;
    function fin(){
      var t = ligne.replace(/\s+/g, ' ').trim();
      if(t && !/^\d{1,3}$/.test(t)){
        if(precedent !== null && precedent - y > 1.6 * (h || 12)) out.push('');
        out.push(t); precedent = y;
      }
      ligne = ''; y = null; h = 0;
    }
    items.forEach(function(it){
      if(it.str && it.str.trim()){
        if(y === null) y = it.transform[5];
        h = Math.max(h, it.height || 0);
      }
      ligne += it.str;
      if(it.hasEOL) fin();
    });
    fin();
    return out.join('\n');
  }

  var API = { bloc: bloc, lignes: lignes, texte: function(role){ return textes[role] || null; } };
  if(typeof module !== 'undefined' && module.exports){ module.exports = API; return; }
  root.AdminPdf = API;

  function tx(fr, de){ return typeof currentLang !== 'undefined' && currentLang === 'de' ? de : fr; }
  function dire(msg){ var m = document.querySelector('#admin-pdf-msg'); if(m) m.textContent = msg; }

  async function lire(fichier){
    for(var i = 0; typeof pdfjsLib === 'undefined' && i < 50; i++) await new Promise(function(r){ setTimeout(r, 100); });
    var pdf = await pdfjsLib.getDocument({ data: await fichier.arrayBuffer(), isEvalSupported: false }).promise;
    var texte = '';
    for(var p = 1; p <= Math.min(PAGES, pdf.numPages); p++){
      var contenu = await (await pdf.getPage(p)).getTextContent();
      texte += lignes(contenu.items) + '\n';
    }
    return texte;
  }

  async function deposer(liste){
    var fichiers = Array.prototype.filter.call(liste || [], function(f){ return /\.pdf$/i.test(f.name); }).slice(0, 25);
    if(!fichiers.length){ dire(tx('Aucun PDF dans ce dépôt.', 'Keine PDF-Datei dabei.')); return; }
    dire(tx('Lecture…', 'Wird gelesen…'));
    var blocs = [], illisibles = [], sansDate = [];
    for(var i = 0; i < fichiers.length; i++){
      var f = fichiers[i];
      try {
        var complet = f.size <= TAILLE_MAX ? await lire(f) : '';
        var b = complet ? bloc(complet, f.name, AdminParse.rangeDir) : null;
        if(!b){ illisibles.push(f.name); continue; }
        if(!b.date) sansDate.push(f.name);
        textes[b.role] = complet.slice(0, 400000);
        blocs.push(b.texte);
      } catch(e){ console.warn('[PDF administratif] lecture impossible', e); illisibles.push(f.name); }
    }
    var zone = document.querySelector('#admin-paste');
    if(!zone) return;
    if(blocs.length){
      zone.value = (zone.value ? zone.value + '\n\n' : '') + blocs.join('\n\n');
      zone.dispatchEvent(new Event('input', { bubbles: true }));
    }
    dire([blocs.length + ' ' + tx((blocs.length > 1 ? 'PDF lus' : 'PDF lu') + '. Vérifiez l’aperçu avant d’enregistrer.', 'PDF gelesen. Vor dem Speichern die Vorschau prüfen.'),
      sansDate.length ? tx('Date non trouvée : ', 'Datum nicht gefunden: ') + sansDate.join(', ') : '',
      illisibles.length ? tx('Non lu : ', 'Nicht gelesen: ') + illisibles.join(', ') : ''].filter(Boolean).join(' '));
  }

  function zoneDe(e){ return e.target && e.target.closest ? e.target.closest('.pubs-admin') : null; }
  document.addEventListener('change', function(e){
    if(e.target && e.target.id === 'admin-pdf'){ deposer(e.target.files).then(function(){ e.target.value = ''; }); }
  });
  /* Un fichier lâché à côté de la zone ne doit pas remplacer l'application par le PDF. */
  function fichiers(e){ return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') !== -1; }
  function survol(zone){ document.querySelectorAll('.pubs-admin').forEach(function(z){ z.classList.toggle('survol', z === zone); }); }
  document.addEventListener('dragover', function(e){
    if(!fichiers(e)) return;
    e.preventDefault();
    survol(zoneDe(e));
    e.dataTransfer.dropEffect = zoneDe(e) ? 'copy' : 'none';
  });
  document.addEventListener('dragleave', function(e){ if(!e.relatedTarget) survol(null); });
  document.addEventListener('drop', function(e){
    if(!fichiers(e)) return;
    e.preventDefault();
    survol(null);
    var zone = zoneDe(e);
    if(!zone) return;
    zone.open = true;
    deposer(e.dataTransfer.files);
  });
})(typeof window !== 'undefined' ? window : this);
