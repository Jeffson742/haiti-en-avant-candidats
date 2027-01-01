'use strict';
const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const nf = new Intl.NumberFormat('fr-FR');
const POSTE = { P: 'Présidence', S: 'Sénat', D: 'Députation' };
const CAND = { P: 'Candidat à la présidence', S: 'Candidat au Sénat', D: 'Candidat à la députation' };
const CANDF = { P: 'Candidate à la présidence', S: 'Candidate au Sénat', D: 'Candidate à la députation' };
const STAT = { A: 'Agréé', B: 'Non agréé', C: 'Pas trouvé' };
const SEXE = { M: 'Hommes', F: 'Femmes' };
const DEPS = ['OUEST', 'SUD-EST', 'NORD', 'NORD-EST', 'ARTIBONITE', 'CENTRE', 'SUD', "GRAND'ANSE", 'NORD-OUEST', 'NIPPES'];
const PDF = { D: 'https://cephaiti.ht/wp-content/uploads/2026/12/Depute-2027-Preliminaire.pdf', X: 'https://cephaiti.ht/wp-content/uploads/2026/12/NOTE-130-LISTE-PRELIMINAIRE.pdf', 133: 'https://cephaiti.ht/wp-content/uploads/2026/12/LISTE-19-CIRCONSCRIPTIONS-298-DEC-1.pdf', AR: 'https://cephaiti.ht/wp-content/uploads/2026/12/LISTE-PARTIELLE-ANSE-ROUGE.pdf', 134: 'https://cephaiti.ht/wp-content/uploads/2026/12/NOTE-134-LISTE-COMPLEMENTAIRE.pdf' };
const LISTE = { D: 'la liste préliminaire du CEP du 27 décembre 2026', X: 'la liste préliminaire du CEP du 27 décembre 2026', 133: 'la liste des 19 circonscriptions ajoutées par le CEP le 29 décembre 2026', AR: 'la liste d\'Anse-Rouge ajoutée par le CEP le 30 décembre 2026', 134: 'la liste complémentaire du CEP du 31 décembre 2026' };
const title = s => s.toLowerCase().replace(/(^|[\s\-\/('’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/-(Au|De|Du|Des|La|Le|À|L)(?=[-'])/g, x => x.toLowerCase()).replace(/ (De|Du|Des)(?= )/g, x => x.toLowerCase());
const stat = c => STAT[c.st] + (c.sexe === 'F' ? 'e' : '');
const EA = 'En Avant pour Haïti';
const inconnus = () => ALL.some(c => c.st === 'C');
const enAvant = () => state.parti.size === 1 && state.parti.has(EA);
const SENS = {
  A: ['Agréé : le nom est sur la liste', 'Les listes préliminaires du CEP, publiées du 27 au 31 décembre 2026, peuvent encore changer après les contestations.', ['oui', 'oui', 'oui']],
  B: ['Non agréé : la liste est publiée, le nom n\'y est pas', 'Le CEP n\'a donné aucun motif individuel. La liste définitive est attendue le 18 janvier 2027.', ['oui', 'oui', 'non']],
  C: ['Pas trouvé : la liste n\'est pas publiée', 'Le PDF des députés ne contient pas la page de ces circonscriptions. On ne sait donc pas si ces candidats sont agréés.', ['oui', 'non', 'inc']],
};

const FACETS = [
  { k: 'poste', t: 'Poste', get: c => [c.poste], label: v => POSTE[v], order: ['P', 'S', 'D'], open: true },
  { k: 'dep', t: 'Département', get: c => c.dep ? [c.dep] : [], label: title, order: DEPS, open: true },
  { k: 'com', t: 'Commune', get: c => c.com, label: title, search: 'Chercher une commune', open: true },
  { k: 'parti', t: 'Parti ou regroupement', get: c => [c.parti], label: v => (SIG[v] ? SIG[v] + ', ' : '') + v, search: 'Chercher un parti ou un sigle', byCount: true },
  { k: 'sexe', t: 'Sexe', get: c => [c.sexe], label: v => SEXE[v], order: ['F', 'M'] },
];
const SIG = {}, FICHE = location.search;
let ALL = [], CAUSES = {}, shown = 60, view = [];
const state = { q: '', st: '', tri: 'lieu', poste: new Set(), dep: new Set(), com: new Set(), parti: new Set(), sexe: new Set() };

/* Recherche : chaque mot doit commencer un mot de la fiche. Une faute est tolérée dans le nom si rien ne correspond. */
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, e = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++e > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return e + (a.length - i) + (b.length - j) <= 1;
}
function textMatch(list, q) {
  const words = norm(q).split(' ').filter(Boolean);
  if (!words.length) return { list, fuzzy: false };
  const exact = list.filter(c => words.every(w => c._t.includes(' ' + w)));
  if (exact.length) return { list: exact, fuzzy: false };
  const approx = list.filter(c => words.every(w => c._t.includes(' ' + w) || (w.length > 3 && c._n.some(n => near(w, n)))));
  return { list: approx, fuzzy: approx.length > 0 };
}
const pass = (c, skip) => (skip === 'st' || !state.st || c.st === state.st) &&
  FACETS.every(f => f.k === skip || !state[f.k].size || f.get(c).some(v => state[f.k].has(v)));

