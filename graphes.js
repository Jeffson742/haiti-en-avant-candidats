'use strict';
/* Fiches et courbe des partis. Part = agréés / (agréés + non agréés). */
const GR = { sel: '', partis: [], codes: [], moy: 0, i: null };
const dec = v => Math.abs(v).toFixed(1).replace('.', ',');
const svg = (t, a, ...k) => { const n = document.createElementNS('http://www.w3.org/2000/svg', t); for (const x in a) n.setAttribute(x, a[x]); n.append(...k); return n; };
const trace = (y, X, Y) => y.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join('');

function preparerGraphes() {
  const part = l => { const a = l.filter(c => c.st === 'A').length, b = l.filter(c => c.st === 'B').length; return { a, v: a + b ? a / (a + b) * 100 : null }; };
  const circ = new Map(), par = new Map();
  for (const c of ALL) {
    (par.get(c.parti) || par.set(c.parti, []).get(c.parti)).push(c);
    if (c.poste === 'D') { const o = circ.get(c.circ + c.dep) || circ.set(c.circ + c.dep, { nom: title(c.circ), dep: c.dep, n: +c.id.split('-')[1], pub: false }).get(c.circ + c.dep); if (c.st !== 'C') o.pub = true; }
  }
  GR.codes = [...circ.entries()].map(([k, o]) => ({ k, ...o })).sort((a, b) => DEPS.indexOf(a.dep) - DEPS.indexOf(b.dep) || a.n - b.n);
  GR.moy = part(ALL).v;
  const rang = new Map(GR.codes.map((o, i) => [o.k, i]));
  GR.partis = [...par].map(([id, l]) => {
    const pas = new Array(GR.codes.length).fill(0); for (const c of l) if (c.poste === 'D' && c.st === 'A') pas[rang.get(c.circ + c.dep)]++;
    let s = 0; return { id, nom: SIG[id] || id, n: l.length, nd: l.filter(c => c.poste === 'D').length, ...part(l), y: pas.map(v => s += v) };
  }).sort((a, b) => b.n - a.n || a.nom.localeCompare(b.nom, 'fr'));
}
const dernier = p => p.y[p.y.length - 1];
function choisirParti(id, voir) { GR.sel = id; $('#g-parti').value = id; fiches(); courbe(); if (voir) $('#g-haut').scrollIntoView(); }

