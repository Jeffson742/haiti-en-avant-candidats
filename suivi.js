'use strict';
const $ = s => document.querySelector(s);
const el = (t, p = {}, ...k) => { const n = Object.assign(document.createElement(t), p); n.append(...k); return n; };
const norm = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const title = s => s.toLowerCase().replace(/(^|[\s\-\/('’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/-(Au|De|Du|Des|La|Le|À|L)(?=[-'])/g, x => x.toLowerCase());
const DEPS = ['OUEST', 'SUD-EST', 'NORD', 'NORD-EST', 'ARTIBONITE', 'CENTRE', 'SUD', "GRAND'ANSE", 'NORD-OUEST', 'NIPPES'];
const POSTE = { P: 'Présidence', S: 'Sénat', D: 'Députation' };
const MOT = { A: ['Agréé', 'Agréée'], B: ['Non agréé', 'Non agréée'], C: ['Pas trouvé', 'Pas trouvée'] };
const COUL = { '': '#ff6a2a', A: '#22936a', B: '#cf4458', C: '#8b9bb8' };
const TABS = [['B', 'Non agréés'], ['C', 'Pas trouvés, liste non publiée'], ['A', 'Agréés'], ['', 'Tous les inscrits']];
const SENS = {
  B: ['Non agréé : la liste existe, le nom n\'y est pas', 'Le CEP a publié la liste pour ce poste et ce lieu, et le candidat inscrit n\'y figure pas. Le CEP n\'a donné aucun motif individuel. La liste définitive est attendue le 18 janvier 2027.', ['oui', 'oui', 'non']],
  C: ['Pas trouvé : la liste n\'est pas publiée', 'Le PDF des députés publié par le CEP ne contient pas la page de ces circonscriptions. On ne peut donc pas dire si ces candidats sont agréés ou non.', ['oui', 'non', 'inc']],
  A: ['Agréé : le nom est sur la liste', 'Le candidat figure sur la liste préliminaire publiée par le CEP le 27 décembre 2026. Elle peut encore changer après les contestations.', ['oui', 'oui', 'oui']],
  '': ['Trois situations différentes', 'Non agréé : la liste est publiée, sans le nom. Pas trouvé : la liste de la circonscription n\'est pas publiée. Agréé : le nom est sur la liste.', null],
};
const e = { st: 'B', dep: '', poste: '', q: '' };
let TOUS = [], CAUSES = {}, vue = [];
const mot = c => MOT[c.st][c.sexe === 'F' ? 1 : 0];
const nom = c => `${title(c.prenom)} ${c.nom}`;
const lieu = c => c.poste === 'P' ? 'Tout le pays' : c.poste === 'S' ? title(c.dep) : `${title(c.circ)}, ${title(c.dep)}`;
function preuve(r, c) {
  const l = c ? (c.poste === 'D' ? title(c.circ) : c.poste === 'S' ? `Sénat, ${title(c.dep)}` : 'présidence') : '';
  const t = [[c ? 'Inscription enregistrée au CEP' : 'Inscrit au CEP'], [`Liste publiée${l ? ' : ' + l : ''}`, `Liste non publiée${l ? ' : ' + l : ''}`], ['Nom sur la liste', 'Nom absent de la liste', 'Présence du nom inconnue']];
  const n = { oui: 0, non: 1, inc: 2 };
  return el('ul', { className: 'preuve' }, ...r.map((x, i) => el('li', {}, el('i', { className: x, textContent: { oui: '✓', non: '✕', inc: '?' }[x], ariaHidden: 'true' }), el('span', { textContent: t[i][n[x]] ?? t[i][0] }))));
}
const garde = (c, sauf) => (sauf === 'st' || !e.st || c.st === e.st) && (sauf === 'dep' || !e.dep || c.dep === e.dep) && (!e.poste || c.poste === e.poste) && norm(e.q).split(' ').every(w => c._t.includes(' ' + w));

function rendre(anime) {
  const f = () => {
    vue = TOUS.filter(c => garde(c));
    const s = new Set(vue);
    document.querySelectorAll('#points button').forEach((b, i) => b.classList.toggle('off', !s.has(TOUS[i])));
    $('#tabs').replaceChildren(...TABS.map(([v, t]) => {
      const b = el('button', { type: 'button', className: v, onclick: () => { e.st = v; rendre(true); } }, el('b', { textContent: TOUS.filter(c => garde(c, 'st') && (!v || c.st === v)).length }), el('span', { textContent: t }));
      b.setAttribute('aria-pressed', e.st === v); b.dataset.v = v; return b;
    }));
    const [h, p, r] = SENS[e.st];
    $('#sens').replaceChildren(el('div', {}, el('h2', { textContent: h }), el('p', { textContent: p })), ...(r ? [preuve(r)] : []));
    const n = DEPS.map(d => TOUS.filter(c => c.dep === d && garde(c, 'dep')).length), max = Math.max(1, ...n);
    const D = $('#deps'); D.style.setProperty('--coul', COUL[e.st]);
    if (!D.children.length) D.append(...DEPS.map(d => el('button', { type: 'button', onclick: () => { e.dep = e.dep === d ? '' : d; rendre(true); } }, el('span', {}, title(d), el('b')), el('u', {}, el('i')))));
    [...D.children].forEach((b, i) => { b.setAttribute('aria-pressed', e.dep === DEPS[i]); b.classList.toggle('vide', !n[i]); b.querySelector('b').textContent = n[i]; b.querySelector('i').style.width = n[i] / max * 100 + '%'; });
    $('#compte').textContent = `${vue.length} candidat${vue.length > 1 ? 's' : ''}${e.dep ? ', ' + title(e.dep) : ''}`;
    $('#cartes').replaceChildren(...(vue.length ? vue.map(c => { const li = el('li', {}, el('button', { type: 'button', onclick: () => ouvrir(c) }, el('strong', { textContent: nom(c) }), el('small', { textContent: `${POSTE[c.poste]}, ${lieu(c)}` }), el('span', { className: 'badge ' + c.st, textContent: mot(c) }))); if (anime) li.style.viewTransitionName = 'c' + c._i; return li; }) : [el('li', { className: 'vide', textContent: 'Aucun candidat pour ces filtres.' })]));
    const u = new URLSearchParams(); u.set('statut', e.st || 'tous'); for (const k of ['dep', 'poste', 'q']) if (e[k]) u.set(k, e[k]);
    history.replaceState(null, '', '?' + u);
  };
  const foc = document.activeElement?.closest?.('#tabs button')?.dataset.v;
  const fin = () => { if (foc !== undefined) $(`#tabs [data-v="${foc}"]`)?.focus({ preventScroll: true }); };
  if (anime && !document.hidden && document.startViewTransition && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const v = document.startViewTransition(() => { f(); fin(); }); v.ready.catch(() => {}); v.finished.catch(() => {}); } else { f(); fin(); }
}
function ouvrir(c) {
  const i = vue.indexOf(c), k = CAUSES[c.id], f = (t, v) => el('div', {}, el('dt', { textContent: t }), el('dd', { textContent: v }));
  const va = (t, d) => el('button', { type: 'button', textContent: t, onclick: () => ouvrir(vue[(i + d + vue.length) % vue.length]) });
  $('#fiche-body').replaceChildren(
    el('div', { className: 'f-top' }, el('span', { className: 'badge ' + c.st, textContent: mot(c) }), el('button', { type: 'button', ariaLabel: 'Fermer', textContent: '×', onclick: () => $('#fiche').close() })),
    el('h2', { id: 'f-nom', textContent: nom(c) }), el('p', { className: 'f-poste', textContent: `${POSTE[c.poste]}, ${lieu(c)}` }),
    preuve(SENS[c.st][2], c),
    el('dl', { className: 'facts' }, ...(c.st === 'B' ? [f('Cause', k?.motif || 'Non publiée par le CEP')] : []), ...(c.page ? [f('Page du PDF', String(c.page))] : []), f('Parti', c.parti), ...(c.dep ? [f('Département', title(c.dep))] : []), ...(c.circ ? [f('Circonscription', title(c.circ))] : [])),
    ...(vue.length > 1 && i >= 0 ? [el('div', { className: 'nav-f' }, va('Précédent', -1), va('Suivant', 1))] : []));
  if (!$('#fiche').open) $('#fiche').showModal();
}
function dire(t) { const x = $('#toast'); x.textContent = t; x.classList.add('on'); clearTimeout(dire.t); dire.t = setTimeout(() => x.classList.remove('on'), 2400); }
$('#q').oninput = x => { e.q = x.target.value; rendre(); };
$('#poste').oninput = x => { e.poste = x.target.value; rendre(true); };
$('#imp').onclick = () => print();
$('#partager').onclick = () => navigator.clipboard.writeText(location.href).then(() => dire('Lien copié'), () => dire('Copiez l\'adresse affichée dans le navigateur'));
$('#csv').onclick = () => {
  const q = s => '"' + String(s).replace(/"/g, '""') + '"', st = { A: 'Agréé', B: 'Non agréé (absent de la liste publiée)', C: 'Pas trouvé (liste non publiée)' };
  const r = [['Nom', 'Prénom', 'Poste', 'Département', 'Circonscription', 'Statut', 'Cause'], ...vue.map(c => [c.nom, c.prenom, POSTE[c.poste], c.dep, c.circ, st[c.st], c.st === 'B' ? CAUSES[c.id]?.motif || 'Non publiée par le CEP' : ''])];
  const a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + r.map(x => x.map(q).join(';')).join('\r\n')], { type: 'text/csv' })), download: 'en-avant-candidats.csv' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); dire(`${vue.length} lignes exportées`);
};
$('#fiche').onclick = x => { if (x.target === $('#fiche')) $('#fiche').close(); };
document.addEventListener('keydown', x => { if (!$('#fiche').open) return; const b = $('.nav-f')?.children; if (b && x.key === 'ArrowLeft') b[0].click(); if (b && x.key === 'ArrowRight') b[1].click(); });
const lire = f => fetch(f).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
Promise.all([lire('data/candidats.json'), lire('data/causes.json').catch(() => ({}))]).then(([d, k]) => {
  CAUSES = k; const o = 'ABC', p = 'PSD';
  TOUS = d.candidats.filter(c => c.sigle === 'EAPH').sort((a, b) => o.indexOf(a.st) - o.indexOf(b.st) || p.indexOf(a.poste) - p.indexOf(b.poste) || DEPS.indexOf(a.dep) - DEPS.indexOf(b.dep));
  TOUS.forEach((c, i) => { c._i = i; c._t = ' ' + norm(`${c.prenom} ${c.nom} ${c.circ} ${c.dep}`) + ' '; });
  const n = s => TOUS.filter(c => c.st === s).length;
  $('#phrase').textContent = `${n('A')} agréés sur ${TOUS.length} inscrits`;
  $('#points').append(...TOUS.map((c, i) => { const b = el('button', { type: 'button', className: c.st, tabIndex: -1, onclick: () => ouvrir(c), onmouseenter: () => $('#bulle').textContent = `${nom(c)}, ${lieu(c)} : ${mot(c).toLowerCase()}`, onmouseleave: () => $('#bulle').textContent = '\u00a0' }); b.style.setProperty('--i', i); return b; }));
  const u = new URLSearchParams(location.search), s = u.get('statut');
  if (s === 'tous') e.st = ''; else if ('ABC'.includes(s) && s) e.st = s;
  if (DEPS.includes(u.get('dep'))) e.dep = u.get('dep'); if (POSTE[u.get('poste')]) e.poste = u.get('poste'); e.q = u.get('q') || '';
  $('#poste').value = e.poste; $('#q').value = e.q; rendre();
}).catch(() => { $('#phrase').textContent = 'Données non chargées. Rechargez la page.'; });