function sortList(l) {
  const n = (a, b) => a._s.localeCompare(b._s, 'fr');
  const place = c => (c.poste === 'P' ? 0 : c.poste === 'S' ? 1 : 2) * 1e4 + DEPS.indexOf(c.dep) * 100;
  const by = {
    nom: n, parti: (a, b) => a.parti.localeCompare(b.parti, 'fr') || n(a, b), statut: (a, b) => a.st.localeCompare(b.st) || n(a, b),
    lieu: (a, b) => place(a) - place(b) || a.circ.localeCompare(b.circ, 'fr', { numeric: true }) || a.st.localeCompare(b.st) || n(a, b),
  };
  return [...l].sort(by[state.tri]);
}

/* Suggestions : communes, partis et candidats pendant la frappe. */
let SUG = [], sel = -1;
function suggest() {
  const q = norm($('#q').value), box = $('#sugg'); sel = -1; SUG = [];
  if (q.length > 1) {
    const hit = s => (' ' + norm(s)).includes(' ' + q), pick = (type, l, n) => SUG.push(...l.slice(0, n).map(x => ({ type, ...x })));
    const first = l => l.sort((a, b) => norm(b.t).startsWith(q) - norm(a.t).startsWith(q) || a.t.localeCompare(b.t, 'fr'));
    pick('Commune', first([...new Set(ALL.flatMap(c => c.com))].filter(hit).map(v => ({ t: title(v), go: () => state.com.add(v) }))), 3);
    pick('Parti', first([...new Set(ALL.map(c => c.parti))].filter(v => hit(v + ' ' + (SIG[v] || ''))).map(v => ({ t: SIG[v] ? `${SIG[v]}, ${v}` : v, go: () => state.parti.add(v) }))), 3);
    const w = q.split(' '); pick('Candidat', ALL.filter(c => w.every(x => c._n.some(n => n.startsWith(x)))).map(c => ({ t: nameOf(c), s: placeOf(c), c })), 5);
  }
  box.replaceChildren(...SUG.map((x, i) => { const o = el('div', { id: 'sg' + i, role: 'option', onmousedown: ev => { ev.preventDefault(); choose(i); } }, el('span', {}, ...hl(x.t), ...(x.s ? [el('small', { textContent: x.s })] : [])), el('em', { textContent: x.type })); return o; }));
  box.hidden = !SUG.length; $('#q').setAttribute('aria-expanded', !!SUG.length); $('#q').removeAttribute('aria-activedescendant');
}
function closeSugg() { $('#sugg').hidden = true; sel = -1; $('#q').setAttribute('aria-expanded', false); $('#q').removeAttribute('aria-activedescendant'); }
function choose(i) {
  const x = SUG[i]; closeSugg();
  if (x.c) return openFiche(x.c);
  state.q = ''; $('#q').value = ''; x.go(); render(); $('#resultats').scrollIntoView();
}
function move(d) {
  if ($('#sugg').hidden) return; sel = (sel + d + SUG.length + (sel < 0 && d < 0 ? 1 : 0)) % SUG.length;
  [...$('#sugg').children].forEach((o, i) => o.setAttribute('aria-selected', i === sel)); $('#q').setAttribute('aria-activedescendant', 'sg' + sel);
}
/* Le filtre s'applique tout de suite ; seule l'apparition des résultats est animée. */
function fluid(fn) {
  fn();
  if (!matchMedia('(prefers-reduced-motion:reduce)').matches) for (const q of ['#list', '#sens']) $(q).animate([{ opacity: .35, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function render(keep) {
  document.body.dataset.st = state.st;
  if (!keep) shown = 60;
  const { list: base, fuzzy } = textMatch(ALL, state.q);
  view = sortList(base.filter(c => pass(c)));
  $('#count').textContent = view.length ? `${nf.format(view.length)} candidat${view.length > 1 ? 's' : ''}` : 'Aucun candidat';
  renderVue(); renderSens(); renderDeps(); renderTabs(base); renderFacets(base); renderChips(); renderNotice(fuzzy); renderList(); saveUrl();
}
function preuve(r, c) {
  const l = !c ? '' : ' : ' + (c.poste === 'D' ? title(c.circ) : c.poste === 'S' ? 'Sénat, ' + title(c.dep) : 'présidence');
  const t = [['Inscrit au CEP'], ['Liste publiée' + l, 'Liste non publiée' + l], ['Nom sur la liste', 'Nom absent de la liste', 'Présence du nom inconnue']];
  return el('ul', { className: 'preuve' }, ...r.map((x, i) => el('li', {}, el('i', { className: x, textContent: { oui: '✓', non: '✕', inc: '?' }[x], ariaHidden: 'true' }), el('span', { textContent: t[i][{ oui: 0, non: 1, inc: 2 }[x]] }))));
}
function renderSens() {
  const s = SENS[state.st];
  $('#sens').replaceChildren(...(s ? [el('div', { className: 'sens' }, el('div', {}, el('h2', { textContent: s[0] }), el('p', { textContent: s[1] })), preuve(s[2]))] : []));
}
/* Vue « En Avant » : la même recherche, limitée au parti, avec un point par candidat. */
let POINTS = [];
function vue(v) {
  if (v === 'nous' && !enAvant()) { state.parti.clear(); state.parti.add(EA); }
  if (v === 'tous') state.parti.delete(EA);
  fluid(() => render());
}
function renderVue() {
  const n = enAvant(), k = s => POINTS.filter(c => c.st === s).length;
  document.querySelectorAll('.vues button').forEach(b => b.setAttribute('aria-pressed', b.dataset.vue === (n ? 'nous' : 'tous')));
  $('#recherche').classList.toggle('duo', n); $('#nuage').hidden = !n;
  $('#titre').textContent = n ? `${k('A')} agréés sur ${POINTS.length} inscrits` : 'Qui est candidat en 2027\u00a0?';
  $('#lede').textContent = n ? `Les ${k('B')} autres ne figurent pas sur les listes publiées par le CEP du 27 au 31 décembre 2026.` : `Présidence, Sénat et députation : cherchez parmi les ${nf.format(ALL.length)} inscrits et voyez qui figure sur les listes préliminaires du CEP, à jour au 31 décembre 2026.`;
  if (n) { const s = new Set(view); [...$('#points').children].forEach((b, i) => b.classList.toggle('off', !s.has(POINTS[i]))); }
}
function buildPoints() {
  const o = 'ABC', p = 'PSD', def = $('#bulle').textContent;
  POINTS = ALL.filter(c => c.parti === EA).sort((a, b) => o.indexOf(a.st) - o.indexOf(b.st) || p.indexOf(a.poste) - p.indexOf(b.poste) || DEPS.indexOf(a.dep) - DEPS.indexOf(b.dep));
  $('#points').append(...POINTS.map((c, i) => { const b = el('button', { type: 'button', className: c.st, tabIndex: -1, onclick: () => openFiche(c), onmouseenter: () => $('#bulle').textContent = `${nameOf(c)}, ${placeOf(c)} : ${stat(c).toLowerCase()}`, onmouseleave: () => $('#bulle').textContent = def }); b.style.setProperty('--i', i); return b; }));
}
function renderTabs(base) {
  const b = base.filter(c => pass(c, 'st'));
  $('#tabs').replaceChildren(...[['', 'Tous'], ['A', 'Agréés'], ['B', 'Non agréés'], ['C', 'Pas trouvés']].filter(([v]) => v !== 'C' || inconnus()).map(([v, t]) => {
    const x = el('button', { type: 'button', onclick: () => fluid(() => { state.st = v; render(); $(`#tabs [data-k="st${v}"]`).focus({ preventScroll: true }); }) }, t, el('b', { textContent: nf.format(v ? b.filter(c => c.st === v).length : b.length) }));
    x.dataset.k = 'st' + v; x.setAttribute('aria-pressed', state.st === v); return x;
  }));
}
const facetUI = {};
function buildFacets() {
  for (const f of FACETS) {
    const box = el('div', { className: 'opts' }), d = el('details', { className: 'facet', open: !!f.open }, el('summary', { textContent: f.t }));
    const ui = facetUI[f.k] = { box, q: '' };
    if (f.search) d.append(el('input', { type: 'search', placeholder: f.search, ariaLabel: f.search, oninput: e => { ui.q = norm(e.target.value); renderFacets(textMatch(ALL, state.q).list); } }));
    d.append(box); $('#facets').append(d);
  }
}
function renderFacets(base) {
  const active = document.activeElement?.dataset?.opt;
  for (const f of FACETS) {
    const n = new Map(), ui = facetUI[f.k], top = ui.box.scrollTop;
    for (const c of base) if (pass(c, f.k)) for (const v of f.get(c)) n.set(v, (n.get(v) || 0) + 1);
    for (const v of state[f.k]) if (!n.has(v)) n.set(v, 0);
    let vals = f.order ? f.order.filter(v => n.has(v)) : [...n.keys()].sort((a, b) => f.byCount ? n.get(b) - n.get(a) || a.localeCompare(b, 'fr') : a.localeCompare(b, 'fr', { numeric: true }));
    if (ui.q) vals = vals.filter(v => (' ' + norm(f.label(v))).includes(' ' + ui.q));
    ui.box.replaceChildren(...vals.map(v => {
      const i = el('input', { type: 'checkbox', checked: state[f.k].has(v), onchange: () => { state[f.k].has(v) ? state[f.k].delete(v) : state[f.k].add(v); render(); } });
      i.dataset.opt = f.k + '|' + v;
      return el('label', { className: n.get(v) ? '' : 'zero' }, i, el('span', { textContent: f.label(v) }), el('span', { textContent: nf.format(n.get(v)) }));
    }));
    if (!vals.length) ui.box.append(el('p', { className: 'none', textContent: 'Aucun choix pour ces filtres.' }));
    ui.box.scrollTop = top;
  }
  if (active) [...document.querySelectorAll('[data-opt]')].find(x => x.dataset.opt === active)?.focus({ preventScroll: true });
}
function renderChips() {
  const c = [];
  if (state.q.trim()) c.push(['« ' + state.q.trim() + ' »', () => { state.q = ''; $('#q').value = ''; }]);
  for (const f of FACETS) for (const v of state[f.k]) c.push([f.label(v), () => state[f.k].delete(v)]);
  $('#chips').replaceChildren(...c.map(([t, fn]) => el('button', { type: 'button', textContent: t, ariaLabel: 'Retirer le filtre ' + t, onclick: () => { fn(); render(); } })));
  $('#nf').textContent = c.length ? ` (${c.length})` : '';
  $('#reset').hidden = !c.length && !state.st;
}
function renderNotice(fuzzy) {
  const m = [];
  if (fuzzy && view.length) m.push('Aucun nom exact. Voici les orthographes proches.');
  const blind = [...new Set(view.filter(c => c.st === 'C').map(c => c.circ))];
  if (state.com.size && blind.length) m.push(`Le CEP n'a pas publié la liste des agréés pour ${blind.map(title).join(', ')}. On ne sait pas encore qui y est agréé.`);
  if (state.com.size && !state.poste.size) m.push('Les sénateurs sont élus par département : ils n\'apparaissent pas dans une recherche par commune.');
  $('#notice').replaceChildren(...m.map(t => el('p', { className: 'notice', textContent: t })));
}
function hl(text) {
  const words = norm(state.q).split(' ').filter(w => w.length > 1), out = [];
  for (const part of text.split(/([\s\-\/]+)/)) {
    const w = words.find(w => norm(part).startsWith(w));
    if (w && part.length >= w.length) out.push(el('mark', { textContent: part.slice(0, w.length) }), part.slice(w.length)); else out.push(part);
  }
  return out;
}
const placeOf = c => c.poste === 'P' ? 'Tout le pays' : c.poste === 'S' ? title(c.dep) : `${title(c.circ)}, ${title(c.dep)}`;
const nameOf = c => `${title(c.prenom)} ${c.nom}`;
function renderList() {
  const items = []; let g = null;
  for (const c of view.slice(0, shown)) {
    if (state.tri === 'lieu') { const t = `${POSTE[c.poste]} : ${placeOf(c)}`; if (t !== g) { g = t; items.push(el('li', { className: 'group', textContent: t })); } }
    const b = el('button', { type: 'button', className: 'row', onclick: () => openFiche(c) },
      el('span', {}, el('span', { className: 'nm' }, ...hl(nameOf(c))), el('span', { className: 'sub' }, ...hl(`${POSTE[c.poste]}, ${placeOf(c)}`))),
      el('span', { className: 'sub' }, ...hl(c.sigle ? `${c.sigle}, ${c.parti}` : c.parti)),
      el('span', { className: 'badge ' + c.st, textContent: stat(c) }));
    items.push(el('li', {}, b));
  }
  const old = $('#empty'); old?.remove();
  $('#list').replaceChildren(...items);
  if (!view.length) $('#list').after(el('div', { className: 'empty', id: 'empty' }, el('h2', { textContent: 'Aucun résultat' }), el('p', { textContent: 'Vérifiez l\'orthographe ou retirez un filtre.' }), el('button', { type: 'button', className: 'primary', textContent: 'Tout effacer', onclick: reset })));
  $('#more').hidden = view.length <= shown;
  $('#more').textContent = `Afficher plus (${nf.format(view.length - shown)} restants)`;
}
let fid = '';
function openFiche(c) {
  fid = c.id; saveUrl();
  const cause = CAUSES[c.id], f = c.sexe === 'F', kids = [], pos = view.indexOf(c);
  const va = (t, d) => el('button', { type: 'button', textContent: t, onclick: () => openFiche(view[(pos + d + view.length) % view.length]) });
  if (c.st === 'A') kids.push(el('h3', { textContent: stat(c) }), el('p', { textContent: `Sur ${LISTE[c.src]}, page ${c.page}.${c.lieuCep ? ` Cette liste indique ${c.lieuCep}, le registre des inscrits indique ${title(c.circ)}.` : ''}` }));
  else if (c.st === 'B') {
    kids.push(el('h3', { textContent: 'Cause : ' + (cause?.motif || 'non publiée par le CEP') }));
    if (cause?.source) kids.push(el('p', {}, el('a', { href: /^https:\/\//.test(cause.source) ? cause.source : '#', textContent: 'Voir la source officielle' })));
    kids.push(el('p', { textContent: `${f ? 'Cette candidate est inscrite' : 'Ce candidat est inscrit'}, mais son nom ne figure pas sur les listes d'agréés publiées du 27 au 31 décembre 2026. La liste définitive est attendue le 18 janvier 2027.` }));
  } else kids.push(el('h3', { textContent: 'Pas trouvé : statut inconnu' }), el('p', { textContent: `Le CEP n'a pas publié la liste des agréés pour ${title(c.circ)}. ${f ? 'Cette candidate est inscrite' : 'Ce candidat est inscrit'}, sans autre information.` }));
  const fact = (t, v) => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: v }));
  const go = (t, fn) => el('button', { type: 'button', className: 'link', textContent: t, onclick: () => { $('#fiche').close(); clear(); fn(); render(); $('#resultats').scrollIntoView(); } });
  const act = el('div', { className: 'f-act' });
  if (c.page) act.append(el('a', { href: PDF[c.src] + '#page=' + c.page, target: '_blank', rel: 'noopener', textContent: `Vérifier dans le PDF du CEP, page ${c.page}` }));
  if (c.poste === 'D') act.append(go(`Tous les inscrits de ${title(c.circ)}`, () => { state.poste.add('D'); state.dep.add(c.dep); comOf(c).forEach(v => state.com.add(v)); }));
  act.append(go(`Tous les candidats : ${c.sigle || c.parti}`, () => state.parti.add(c.parti)));
  $('#fiche-body').replaceChildren(
    el('div', { className: 'f-top' }, el('span', { className: 'badge ' + c.st, textContent: stat(c) }), el('button', { type: 'button', ariaLabel: 'Fermer', textContent: '×', onclick: () => $('#fiche').close() })),
    el('h2', { id: 'f-nom', textContent: nameOf(c) }), el('p', { className: 'f-poste', textContent: (f ? CANDF : CAND)[c.poste] }),
    preuve(SENS[c.st][2], c), el('div', { className: 'cause ' + c.st }, ...kids),
    el('dl', { className: 'facts' }, fact('Parti', c.parti), ...(c.sigle ? [fact('Sigle', c.sigle)] : []), fact('Département', c.dep ? title(c.dep) : 'Tout le pays'), ...(c.circ ? [fact('Circonscription', title(c.circ))] : []), fact('Sexe', f ? 'Femme' : 'Homme')), act, ...(view.length > 1 && pos >= 0 ? [el('div', { className: 'nav-f' }, va('Précédent', -1), va('Suivant', 1))] : []));
  $('#fiche-body').parentElement.scrollTop = 0; if (!$('#fiche').open) $('#fiche').showModal();
}
function renderDeps() {
  const n = enAvant(), src = n ? POINTS : ALL;
  $('#deps-txt').textContent = `${n ? 'En Avant pour Haïti, ' : ''}Sénat et députation. Choisissez un département pour filtrer la recherche.`;
  $('#deps').replaceChildren(...DEPS.map(d => {
    const l = src.filter(c => c.dep === d), n = s => l.filter(c => c.st === s).length;
    const bar = el('span', { className: 'bar' }, ...['A', 'B', 'C'].filter(n).map(s => { const i = el('i', { className: s, title: `${STAT[s]} : ${n(s)}` }); i.style.flex = n(s); return i; }));
    bar.setAttribute('aria-hidden', 'true');
    return el('button', { type: 'button', className: 'dep', onclick: () => { const g = enAvant(); clear(); if (g) state.parti.add(EA); state.dep.add(d); render(); $('#resultats').scrollIntoView(); } },
      el('b', { textContent: title(d) }), bar, el('small', { textContent: `${n('A')} agréé${n('A') > 1 ? 's' : ''} sur ${l.length} inscrits` }));
  }));
}
/* Communes propres à la circonscription (une commune partagée ramènerait aussi la voisine). */
function comOf(c) { const own = c.com.filter(v => ALL.every(x => !x.com.includes(v) || x.circ === c.circ)); return own.length ? own : c.com; }
function clear() { state.q = ''; $('#q').value = ''; state.st = ''; for (const f of FACETS) state[f.k].clear(); for (const k in facetUI) facetUI[k].q = ''; document.querySelectorAll('.facet input[type=search]').forEach(i => i.value = ''); }
function reset() { clear(); render(); }
function saveUrl() {
  const p = new URLSearchParams();
  if (state.q.trim()) p.set('q', state.q.trim()); if (state.st) p.set('statut', state.st); if (state.tri !== 'lieu') p.set('tri', state.tri);
  for (const f of FACETS) for (const v of state[f.k]) p.append(f.k, v);
  if (fid) p.set('fiche', fid);
  history.replaceState(null, '', (p.size ? '?' + p : location.pathname) + location.hash);
}
function loadUrl() {
  const p = new URLSearchParams(location.search);
  state.q = p.get('q') || ''; if (STAT[p.get('statut')] && (p.get('statut') !== 'C' || inconnus())) state.st = p.get('statut');
  if (['nom', 'parti', 'statut'].includes(p.get('tri'))) state.tri = p.get('tri');
  for (const f of FACETS) { const ok = new Set(ALL.flatMap(f.get)); p.getAll(f.k).filter(v => ok.has(v)).forEach(v => state[f.k].add(v)); }
  $('#q').value = state.q; $('#tri').value = state.tri;
}
function toast(t) { const x = $('#toast'); x.textContent = t; x.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => x.classList.remove('on'), 2400); }
function csv() {
  const q = s => '"' + String(s).replace(/"/g, '""') + '"';
  const cause = c => c.st === 'B' ? CAUSES[c.id]?.motif || 'Non publiée par le CEP' : '';
  const rows = [['Nom', 'Prénom', 'Sexe', 'Poste', 'Département', 'Circonscription', 'Parti', 'Sigle', 'Statut', 'Cause'], ...view.map(c => [c.nom, c.prenom, c.sexe, POSTE[c.poste], c.dep, c.circ, c.parti, c.sigle, STAT[c.st], cause(c)])];
  const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(';')).join('\r\n')], { type: 'text/csv' })), download: 'candidats-haiti-2027.csv' });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); toast(`${nf.format(view.length)} lignes exportées`);
}
function filters(open) { $('#filtres').classList.toggle('open', open); document.body.style.overflow = open ? 'hidden' : ''; (open ? $('.close-filters') : $('.open-filters')).focus(); }