const LIRE = 'La ligne part de zéro dans l\'Ouest et traverse le pays jusqu\'aux Nippes. Elle monte d\'un cran à chaque candidat agréé. Le chiffre sous chaque département est le nombre d\'agréés du parti en orange. En gris\u00a0: les partis qui ont le plus d\'inscrits. Agréé veut dire autorisé à se présenter, pas élu.';
const parDep = (p, d) => p.y.reduce((t, v, i) => t + (GR.codes[i].dep === d ? v - (i ? p.y[i - 1] : 0) : 0), 0);
const zonesDep = () => DEPS.map(d => { const q = GR.codes.map((o, i) => o.dep === d ? i : -1).filter(i => i >= 0); return [d, q[0], q[q.length - 1]]; });
function partisCourbe() { const l = GR.partis.slice(0, 7), s = GR.partis.find(p => p.id === GR.sel); if (!l.includes(s)) l.push(s); return { l, s }; }
function phraseCourbe(s) {
  const t = dernier(s), r = 1 + GR.partis.filter(p => dernier(p) > t).length, m = Math.max(...DEPS.map(d => parDep(s, d))), f = DEPS.filter(d => parDep(s, d) === m).map(title);
  return s.nd ? `${s.id} a ${t} candidat${t > 1 ? 's' : ''} agréé${t > 1 ? 's' : ''} à la députation, sur ${s.nd} inscrit${s.nd > 1 ? 's' : ''}.` + (t ? ` C'est le ${r === 1 ? '1er' : r + 'e'} total sur ${GR.partis.length}. Il en a le plus ici\u00a0: ${f.slice(0, 3).join(', ')} (${m}${f.length > 1 ? ' chacun' : ''}).` : '') : `${s.id} n'a aucun candidat inscrit à la députation.`;
}
/* Étiquettes de fin écartées les unes des autres, sans sortir du cadre. */
function etiquettes(l, Y, pas, bas) {
  const e = [...l].sort((a, b) => dernier(b) - dernier(a)).map(p => ({ p, y: Y(dernier(p)) + 5 }));
  e.forEach((o, i) => { if (i) o.y = Math.max(o.y, e[i - 1].y + pas); }); for (let i = e.length - 1, max = bas; i >= 0; i--, max -= pas) e[i].y = Math.min(e[i].y, max);
  return e;
}
function listePartis() {
  const w = norm($('#g-q').value).split(' '), t = $('#g-tri').value, l = GR.partis.filter(p => w.every(x => (' ' + norm(p.nom + ' ' + p.id)).includes(' ' + x)));
  if (t === 'nom') l.sort((a, b) => a.nom.localeCompare(b.nom, 'fr')); else l.sort((a, b) => (b[t] ?? -1) - (a[t] ?? -1) || b.n - a.n);
  return l;
}
function fiches() {
  const l = listePartis();
  const ind = GR.partis.filter(p => /individuelle/i.test(p.id)).length;
  $('#g-nb').textContent = l.length === GR.partis.length ? `${l.length - ind} partis${ind ? ` et ${ind} candidature${ind > 1 ? 's' : ''} individuelle${ind > 1 ? 's' : ''}` : ''}` : l.length ? `${l.length} résultat${l.length > 1 ? 's' : ''} sur ${GR.partis.length}` : 'Aucun parti trouvé';
  $('#valeurs').replaceChildren(...l.map(p => {
    const d = p.v === null ? null : p.v - GR.moy, m = Math.max(1, dernier(p)), g = trace(p.y, i => i / (p.y.length - 1) * 224, v => 60 - v / m * 54);
    const b = el('button', { type: 'button', className: 'valeur' + (d === null ? ' neutre' : d < 0 ? ' bas' : ''), onclick: () => { choisirParti(p.id, true); $('#valeurs [aria-pressed=true]').focus({ preventScroll: true }); } },
      el('b', { textContent: p.nom, title: p.id }), el('small', { className: 'long', textContent: p.nom === p.id ? '\u00a0' : p.id, title: p.id }), el('strong', { textContent: p.v === null ? 'Inconnue' : dec(p.v) + ' %' }),
      el('em', { textContent: d === null ? '' : `${d >= 0 ? '▲ +' : '▼ −'}${dec(d)} points` }), el('small', { textContent: `${p.a} agréé${p.a > 1 ? 's' : ''} sur ${p.n} inscrit${p.n > 1 ? 's' : ''}` }));
    b.append(svg('svg', { viewBox: '0 0 224 62', preserveAspectRatio: 'none', 'aria-hidden': 'true' }, svg('path', { d: g + 'L224 62L0 62Z', class: 'aire' }), svg('path', { d: g, class: 'trait', 'vector-effect': 'non-scaling-stroke' })));
    b.setAttribute('aria-pressed', p.id === GR.sel); return b;
  }));
}
function lireCourbe(l) {
  const i = GR.i ?? GR.codes.length - 1, o = GR.codes[i], t = [...l].sort((a, b) => b.y[i] - a.y[i]), s = GR.partis.find(p => p.id === GR.sel), v = s.y[i] - (i ? s.y[i - 1] : 0);
  $('#g-lecture').replaceChildren(el('strong', { textContent: GR.i === null ? 'Total dans tout le pays' : `${o.nom} (${title(o.dep)}) : ${!o.pub ? 'liste non publiée' : v ? `${v} candidat agréé pour ${s.nom}` : `aucun candidat agréé pour ${s.nom}`}. Total jusqu'ici :` }), ...t.map(p => el('span', { className: p.id === GR.sel ? 'moi' : '' }, p.nom + ' ', el('b', { textContent: p.y[i] }))));
}
function courbe() {
  const box = $('#g-courbe'), W = box.clientWidth, petit = W < 620; if (!W) return;
  const { l, s } = partisCourbe();
  const H = petit ? 400 : 530, L = 30, R = petit ? 82 : 178, B = petit ? 88 : 62, T = 30, n = GR.codes.length, m = Math.ceil(Math.max(...l.map(dernier)) / 10) * 10, X = i => L + i / (n - 1) * (W - L - R), Y = v => T + (H - B - T) * (1 - v / m);
  const g = svg('svg', { width: W, height: H, tabindex: 0, role: 'img', 'aria-label': `Députés agréés additionnés par circonscription. ${l.map(p => p.nom + ' ' + dernier(p)).join(', ')}. Flèches gauche et droite pour parcourir.` });
  zonesDep().forEach(([d, a, b], i) => { const x1 = X(Math.max(0, a - .5)), x2 = X(Math.min(n - 1, b + .5)); if (i % 2 === 0) g.append(svg('rect', { x: x1, y: T, width: x2 - x1, height: H - B - T, class: 'zone' })); });
  g.append(svg('text', { x: 0, y: 14, class: 'axe' }, 'Total de candidats agréés'));
  for (let v = 0; v <= m; v += petit ? 20 : 10) g.append(svg('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'gr' }), svg('text', { x: L - 7, y: Y(v) + 4, 'text-anchor': 'end' }, v));
  for (const [d, a, b] of zonesDep()) {
    const x = X((a + b) / 2), q = '+' + parDep(s, d);
    if (petit) g.append(svg('text', { x: x + 4, y: H - B + 16, 'text-anchor': 'end', transform: `rotate(-50 ${x + 4} ${H - B + 16})`, class: 'dp' }, title(d) + ' ', svg('tspan', { class: 'gain' }, q)));
    else g.append(svg('text', { x, y: H - B + 20, 'text-anchor': 'middle', class: 'dp' }, title(d)), svg('text', { x, y: H - B + 42, 'text-anchor': 'middle', class: 'dp gain' }, q));
  }
  g.append(svg('path', { d: trace(s.y, X, Y) + `L${X(n - 1)} ${Y(0)}L${X(0)} ${Y(0)}Z`, class: 'aire' }));
  for (const p of [...l].sort((a, b) => (a === s) - (b === s))) g.append(svg('path', { d: trace(p.y, X, Y), class: 'ligne' + (p === s ? ' moi' : '') }));
  for (const o of etiquettes(l, Y, 18, H - B)) { const c = petit ? 7 : 16, t = o.p.nom.length > c ? o.p.nom.slice(0, petit ? 6 : 11) + '…' : o.p.nom; g.append(svg('text', { x: W - R + 9, y: o.y, class: 'fin' + (o.p === s ? ' moi' : '') }, `${t} ${dernier(o.p)}`)); }
  const cur = svg('g', { class: 'cur', visibility: 'hidden' }, svg('line', { y1: T, y2: H - B }), ...l.map(p => svg('circle', { r: p === s ? 5.5 : 3.5, class: p === s ? 'moi' : '' }))); g.append(cur);
  const aller = i => {
    GR.i = i; cur.setAttribute('visibility', i === null ? 'hidden' : 'visible'); lireCourbe(l); if (i === null) return;
    cur.children[0].setAttribute('x1', X(i)); cur.children[0].setAttribute('x2', X(i)); l.forEach((p, k) => { cur.children[k + 1].setAttribute('cx', X(i)); cur.children[k + 1].setAttribute('cy', Y(p.y[i])); });
  };
  const suivre = v => aller(Math.max(0, Math.min(n - 1, Math.round((v.clientX - g.getBoundingClientRect().left - L) / (W - L - R) * (n - 1)))));
  g.addEventListener('pointermove', suivre); g.addEventListener('pointerdown', suivre); g.addEventListener('pointerleave', v => { if (v.pointerType === 'mouse') aller(null); }); g.addEventListener('blur', () => aller(null));
  g.addEventListener('keydown', v => { const d = { ArrowLeft: -1, ArrowRight: 1 }[v.key]; if (d) { v.preventDefault(); aller(Math.max(0, Math.min(n - 1, (GR.i ?? (d > 0 ? -1 : n)) + d))); } });
  box.replaceChildren(g); aller(null);
  $('#g-voir').textContent = s.n > 1 ? `Voir les ${s.n} candidats de ${s.nom}` : 'Voir ce candidat';
  $('#g-phrase').textContent = phraseCourbe(s);
  const tous = [...GR.partis].sort((a, b) => dernier(b) - dernier(a) || a.nom.localeCompare(b.nom, 'fr'));
  $('#g-table').replaceChildren(el('thead', {}, el('tr', {}, el('th', { textContent: 'Parti' }), ...DEPS.map(d => el('th', { className: 'num', textContent: title(d) })), el('th', { className: 'num', textContent: 'Total' }))), el('tbody', {}, ...tous.map(p => el('tr', { className: p === s ? 'moi' : '' }, el('td', { textContent: p.nom, title: p.id }), ...DEPS.map(d => el('td', { className: 'num', textContent: parDep(p, d) })), el('td', { className: 'num', textContent: dernier(p) })))));
}
function demarrerGraphes() {
  preparerGraphes();
  const x = GR.codes.filter(o => !o.pub).length;
  $('#g-note').textContent = `La courbe avance d'un département à l'autre, pas dans le temps : elle additionne les listes du CEP publiées du 27 au 31 décembre 2026.${x ? ` Elle reste plate dans ${x} circonscriptions, car leur liste n'est pas publiée.` : ''}`;
  $('#g-lire').textContent = LIRE;
  $('#g-moy').textContent = dec(GR.moy) + ' %';
  $('#g-parti').append(...[...GR.partis].sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map(p => el('option', { value: p.id, textContent: p.nom === p.id ? p.nom : `${p.nom}, ${p.id}` })));
  $('#g-parti').onchange = e => choisirParti(e.target.value);
  $('#g-voir').onclick = () => { clear(); state.parti.add(GR.sel); render(); $('#resultats').scrollIntoView(); };
  $('#g-q').oninput = $('#g-tri').onchange = fiches;
  choisirParti(EA);
  let w = $('#g-courbe').clientWidth; new ResizeObserver(() => { const n = $('#g-courbe').clientWidth; if (n && n !== w) { w = n; courbe(); } }).observe($('#g-courbe'));
}
