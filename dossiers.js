/* ===================== DOSSIERS : LIEN PAR NUMÉRO DE RÔLE =====================
   Fonctions pures. Le numéro de rôle (« 54533C ») est le fil qui relie une convocation
   déposée (table affaires) à la décision anonymisée qui porte le même numéro.
   Le lien se fait par numéro de dossier, jamais par nom de personne.

   construire(data, decisionsTrouvees, affairesTrouvees) renvoie une liste de
   { num, affaire, decisions[] } : une entrée par affaire trouvée, directement ou parce
   qu'une décision trouvée porte son numéro, avec TOUTES les décisions qui portent ce numéro
   (même si elles ne contiennent pas le mot cherché : l'anonymisation retire les noms). */
(function(root){
  'use strict';
  var MAX_DOSSIERS = 10, MAX_DECISIONS = 5;

  /* « 54533C », « n° 54 533 c » → { chiffres: '54533', lettre: 'C' } ; sinon null. */
  function analyser(s){
    var m = /^\s*(?:N[°O]\s*)?(\d{4,6})\s*([A-Z]{0,2})\s*$/.exec(String(s || '').toUpperCase());
    return m ? { chiffres: m[1], lettre: m[2] } : null;
  }
  function compatibles(a, b){
    return a.chiffres === b.chiffres && (!a.lettre || !b.lettre || a.lettre === b.lettre);
  }

  /* Numéros lus dans la référence d'une décision : au moins 5 chiffres (écarte les années). */
  function numerosDe(d){
    var out = [], re = /(^|[^A-Z0-9])(\d{5,6})([A-Z]{0,2})(?![A-Z0-9])/g, m, t = String(d && d.ref || '').toUpperCase();
    while((m = re.exec(t))) out.push({ chiffres: m[2], lettre: m[3] });
    return out;
  }

  /* La décision porte-t-elle ce numéro (référence, extrait ou texte intégral) ? */
  function porte(d, n){
    /* n vient de analyser() : chiffres et lettres seulement, pas de saisie libre. */
    var re = new RegExp('(^|[^A-Z0-9])' + n.chiffres + (n.lettre || '[A-Z]?') + '($|[^A-Z0-9])');
    return re.test([d.ref, d.excerpt, d.fulltext].join(' ').toUpperCase());
  }

  /* Pour un tableau de nombreuses affaires : lit chaque décision une seule fois, puis
     répond à chercher(num) avec les mêmes règles que porte(), la plus récente d'abord. */
  function indexer(decisions){
    var parChiffres = {};
    (decisions || []).forEach(function(d){
      if(!d || d._demo) return;
      var texte = [d.ref, d.excerpt, d.fulltext].join(' ').toUpperCase(), vus = {}, m;
      var re = /(^|[^A-Z0-9])(\d{4,6})([A-Z]?)(?![A-Z0-9])/g;
      while((m = re.exec(texte))){
        if(vus[m[2] + m[3]]) continue;
        vus[m[2] + m[3]] = true;
        (parChiffres[m[2]] = parChiffres[m[2]] || []).push({ lettre: m[3], d: d });
      }
    });
    return function(num){
      var n = analyser(num), out = [];
      if(!n) return out;
      (parChiffres[n.chiffres] || []).forEach(function(x){
        if((!n.lettre || x.lettre === n.lettre) && out.indexOf(x.d) < 0) out.push(x.d);
      });
      return out.sort(function(a, b){ return String(b.date || '').localeCompare(String(a.date || '')); });
    };
  }

  function construire(data, decisionsTrouvees, affairesTrouvees){
    var parCle = {}, ordre = [];
    function ajouter(a){
      var n = analyser(a && a.num);
      if(!n) return;
      var k = n.chiffres + n.lettre;
      if(parCle[k]) return;
      parCle[k] = { num: a.num, affaire: a, n: n, decisions: [] };
      ordre.push(k);
    }
    (affairesTrouvees || []).forEach(ajouter);
    (decisionsTrouvees || []).forEach(function(d){
      numerosDe(d).forEach(function(n){
        (data.affaires || []).forEach(function(a){
          var an = analyser(a.num);
          if(an && compatibles(n, an)) ajouter(a);
        });
      });
    });
    return ordre.slice(0, MAX_DOSSIERS).map(function(k){
      var x = parCle[k];
      x.decisions = (data.decisions || []).filter(function(d){ return d && !d._demo && porte(d, x.n); })
        .sort(function(a, b){ return String(b.date || '').localeCompare(String(a.date || '')); })
        .slice(0, MAX_DECISIONS);
      return { num: x.num, affaire: x.affaire, decisions: x.decisions };
    });
  }

  var API = { analyser: analyser, numerosDe: numerosDe, porte: porte, indexer: indexer, construire: construire };
  if(typeof module === 'object' && module.exports) module.exports = API; else root.Dossiers = API;
})(this);