async function start() {
  try {
    const get = f => fetch(f, { cache: 'no-cache' }).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
    const [d, k] = await Promise.all([get('data/candidats.json'), get('data/causes.json').catch(() => ({}))]);
    ALL = d.candidats; CAUSES = k;
  } catch { $('#count').textContent = 'Les données n\'ont pas pu être chargées. Rechargez la page.'; return; }
  for (const c of ALL) {
    if (c.sigle) SIG[c.parti] = c.sigle;
    c._s = c.nom + ' ' + c.prenom; c._n = norm(c._s).split(' ');
    c._t = ' ' + norm([c.prenom, c.nom, c.dep, c.circ, c.com.join(' '), c.parti, c.sigle, c.sigle.replace(/\./g, '')].join(' '));
  }
  buildFacets(); buildPoints(); loadUrl(); render();
  try { demarrerGraphes(); } catch (e) { console.error(e); $('#valeurs').textContent = 'Les graphes n\'ont pas pu être chargés. Rechargez la page.'; }
  const f0 = ALL.find(c => c.id === new URLSearchParams(FICHE).get('fiche')); if (f0) openFiche(f0);
  $('#fiche').addEventListener('close', () => { fid = ''; saveUrl(); });
  $('#chercher').onclick = () => { $('#recherche').scrollIntoView(); $('#q').focus({ preventScroll: true }); $('#q').select(); };
  $('#q').addEventListener('input', suggest); $('#q').addEventListener('focus', suggest); $('#q').addEventListener('blur', closeSugg);
  let t; $('#q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; render(); }, 90); });
  $('#q').addEventListener('keydown', e => { 
    if (e.key === 'ArrowDown') { e.preventDefault(); move(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Escape' && !$('#sugg').hidden) { e.preventDefault(); closeSugg(); }
    else if (e.key === 'Enter') { if (sel >= 0) choose(sel); else { closeSugg(); $('#resultats').scrollIntoView(); } } });
  $('#tri').onchange = e => { state.tri = e.target.value; render(); };
  $('#more').onclick = () => { shown += 60; render(true); };
  document.querySelectorAll('[data-vue]').forEach(b => b.addEventListener('click', () => vue(b.dataset.vue))); $('#imp').onclick = imprimerListe;
  $('#reset').onclick = reset; $('#csv').onclick = csv;
  $('#share').onclick = () => navigator.clipboard.writeText(location.href).then(() => toast('Lien copié'), () => toast('Copiez l\'adresse affichée dans le navigateur'));
  $('.open-filters').onclick = () => filters(true); $('.close-filters').onclick = $('.apply').onclick = () => filters(false);
  $('#fiche').addEventListener('click', e => { if (e.target === $('#fiche')) $('#fiche').close(); });
  document.addEventListener('keydown', e => {
    const nv = $('#fiche').open && $('.nav-f')?.children; if (nv && e.key === 'ArrowLeft') nv[0].click(); if (nv && e.key === 'ArrowRight') nv[1].click();
    if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); }
    if (e.key === 'Escape' && $('#filtres').classList.contains('open')) filters(false);
  });
}
start();
