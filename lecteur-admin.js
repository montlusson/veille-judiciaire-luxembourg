/* Grandes parties des décisions administratives, qui n'ont pas d'intertitres : on les repère à
   leurs formules d'ouverture, dans l'ordre. Une formule absente saute simplement la partie. */
(function(root){
  'use strict';
  /* [libellé du raccourci, titre, formule, true = la partie commence au paragraphe SUIVANT] */
  var PARTIES = [
    ['Procédure', 'La procédure', /^Vu (l[’']acte|la requête)/],
    ['Faits', 'Les faits et la décision ministérielle', /^Sur le rapport /, true],
    ['1re instance', 'La première instance', /^Par (requête|jugement)\b[^.]{0,120}tribunal/],
    ['L’appel', 'L’appel et sa recevabilité', /^Par requête( d[’']appel)? déposée au greffe de la Cour/],
    ['Les moyens', 'Les moyens de la partie requérante', /^[AÀ] l[’']appui de (son appel|sa requête|son recours)/],
    ['L’État', 'La position de l’État', /^(De son côté, )?[Ll]e délégué du [Gg]ouvernement (conclut|soutient|rétorque|estime)/],
    ['Appréciation', 'L’appréciation de la juridiction', /^/]
  ];

  function decouper(doc, raw){
    if(!/ECLI:LU:(CADM|TADM):/.test(raw)) return doc;
    var i = doc.sections.findIndex(function(s){ return !s.title; });
    if(i < 0) return doc;
    var cur = doc.sections[i], out = [cur], k = 0, suivant = null, trouve = [];
    var blocs = cur.blocks; cur.blocks = [];
    function ouvrir(p){
      cur = { level: 2, title: p[1], plan: p[0], id: 'a' + out.length, kind: 'texte', blocks: [] };
      out.push(cur); trouve.push(p[0]);
    }
    blocs.forEach(function(b){
      var t = typeof b.v === 'string' ? b.v : '';
      if(suivant){ ouvrir(suivant); suivant = null; }
      /* L'appréciation n'a pas de formule : elle suit la position de l'État. */
      else if(trouve[trouve.length - 1] === 'L’État' && k === PARTIES.length - 1 && t.length > 60){ ouvrir(PARTIES[k]); k++; }
      for(var j = k; j < PARTIES.length - 1; j++){
        if(!PARTIES[j][2].test(t)) continue;
        if(PARTIES[j][3]) suivant = PARTIES[j]; else ouvrir(PARTIES[j]);
        k = j + 1; break;
      }
      cur.blocks.push(b);
    });
    doc.sections.splice.apply(doc.sections, [i, 1].concat(out.filter(function(s){ return s.title || s.blocks.length; })));
    return doc;
  }

  var API = { decouper: decouper };
  if(typeof module !== 'undefined' && module.exports) module.exports = API;
  else root.LecteurAdmin = API;
})(typeof self !== 'undefined' ? self : this);
