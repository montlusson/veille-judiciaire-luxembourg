/* Lecteur de décisions — met en forme le texte d'un jugement pour une lecture confortable.
   Usage : DecisionReader.html(texte, { q, tools }) → chaîne HTML (tout le texte est échappé
   avant mise en forme : le texte vient de PDF externes). Aucune dépendance, aucun réseau.
   Repli : si l'analyse échoue, html() renvoie null et l'appelant garde l'ancien affichage. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DecisionReader = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- 1. Outils ---------- */
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const slug = (s) => fold(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

  // Titres de niveau 2 courants dans les décisions luxembourgeoises
  const MAJOR = [
    'faits', 'procedure', 'faits et procedure', 'les faits', 'motifs', 'motifs de la decision',
    'les moyens et pretentions des parties', 'moyens et pretentions des parties',
    'pretentions des parties', 'appreciation', 'discussion', 'en droit', 'en fait',
    'quant a la recevabilite', 'quant au fond', 'recevabilite', 'les frais', 'frais et depens',
    'par ces motifs', 'dispositif', 'decision', 'jugement', 'ordonnance', 'arret',
    'rappel des faits', 'rappel de la procedure', 'objet de la demande', 'conclusions du parquet general',
  ];
  const DISPOSITIF = ['par ces motifs', 'dispositif'];
  const isDispo = (t) => DISPOSITIF.includes(fold(t).replace(/[:.,]+$/, ''));
  const ROLE = /^(parties?\s+(demand|defend|requ|appel|intim|interven|civile|poursuiv|creanc|debit|tierc|saisi|cedant|cession)[\w-]*|(le\s+)?(demandeur|defendeur|requerant|appelant|intime)s?\b)/;
  /* Ce qui ouvre la liste des parties : tout ce qui précède est l’en-tête de la décision. */
  const OUVRE = /(^|\s)(e\s?n\s?t\s?r\s?e|dans la cause(\s+entre)?|sur requ[êe]te introduite par|dans la cause du minist[èe]re public( contre)?)\s*:?$/i;
  /* Lignes d’en-tête rencontrées quand aucune formule d’ouverture n’existe. */
  const EN_TETE = /^(r[ée]p[.\s]|r[ée]pertoire|num[ée]ros? d[eu] r[ôo]le|audience|tribunal|le tribunal|dans la composition|composition|a rendu|rendue? |statuant|jug(t|ement)\.?\s*n|o ?r ?d ?o ?n ?n)|a rendu [^\n]*qui suit\s*:?$|greffi[eè]re?( assum[ée]e?)?\.?$/i;
  /* Début de la description d’une partie (nom suivi de son domicile ou de son siège). */
  const DESCRIPTION = /^(\d+\s?[.)]\s*)?((la soci[ée]t[ée]|l[’']établissement|l[’']association|la (commune|caisse|fondation))(?=\s).*(établi|ayant|avec siège|en abrégé|SOCIETE)|SOCIETE\s?\d+\.\)\s*(S\.?A\.?|s\.?[àa]\.? ?r\.?l\.?|SARL)?\s*,$|(PERSONNE|SOCIETE)\s?\d+\.\)(\s*dite?\s+PERSONNE\s?\d+\.\))?\s*(,\s*(demeurant|né|retrait|employ|salari|établi|sans)|,?\s*(et)?$))|^(et )?en présence de\b|^l[’']\s?[ée]tat\s+(du grand|luxembourgeois)/i;
  /* La ligne précédente appelle un complément : ce qui suit n’est pas une nouvelle partie. */
  const SUITE = /(^|\s)(par|de|d[’']|à|pour|la|le|compte|auprès|et)\s*$/i;
  const COLLEE = /[.,)]\s+(?=(\d+\s?[.)]\s*)?(la soci[ée]t[ée]\s|l[’']établissement\s|l[’']association\s|l[’']administration\s|l[’']\s?[ée]tat\s+du grand|SOCIETE\s?\d+\.\)|PERSONNE\s?\d+\.\)[^,]{0,40},\s*(demeurant|né|retrait|employ|salari|sans)))/i;
  const NOUVELLE_PARTIE = /^(\d+[.)]\s*)?(la soci[ée]t[ée]|l[’']\s?[ée]tat|l[’']établissement|la (commune|caisse|fondation|association)|PERSONNE|SOCIETE)/i;
  const NEVER_MERGE = /^(parties?\s|sub\s\d|comparant|assiste|represente|demeurant|etant\s|e\s?n\s?t\s?r\s?e|e\s?t\s*:?$|dans la cause|dans l[’']affaire|contre$|-\s|•|\d+[.)]\s)/;
  const TERMINAL = /[.:;!?»”)]\s*$/;
  const VERBS = /^(recoit|acquitte|reforme|decharge|modifie|reduit|maintient|dit|declare|condamne|ordonne|fixe|rejette|donne acte|resilie|autorise|reserve|constate|prononce|invite|renvoie|laisse|deboute|annule|confirme|infirme|accorde|refuse|met|rappelle|statue|se declare|dit n)/i;
  const MOIS = 'janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre';

  // Phrases en lettres espacées (« F a i t s ») : on rétablit les mots connus
  const SPACED = {
    entre: 'Entre', et: 'Et', faits: 'Faits',
    lejugementquisuit: 'Le jugement qui suit', parcesmotifs: 'Par ces motifs',
    lejugementsuit: 'Le jugement qui suit', lacour: 'La Cour', lordonnancequisuit: "L’ordonnance qui suit",
    enpresencede: 'En présence de', etenpresencede: 'Et en présence de',
  };
  const unspace = (l) => {
    if (/^e\s?t\s*:$/i.test(l)) return 'Et :';
    if (!/^(\p{L}\s){2,}\p{L}[\s:,.]*$/u.test(l)) return l;
    const joined = l.replace(/[\s:,.]/g, '');
    return SPACED[fold(joined)] || joined;
  };

  /* Puces des polices Symbol/Wingdings (illisibles hors du PDF) et mots composés coupés en fin de ligne (« lui- même »). */
  const reparer = (t) => t.replace(/\uF02D/g, '–').replace(/\uF05B/g, '[').replace(/\uF05D/g, ']').replace(/[\uF04A\uF0E0]/g, '')
    .replace(/(?:\(cid:(?:0|127)\)|[\u0000\u007F\uE000-\uF8FF])[ \t]*/g, '• ')
    .replace(/(\p{Ll}{2,})-[ \t]*[ \n]\s*(?!(?:und|oder|et|ou|voire|sowie|bzw)(?!\p{L}))(?=\p{Ll}{2,})/gu, '$1-');

  /* ---------- 2. Nettoyage ---------- */
  function cleanLines(raw) {
    const out = [];
    const notice = [];
    const lines = recoller(reparer(raw)).replace(/\r/g, '').replace(/\uFFFC/g, '').replace(/ /g, ' ').split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim());
    lines.forEach((l, i) => {
      if (/^-{2,}\s*page suivante\s*-{2,}$/i.test(l)) return out.push('');
      if (/^\d{1,3}$/.test(l)) return;   // numéro de page isolé
      if (i < 12 && /pseudonymis|anonymis|valeur purement informative/i.test(l)) { notice.push(l.replace(/^\*\s*/, '')); return; }
      if (/^[_\-–—=]{5,}$/.test(l)) return out.push('\u0000rule');
      out.push(unspace(l));
    });
    return { lines: out, notice: [...new Set(notice)] };
  }

  /* ---------- 3. Paragraphes (recolle les lignes coupées) ---------- */
  function toBlocks(lines) {
    const blocks = [];
    let cur = null;
    const push = () => { if (cur) blocks.push(cur); cur = null; };
    for (const l of lines) {
      if (l === '') { push(); continue; }
      if (l === '\u0000rule') { push(); blocks.push('\u0000rule'); continue; }
      if (!cur) { cur = l; continue; }
      const startsLower = /^[a-zà-ÿ(«“"]/.test(l) && !/^[A-ZÀ-Ý]/.test(l);
      const hyphen = /\b[A-Z]-$/.test(cur);
      const longOpen = cur.length >= 68 && !TERMINAL.test(cur);
      const wrapped = hyphen || longOpen || ((!TERMINAL.test(cur) || /,$/.test(cur)) && startsLower);
      const dateLine = cur.length < 70 && /^(audience publique )?du\s/i.test(cur);
      const nextIsHead = isMajor(l) || isLettered(l) || /^((le )?jugement qui suit|l[’']ordonnance qui suit|l[’']arr[êe]t qui suit)\s*:?$/i.test(l);
      const startsParty = /^(PERSONNE|SOCIETE)\s?\d+\.\)/.test(l) && /(,\s*et|\bcontre|\bentre)$/i.test(cur);
      const autrePartie = (/compara|domicile|demeurant|procuration|mandatée?\b|\b20\d\d,$/i.test(cur) && !SUITE.test(cur) && DESCRIPTION.test(l)) || OUVRE.test(cur) || /^e\s?t\s*:?$/i.test(cur);
      const forced = startsParty || autrePartie || (NEVER_MERGE.test(fold(l)) && !hyphen) || isHeading(cur, true) || dateLine || nextIsHead;
      if (wrapped && !forced && cur.length > 30) cur += (hyphen ? '' : ' ') + l;
      else { push(); cur = l; }
    }
    push();
    return blocks;
  }

  const LETTERED = /^([A-Z]|[IVX]{1,4})[.)]\s+\S[^\n]{2,110}$/;
  const isLettered = (t) => LETTERED.test(t) && !/[.;:,]$/.test(t);
  const CASS = /^(la chambre de l application des peines de la cour d appel|sur (les faits|le (premier|deuxieme|second|troisieme|quatrieme|cinquieme|sixieme|dernier|unique) moyen( de cassation)?|les moyens?( de cassation)?|les demandes? en allocation.*|les frais.*|les depens|la recevabilite.*|le bien.fonde.*|le pourvoi))$/;
  function isMajor(t) { const f = fold(t).replace(/\s*[:.,]+$/, ''); return MAJOR.includes(f) || CASS.test(f.replace(/[’']/g, ' ')) || /^(appreciation|decision|motivation) de la cour( d appel)?$/.test(f.replace(/[’']/g, ' ')); }
  function isHeading(t, strictOnly) {
    if (!t || t === '\u0000rule') return false;
    if (isMajor(t) || isLettered(t)) return true;
    if (strictOnly) return false;
    const words = t.split(/\s+/).length;
    if (!/\p{L}{3}/u.test(t) || /^[«“"]/.test(t) || /[»”]$/.test(t)) return false;
    return t.length <= 70 && words <= 9 && /^[A-ZÀ-ÝÉ«“]/.test(t) && !/[.;,:]$/.test(t) && !/,/.test(t) && !/^(Lors|Sur|Par|Suivant|Vu|Aucun|Aucune|Il|Elle)\s/.test(t);
  }

  /* ---------- 4. Analyse du document ---------- */
  /* « c o n d a m n e » : le PDF espace les lettres et perd la limite entre les mots. On ne recolle
     que si la suite se découpe entièrement en mots connus des formules de jugement ; sinon elle reste. */
  const FORMULES = new Set(('à acquitte acte admet annule arrêt au autorise aux avertit avant ce ces civil commet compétent condamne confirme'
    + ' confisque constate contre contradictoirement de déboute décharge déclare des dit donne du en entre et faits fixe fondé fondée'
    + ' impose incompétent irrecevable jugement l la laisse le les liquide maintient met motifs non nomme or ordonne par partant'
    + ' pénal présence prononce qui rapporte reçoit recevable rectifie réforme refixe refuse rejette renvoie réserve résilie restitution'
    + ' révoque sa se sous statuant statue suit sursoit valide accorde désigne excepte rappelle ordonnance'
    + ' proroge invite mettant interdit recevons autorisons disons déguerpir fait revu joint audience publique d janvier février mars'
    + ' avril mai juin juillet août septembre octobre novembre décembre').split(' '));
  function decouper(lettres) {
    const best = [[]];   /* best[i] : découpage en le moins de mots des i premières lettres */
    for (let i = 1; i <= lettres.length; i++) {
      for (let j = Math.max(0, i - 17); j < i; j++) {
        if (best[j] && FORMULES.has(lettres.slice(j, i).toLowerCase()) && (!best[i] || best[j].length + 1 < best[i].length)) best[i] = best[j].concat(lettres.slice(j, i));
      }
    }
    return best[lettres.length];
  }
  const recoller = (t) => t.replace(/(?<![\p{L}\d’'])(?:\p{L}[  ]+){2,}\p{L}(?![\p{L}\d])/gu, (suite) => {
    const mots = decouper(suite.replace(/[  ]+/g, ''));
    return mots ? mots.join(' ') : suite;
  });

  function parse(raw) {
    const { lines, notice } = cleanLines(raw);
    const blocks = toBlocks(lines).filter((b) => b !== '\u0000rule' || true);
    const doc = { notice, meta: [], entete: [], parties: [], intro: [], sections: [], title: '' };

    // zone d'en-tête = jusqu'au premier titre majeur (hors "décision/jugement") ou « Par requête… »
    let firstBody = blocks.findIndex((b, i) => i > 2 && b !== '\u0000rule' && ((isMajor(b) && !['decision', 'jugement', 'ordonnance', 'arret'].includes(fold(b))) || /^(par requete|suivant|vu |lors de l|l[’']affaire)/i.test(b)));
    if (firstBody < 0) firstBody = Math.min(blocks.length, 10);
    const head = blocks.slice(0, firstBody).filter((b) => b !== '\u0000rule');
    for (let i = 0; i < head.length - 1; i++) {
      if (/^r[ée]pertoire\s*$/i.test(head[i]) && /^(n°|no\.?|numéro)/i.test(head[i + 1])) { head[i] = head[i] + ' ' + head[i + 1]; head.splice(i + 1, 1); }
    }
    const body = blocks.slice(firstBody);

    // métadonnées
    const take = (re, label, fmt) => {
      const i = head.findIndex((h) => re.test(h));
      if (i < 0) return;
      const m = head[i].match(re);
      doc.meta.push([label, fmt ? fmt(m, head[i]) : m[1]]);
      head.splice(i, 1);
    };
    take(/^r[ée]p(?:ertoire|\.)\s*(?:n°|no\.?|nr\.?|numéro)?\s*:?\s*(\d[\w/.\-]*)/i, 'Répertoire');
    take(/^((?:L-)?[A-Z]{2,6}-?\d*[-/]?\d+\/\d{2,4}|RPL\s*\d+\/\d+|[A-Z]{2,5}\s?\d+\/\d{2})\s*$/, 'Numéro de rôle');
    take(/^(?:audience (?:publique|extraordinaire|correctionnelle)\s+du|du)\s+(.+\d{4}.*|.*mille.*)$/i, 'Date', (m) => m[1].replace(/[.\s]+$/, ''));
    take(/^(justice de paix[^\n]*|tribunal [^\n]*?(?:de|d[’'])\s*[^\n,]+)$/i, 'Juridiction', (m) => cap(m[1]));
    take(/^n°\s*(\d+\s*\/\s*\d{4})$/i, 'Arrêt', (m) => 'N° ' + m[1].replace(/\s+/g, ''));
    take(/^num[ée]ro\s+(\S+)\s+du registre/i, 'Registre', (m) => m[1]);
    take(/^audience publique de la cour de cassation/i, 'Juridiction', () => 'Cour de cassation');
    { const i = head.findIndex((h) => /^jug(?:t|ement)\.?\s*n°\s*:?\s*\S+\s+not\.?\s*:?\s*[\w/]+/i.test(h));
      if (i >= 0) { const m = head[i].match(/^jug(?:t|ement)\.?\s*n°\s*:?\s*(\S+)\s+not\.?\s*:?\s*([\w/]+)/i); doc.meta.push(['Jugement', 'N° ' + m[1]], ['Notice', m[2]]); head.splice(i, 1); } }
    for (let i = head.length - 1; i >= 0; i--) if (/^IC\s*\d+\s*x?\s*(\(\w\))?$/i.test(head[i])) head.splice(i, 1);
    take(/^jug(?:t|ement)\.?\s*n°\s*:?\s*(.+?)\.?$/i, 'Jugement', (m) => 'N° ' + m[1]);
    take(/^le tribunal de police de (?!et\b)([\wÀ-ÿ-]+)/i, 'Juridiction', (m) => 'Tribunal de police de ' + m[1]);
    take(/^le tribunal d[’']arrondissement de et [àa] ([\wÀ-ÿ-]+),\s*(\S+ chambre)(?:,\s*si[ée]geant en mati[èe]re (\w+))?/i, 'Juridiction', (m) => 'Tribunal d’arrondissement de ' + m[1] + ' — ' + m[2] + (m[3] ? ', matière ' + m[3] : ''));
    take(/^la chambre de l[’']application des peines de la cour d[’']appel/i, 'Juridiction', () => 'Cour d’appel — Chambre de l’application des peines');
    take(/^num[ée]ro\s+(\S+)\s+du r[ôo]le/i, 'Numéro de rôle', (m) => m[1]);
    take(/^le tribunal (de police|d[’']arrondissement)[^,]*?(?:de|d[’'])\s*et\s*[àa]\s*([\wÀ-ÿ-]+)/i, 'Juridiction', (m) => 'Tribunal ' + (m[1] === 'de police' ? 'de police' : 'd’arrondissement') + ' de ' + m[2]);
    take(/^rendu par la (\S+ chambre) de la cour d[’']appel(?:,\s*si[ée]geant en mati[èe]re (\w+))?/i, 'Juridiction', (m) => 'Cour d’appel — ' + m[1] + (m[2] ? ', matière ' + m[2] : ''));
    take(/^arr[êe]t\s+n°?\s*(.+?)\.?$/i, 'Arrêt', (m) => 'N° ' + m[1]);
    take(/^\(?\s*not\.?\s*:?\s*([\w/.\-]+)\s*\)?$/i, 'Notice', (m) => m[1]);
    take(/^la cour (d[’']appel|de cassation)[^,]*?,\s*(\S+ chambre)(?:,\s*si[ée]geant en mati[èe]re (\w+))?/i, 'Juridiction', (m) => 'Cour ' + m[1].replace(/^d[’']/, 'd’').replace(/^de /, 'de ') + ' — ' + m[2] + (m[3] ? ', matière ' + m[3] : ''));
    take(/^(r[ée]put[ée]\s+\w+|par d[ée]faut|contradictoire)\.?$/i, 'Procédure', (m) => m[1].charAt(0).toUpperCase() + m[1].slice(1));
    take(/^cit[ée] judiciaire.*$/i, 'Adresse', (m) => m[0]);
    take(/^rendue? en application d[ue]\s+(.+)$/i, 'Fondement', (m) => m[1]);
    const siege = head.findIndex((h) => /^le tribunal de paix de/i.test(h));
    if (siege >= 0) { doc.meta.push(['Siège', head[siege].replace(/,?\s*a rendu le jugement qui suit$/i, '').replace(/,$/, '') + (head[siege + 1] && /^si[ée]geant/i.test(head[siege + 1]) ? ' — ' + head[siege + 1].replace(/,$/, '') : '')]); head.splice(siege, head[siege + 1] && /^si[ée]geant/i.test(head[siege + 1]) ? 2 : 1); }

    // parties : tous les blocs qui précèdent la ligne de rôle décrivent la partie
    const CONN = /^(e\s?n\s?t\s?r\s?e|entre|e\s?t|contre|dans la cause( entre)?|rendu par[^\n]*)\s*:?$/i;
    const SKIP = /^((décision|decision|jugement|ordonnance|arrêt|pro justitia)|((l[’']arr[êe]t|le jugement|l[’']ordonnance) qui suit\s*:?))$/i;
    let pend = [];
    let comp = null;
    for (let i = 0; i < head.length; i++) {
      const h = head[i];
      if (/^composition\s*:?$/i.test(h)) { comp = []; continue; }
      /* La composition s’arrête à la première ligne qui n’est pas un nom suivi d’une fonction. */
      if (comp && h.length < 120 && !/:$|^le tribunal/i.test(h) && !CONN.test(h) && !OUVRE.test(h) && !ROLE.test(fold(h))) { comp.push(h.replace(/[,.]\s*$/, '')); continue; }
      if (comp) { if (comp.length) doc.meta.push(['Composition', comp.join(' · ')]); comp = null; }
      if (!doc.parties.length && OUVRE.test(h)) {
        const poursuite = /minist[èe]re public/i.test(h);
        const reste = h.replace(OUVRE, '').trim();
        doc.entete.push(...pend, ...(reste ? [reste] : [])); pend = [];
        if (poursuite) doc.parties.push({ role: 'Partie poursuivante', text: ['Ministère public'], extra: [] });
        continue;
      }
      if (/^((et )?en pr[ée]sence de\b.*:|ainsi que de)\s*:?$/i.test(h)) { pend.push(h); continue; }
      if (/^dans la cause du minist[èe]re public( contre)?\s*:?$/i.test(h)) { doc.parties.push({ role: 'Partie poursuivante', text: ['Ministère public'], extra: [] }); continue; }
      const entre = h.match(/^dans la cause entre\s+(.+?),\s*partie poursuivante/i);
      if (entre) { doc.parties.push({ role: 'Partie poursuivante', text: [entre[1]], extra: [] }); continue; }
      const dash = h.match(/^[-–]\s*([A-Za-zÀ-ÿ ]+?)\s*[-–]?$/);
      if (dash && /^(pr[ée]venu|accus[ée]|condamn[ée]|appelant|intim[ée]|demandeur|d[ée]fendeur|partie)/i.test(dash[1]) && pend.length) {
        const merged = []; pend.forEach((b) => { if (/^demeurant/i.test(b) && merged.length) merged[merged.length - 1] += ' ' + b; else merged.push(b); });
        doc.parties.push({ role: cap(dash[1]), text: merged.map((x) => x.replace(/[;,\s]+$/, '')), extra: [] }); pend = []; continue;
      }
      if (CONN.test(h) || SKIP.test(h)) continue;
      const mid = h.match(/,\s*((?:pr[ée]venu|accus[ée]|condamn[ée]|demand(?:eur|eresse)|d[ée]fend(?:eur|eresse)|requ[ée]rant|appelant|intim[ée])e?s?(?:\s+en\s+cassation)?)\s*,\s*(comparant.*)?$/i);
      if (mid && !ROLE.test(fold(h))) { doc.parties.push({ role: cap(mid[1]), text: [h.slice(0, mid.index)], extra: mid[2] ? [mid[2]] : [] }); continue; }
      const lastP = doc.parties[doc.parties.length - 1];
      const poursuite = h.match(/^dans l[’']affaire\s+(.+?),\s*partie poursuivante/i);
      if (poursuite) { doc.parties.push({ role: 'Partie poursuivante', text: [poursuite[1]], extra: [] }); continue; }
      if (/^le minist[èe]re public/i.test(h)) { const ap = h.match(/,\s*(appelant|intim[ée])e?s?[,.\s]*$/i); doc.parties.push({ role: 'Ministère public' + (ap ? ', ' + ap[1].toLowerCase() : ''), text: [(ap ? h.slice(0, ap.index) : h).replace(/[,\s]+$/, '')], extra: [] }); continue; }
      if (lastP && lastP.role.startsWith('Ministère public') && /^(appelant|intim[ée])e?s?[,.]?$/i.test(h)) { lastP.role += ', ' + h.replace(/[,.]$/, '').toLowerCase(); continue; }
      const sfx = h.match(/,\s*((?:pr[ée]venu|accus[ée]|condamn[ée]|appelant|intim[ée]|partie civile|civilement responsable|demand(?:eur|eresse)|d[ée]fend(?:eur|eresse))e?s?(?:\s*(?:,|et)\s*(?:pr[ée]venu|accus[ée]|appelant|intim[ée]|partie civile|civilement responsable|demand(?:eur|eresse)|d[ée]fend(?:eur|eresse))e?s?)*)[.,]?$/i);
      if (sfx && !ROLE.test(fold(h))) { doc.parties.push({ role: cap(sfx[1]), text: [h.slice(0, sfx.index)], extra: [] }); continue; }
      if (ROLE.test(fold(h))) {
        /* La qualité seule fait le titre ; ce qui suit (avocat, exploit) reste en détail, casse d’origine. */
        const cut = h.search(/,|\s+(aux|suivant|comparant|ayant)\s/i);
        const role = cap((cut < 0 ? h : h.slice(0, cut)).replace(/[.,;:\s]+$/, ''));
        const reste = cut < 0 ? '' : h.slice(cut).replace(/^[,\s]+/, '').replace(/[,;\s]+$/, '');
        const prec = doc.parties[doc.parties.length - 1];
        if (!pend.length && prec && !prec.extra.some((x) => /compara/i.test(x))) { prec.role += ' · ' + role.toLowerCase(); if (reste) prec.extra.push(reste); continue; }
        if (!doc.parties.length) {
          let i = pend.length - 1;
          while (i >= 0 && !EN_TETE.test(pend[i])) i--;
          doc.entete.push(...pend.splice(0, i + 1));
        }
        /* Filet : si la description de cette partie est restée collée à la précédente, on la reprend. */
        if (!pend.length && prec && prec.extra.length) {
          const x = prec.extra[prec.extra.length - 1];
          const m = x.match(COLLEE);
          if (m) { prec.extra[prec.extra.length - 1] = x.slice(0, m.index + 1); pend = [x.slice(m.index + m[0].length)]; }
        }
        doc.parties.push({ role, text: pend, extra: reste ? [reste] : [] }); pend = []; continue;
      }
      const last = doc.parties[doc.parties.length - 1];
      if (last && last.extra.length && /^[a-zà-ÿ]/.test(h) && !/[.!?]$/.test(last.extra[last.extra.length - 1]) && !NOUVELLE_PARTIE.test(h)) { last.extra[last.extra.length - 1] += ' ' + h; continue; }
      if (last && /^(comparant|assist|repr[ée]sent|sub\s\d|étant|etant|présent)/i.test(h)) { last.extra.push(h); continue; }
      pend.push(h);
    }
    if (comp && comp.length) doc.meta.push(['Composition', comp.join(' · ')]);
    doc.intro = pend;
    /* Tiers annoncé sans ligne de qualité (« ainsi que de… ») : il suit les parties, pas le récit. */
    const last = doc.parties[doc.parties.length - 1];
    if (last && /^(ainsi que|(et )?en pr[ée]sence de|d[ée]faillante?s?\b|ne compara|n[’'](ayant|était))/i.test(doc.intro[0] || '') && doc.intro.join('').length < 1500) { last.extra.push(doc.intro.join(' ')); doc.intro = []; }
    if (!doc.parties.length) {
      const long = doc.intro.findIndex((x) => x.length > 250 || /^le tribunal\s*:?$/i.test(x));
      doc.entete.push(...doc.intro.splice(0, long < 0 ? doc.intro.length : long));
    }
    if (!doc.parties.length && /application des peines/i.test((doc.meta.find((m) => m[0] === 'Juridiction') || [])[1] || '')) {
      const re = /(?:^|\bpar\s+)(PERSONNE\s?\d+\.\),\s*n[ée]e?\s[\s\S]*?)(?:,\s*((?:dirig[ée]e?\s+)?contre\s[\s\S]*?))?(?:,\s*Vu\s|;\s*Vu\s|;\s*$|\.\s*$|$)/;
      for (let i = 0; i < Math.min(body.length, 12) && !doc.parties.length; i++) {
        const m = body[i].match(re);
        if (m && !/^Vu l.arr[êe]t/i.test(body[i])) doc.parties.push({ role: 'Personne concernée', text: [m[1].replace(/[,;.\s]+$/, '')], extra: m[2] ? [m[2].replace(/[,;.\s]+$/, '')] : [] });
      }
    }
    if (doc.intro.length > 6 || doc.intro.join('').length > 1500) { body.unshift(...doc.intro); doc.intro = []; }

    // corps : sections
    let sec = { level: 2, title: '', id: 's0', blocks: [], kind: 'texte' };
    const secs = [sec];
    body.forEach((b, i) => {
      if (b === '\u0000rule') return;
      if (fold(b) === 'la cour') {
        const nx = body[i + 1] || '';
        if (!/^prit l[’']affaire/i.test(nx) && !secs.some((x) => x.title === 'Décision de la Cour')) {
          sec = { level: 2, title: 'Décision de la Cour', blocks: [], kind: 'texte' };
          sec.id = 's' + secs.length + '-decision-de-la-cour'; secs.push(sec);
        }
      } else if (/^prit l[’']affaire en d[ée]lib[ée]r[ée]/i.test(b)) {
        sec.blocks.push({ t: 'lead', v: b });
        sec = { level: 2, title: 'L’appel et les positions des parties', blocks: [], kind: 'texte' };
        sec.id = 's' + secs.length + '-appel'; secs.push(sec);
      } else if (/^((le )?jugement qui suit|l[’']ordonnance qui suit)/i.test(b)) {
        sec.blocks.push({ t: 'lead', v: b });
      } else if (isHeading(b) && (isMajor(b) || isLettered(b) || (body[i + 1] && body[i + 1].length > 50 && body[i + 1] !== '\u0000rule'))) {
        const major = isMajor(b) || isLettered(b);
        sec = { level: major ? 2 : 3, title: /chambre de l.application des peines de la cour/i.test(b) ? 'Décision de la Chambre' : (isMajor(b) ? cap(b.replace(/\s*[:.,]+$/, '')) : b.replace(/\s*[:.,]+$/, '')), blocks: [], kind: isDispo(b) ? 'dispositif' : 'texte' };
        sec.id = 's' + secs.length + '-' + slug(sec.title);
        secs.push(sec);
      } else if (/^(l e j|le jugement qui suit|l[’']ordonnance qui suit)/i.test(b)) {
        // annonce du jugement : on la garde comme simple phrase de transition
        sec.blocks.push({ t: 'lead', v: b });
      } else if (/^[-•–]\s+/.test(b)) {
        const prev = sec.blocks[sec.blocks.length - 1];
        const item = b.replace(/^[-•–]\s+/, '');
        if (prev && prev.t === 'ul') prev.v.push(item); else sec.blocks.push({ t: 'ul', v: [item] });
      } else {
        sec.blocks.push({ t: sec.kind === 'dispositif' && VERBS.test(fold(b)) ? 'order' : 'p', v: b });
      }
    });
    doc.sections = secs.filter((s) => s.title || s.blocks.length);
    // regroupe les « order » consécutifs
    doc.sections.forEach((s) => {
      const merged = [];
      s.blocks.forEach((b) => {
        const prev = merged[merged.length - 1];
        if (b.t === 'order' && prev && prev.t === 'orders') prev.v.push(b.v);
        else if (b.t === 'order') merged.push({ t: 'orders', v: [b.v] });
        else merged.push(b);
      });
      s.blocks = merged;
    });
    const rep = doc.meta.find((m) => m[0] === 'Répertoire');
    doc.title = rep ? 'Décision n° ' + rep[1] : 'Décision';
    (typeof LecteurAdmin !== 'undefined' ? LecteurAdmin : require('./lecteur-admin.js')).decouper(doc, raw);
    return doc;
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replace(/\b(luxembourg|paix|cour)\b/g, (w) => w.charAt(0).toUpperCase() + w.slice(1)); }

  /* ---------- 5. Mise en forme du texte ---------- */
  const PH = { PERSONNE: 'Personne', SOCIETE: 'Société', ADRESSE: 'Adresse', NUMERO: 'N°', AVOCAT: 'Avocat', LIEU: 'Lieu', DATE: 'Date', PAYS: 'Pays', EMAIL: 'E-mail', TELEPHONE: 'Tél.', PLAQUE: 'Plaque', IBAN: 'IBAN', NOM: 'Nom', ENTREPRISE: 'Entreprise' };
  function inline(text) {
    let s = esc(text);
    // identifiants pseudonymisés : PERSONNE2.)  SOCIETE 1.)  ADRESSE1.)
    s = s.replace(/\b([A-ZÉ]{3,})\s?(\d{1,2})\.\)/g, (m, k, n) => {
      const label = PH[k] || (k.charAt(0) + k.slice(1).toLowerCase());
      return `<span class="jr-ph jr-ph-${k.toLowerCase()}" title="${m}">${label} ${n}</span>`;
    });
    s = s.replace(/\b(\d[\d.  ]*(?:,\d+)?(?:\.-)?\s?(?:EUR|euros?|€))/g, '<span class="jr-amt">$1</span>');
    s = s.replace(new RegExp(`\\b(\\d{1,2}(?:er)?\\s(?:${MOIS})\\s\\d{4})`, 'gi'), '<time class="jr-date">$1</time>');
    s = s.replace(/\b((?:articles?|art\.)\s+\d[\w.\-]*(?:,?\s(?:alinéa|al\.)\s\d+(?:er)?)?(?:\s(?:du|de la|des|de l[’'])\s?(?:(?:Nouveau\s)?[Cc]ode\s(?:civil|p[ée]nal|de commerce|du travail|de la consommation|de la s[ée]curit[ée] sociale|de proc[ée]dure (?:civile|p[ée]nale)|rural|de la route)|(?:Loi|loi|règlement|Règlement)[^,;.()]{0,40}?))?(?=[,;.:)\s]|$))/g, '<span class="jr-ref">$1</span>');
    s = s.replace(/(règlement\s\((?:CE|UE)\)\s(?:n°\s)?\d+\/\d{4})/gi, '<span class="jr-ref">$1</span>');
    return s;
  }

  /* ---------- 6. Rendu HTML ---------- */
  let uid = 0;
  function render(doc, opts) {
    const p = 'jr' + (++uid) + '-';
    const h = [];
    const order = ['Répertoire', 'Arrêt', 'Jugement', 'Numéro de rôle', 'Registre', 'Notice', 'Juridiction', 'Date', 'Procédure', 'Composition', 'Siège', 'Adresse', 'Fondement'];
    const labels = { Date: 'Date de la décision' };
    const meta = order.map((k) => doc.meta.find((m) => m[0] === k)).filter(Boolean);
    /* Cartes des parties : nom en évidence, détails en retrait, avocats en dessous */
    const partyCards = (cls) => '<div class="' + cls + '">' + doc.parties.map((q) => {
      const one = (txt) => {
        const t0 = String(txt || '');
        const num = (t0.match(/^\d+\)\s*/) || [''])[0];
        const body = t0.slice(num.length);
        const cut = body.indexOf(', ');
        const name = num + (cut > 0 && cut < 110 ? body.slice(0, cut) : body);
        const rest = cut > 0 && cut < 110 ? body.slice(cut + 2) : '';
        return `<div class="jr-party-one"><p class="jr-party-name">${inline(name)}</p>` + (rest ? `<p class="jr-party-detail">${inline(rest)}</p>` : '') + '</div>';
      };
      return `<section class="jr-party"><h2>${esc(q.role)}</h2>` + q.text.map((t, i) => (i > 0 && !/^\d+\)/.test(t) ? `<p class="jr-party-detail">${inline(t)}</p>` : one(t))).join('') + q.extra.map((e) => `<p class="jr-party-extra">${inline(e)}</p>`).join('') + '</section>';
    }).join('') + '</div>';
    if (meta.length || doc.parties.length || doc.intro.length || doc.entete.length) {
      h.push('<header class="jr-head">');
      if (meta.length) h.push('<dl class="jr-meta">' + meta.map((m) => `<div${/si[eè]ge|composition/i.test(m[0]) ? ' class="jr-wide"' : ''}><dt>${esc(labels[m[0]] || m[0])}</dt><dd>${inline(m[1])}</dd></div>`).join('') + '</dl>');
      if (doc.entete.length) h.push('<details class="jr-entete"><summary>En-tête de la décision</summary>' + doc.entete.map((i) => `<p>${inline(i)}</p>`).join('') + '</details>');
      if (doc.parties.length) h.push(partyCards('jr-parties'));
      if (doc.intro.length) h.push('<div class="jr-intro">' + doc.intro.map((i) => `<p>${inline(i)}</p>`).join('') + '</div>');
      h.push('</header>');
    }
    const toc = doc.sections.filter((s) => s.title && s.level === 2);
    h.push('<div class="jr-body">');
    doc.sections.forEach((s) => {
      const tag = s.level === 3 ? 'h3' : 'h2';
      h.push(`<section class="jr-sec jr-${s.kind}" id="${p}${s.id}">`);
      if (s.title) h.push(`<${tag}>${inline(s.title)}</${tag}>`);
      s.blocks.forEach((b) => {
        if (b.t === 'p') h.push(`<p>${inline(b.v)}</p>`);
        else if (b.t === 'lead') h.push(`<p class="jr-lead">${inline(b.v)}</p>`);
        else if (b.t === 'ul') h.push('<ul>' + b.v.map((i) => `<li>${inline(i)}</li>`).join('') + '</ul>');
        else if (b.t === 'orders') h.push('<ol class="jr-orders">' + b.v.map((i) => { const m = i.match(/^(\S+(?:\sacte|\sn’y)?)\s(.*)$/s) || [0, i, '']; return `<li><strong>${esc(cap(m[1]))}</strong> ${inline(m[2])}</li>`; }).join('') + '</ol>');
      });
      h.push('</section>');
    });
    h.push('</div>');
    if (doc.notice.length) h.push(`<aside class="jr-notice">${doc.notice.map(esc).join(' ')}</aside>`);
    /* Plan : libellés courts et regroupés (Faits · Les moyens · Appréciation · Par ces motifs) */
    const planLabel = (sec) => {
      if (sec.plan) return sec.plan;
      const t = fold(sec.title);
      if (sec.kind === 'dispositif' || /par ces motifs/.test(t)) return 'Par ces motifs';
      if (/\bfaits?\b/.test(t)) return 'Faits';
      if (/^l.appel/.test(t)) return 'L’appel';
      if (/recevabilite/.test(t)) return 'Recevabilité';
      if (/bien.fonde/.test(t)) return 'Bien-fondé';
      if (/^conclusions du parquet/.test(t)) return 'Conclusions du parquet';
      if (/indemnite de procedure|^sur les (frais|depens)|^les (frais|depens)/.test(t)) return 'Frais';
      if (/appreciation|decision de la (cour|chambre)|motivation|en droit|discussion|analyse/.test(t)) return 'Appréciation';
      if (/moyens?\b|pretentions|argument|procedure|demande/.test(t)) return 'Les moyens';
      const x = sec.title.replace(/^([A-Z]|[IVX]{1,4})[.)]\s+/, '');
      return x.length > 26 ? x.slice(0, 25).replace(/\s+\S*$/, '') + '…' : x;
    };
    let entries = [];
    const fill = (list) => { entries = []; list.forEach((sec) => {
      const label = planLabel(sec), last = entries[entries.length - 1];
      if (last && last.label === label) last.titles.push(sec.title); else entries.push({ label, id: sec.id, titles: [sec.title] });
    }); };
    fill(toc);
    const pre = doc.sections[0];
    const addPre = () => { if (pre && !pre.title && pre.blocks.length >= 3 && entries.length >= 2) entries.unshift({ label: 'Exposé', id: pre.id, titles: ['Début du texte'] }); };
    addPre();
    if (entries.length < 3) { fill(doc.sections.filter((x) => x.title && !/^(PERSONNE|SOCIETE|SOCIÉTÉ)\s?\d/i.test(x.title)).slice(0, 8)); addPre(); }
    const plan = entries.length >= 3 ? '<nav class="jr-plan" aria-label="Plan de la décision"><button type="button" class="jr-top" data-jr-act="top" title="Retour au début">↑</button>' + (doc.parties.length ? '<button type="button" class="jr-tab-parties" data-jr-act="parties" aria-expanded="false">Les parties</button>' : '') + entries.map((e) => `<button type="button" data-jr-goto="${p}${e.id}" title="${esc(e.titles.join(' · ')).replace(/"/g, '&quot;')}">${esc(e.label)}</button>`).join('') + '</nav>' : '';
    const tools = opts && opts.tools ? '<div class="jr-tools" role="toolbar" aria-label="Réglages de lecture"><button type="button" data-jr-act="smaller" aria-label="Réduire le texte">A−</button><button type="button" data-jr-act="bigger" aria-label="Agrandir le texte">A+</button><button type="button" data-jr-act="font" aria-label="Changer de police">Aa</button></div>' : '';
    const pop = plan && doc.parties.length ? '<div class="jr-pop" hidden>' + partyCards('jr-parties jr-parties-full') + '</div>' : '';
    const bar = (plan || tools) ? `<div class="jr-bar">${plan}${tools}${pop}</div>` : '';
    return `<div class="jr-doc" data-font="${prefs().font}" style="--jr-size:${prefs().size}px">${bar}${h.join('')}</div>`;
  }

  /* Surligne la recherche dans le texte seulement (jamais dans les balises) */
  function mark(html, q) {
    if (!q) return html;
    const needle = esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!needle) return html;
    const re = new RegExp('(<[^>]*>)|(' + needle + ')', 'gi');
    return html.replace(re, (m, tag, hit) => (tag ? tag : '<mark>' + hit + '</mark>'));
  }

  /* ---------- 7. API et réglages ---------- */
  function prefs() {
    let p = {};
    try { p = JSON.parse(localStorage.getItem('jr-prefs') || '{}'); } catch (e) { /* ignoré */ }
    return { size: Math.min(26, Math.max(15, +p.size || 17)), font: p.font === 'sans' ? 'sans' : 'serif' };
  }
  function savePrefs(p) { try { localStorage.setItem('jr-prefs', JSON.stringify(p)); } catch (e) { /* ignoré */ } }

  function html(raw, opts) {
    if (!raw || typeof raw !== 'string') return null;
    try {
      const doc = parse(raw);
      if (!doc.sections.length) return null;
      return mark(render(doc, opts || {}), opts && opts.q);
    } catch (e) { return null; }
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('click', (e) => {
      const closePops = (except) => document.querySelectorAll('.jr-pop:not([hidden])').forEach((x) => { if (x !== except) { x.hidden = true; const tb = x.closest('.jr-doc').querySelector('.jr-tab-parties'); if (tb) { tb.setAttribute('aria-expanded', 'false'); tb.classList.remove('on'); } } });
      const tabP = e.target.closest && e.target.closest('[data-jr-act="parties"]');
      if (tabP) { const pop = tabP.closest('.jr-doc').querySelector('.jr-pop'); const open = pop.hidden; closePops(); pop.hidden = !open; tabP.setAttribute('aria-expanded', String(open)); tabP.classList.toggle('on', open); return; }
      if (!(e.target.closest && e.target.closest('.jr-pop'))) closePops();
      const g = e.target.closest && e.target.closest('[data-jr-goto]');
      if (g) { const t = document.getElementById(g.dataset.jrGoto); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const a = e.target.closest && e.target.closest('[data-jr-act]');
      if (!a) return;
      if (a.dataset.jrAct === 'top') { const d = a.closest('.jr-doc'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const p = prefs();
      if (a.dataset.jrAct === 'bigger') p.size = Math.min(26, p.size + 1);
      if (a.dataset.jrAct === 'smaller') p.size = Math.max(15, p.size - 1);
      if (a.dataset.jrAct === 'font') p.font = p.font === 'serif' ? 'sans' : 'serif';
      savePrefs(p);
      document.querySelectorAll('.jr-doc').forEach((d) => { d.style.setProperty('--jr-size', p.size + 'px'); d.dataset.font = p.font; });
    });
  }

  if (typeof document !== 'undefined') document.addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.jr-pop:not([hidden])').forEach((x) => { x.hidden = true; const tb = x.closest('.jr-doc').querySelector('.jr-tab-parties'); if (tb) { tb.setAttribute('aria-expanded', 'false'); tb.classList.remove('on'); } }); });

  /* Met en évidence, dans le plan, le chapitre en cours de lecture */
  if (typeof document !== 'undefined') {
    let raf = 0;
    const sync = () => {
      raf = 0;
      document.querySelectorAll('.jr-doc').forEach((d) => {
        const bar = d.querySelector('.jr-bar');
        const btns = d.querySelectorAll('.jr-plan [data-jr-goto]');
        if (!bar || !btns.length) return;
        const limit = bar.getBoundingClientRect().bottom + 24;
        let cur = null;
        btns.forEach((b) => { const t = document.getElementById(b.dataset.jrGoto); if (t && t.getBoundingClientRect().top <= limit) cur = b; });
        btns.forEach((b) => { if (b === cur) { b.setAttribute('aria-current', 'true'); } else { b.removeAttribute('aria-current'); } });
        if (cur && cur.scrollIntoView) { const nav = cur.parentNode; const x = cur.offsetLeft - nav.clientWidth / 3; if (Math.abs(nav.scrollLeft - x) > 40) nav.scrollLeft = x; }
      });
    };
    document.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(sync); }, true);
    window.addEventListener('load', sync);
  }

  return { parse, html };
});
