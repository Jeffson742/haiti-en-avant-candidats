'use strict';
/* Images PNG : chaque segment est redessiné sur fond blanc, en grand format, avec titre et source. */
const IM = { ink: '#0c1833', soft: '#4a5876', line: '#d6deee', gris: '#93a4c6', or: '#ff6a2a', orf: '#b03c0c', A: '#1fa677', B: '#e0475c', C: '#6d8fe0', At: '#0a6b4a', Bt: '#b01e38' };
function toile(W, H, titre, sous) {
  const c = document.createElement('canvas'), k = Math.min(2, Math.sqrt(15e6 / (W * H))), g = c.getContext('2d'), fam = getComputedStyle(document.body).fontFamily;
  c.width = W * k; c.height = H * k; g.scale(k, k); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = IM.or; g.fillRect(0, 0, W, 8);
  const t = (s, x, y, o = {}) => {
    g.font = `${o.w || 400} ${o.s || 16}px ${fam}`; g.fillStyle = o.c || IM.ink; g.textAlign = o.a || 'left'; s = String(s);
    if (o.max && g.measureText(s).width > o.max) { while (s && g.measureText(s + '…').width > o.max) s = s.slice(0, -1); s += '…'; }
    g.fillText(s, x, y);
  };
  t(titre, 50, 66, { s: 34, w: 700 });
  g.font = `400 18px ${fam}`; let l = '', y = 98; for (const m of sous.split(' ')) { if (g.measureText(l + m).width > W - 100) { t(l, 50, y, { s: 18, c: IM.soft }); y += 26; l = ''; } l += m + ' '; } t(l, 50, y, { s: 18, c: IM.soft });
  g.fillStyle = IM.line; g.fillRect(50, H - 54, W - 100, 1);
  t('Élection 2027', 50, H - 24, { s: 15, w: 700 }); t('Source : liste préliminaire du CEP du 27 décembre 2026 et registre des inscrits. Site sans lien avec le CEP.', W - 50, H - 24, { s: 15, c: IM.soft, a: 'right' });
  const trait = (x1, y1, x2, y2, c = IM.line, w = 1) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); };
  const boite = (x, y, w, h, r, f, s, e = 1) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); if (f) { g.fillStyle = f; g.fill(); } if (s) { g.strokeStyle = s; g.lineWidth = e; g.stroke(); } };
  return { c, g, t, trait, boite, haut: y + 30 };
}
const IMAGES = {
  partis() {
    const l = listePartis(), W = 1600, w = 240, h = 176, n = 6, H = 150 + Math.ceil(l.length / n) * (h + 12) + 76;
    const o = toile(W, H, 'Les partis en graphes', `Part des candidats agréés parmi ceux dont le statut est connu, et écart avec la moyenne (${dec(GR.moy)} %). Ces chiffres ne mesurent pas les intentions de vote.`);
    l.forEach((p, i) => {
      const x = 50 + i % n * (w + 12), y = o.haut + Math.floor(i / n) * (h + 12), d = p.v === null ? null : p.v - GR.moy, bas = d < 0, m = Math.max(1, dernier(p)), s = p.id === GR.sel;
      o.boite(x, y, w, h, 10, '#fff', s ? IM.or : IM.line, s ? 2.5 : 1);
      o.t(p.nom, x + 14, y + 26, { s: 16, w: 700, max: w - 28 }); if (p.nom !== p.id) o.t(p.id, x + 14, y + 45, { s: 13, c: IM.soft, max: w - 28 });
      o.t(p.v === null ? 'Inconnue' : dec(p.v) + ' %', x + 14, y + 76, { s: 26, w: 700 }); if (d !== null) o.t(`${bas ? '▼ −' : '▲ +'}${dec(d)} points`, x + w - 14, y + 74, { s: 14, w: 600, c: bas ? IM.Bt : IM.At, a: 'right' });
      o.t(`${p.a} agréé${p.a > 1 ? 's' : ''} sur ${p.n} inscrit${p.n > 1 ? 's' : ''}`, x + 14, y + 98, { s: 13.5, c: IM.soft });
      const X = i => x + 14 + i / (p.y.length - 1) * (w - 28), Y = v => y + h - 14 - v / m * 48, q = trace(p.y, X, Y), c = bas ? IM.B : IM.A;
      o.g.fillStyle = c; o.g.globalAlpha = .13; o.g.fill(new Path2D(q + `L${X(p.y.length - 1)} ${Y(0)}L${X(0)} ${Y(0)}Z`)); o.g.globalAlpha = 1; o.g.strokeStyle = c; o.g.lineWidth = 2.2; o.g.stroke(new Path2D(q));
    });
    return o.c;
  },
  courbe() {
    const { l, s } = partisCourbe(), W = 1600, H = 940, o = toile(W, H, `Candidats agréés à la députation : ${s.nom === s.id ? s.nom : s.id}`, phraseCourbe(s) + ' ' + LIRE);
    const L = 90, R = W - 230, T = o.haut + 34, B = H - 150, n = GR.codes.length, m = Math.ceil(Math.max(...l.map(dernier)) / 10) * 10, X = i => L + i / (n - 1) * (R - L), Y = v => B - v / m * (B - T);
    zonesDep().forEach(([d, a, b], i) => {
      const x1 = X(Math.max(0, a - .5)), x2 = X(Math.min(n - 1, b + .5)); if (i % 2 === 0) { o.g.fillStyle = '#f3f6fc'; o.g.fillRect(x1, T, x2 - x1, B - T); }
      o.t(title(d), (x1 + x2) / 2, B + 26, { s: 14.5, c: IM.soft, a: 'center' }); o.t('+' + parDep(s, d), (x1 + x2) / 2, B + 52, { s: 19, w: 700, c: IM.orf, a: 'center' });
    });
    for (let v = 0; v <= m; v += 10) { o.trait(L, Y(v), R, Y(v)); o.t(v, L - 12, Y(v) + 5, { s: 15, c: IM.soft, a: 'right' }); }
    o.t('Total de candidats agréés', 50, T - 14, { s: 15, w: 600, c: IM.soft });
    o.g.lineJoin = 'round'; o.g.globalAlpha = .13; o.g.fillStyle = IM.or; o.g.fill(new Path2D(trace(s.y, X, Y) + `L${X(n - 1)} ${Y(0)}L${X(0)} ${Y(0)}Z`)); o.g.globalAlpha = 1;
    for (const p of [...l].sort((a, b) => (a === s) - (b === s))) { o.g.strokeStyle = p === s ? IM.or : IM.gris; o.g.lineWidth = p === s ? 5 : 2.2; o.g.stroke(new Path2D(trace(p.y, X, Y))); }
    for (const e of etiquettes(l, Y, 24, B)) o.t(`${e.p.nom} ${dernier(e.p)}`, R + 14, e.y, { s: e.p === s ? 18 : 16, w: e.p === s ? 700 : 400, c: e.p === s ? IM.orf : IM.soft, max: 205 });
    return o.c;
  },
  tableau() {
    const l = [...GR.partis].sort((a, b) => dernier(b) - dernier(a) || a.nom.localeCompare(b.nom, 'fr')), W = 1600, r = 32, o = toile(W, 210 + l.length * r + 76, 'Candidats agréés à la députation, par département', 'Nombre de candidats à la députation agréés de chaque parti dans chaque département, du plus grand total au plus petit.');
    const C = i => 470 + i * 104, y0 = o.haut + 14; o.g.fillStyle = '#f3f6fc'; o.g.fillRect(50, y0 - 24, W - 100, 36);
    o.t('Parti', 62, y0, { w: 700 }); DEPS.forEach((d, i) => o.t(title(d), C(i), y0, { w: 700, s: 15, a: 'right' })); o.t('Total', W - 62, y0, { w: 700, a: 'right' });
    l.forEach((p, k) => {
      const y = y0 + 36 + k * r, s = p.id === GR.sel; if (s) { o.g.fillStyle = '#fff0e8'; o.g.fillRect(50, y - 22, W - 100, r); }
      o.t(p.nom, 62, y, { w: s ? 700 : 600, c: s ? IM.orf : IM.ink, max: 310 }); DEPS.forEach((d, i) => { const v = parDep(p, d); o.t(v, C(i), y, { a: 'right', c: v ? IM.ink : '#8b97b0' }); });
      o.t(dernier(p), W - 62, y, { w: 700, a: 'right' }); o.trait(50, y + 10, W - 50, y + 10);
    });
    return o.c;
  },
  departements() {
    const n = enAvant(), src = n ? POINTS : ALL, W = 1600, o = toile(W, 850, 'Candidats par département' + (n ? ' : En Avant pour Haïti' : ''), `Sénat et députation${n ? '' : ', tous les partis'}. Chaque barre montre la part des agréés, des non agréés et des pas trouvés, c'est-à-dire ceux dont la liste n'est pas publiée.`);
    let x = 50; const y0 = o.haut + 12; for (const [k, t] of [['A', 'Agréés'], ['B', 'Non agréés'], ['C', 'Pas trouvés']]) { o.boite(x, y0 - 13, 15, 15, 3, IM[k]); o.t(t, x + 23, y0, { s: 16 }); x += 150; }
    DEPS.forEach((d, i) => {
      const l = src.filter(c => c.dep === d), y = y0 + 32 + i * 56, w = 1040; let x = 210; o.t(title(d), 50, y + 24, { s: 18, w: 700 });
      for (const k of 'ABC') { const v = l.filter(c => c.st === k).length, q = v / l.length * w; if (!v) continue; o.boite(x, y, Math.max(2, q - 3), 36, 4, IM[k]); if (q > 34) o.t(v, x + 11, y + 24, { s: 16, w: 700, c: k === 'A' || k === 'C' ? '#071229' : '#fff' }); x += q; }
      const a = l.filter(c => c.st === 'A').length; o.t(`${a} agréé${a > 1 ? 's' : ''} sur ${l.length} inscrits`, W - 50, y + 24, { s: 16, c: IM.soft, a: 'right' });
    });
    return o.c;
  },
};
async function telecharger(quoi, bouton) {
  bouton.disabled = true;
  try {
    await document.fonts?.ready; const b = await new Promise((ok, ko) => IMAGES[quoi]().toBlob(x => x ? ok(x) : ko(Error('image vide')), 'image/png'));
    const suite = quoi === 'courbe' ? '-' + norm(GR.partis.find(p => p.id === GR.sel).nom).replace(/ /g, '-') : quoi === 'departements' && enAvant() ? '-en-avant' : '';
    const a = el('a', { href: URL.createObjectURL(b), download: `election-2027-${quoi}${suite}.png` }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); toast('Image PNG téléchargée');
  } catch (e) { console.error(e); toast('L\'image n\'a pas pu être créée'); }
  bouton.disabled = false;
}
function lancerImpression(z, sens, fin) {
  $('#impression')?.remove(); z.prepend(el('style', { textContent: `@page{size:${sens};margin:10mm}` })); document.body.append(z); document.body.classList.add('imprime');
  addEventListener('afterprint', () => setTimeout(() => { if (!z.isConnected) return; document.body.classList.remove('imprime'); z.remove(); fin?.(); }, 1000), { once: true });
  window.print();
}
/* La liste imprimée contient tous les candidats trouvés, pas seulement ceux affichés à l'écran. */
function imprimerListe() {
  if (!view.length) return toast('Aucun candidat à imprimer');
  const n = k => view.filter(c => c.st === k).length;
  const choix = [state.st && `Statut ${STAT[state.st].toLowerCase()}`, ...[...$('#chips').children].map(b => b.textContent)].filter(Boolean);
  lancerImpression(el('div', { id: 'impression', className: 'liste' },
    el('h1', { textContent: enAvant() ? 'Liste des candidats : En Avant pour Haïti' : 'Liste des candidats' }),
    el('p', { textContent: `${nf.format(view.length)} candidat${view.length > 1 ? 's' : ''} : ${nf.format(n('A'))} agréés, ${nf.format(n('B'))} non agréés, ${nf.format(n('C'))} pas trouvés.` }),
    ...(choix.length ? [el('p', { textContent: 'Choix : ' + choix.join(' ; ') })] : []),
    el('p', { className: 'src', textContent: 'Élection 2027. Source : liste préliminaire du CEP du 27 décembre 2026 et registre des inscrits. « Non agréé » vient d\'une comparaison, pas d\'une liste officielle de rejets. « Pas trouvé » : la liste du lieu n\'est pas publiée.' }),
    el('table', {}, el('thead', {}, el('tr', {}, ...['N°', 'Nom et prénom', 'Poste', 'Lieu', 'Parti', 'Statut'].map(t => el('th', { textContent: t })))),
      el('tbody', {}, ...view.map((c, i) => el('tr', {}, ...[i + 1, `${c.nom} ${c.prenom}`, POSTE[c.poste], c.circ ? `${title(c.circ)}, ${title(c.dep)}` : c.dep ? title(c.dep) : 'Tout le pays', c.sigle || c.parti, STAT[c.st] + (c.sexe === 'F' && c.st !== 'C' ? 'e' : '')].map((t, k) => el('td', { textContent: t, className: k === 5 ? 'st' + c.st : '' }))))))), 'portrait');
}
/* Impression : seule l'image du segment part à l'imprimante, sur une page, dans le sens qui lui va. */
async function imprimer(quoi, bouton) {
  bouton.disabled = true;
  try {
    await document.fonts?.ready; const c = IMAGES[quoi](), large = c.width / c.height > 1.35, b = await new Promise((ok, ko) => c.toBlob(x => x ? ok(x) : ko(Error('image vide')), 'image/png'));
    const img = el('img', { src: URL.createObjectURL(b), alt: '' }); await img.decode();
    lancerImpression(el('div', { id: 'impression', className: large ? 'large' : '' }, img), large ? 'landscape' : 'portrait', () => URL.revokeObjectURL(img.src));
  } catch (e) { console.error(e); document.body.classList.remove('imprime'); $('#impression')?.remove(); toast('L\'impression n\'a pas pu être lancée'); }
  bouton.disabled = false;
}
document.querySelectorAll('[data-imprimer]').forEach(b => b.onclick = () => imprimer(b.dataset.imprimer, b));
document.querySelectorAll('[data-png]').forEach(b => b.onclick = () => telecharger(b.dataset.png, b));
