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
    'rappel des faits', 'rappel de la procedure', 'objet de la demande',
  ];
  const DISPOSITIF = ['par ces motifs', 'dispositif'];
  const ROLE = /^(partie\s+(demanderesse|defenderesse|requerante|requise|appelante|intimee|intervenante|civile|poursuivante)|(le\s+)?(demandeur|defendeur|requerant|appelant|intime)s?\b)/;
  const NEVER_MERGE = /^(partie\s|comparant|assiste|represente|demeurant|etant\s|e\s?n\s?t\s?r\s?e|e\s?t$|dans la cause|-\s|•|\d+[.)]\s)/;
  const TERMINAL = /[.:;!?»”)]\s*$/;
  const VERBS = /^(dit|declare|condamne|ordonne|fixe|rejette|donne acte|resilie|autorise|reserve|constate|prononce|invite|renvoie|laisse|deboute|annule|confirme|infirme|accorde|refuse|met|rappelle|statue|se declare|dit n)/i;
  const MOIS = 'janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre';

  // Phrases en lettres espacées (« F a i t s ») : on rétablit les mots connus
  const SPACED = {
    entre: 'Entre', et: 'Et', faits: 'Faits',
    lejugementquisuit: 'Le jugement qui suit', parcesmotifs: 'Par ces motifs',
    lejugementsuit: 'Le jugement qui suit', lordonnancequisuit: "L’ordonnance qui suit",
  };
  const unspace = (l) => {
    if (!/^(\p{L}\s){2,}\p{L}[\s:]*$/u.test(l)) return l;
    const joined = l.replace(/[\s:]/g, '');
    return SPACED[fold(joined)] || joined;
  };

  /* ---------- 2. Nettoyage ---------- */
  function cleanLines(raw) {
    const out = [];
    const notice = [];
    const lines = raw.replace(/\r/g, '').replace(/ /g, ' ').split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim());
    lines.forEach((l, i) => {
      if (/^-{2,}\s*page suivante\s*-{2,}$/i.test(l)) return out.push('');
      if (/^\d{1,3}$/.test(l) && (i === 0 || lines[i - 1] === '' || /page suivante/i.test(lines[i - 1]))) return;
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
      const forced = (NEVER_MERGE.test(fold(l)) && !hyphen) || isHeading(cur, true) || dateLine;
      if (wrapped && !forced && cur.length > 30) cur += (hyphen ? '' : ' ') + l;
      else { push(); cur = l; }
    }
    push();
    return blocks;
  }

  function isMajor(t) { return MAJOR.includes(fold(t).replace(/[:.]+$/, '')); }
  function isHeading(t, strictOnly) {
    if (!t || t === '\u0000rule') return false;
    if (isMajor(t)) return true;
    if (strictOnly) return false;
    const words = t.split(/\s+/).length;
    return t.length <= 70 && words <= 9 && /^[A-ZÀ-ÝÉ«“]/.test(t) && !/[.;,:]$/.test(t) && !/,/.test(t) && !/^(Lors|Sur|Par|Suivant|Vu|Aucun|Aucune|Il|Elle)\s/.test(t);
  }

  /* ---------- 4. Analyse du document ---------- */
  function parse(raw) {
    const { lines, notice } = cleanLines(raw);
    const blocks = toBlocks(lines).filter((b) => b !== '\u0000rule' || true);
    const doc = { notice, meta: [], parties: [], intro: [], sections: [], title: '' };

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
    take(/^r[ée]pertoire\s*(?:n°|no\.?|numéro)?\s*([\w/.\-]+)/i, 'Répertoire');
    take(/^((?:L-)?[A-Z]{2,6}-?\d*[-/]?\d+\/\d{2,4}|RPL\s*\d+\/\d+|[A-Z]{2,5}\s?\d+\/\d{2})\s*$/, 'Numéro de rôle');
    take(/^(?:audience publique du|du)\s+(.+\d{4}.*|.*mille.*)$/i, 'Date', (m) => m[1].replace(/^./, (c) => c));
    take(/^(justice de paix[^\n]*|tribunal [^\n]*?(?:de|d[’'])\s*[^\n,]+)$/i, 'Juridiction', (m) => cap(m[1]));
    take(/^cit[ée] judiciaire.*$/i, 'Adresse', (m) => m[0]);
    take(/^rendue? en application d[ue]\s+(.+)$/i, 'Fondement', (m) => m[1]);
    const siege = head.findIndex((h) => /^le tribunal de paix de/i.test(h));
    if (siege >= 0) { doc.meta.push(['Siège', head[siege].replace(/,?\s*a rendu le jugement qui suit$/i, '').replace(/,$/, '') + (head[siege + 1] && /^si[ée]geant/i.test(head[siege + 1]) ? ' — ' + head[siege + 1].replace(/,$/, '') : '')]); head.splice(siege, head[siege + 1] && /^si[ée]geant/i.test(head[siege + 1]) ? 2 : 1); }

    // parties : description = bloc précédant la ligne de rôle
    const rest = [];
    for (let i = 0; i < head.length; i++) {
      if (ROLE.test(fold(head[i]))) {
        const prev = rest.pop();
        doc.parties.push({ role: cap(head[i].replace(/[.,]$/, '')), text: prev || '', extra: [] });
        continue;
      }
      const last = doc.parties[doc.parties.length - 1];
      if (last && /^(comparant|assist|repr[ée]sent)/i.test(head[i])) { last.extra.push(head[i]); continue; }
      rest.push(head[i]);
    }
    // une partie défenderesse sans rôle écrit : le bloc « PERSONNE… demeurant » suit sa description
    doc.intro = rest.filter((r) => !/^(e\s?n\s?t\s?r\s?e|entre|et|dans la cause( entre)?\s*:?|et\s*:?)$/i.test(r) && !/^(décision|decision|jugement)$/i.test(r) && !/^[\u0000]/.test(r));
    // lignes restantes qui sont des « suites » de parties (ex. : « étant présent lors… »)
    doc.parties.forEach((p) => { p.text = p.text.replace(/\s+/g, ' '); });
    const orphan = doc.intro.filter((r) => /^(étant|etant|comparant|présent|present)/i.test(r));
    if (orphan.length && doc.parties.length) { doc.parties[doc.parties.length - 1].extra.push(...orphan); doc.intro = doc.intro.filter((r) => !orphan.includes(r)); }

    // corps : sections
    let sec = { level: 2, title: '', id: 's0', blocks: [], kind: 'texte' };
    const secs = [sec];
    body.forEach((b, i) => {
      if (b === '\u0000rule') return;
      if (/^(le jugement qui suit|l[’']ordonnance qui suit)/i.test(b)) {
        sec.blocks.push({ t: 'lead', v: b });
      } else if (isHeading(b) && (isMajor(b) || (body[i + 1] && body[i + 1].length > 50 && body[i + 1] !== '\u0000rule'))) {
        const major = isMajor(b);
        sec = { level: major ? 2 : 3, title: major ? cap(b.replace(/[:.]+$/, '')) : b.replace(/[:.]+$/, ''), blocks: [], kind: DISPOSITIF.includes(fold(b)) ? 'dispositif' : 'texte' };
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
    return doc;
  }

  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase().replace(/\b(luxembourg|paix)\b/g, (w) => w.charAt(0).toUpperCase() + w.slice(1)); }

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
    s = s.replace(/\b((?:articles?|art\.)\s+\d[\w.\-]*(?:,?\s(?:alinéa|al\.)\s\d+(?:er)?)?(?:\s(?:du|de la|des|de l[’'])\s?(?:Code|Loi|loi|règlement|Règlement)[^,;.()]{0,40}?)?(?=[,;.:)]|\s(?:et|ou|qui|dispose|prévoit)\b|$))/g, '<span class="jr-ref">$1</span>');
    s = s.replace(/(règlement\s\((?:CE|UE)\)\s(?:n°\s)?\d+\/\d{4})/gi, '<span class="jr-ref">$1</span>');
    return s;
  }

  /* ---------- 6. Rendu HTML ---------- */
  let uid = 0;
  function render(doc, opts) {
    const p = 'jr' + (++uid) + '-';
    const h = [];
    const order = ['Répertoire', 'Numéro de rôle', 'Juridiction', 'Date', 'Siège', 'Adresse', 'Fondement'];
    const labels = { Date: 'Date de la décision' };
    const meta = order.map((k) => doc.meta.find((m) => m[0] === k)).filter(Boolean);
    if (meta.length || doc.parties.length || doc.intro.length) {
      h.push('<header class="jr-head">');
      if (meta.length) h.push('<dl class="jr-meta">' + meta.map((m) => `<div><dt>${esc(labels[m[0]] || m[0])}</dt><dd>${inline(m[1])}</dd></div>`).join('') + '</dl>');
      if (doc.parties.length) h.push('<div class="jr-parties">' + doc.parties.map((q) => `<section class="jr-party"><h2>${esc(q.role)}</h2><p>${inline(q.text)}</p>${q.extra.map((e) => `<p class="jr-party-extra">${inline(e)}</p>`).join('')}</section>`).join('') + '</div>');
      if (doc.intro.length) h.push('<div class="jr-intro">' + doc.intro.map((i) => `<p>${inline(i)}</p>`).join('') + '</div>');
      h.push('</header>');
    }
    const toc = doc.sections.filter((s) => s.title && s.level === 2);
    if (toc.length >= 3) h.push('<nav class="jr-plan" aria-label="Plan de la décision"><span>Plan</span>' + toc.map((s) => `<button type="button" data-jr-goto="${p}${s.id}">${esc(s.title)}</button>`).join('') + '</nav>');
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
    const tools = opts && opts.tools ? '<div class="jr-tools" role="toolbar" aria-label="Réglages de lecture"><button type="button" data-jr-act="smaller" aria-label="Réduire le texte">A−</button><button type="button" data-jr-act="bigger" aria-label="Agrandir le texte">A+</button><button type="button" data-jr-act="font" aria-label="Changer de police">Aa</button></div>' : '';
    return `<div class="jr-doc" data-font="${prefs().font}" style="--jr-size:${prefs().size}px">${tools}${h.join('')}</div>`;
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
      const g = e.target.closest && e.target.closest('[data-jr-goto]');
      if (g) { const t = document.getElementById(g.dataset.jrGoto); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      const a = e.target.closest && e.target.closest('[data-jr-act]');
      if (!a) return;
      const p = prefs();
      if (a.dataset.jrAct === 'bigger') p.size = Math.min(26, p.size + 1);
      if (a.dataset.jrAct === 'smaller') p.size = Math.max(15, p.size - 1);
      if (a.dataset.jrAct === 'font') p.font = p.font === 'serif' ? 'sans' : 'serif';
      savePrefs(p);
      document.querySelectorAll('.jr-doc').forEach((d) => { d.style.setProperty('--jr-size', p.size + 'px'); d.dataset.font = p.font; });
    });
  }

  return { parse, html };
});
