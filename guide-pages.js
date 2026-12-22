/* ===================== CE QUE MONTRE CHAQUE PAGE =====================
   Sous chaque titre : une phrase qui dit ce qu'on trouve sur la page, puis une précision avec,
   si besoin, le lien vers la page voisine. Remplace le texte d'introduction et le surtitre.
   Textes fixes écrits ici : aucune donnée saisie ou collectée n'est insérée. */
(function(){
  'use strict';

  function lien(page, nom){ return '<button type="button" class="guide-lien" data-goto="' + page + '">' + nom + '</button>'; }

  /* page : [français, allemand] ; chacun = [phrase principale, précision] */
  var TEXTES = {
    publications: [
      ['Les jugements arrivés dans l’outil.',
       'Vous cherchez une affaire qui n’a pas encore été jugée ? Voyez ' + lien('affaires', 'Affaires en cours') + '. Les jugements arrivent automatiquement, sauf ceux des juridictions administratives, que la rédaction ajoute à la main.'],
      ['Die im Tool eingegangenen Urteile.',
       'Sie suchen eine noch nicht entschiedene Sache? Siehe ' + lien('affaires', 'Laufende Verfahren') + '. Die Urteile kommen automatisch, außer jene der Verwaltungsgerichte: Diese fügt die Redaktion von Hand hinzu.']],
    affaires: [
      ['Les affaires qui attendent encore leur jugement devant le Tribunal administratif et la Cour administrative.',
       'La liste vient des convocations que la rédaction dépose. Une fois le jugement rendu, cherchez-le dans ' + lien('publications', 'Publications récentes') + '.'],
      ['Die Sachen, die vor Verwaltungsgericht und Verwaltungsgerichtshof noch auf ihr Urteil warten.',
       'Die Liste stammt aus den Ladungen, die die Redaktion hinterlegt. Ergangene Urteile finden Sie unter ' + lien('publications', 'Neue Veröffentlichungen') + '.']],
    agenda: [
      ['Quand les tribunaux siègent et quelles affaires la rédaction a repérées.',
       'Cette page ne dit pas ce qui a été décidé. Pour cela, voyez ' + lien('publications', 'Publications récentes') + '.'],
      ['Wann die Gerichte tagen und welche Sachen die Redaktion erfasst hat.',
       'Was entschieden wurde, steht nicht hier, sondern unter ' + lien('publications', 'Neue Veröffentlichungen') + '.']],
    recherche: [
      ['Retrouvez un jugement, récent ou ancien, à partir d’un mot, d’un nom ou d’un numéro.',
       'Les jugements sont systématiquement anonymisés. Pour retrouver les noms (personnes ou sociétés), utilisez les outils proposés.'],
      ['Finden Sie ein neues oder altes Urteil über ein Wort, einen Namen oder ein Aktenzeichen.',
       'Die Urteile werden systematisch anonymisiert. Um Namen (Personen oder Gesellschaften) zu finden, nutzen Sie die angebotenen Werkzeuge.']],
    veille: [
      ['Enregistrez un mot-clé ou un nom et les jugements associés s’affichent ici.',
       'Le radar ne regarde pas les dates d’audience (voir ' + lien('agenda', 'Audiences') + '). Vos mots-clés restent dans ce navigateur.'],
      ['Speichern Sie ein Stichwort oder einen Namen, und die zugehörigen Urteile erscheinen hier.',
       'Der Radar prüft keine Verhandlungstermine (siehe ' + lien('agenda', 'Termine') + '). Ihre Stichwörter bleiben in diesem Browser.']]
  };

  var css = document.createElement('style');
  css.textContent =
    '.guide{margin:8px 0 16px;padding:14px 18px;max-width:900px;background:var(--card-bg,#fff);border:1px solid var(--card-border);border-left:4px solid #5E71A1;border-radius:var(--radius-sm,8px);line-height:1.5;}' +
    '.guide p{margin:0;font-size:14px;color:var(--text-muted);}' +
    '.guide p.guide-titre{font-size:17px;font-weight:700;color:var(--text);margin-bottom:4px;}' +
    '.guide-lien{background:none;border:0;padding:0;font:inherit;font-weight:700;color:#5E71A1;cursor:pointer;text-decoration:underline;}' +
    '.screen.has-guide>.eyebrow,.screen.has-guide>.intro{display:none;}' +
    '.guide [lang=de],html[lang=de] .guide [lang=fr]{display:none;}html[lang=de] .guide [lang=de]{display:block;}';
  document.head.appendChild(css);

  Object.keys(TEXTES).forEach(function(page){
    var ecran = document.querySelector('.screen[data-screen="' + page + '"]');
    var titre = ecran && ecran.querySelector('h1');
    if(!titre) return;
    var box = document.createElement('div');
    box.className = 'guide';
    box.innerHTML = ['fr', 'de'].map(function(langue, i){
      return '<div lang="' + langue + '"><p class="guide-titre">' + TEXTES[page][i][0] + '</p><p>' + TEXTES[page][i][1] + '</p></div>';
    }).join('');
    titre.insertAdjacentElement('afterend', box);
    ecran.classList.add('has-guide');
  });

  /* Un lien vers une autre page = un clic sur le bouton de la barre latérale. */
  document.addEventListener('click', function(e){
    var el = e.target.closest && e.target.closest('[data-goto]');
    var nav = el && document.querySelector('.navbtn[data-target="' + el.getAttribute('data-goto') + '"]');
    if(nav){ nav.click(); window.scrollTo(0, 0); }
  });
})();
