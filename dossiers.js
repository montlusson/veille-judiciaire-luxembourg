/* ===================== DOSSIERS : LIEN PAR NUMÉRO DE RÔLE =====================
   Fonctions pures. Le numéro de rôle (« 54533C ») est le fil qui relie une convocation
   déposée (table affaires) à la décision anonymisée qui porte le même numéro.
   Le lien se fait par numéro de dossier, jamais par nom de personne.

   Les convocations sont toutes administratives (Cour et Tribunal administratifs) : seules les
   décisions administratives collées (d._admin, numéro lu dans leur référence) sont reliées. Un
   jugement judiciaire contenant le même nombre n'est pas la suite du dossier.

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
  /* Le « C » désigne la Cour : 54533 (Tribunal) et 54533C (Cour) sont deux dossiers. */
  function compatibles(a, b){
    if(a.chiffres !== b.chiffres || (a.lettre.indexOf('C') >= 0) !== (b.lettre.indexOf('C') >= 0)) return false;
    return !a.lettre || !b.lettre || a.lettre === b.lettre;
  }

  /* Numéro de rôle d'une décision administrative (« Cour administrative — N° 54533C ») ; sinon null. */
  function numeroDe(d){
    return d && d._admin && !d._demo ? analyser(String(d.ref || '').split('—').pop()) : null;
  }

  function porte(d, n){
    var propre = numeroDe(d);
    return !!propre && compatibles(n, propre);
  }

  /* Pour un tableau de nombreuses affaires : ne retient qu'une fois les décisions administratives,
     puis répond à chercher(num), la plus récente d'abord. */
  function indexer(decisions){
    var admin = (decisions || []).filter(numeroDe)
      .sort(function(a, b){ return String(b.date || '').localeCompare(String(a.date || '')); });
    return function(num){
      var n = analyser(num);
      return n ? admin.filter(function(d){ return porte(d, n); }) : [];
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
      var n = numeroDe(d);
      if(!n) return;
      (data.affaires || []).forEach(function(a){
        var an = analyser(a.num);
        if(an && compatibles(n, an)) ajouter(a);
      });
    });
    return ordre.slice(0, MAX_DOSSIERS).map(function(k){
      var x = parCle[k];
      x.decisions = (data.decisions || []).filter(function(d){ return porte(d, x.n); })
        .sort(function(a, b){ return String(b.date || '').localeCompare(String(a.date || '')); })
        .slice(0, MAX_DECISIONS);
      return { num: x.num, affaire: x.affaire, decisions: x.decisions };
    });
  }

  var API = { analyser: analyser, numeroDe: numeroDe, porte: porte, indexer: indexer, construire: construire };
  if(typeof module === 'object' && module.exports) module.exports = API; else root.Dossiers = API;
})(this);
