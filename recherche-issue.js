/* ===================== LECTURE DU DISPOSITIF ET DES MONTANTS =====================
   Fonctions pures. L'issue est lue après le dernier «Par ces motifs». Elle dit ce que
   le tribunal ordonne, pas qui a «gagné»\u00a0: une demande reconventionnelle accueillie
   profite au défendeur. En cas de doute, la réponse est «inconnue». */
(function(root){
  'use strict';
  var PCM = /p\s*a\s*r\s*c\s*e\s*s\s*m\s*o\s*t\s*i\s*f\s*s/gi;
  var MONTANT = /(\d{1,3}(?:[ .\u00a0\u202f]\d{3})+|\d+)(?:,(\d{1,2}|-+))?\s*(?:\.-\s*)?(?:€|euros?\b|EUR\b)/gi;

  function dispositif(texte){
    var t = String(texte || ''), m, fin = -1;
    PCM.lastIndex = 0;
    while((m = PCM.exec(t))) fin = m.index + m[0].length;
    if(fin < 0) return '';
    var d = t.slice(fin);
    var stop = d.search(/Ainsi (?:fait|jugé|prononcé)/i);
    return (stop > 0 ? d.slice(0, stop) : d).replace(/\s+/g, ' ').trim();
  }

  function montants(texte){
    var r = [], m;
    MONTANT.lastIndex = 0;
    while((m = MONTANT.exec(String(texte || '')))){
      var v = Number(m[1].replace(/\D/g, '')) + (/^\d/.test(m[2] || '') ? Number('0.' + m[2]) : 0);
      if(v > 10 && v < 1e9) r.push(v);
    }
    return r;
  }

  /* issue : 'somme' | 'accueil' (sans somme) | 'rejet' | 'sans_fond' | 'inconnue' */
  function analyser(texte){
    var d = dispositif(texte), out = { issue: 'inconnue', somme: null, abusif: null };
    if(!d) return out;
    var clauses = d.split(/\s*;\s*|(?<=\.)\s+(?=(?:dit|déclare|condamne|ordonne|reçoit|donne|déboute|rejette|refixe|fixe|réserve)\b)/i);
    var sommes = [], accueil = false, rejet = false, sursis = false;
    clauses.forEach(function(c){
      /* Frais, dépens et indemnité de procédure (art. 240) ne disent rien du fond. */
      if(/article 240|indemnité de procédure/i.test(c)) return;
      /* Un moyen ou une exception accueillie n'est pas une demande accueillie. */
      if(/\b(?:moyen|exception)\b/i.test(c)) return;
      if(/\b(?:condamne|condamnons)\b/i.test(c) && /(?:à payer|au paiement)\b/i.test(c)){
        var v = montants(c);
        if(v.length){ sommes.push(Math.max.apply(null, v)); accueil = true; }
      }
      if(/\bfixe\b.{0,40}\bcréance\b/i.test(c)){ var f = montants(c); if(f.length){ sommes.push(Math.max.apply(null, f)); accueil = true; } }
      if(/\bnon[- ]fondée?s?(?![a-zà-ÿ])|\bdéboute|\brejette\b|\bpérimée(?![a-zà-ÿ])|\birrecevable/i.test(c)) rejet = true;
      else if(/(?:\bdit|\bdéclare|\bdisons|\bdéclarons)\b.{0,160}\bfondée?s?(?![a-zà-ÿ])/i.test(c)) accueil = true;
      if(/\bsursoit|\brefixe|\bincompétent|\brévocation\b|\bexpertise\b|\benquête\b|\bavant tout autre progrès|\bdésistement|\barrangement\b|\breprend le rôle|\bradiation\b/i.test(c)) sursis = true;
      if(/\bautorise\b.{0,30}\battribution|\bordonne(?:ns)? le maintien|\bdéclar(?:e|ons) nul/i.test(c)) accueil = true;
      var ab = /(?:dit|déclare)\s+(non[- ])?(abusif|justifié|régulier)(?![a-zà-ÿ]).{0,40}\blicenciement|(?:dit|déclare)\b.{0,20}\ble licenciement\b.{0,250}?\b(non[- ])?(abusif|justifié|régulier)(?![a-zà-ÿ])/i.exec(c);
      if(ab){
        var non = ab[1] || ab[3], mot = (ab[2] || ab[4]).toLowerCase();
        out.abusif = mot === 'abusif' ? !non : !!non;
      }
    });
    if(sommes.length){ out.somme = Math.max.apply(null, sommes); out.issue = 'somme'; }
    else if(sursis) out.issue = 'sans_fond';
    else if(rejet && !accueil) out.issue = 'rejet';
    else if(accueil) out.issue = 'accueil';
    return out;
  }

  var api = { dispositif: dispositif, montants: montants, analyser: analyser };
  if(typeof module === 'object' && module.exports) module.exports = api;
  else root.IssueDecision = api;
})(this);
