/* ===================== TRADUCTION ALLEMANDE DES LIBELLÉS RESTÉS EN DUR =====================
   Complète TRANSLATIONS : traduit à l'affichage les libellés écrits en français dans le code
   (page « Affaires en cours », juridictions, chambres, infobulles) et les rétablit en FR.
   Seuls des libellés entiers et connus sont traduits : le texte des décisions, les matières
   et les noms issus des PDF restent dans leur langue d'origine. Les valeurs ne changent pas. */
(function(){
  var MOTS = {
    /* Juridictions */
    'Cour de Cassation':'Kassationsgerichtshof',
    'Cour supérieure de justice':'Oberster Gerichtshof',
    'Conseil supérieur de la sécurité sociale':'Oberster Rat der Sozialversicherung',
    'Tribunal administratif':'Verwaltungsgericht',
    'Cour administrative':'Verwaltungsgerichtshof',
    /* Chambres */
    "Chambre de l'application des peines":'Strafvollstreckungskammer',
    'Chambre des vacations':'Ferienkammer',
    'Chambre de la Jeunesse':'Jugendkammer',
    'Chambre du Conseil':'Ratskammer',
    'Chambre du conseil':'Ratskammer',
    'Chambre du Conseil Chambre 21 Renvois':'Ratskammer, Kammer 21, Verweisungen',
    'Civil Juge aux affaires familiales':'Zivilsachen, Familienrichter',
    'Pénal Vacation':'Strafsachen, Ferienkammer',
    'Pénal correctionnelle':'Strafsachen (Korrektional)',
    'Référé ordinaire':'Ordentliches Eilverfahren',
    'Travail Référé':'Arbeitsrecht, Eilverfahren',
    'Pénal':'Strafsachen', 'Référé':'Eilverfahren', 'Bail':'Mietsachen', 'Civil':'Zivilsachen',
    'Police':'Polizeigericht', 'Saisie-Cession':'Pfändung und Abtretung',
    'Surendettement':'Überschuldung', 'Travail':'Arbeitsrecht',
    /* Page « Affaires en cours » */
    "Exploitation des convocations d'audience":'Auswertung der Sitzungsladungen',
    'Affaires en cours':'Laufende Verfahren',
    "Suivi des affaires devant la Cour administrative et le Tribunal administratif (6 chambres), à partir des convocations déposées volontairement par la rédaction (onglet Audiences → « Convocations déposées »). Numéros de rôle, matières, avocats et stades extraits des PDF.":'Verfahren vor dem Verwaltungsgerichtshof und dem Verwaltungsgericht (6 Kammern), auf Grundlage der von der Redaktion freiwillig hochgeladenen Ladungen (Reiter Sitzungen). Aktenzeichen, Sachgebiete, Anwälte und Verfahrensstände stammen aus den PDF-Dateien.',
    'Vue des affaires':'Ansicht der Verfahren',
    'Toutes':'Alle', 'Cour adm.':'Verwaltungsgerichtshof', 'Tribunal adm.':'Verwaltungsgericht',
    'Statistiques agrégées':'Zusammengefasste Statistik',
    'Répartition des affaires au rôle par matière, ministère défendeur et stade procédural.':'Verteilung der anhängigen Verfahren nach Sachgebiet, beklagtem Ministerium und Verfahrensstand.',
    'Cette semaine':'Diese Woche', 'Année':'Jahr', 'Toutes les affaires':'Alle Verfahren',
    'Matière principale':'Hauptsachgebiet', 'Matière':'Sachgebiet',
    'Défendeur / Ministère':'Beklagte Partei / Ministerium', 'Défendeur':'Beklagte Partei',
    'Stade procédural':'Verfahrensstand', 'Stade':'Stand',
    'Demandeur':'Kläger', 'Avocat':'Anwalt', "N° d'affaire":'Aktenzeichen',
    "Recherche de décision par numéro d'affaire":'Entscheidung nach Aktenzeichen suchen',
    'Retrouver une affaire par son numéro de rôle et voir si une décision portant ce numéro figure dans la base.':'Ein Verfahren über sein Aktenzeichen finden und prüfen, ob eine Entscheidung dazu in der Datenbank ist.',
    "N° d'affaire (ex. 54701C)…":'Aktenzeichen (z. B. 54701C)…',
    'Rechercher':'Suchen',
    "Alertes par numéro d'affaire":'Benachrichtigungen nach Aktenzeichen',
    "Surveiller des affaires d'intérêt éditorial. Quand une décision portant leur numéro est ajoutée à la base, elle est signalée dans « Publications récentes » (filtre « Affaires suivies »).":'Redaktionell interessante Verfahren beobachten. Wird eine Entscheidung mit ihrem Aktenzeichen in die Datenbank aufgenommen, erscheint ein Hinweis unter «Neue Veröffentlichungen» (Filter «Beobachtete Verfahren»).',
    'Utilisez le bouton "Surveiller" dans les tableaux Cour adm. / Tribunal adm. pour ajouter des affaires à votre liste de suivi. Les décisions des juridictions administratives s\'ajoutent par collage dans « Publications récentes » (elles ne sont pas dans les données ouvertes).':'Mit der Schaltfläche «Beobachten» in den Tabellen der Verwaltungsgerichte nehmen Sie Verfahren in Ihre Liste auf. Entscheidungen der Verwaltungsgerichte werden unter «Neue Veröffentlichungen» eingefügt (sie sind nicht in den offenen Daten).',
    'Ajouter un numéro manuellement (ex. 54533C)…':'Aktenzeichen manuell hinzufügen (z. B. 54533C)…',
    'Ajouter':'Hinzufügen', 'Surveiller':'Beobachten', 'Surveillée':'Beobachtet', 'Surveillé':'Beobachtet',
    'Retirer':'Entfernen', 'Copié':'Kopiert', "Copier le numéro d'affaire":'Aktenzeichen kopieren',
    'Rechercher dans Personnalités':'In Persönlichkeiten suchen',
    'Chambres du Tribunal administratif':'Kammern des Verwaltungsgerichts',
    "Aucune affaire surveillée pour l'instant.":'Noch keine Verfahren beobachtet.',
    'N° non trouvé dans les données actuelles':'Aktenzeichen in den aktuellen Daten nicht gefunden',
    'Vérifier manuellement sur justice.public.lu':'Auf justice.public.lu selbst prüfen',
    'Ouvrir le PDF probable sur ja.public.lu':'Wahrscheinliches PDF auf ja.public.lu öffnen',
    '(aucune décision portant ce numéro dans la base)':'(keine Entscheidung mit diesem Aktenzeichen in der Datenbank)',
    'Mise en état':'Verfahrensvorbereitung', 'Plaidoirie':'Mündliche Verhandlung', 'Délibéré':'Beratung',
    'mise en état':'in Vorbereitung', 'plaidoirie':'mündliche Verhandlung', 'délibéré':'in Beratung',
    'Autre':'Sonstige', 'Divers':'Verschiedenes',
    'Civil JAF':'Zivilsachen, Familienrichter', 'Civil Vacation Jugements':'Zivilsachen, Ferienkammer, Urteile',
    'Commerce':'Handelssachen', 'Commerce Vacation':'Handelssachen, Ferienkammer',
    /* Libellés isolés */
    'Navigation principale':'Hauptnavigation', 'Tableau de bord':'Übersicht',
    'Voir toutes les décisions indexées':'Alle erfassten Entscheidungen ansehen',
    'Voir les publications récentes':'Neue Veröffentlichungen ansehen',
    'Voir les recherches sauvegardées':'Gespeicherte Suchen ansehen',
    'Voir le calendrier des audiences':'Sitzungskalender ansehen',
    'Voir les convocations (PDF)':'Ladungen ansehen (PDF)',
    'Étapes de la mise à jour':'Schritte der Aktualisierung',
    'Vérifier les nouvelles archives publiées sur data.public.lu':'Neue Archive auf data.public.lu prüfen',
    'Archive 2026 (depuis 01/01)':'Archiv 2026 (seit 1. Januar)',
    'Fiche Open Data':'Open-Data-Seite', 'Pas encore disponible':'Noch nicht verfügbar',
    'Zone de dépôt de fichiers':'Ablagefeld für Dateien',
    'Déposer un PDF de convocation':'Ladung als PDF ablegen',
    'Suivre cette recherche':'Dieser Suche folgen', '✓ Ajoutée à mes sujets':'✓ Zu meinen Themen hinzugefügt',
    'Fermer':'Schließen', 'Erreur':'Fehler', 'Info':'Info',
    'Ce module est actuellement indisponible…':'Dieses Modul ist derzeit nicht verfügbar…',
    "Nous travaillons au rétablissement de l'accès.":'Wir arbeiten daran, den Zugang wiederherzustellen.'
  };

  /* Libellés composés : numéros et compteurs. */
  var REGLES = [
    [/^Justice de Paix (.+)$/, 'Friedensgericht $1'],
    [/^Tribunal d'arrondissement de (.+)$/, 'Bezirksgericht $1'],
    [/^(\d+)(?:re|e) [Cc]hambre$/, '$1. Kammer'],
    [/^Chambre (\d+) Correctionnelle$/, 'Kammer $1 (Korrektional)'],
    [/^Chambre (\d+) Criminelle$/, 'Kammer $1 (Kriminal)'],
    [/^Chambre (\d+) Civil$/, 'Kammer $1, Zivilsachen'],
    [/^Chambre (\d+) Commerce$/, 'Kammer $1, Handelssachen'],
    [/^Civil Chambre (\d+)$/, 'Zivilsachen, Kammer $1'],
    [/^Commerce Chambre (\d+)$/, 'Handelssachen, Kammer $1'],
    [/^Chambre (\d+) Référé$/, 'Kammer $1, Eilverfahren'],
    [/^Chambre (\d+)$/, 'Kammer $1'],
    [/^Pénal [Cc]h(?:\.|ambre) (\d+) correctionnelle$/, 'Strafsachen, Kammer $1 (Korrektional)'],
    [/^Pénal [Cc]h(?:\.|ambre) (\d+) criminelle$/, 'Strafsachen, Kammer $1 (Kriminal)'],
    [/^Civil Ch\. (\d+)$/, 'Zivilsachen, Kammer $1'],
    [/^Autre \((\d+)\)$/, 'Sonstige ($1)'],
    [/^Année (\d{4})$/, 'Jahr $1'],
    [/^affaires?$/, 'Verfahren'],
    [/^(1) décision dans la base — ouvrir dans la recherche$/, '$1 Entscheidung in der Datenbank, in der Suche öffnen'],
    [/^(\d+) décisions? dans la base — ouvrir dans la recherche$/, '$1 Entscheidungen in der Datenbank, in der Suche öffnen']
  ];

  function segment(s){
    if(Object.prototype.hasOwnProperty.call(MOTS, s)) return MOTS[s];
    for(var i = 0; i < REGLES.length; i++)
      if(REGLES[i][0].test(s)) return s.replace(REGLES[i][0], REGLES[i][1]);
    var m = /^(CSJ|TAL|TAD|JP [^–]+?) – (.+)$/.exec(s);
    if(m) return m[1].replace(/^JP /, 'FG ') + ' – ' + segment(m[2]);
    return s;
  }

  function traduire(texte){
    var s = texte.replace(/\s+/g, ' ').trim();
    if(!s || s.length > 600) return texte;
    var r = segment(s);
    if(r === s && s.length < 160)
      r = s.split(/( · | — )/).map(function(p, i){ return i % 2 ? p : segment(p); }).join('');
    if(r === s) return texte;
    return /^\s*/.exec(texte)[0] + r + /\s*$/.exec(texte)[0];
  }

  var ATTRIBUTS = ['title', 'placeholder', 'aria-label'];
  var EXCLUS = 'script,style,textarea,.print-text';

  function noeud(n){
    var p = n.parentElement;
    if(!p || p.closest(EXCLUS)) return;
    if(currentLang !== 'de'){
      if(n.__de !== undefined && n.nodeValue === n.__de) n.nodeValue = n.__fr;
      return;
    }
    var t = traduire(n.nodeValue);
    if(t === n.nodeValue) return;
    /* Une option sans attribut value prend son texte pour valeur : la figer avant de traduire. */
    if(p.tagName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.value);
    n.__fr = n.nodeValue; n.__de = t; n.nodeValue = t;
  }

  function attributs(e){
    ATTRIBUTS.forEach(function(a){
      var v = e.getAttribute(a); if(v === null) return;
      var memo = e['__' + a];
      if(currentLang !== 'de'){
        if(memo && v === memo[1]) e.setAttribute(a, memo[0]);
        return;
      }
      var t = traduire(v);
      if(t !== v){ e['__' + a] = [v, t]; e.setAttribute(a, t); }
    });
  }

  function parcourir(racine){
    if(racine.nodeType === 3){ noeud(racine); return; }
    if(racine.nodeType !== 1) return;
    attributs(racine);
    var w = document.createTreeWalker(racine, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT), n;
    while((n = w.nextNode())){ if(n.nodeType === 3) noeud(n); else attributs(n); }
  }

  new MutationObserver(function(liste){
    if(currentLang !== 'de') return;
    liste.forEach(function(m){
      if(m.type === 'childList') m.addedNodes.forEach(parcourir);
      else if(m.type === 'characterData') noeud(m.target);
      else attributs(m.target);
    });
  }).observe(document.body, { subtree:true, childList:true, characterData:true,
                              attributes:true, attributeFilter:ATTRIBUTS });

  /* setLang et authSetLang posent l'attribut lang : traduire ou rétablir toute la page. */
  new MutationObserver(function(){ parcourir(document.body); })
    .observe(document.documentElement, { attributes:true, attributeFilter:['lang'] });

  parcourir(document.body);
})();
