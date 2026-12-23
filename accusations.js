/* Accusations à faire ressortir dans « Prévenus », reconnues par les mots de la prévention.
   Route, vols, stupéfiants, coups et menaces ne sont pas signalés. Un mot désigne une
   prévention, pas une culpabilité. */
(function(racine){
  'use strict';

  var LISTE = [
    ['Blanchiment', 'Geldwäsche', /blanchiment(?![^]{0,90}stupefiant)/],
    ['Escroquerie', 'Betrug', /escroquerie(?! (a subvention|fiscale))/],
    ['Escroquerie à subvention', 'Subventionsbetrug', /escroquerie a subvention/],
    ['Abus de confiance', 'Veruntreuung', /abus de confiance/],
    ['Abus de biens sociaux', 'Untreue am Gesellschaftsvermögen', /abus de biens sociaux/],
    ['Banqueroute', 'Bankrott', /banqueroute/],
    ['Corruption', 'Korruption', /corruption/],
    ['Prise illégale d’intérêts', 'Unrechtmäßige Vorteilsnahme', /prise illegale/],
    ['Trafic d’influence', 'Einflussnahme', /trafic d'influence/],
    ['Détournement public', 'Veruntreuung im Amt', /detournement par un fonctionnaire|concussion/],
    ['Abus de faiblesse', 'Ausnutzen einer Schwäche', /abus de faiblesse/],
    ['Travail clandestin', 'Schwarzarbeit', /travail clandestin/],
    ['Accident de travail', 'Arbeitsunfall', /accident de travail/],
    ['Environnement', 'Umwelt', /protection de la nature|environnement|\bdechets\b|pollution/],
    ['Secteur financier', 'Finanzsektor', /secteur financier|domiciliation de societes|beneficiaires effectifs/],
    ['Haine', 'Hass', /a la haine|discrimination/],
    ['Accès frauduleux', 'Unbefugter Datenzugriff', /acces frauduleux|systeme de donnees|systeme informatique/],
    ['Fraude fiscale', 'Steuerbetrug', /fraude fiscale|escroquerie fiscale/],
    ['Proxénétisme ou traite', 'Zuhälterei oder Menschenhandel', /proxenet|traite des etres/],
    ['Meurtre', 'Mord', /\bmeurtre\b|\bassassinat\b|empoisonnement/],
    ['Homicide involontaire', 'Fahrlässige Tötung', /homicide involontaire/],
    ['Viol', 'Vergewaltigung', /\bviol\b/],
    ['Atteinte sexuelle', 'Sexueller Übergriff', /attentat a la pudeur|atteinte a l'integrite sexuelle/],
    ['Pornographie impliquant des mineurs', 'Kinderpornografie', /impliquant des mineurs|pedopornograph/]
  ];

  function norm(s){ return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’_]/g, "'").replace(/\s+/g, ' '); }

  /* Une prévention mal découpée contient parfois l'affaire du prévenu suivant, introduite par
     « - NOM Prénom » : ces passages sont écartés pour ne pas attribuer l'accusation d'un autre. */
  function propre(preventions, nom){
    var moi = norm(nom).split(/[^a-z]+/).filter(Boolean);
    return String(preventions || '').split(/(?=[-–]\s*\p{Lu}[\p{Lu}'’]+[\s-]+(?:\p{Lu}[\p{Lu}'’-]*\s+)*\p{Lu}\p{Ll})/u).filter(function(bout){
      var qui = bout.match(/^[-–]\s*((?:\p{Lu}[\p{Lu}'’-]*\s+)+)/u);
      return !qui || norm(qui[1]).split(/[^a-z]+/).filter(Boolean).every(function(t){ return moi.indexOf(t) !== -1; });
    }).join(' ');
  }

  function de(preventions, nom, allemand){
    var texte = norm(propre(preventions, nom));
    return LISTE.filter(function(l){ return l[2].test(texte); }).map(function(l){ return allemand ? l[1] : l[0]; });
  }

  var api = { de: de };
  if(typeof module === 'object' && module.exports) module.exports = api;
  else racine.Accusations = api;
})(this);
