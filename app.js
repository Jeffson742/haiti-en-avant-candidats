'use strict';
const $ = s => document.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const nf = new Intl.NumberFormat('fr-FR');
const POSTE = { P: 'Présidence', S: 'Sénat', D: 'Députation' };
const CAND = { P: 'Candidat à la présidence', S: 'Candidat au Sénat', D: 'Candidat à la députation' };
const CANDF = { P: 'Candidate à la présidence', S: 'Candidate au Sénat', D: 'Candidate à la députation' };
const STAT = { A: 'Agréé', B: 'Absent de la liste', C: 'Liste non publiée' };
const SEXE = { M: 'Hommes', F: 'Femmes' };
const DEPS = ['OUEST', 'SUD-EST', 'NORD', 'NORD-EST', 'ARTIBONITE', 'CENTRE', 'SUD', "GRAND'ANSE", 'NORD-OUEST', 'NIPPES'];
const PDF = { D: 'https://cephaiti.ht/wp-content/uploads/2026/12/Depute-2027-Preliminaire.pdf', X: 'https://cephaiti.ht/wp-content/uploads/2026/12/NOTE-130-LISTE-PRELIMINAIRE.pdf' };
const title = s => s.toLowerCase().replace(/(^|[\s\-\/('’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/-(Au|De|Du|Des|La|Le|À|L)(?=[-'])/g, x => x.toLowerCase()).replace(/ (De|Du|Des)(?= )/g, x => x.toLowerCase());
const stat = c => c.st === 'A' && c.sexe === 'F' ? 'Agréée' : c.st === 'B' && c.sexe === 'F' ? 'Absente de la liste' : STAT[c.st];

const FACETS = [
  { k: 'poste', t: 'Poste', get: c => [c.poste], label: v => POSTE[v], order: ['P', 'S', 'D'], open: true },
  { k: 'dep', t: 'Département', get: c => c.dep ? [c.dep] : [], label: title, order: DEPS, open: true },
  { k: 'com', t: 'Commune', get: c => c.com, label: title, search: 'Chercher une commune', open: true },
  { k: 'parti', t: 'Parti ou regroupement', get: c => [c.parti], label: v => (SIG[v] ? SIG[v] + ', ' : '') + v, search: 'Chercher un parti ou un sigle', byCount: true },
  { k: 'sexe', t: 'Sexe', get: c => [c.sexe], label: v => SEXE[v], order: ['F', 'M'] },
];
const SIG = {};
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

function render(keep) {
  if (!keep) shown = 60;
  const { list: base, fuzzy } = textMatch(ALL, state.q);
  view = sortList(base.filter(c => pass(c)));
  $('#count').textContent = view.length ? `${nf.format(view.length)} candidat${view.length > 1 ? 's' : ''}` : 'Aucun candidat';
  renderTabs(base); renderFacets(base); renderChips(); renderNotice(fuzzy); renderList(); saveUrl();
}
function renderTabs(base) {
  const b = base.filter(c => pass(c, 'st'));
  $('#tabs').replaceChildren(...[['', 'Tous'], ['A', 'Agréés'], ['B', 'Absents de la liste'], ['C', 'Liste non publiée']].map(([v, t]) => {
    const x = el('button', { type: 'button', onclick: () => { state.st = v; render(); } }, t, el('b', { textContent: nf.format(v ? b.filter(c => c.st === v).length : b.length) }));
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
function openFiche(c) {
  const cause = CAUSES[c.id], f = c.sexe === 'F', kids = [];
  if (c.st === 'A') kids.push(el('h3', { textContent: stat(c) }), el('p', { textContent: `Sur la liste préliminaire du CEP du 27 décembre 2026, page ${c.page}.` }));
  else if (c.st === 'B') {
    kids.push(el('h3', { textContent: 'Cause : ' + (cause?.motif || 'non publiée par le CEP') }));
    if (cause?.source) kids.push(el('p', {}, el('a', { href: /^https:\/\//.test(cause.source) ? cause.source : '#', textContent: 'Voir la source officielle' })));
    kids.push(el('p', { textContent: `${f ? 'Cette candidate est inscrite' : 'Ce candidat est inscrit'}, mais son nom ne figure pas sur la liste préliminaire des agréés. La liste définitive est attendue le 18 janvier 2027.` }));
  } else kids.push(el('h3', { textContent: 'Statut inconnu' }), el('p', { textContent: `Le CEP n'a pas publié la liste des agréés pour ${title(c.circ)}. ${f ? 'Cette candidate est inscrite' : 'Ce candidat est inscrit'}, sans autre information.` }));
  const fact = (t, v) => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: v }));
  const go = (t, fn) => el('button', { type: 'button', className: 'link', textContent: t, onclick: () => { $('#fiche').close(); clear(); fn(); render(); $('#resultats').scrollIntoView(); } });
  const act = el('div', { className: 'f-act' });
  if (c.page) act.append(el('a', { href: (c.poste === 'D' ? PDF.D : PDF.X) + '#page=' + c.page, target: '_blank', rel: 'noopener', textContent: `Vérifier dans le PDF du CEP, page ${c.page}` }));
  if (c.poste === 'D') act.append(go(`Tous les inscrits de ${title(c.circ)}`, () => { state.poste.add('D'); state.dep.add(c.dep); comOf(c).forEach(v => state.com.add(v)); }));
  act.append(go(`Tous les candidats : ${c.sigle || c.parti}`, () => state.parti.add(c.parti)));
  $('#fiche-body').replaceChildren(
    el('div', { className: 'f-top' }, el('span', { className: 'badge ' + c.st, textContent: stat(c) }), el('button', { type: 'button', ariaLabel: 'Fermer', textContent: '×', onclick: () => $('#fiche').close() })),
    el('h2', { id: 'f-nom', textContent: nameOf(c) }), el('p', { className: 'f-poste', textContent: (f ? CANDF : CAND)[c.poste] }),
    el('div', { className: 'cause ' + c.st }, ...kids),
    el('dl', { className: 'facts' }, fact('Parti', c.parti), ...(c.sigle ? [fact('Sigle', c.sigle)] : []), fact('Département', c.dep ? title(c.dep) : 'Tout le pays'), ...(c.circ ? [fact('Circonscription', title(c.circ))] : []), fact('Sexe', f ? 'Femme' : 'Homme')), act);
  $('#fiche').showModal();
}
function renderDeps() {
  $('#deps').replaceChildren(...DEPS.map(d => {
    const l = ALL.filter(c => c.dep === d), n = s => l.filter(c => c.st === s).length;
    const bar = el('span', { className: 'bar' }, ...['A', 'B', 'C'].filter(n).map(s => { const i = el('i', { className: s, title: `${STAT[s]} : ${n(s)}` }); i.style.flex = n(s); return i; }));
    bar.setAttribute('aria-hidden', 'true');
    return el('button', { type: 'button', className: 'dep', onclick: () => { clear(); state.dep.add(d); render(); $('#resultats').scrollIntoView(); } },
      el('b', { textContent: title(d) }), bar, el('small', { textContent: `${n('A')} agréés sur ${l.length} inscrits` }));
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
  history.replaceState(null, '', (p.size ? '?' + p : location.pathname) + location.hash);
}
function loadUrl() {
  const p = new URLSearchParams(location.search);
  state.q = p.get('q') || ''; if (STAT[p.get('statut')]) state.st = p.get('statut');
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
    const get = f => fetch(f).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
    const [d, k] = await Promise.all([get('data/candidats.json'), get('data/causes.json').catch(() => ({}))]);
    ALL = d.candidats; CAUSES = k;
  } catch { $('#count').textContent = 'Les données n\'ont pas pu être chargées. Rechargez la page.'; return; }
  for (const c of ALL) {
    if (c.sigle) SIG[c.parti] = c.sigle;
    c._s = c.nom + ' ' + c.prenom; c._n = norm(c._s).split(' ');
    c._t = ' ' + norm([c.prenom, c.nom, c.dep, c.circ, c.com.join(' '), c.parti, c.sigle, c.sigle.replace(/\./g, '')].join(' '));
  }
  $('#n-total').textContent = 'les ' + nf.format(ALL.length);
  buildFacets(); loadUrl(); renderDeps(); render();
  let t; $('#q').addEventListener('input', e => { clearTimeout(t); t = setTimeout(() => { state.q = e.target.value; render(); }, 90); });
  $('#q').addEventListener('keydown', e => { if (e.key === 'Enter') $('#resultats').scrollIntoView(); });
  $('#tri').onchange = e => { state.tri = e.target.value; render(); };
  $('#more').onclick = () => { shown += 60; render(true); };
  $('#reset').onclick = reset; $('#csv').onclick = csv;
  $('#share').onclick = () => navigator.clipboard.writeText(location.href).then(() => toast('Lien copié'), () => toast('Copiez l\'adresse affichée dans le navigateur'));
  $('.open-filters').onclick = () => filters(true); $('.close-filters').onclick = $('.apply').onclick = () => filters(false);
  $('#fiche').addEventListener('click', e => { if (e.target === $('#fiche')) $('#fiche').close(); });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); }
    if (e.key === 'Escape' && $('#filtres').classList.contains('open')) filters(false);
  });
}
start();
