/* On Point — © Bastian MAS, tous droits réservés. Schémas animés des exercices (moteur + positions).
   Chaque exercice = plusieurs positions d'un même bonhomme ; les coudes et genoux sont calculés, les membres gardent leur longueur.
   Un programme peut aussi apporter son propre schéma : lexique[nom].dessin = { p: [...], m: [...], f: [...] }. */
const Dessins = (() => {
  const CO = { pres: '#111B2E', loin: '#8E9BB3', mat: '#6E97E6', clair: '#C9D8F6', fl: '#EE7A36', sol: '#C8CFDA', fond: '#F3F6FB' };
  const SOL = 204, CUI = 40, TIB = 40, TRO = 48, BRA = 28, AVB = 27, RAD = Math.PI / 180;
  const f1 = (v) => (Math.round(Number(v) * 10) / 10);
  const P = (p) => f1(p[0]) + ' ' + f1(p[1]);
  const li = (pts, c, w) => `<path d="M${pts.map(P).join(' L')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const rd = (p, r, c, plein = true) => `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(r)}" ${plein ? `fill="${c}"` : `fill="none" stroke="${c}" stroke-width="5"`}/>`;
  const mil = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  function plie(a, b, l1, l2, s) {
    let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 0.01, k = Math.max(1, d / (l1 + l2)); l1 *= k; l2 *= k;
    d = Math.max(d, Math.abs(l1 - l2) + 0.01); dx /= d; dy /= d;
    const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
    return [a[0] + dx * x + dy * h * s, a[1] + dy * x - dx * h * s];
  }
  /* membre : [x, y, sens] ou [x, y, coudeX, coudeY] ou avec 5e valeur = angle du pied */
  const lireM = (m) => (!m ? null : m.length >= 4 && m[2] !== null && m[3] !== null ? { p: [m[0], m[1]], j: [m[2], m[3]], f: m[4] } : { p: [m[0], m[1]], s: m[2], f: m[4] });
  function calcule(q) {
    const d = q.d ?? 0, face = d === 0, t = (q.t || 0) * RAD, b = q.b, s = q.s || [b[0] + Math.sin(t) * TRO, b[1] - Math.cos(t) * TRO];
    const T = Math.atan2(s[0] - b[0], b[1] - s[1]), r = q.r ?? (face ? 15 : 0), w = q.w ?? (face ? 8 : 0), th = (q.q || 0) * RAD + (face ? T : 0);
    const e = (k) => [s[0] + k * r * Math.cos(th), s[1] + k * r * Math.sin(th)], g = (k) => [b[0] + k * w, b[1]];
    const o = { d, s, b, T, S1: face ? e(-1) : s, S2: face ? e(1) : s, B1: face ? g(-1) : b, B2: face ? g(1) : b };
    const ta = T + (q.h || 0) * RAD; o.t = q.tt || [s[0] + Math.sin(ta) * 20, s[1] - Math.cos(ta) * 20]; o.ta = ta;
    const mb = (m, dep, l1, l2, def) => { const x = lireM(m); if (!x) return null; return { m: x.p, j: x.j || plie(dep, x.p, l1, l2, x.s ?? def), f: x.f }; };
    const a = mb(q.A, o.S1, BRA, AVB, face ? -1 : -d), z = mb(q.Z, o.S2, BRA, AVB, face ? 1 : -d), j = mb(q.J, o.B1, CUI, TIB, face ? -1 : d), k = mb(q.K, o.B2, CUI, TIB, face ? 1 : d);
    if (a) { o.m1 = a.m; o.c1 = a.j; } if (z) { o.m2 = z.m; o.c2 = z.j; }
    if (j) { o.p1 = j.m; o.g1 = j.j; o.f1 = j.f; } if (k) { o.p2 = k.m; o.g2 = k.j; o.f2 = k.f; }
    o.mm = o.m1 && o.m2 ? mil(o.m1, o.m2) : o.m1; o.o = q.o; o.u = q.u; if (q.ep) { o.S1 = [s[0] - q.ep[0], s[1] - q.ep[1]]; o.S2 = [s[0] + q.ep[0], s[1] + q.ep[1]]; ['A', 'Z'].forEach((n, i) => { const x = lireM(q[n]), S = i ? o.S2 : o.S1; if (x) { o['m' + (i + 1)] = x.p; o['c' + (i + 1)] = x.j || plie(S, x.p, BRA, AVB, x.s ?? -d); } }); }
    o.x = q.x; o.c = q.c || 0; o.q = q; return o;
  }
  const lerp = (a, b, k) => (typeof a === 'number' && typeof b === 'number' ? a + (b - a) * k : Array.isArray(a) && Array.isArray(b) ? Array.from({ length: Math.max(a.length, b.length) }, (_, i) => lerp(a[i] ?? null, b[i] ?? null, k)) : k < 0.5 ? a : b);
  function entre(x, y, k) {
    const o = {}, cx = calcule(x), cy = calcule(y);
    new Set([...Object.keys(x), ...Object.keys(y)]).forEach((n) => { o[n] = n === 'd' || n === 'x' || n === 'jl' || n === 'kl' || n === 'f' ? (k < 0.5 ? x[n] : y[n]) : lerp(x[n], y[n], k); }); o.f = y.f;
    /* une position donne le coude/genou, l'autre non : on interpole les deux positions calculées */
    [['A', 'm1', 'c1'], ['Z', 'm2', 'c2'], ['J', 'p1', 'g1'], ['K', 'p2', 'g2']].forEach(([n, m, j]) => { const a = x[n], b = y[n]; if (a && b && ((a.length >= 4 && a[3] !== null && a[2] !== null) || (b.length >= 4 && b[3] !== null && b[2] !== null))) { const mm = lerp(cx[m], cy[m], k), jj = lerp(cx[j], cy[j], k); o[n] = [mm[0], mm[1], jj[0], jj[1], lerp(a[4] ?? null, b[4] ?? null, k)]; } });
    if (x.s || y.s) o.s = lerp(cx.s, cy.s, k);
    return o;
  }
  const pt = (o, r) => (Array.isArray(r) ? r : o[r] || [0, 0]);
  function materiel(o, m) {
    const [t, a, b, c] = m, x = pt(o, a);
    if (t === 'l') return li(m[1].map((r) => pt(o, r)), CO.mat, m[2] || 6);
    if (t === 'e') return li([x, pt(o, b)], CO.mat, 3);
    if (t === 'bloc') return `<rect x="${f1(a)}" y="${f1(b)}" width="${f1(c)}" height="${f1(m[4])}" rx="5" fill="${CO.clair}" stroke="${CO.mat}" stroke-width="3"/>`;
    if (t === 'mur') return `<rect x="${f1(a)}" y="12" width="${f1(b || 9)}" height="${SOL - 12}" rx="3" fill="${CO.mat}"/>`;
    if (t === 'fond') return `<rect x="70" y="10" width="180" height="${SOL - 10}" rx="6" fill="${CO.clair}"/>`;
    if (t === 'balle') return rd(x, b || 14, CO.mat);
    if (t === 'roue') return rd(x, b || 18, CO.mat, false);
    if (t === 'dome') return `<path d="M${f1(a - 30)} ${SOL} Q${f1(a)} ${f1(SOL - 2 * b)} ${f1(a + 30)} ${SOL} Z" fill="${CO.clair}" stroke="${CO.mat}" stroke-width="3" stroke-linejoin="round"/>`;
    if (t === 'halt') { const an = (b || 0) * RAD, u = [Math.cos(an), Math.sin(an)], n = [-u[1], u[0]], q = (i, j) => [x[0] + u[0] * i + n[0] * j, x[1] + u[1] * i + n[1] * j]; return li([q(-12, 0), q(12, 0)], CO.mat, 5) + li([q(-12, -7), q(-12, 7)], CO.mat, 7) + li([q(12, -7), q(12, 7)], CO.mat, 7); }
    if (t === 'kb') { let an = 0; if (b === 'bras') { const c0 = o['c' + a.slice(1)] || o.s; an = Math.atan2(x[1] - c0[1], x[0] - c0[0]) - Math.PI / 2; } else if (b) an = b * RAD; const v = (i, j) => [x[0] + i * Math.cos(an) - j * Math.sin(an), x[1] + i * Math.sin(an) + j * Math.cos(an)]; return `<path d="M${P(v(-6, 10))} Q${P(v(-9, -4))} ${P(v(0, -4))} Q${P(v(9, -4))} ${P(v(6, 10))}" fill="none" stroke="${CO.mat}" stroke-width="4.5"/>` + rd(v(0, 18), 11, CO.mat); }
    if (t === 'plaque') return li([[x[0] + b, x[1] - 21], [x[0] + b, x[1] + 21]], CO.mat, 13);
    if (t === 'disque') return rd(x, b || 17, CO.mat) + rd(x, 4, '#FFFFFF');
    return '';
  }
  const fleche = (f, coul = CO.fl) => { const [x1, y1, cx, cy, x2, y2] = f, a = Math.atan2(y2 - cy, x2 - cx), p = (k) => [x2 - 12 * Math.cos(a + k), y2 - 12 * Math.sin(a + k)]; return `<path d="M${P([x1, y1])} Q${P([cx, cy])} ${P([x2, y2])} M${P(p(0.6))} L${P([x2, y2])} L${P(p(-0.6))}" fill="none" stroke="${coul}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`; };
  function corps(o) {
    const face = o.d === 0, l1 = o.x ? CO.loin : CO.pres, l2 = face || o.x ? CO.pres : CO.loin, out = { loin: '', pres: '', tronc: '' };
    const pied = (p, f, k, c) => { if (!p) return ''; const an = (f || 0) * RAD, s = face ? k : o.d; return f === 999 ? '' : li([[p[0] - 2 * s * Math.cos(an) - 3 * Math.sin(an), p[1] + 3], [p[0] + (face ? 8 : 12) * s * Math.cos(an), p[1] + 3 + 12 * Math.sin(an)]], c, 7); };
    const jb = (B, g, p, f, k, c) => (p ? li([B, g, p], c, 9) + pied(p, f, k, c) : ''), br = (S, c0, m, c, av) => (m ? (av ? li([mil(S, c0), c0, m], CO.fond, 13) : '') + li([S, c0, m], c, 8) : '');
    const lj = face && o.q.jl ? CO.loin : l1, lk = face && o.q.kl ? CO.loin : l2, A = br(o.S1, o.c1, o.m1, l1, !o.x), Z = br(o.S2, o.c2, o.m2, l2, face || o.x), J = jb(o.B1, o.g1, o.p1, o.f1, -1, lj), K = jb(o.B2, o.g2, o.p2, o.f2, 1, lk);
    if (o.x) { out.loin = J + A; out.pres = K + Z; } else if (face) { out.loin = o.q.kl ? K + J : J + K; out.pres = A + Z; } else { out.loin = K + Z; out.pres = J + A; }
    if (face && Math.hypot(o.S1[0] - o.S2[0], o.S1[1] - o.S2[1]) > 1) out.tronc = `<path d="M${P(o.S1)} L${P(o.S2)} L${P(o.B2)} L${P(o.B1)} Z" fill="${CO.pres}" stroke="${CO.pres}" stroke-width="8" stroke-linejoin="round"/>`;
    else { const n = [Math.cos(o.T), Math.sin(o.T)], c = [(o.s[0] + o.b[0]) / 2 + n[0] * o.c, (o.s[1] + o.b[1]) / 2 + n[1] * o.c]; out.tronc = `<path d="M${P(o.b)} Q${P(c)} ${P(o.s)}" fill="none" stroke="${CO.pres}" stroke-width="14" stroke-linecap="round"/>`; }
    if (!face && o.q.ep) out.tronc += li([o.S1, o.S2], CO.pres, 13);
    out.tete = (face ? rd(o.t, 14, CO.fond) : '') + rd(o.t, 11.5, CO.pres) + (face ? (o.q.n ? rd([o.t[0] + o.q.n * 11.5, o.t[1] + 1], 3.6, CO.pres) : '') : rd([o.t[0] + o.d * Math.cos(o.ta) * 11.5, o.t[1] + o.d * Math.sin(o.ta) * 11.5], 3.6, CO.pres));
    return out;
  }
  /* Vue du dessus : bassin (rb), épaules (re), mains A et Z */
  function dessus(q) {
    const c = q.b, rot = (a, x, y) => [c[0] + x * Math.cos(a) - y * Math.sin(a), c[1] + x * Math.sin(a) + y * Math.cos(a)], e = (q.re || 0) * RAD, b = (q.rb || 0) * RAD;
    const o = { m1: q.A && rot(e, q.A[0], q.A[1]), m2: q.Z && rot(e, q.Z[0], q.Z[1]), S1: rot(e, -26, 0), S2: rot(e, 26, 0), H1: rot(b, -20, 0), H2: rot(b, 20, 0) };
    o.mm = o.m1 && o.m2 && mil(o.m1, o.m2); const co = (m, k) => rot(e, m[2], m[3]);
    o.svg = li([rot(b, -17, 8), rot(b, 17, 8)], CO.loin, 26) + li([rot(b, -12, -2), rot(b, -12, -14)], CO.loin, 9) + li([rot(b, 12, -2), rot(b, 12, -14)], CO.loin, 9) + li([o.S1, o.S2], CO.pres, 17) + li([o.S1, co(q.A), o.m1], CO.pres, 8) + li([o.S2, co(q.Z), o.m2], CO.pres, 8) + rd(c, 13, CO.pres) + rd(rot(e * 0.6, 0, -14), 4, CO.pres) + `<circle cx="${f1(c[0])}" cy="${f1(c[1])}" r="13" fill="none" stroke="#fff" stroke-width="2"/>`;
    return o;
  }
  function image(D, q, fl, esc, en) {
    let h = '';
    if (D.haut) { const o = dessus(q); h = (D.m || []).map((m) => materiel(o, m)).join('') + o.svg; } else {
      const o = calcule(q), c = corps(o), av = (D.m || []).filter((m) => m[m.length - 1] !== 'av' && (m[m.length - 1] !== 'pr' || o.x)).map((m) => materiel(o, m)).join(''), ap = (D.m || []).filter((m) => m[m.length - 1] === 'av' || (m[m.length - 1] === 'pr' && !o.x)).map((m) => materiel(o, m)).join('');
      h = `<path d="M10 ${SOL + 2} H310" stroke="${CO.sol}" stroke-width="3" stroke-linecap="round"/>` + av + c.loin + (o.d === 0 && D.bras ? c.pres + c.tronc : c.tronc + c.pres) + c.tete + ap;
    }
    h += fl ? (q.f || D.f || []).map((x) => fleche(x)).join('') : '';
    return D.zoom ? `<g transform="translate(160 118) scale(${f1(D.zoom)}) translate(-160 -118)">${h}</g>` : h;
  }
  const svg = (h, l, c = '') => `<svg class="${c}" viewBox="0 0 320 220" role="img" aria-label="${l}">${h}</svg>`;

  const chaise = [['l', [[110, 158], [150, 158]], 8], ['l', [[130, 158], [130, SOL]], 6]];
  /* ---------- Positions ---------- */
  const E = {
    'Rameur': { v: 1, p: [{ d: 1, b: [146, 164], t: 22, A: [210, 134], Z: [210, 134], J: [188, 178, null, null, -40], K: [188, 178, null, null, -40] }, { d: 1, b: [110, 164], t: 12, A: [173, 130], Z: [173, 130], J: [188, 178, null, null, -40], K: [188, 178, null, null, -40] }, { d: 1, b: [110, 164], t: -18, A: [122, 134], Z: [122, 134], J: [188, 178, null, null, -40], K: [188, 178, null, null, -40] }], m: [['l', [[84, 184], [262, 184]], 6], ['l', [[92, 184], [92, 204]], 6], ['l', [[248, 184], [248, 204]], 6], ['roue', [256, 154], 24], ['l', [[196, 166], [206, 190]], 6], ['e', [240, 138], 'm1'], ['balle', 'm1', 6, 'av']], l: [['Ramassé', 'Catch'], ['Jambes', 'Legs'], ['Dos puis bras', 'Back, then arms']] },
    'Rotation externe élastique': { p: [{ b: [160, 119], A: [168, 98, 141, 100], Z: [177, 117, 196, 98], J: [148, 198], K: [172, 198] }, { b: [160, 119], A: [112, 96, 141, 100], Z: [177, 117, 196, 98], J: [148, 198], K: [172, 198] }], m: [['mur', 276, 7], ['e', [276, 98], 'm1', 'av']], f: [[160, 140, 134, 146, 110, 122]] },
    'Face Pull': { p: [{ d: 1, b: [128, 119], t: -4, A: [180, 62], Z: [178, 62], J: [142, 198], K: [114, 198] }, { d: 1, b: [128, 119], t: -4, A: [128, 40, 104, 60], Z: [134, 38, 110, 56], J: [142, 198], K: [114, 198] }], m: [['mur', 280, 7], ['e', [280, 58], 'm1'], ['e', [280, 58], 'm2'], ['balle', 'm1', 5, 'av']], f: [[214, 34, 186, 26, 158, 32]] },
    'Wall Slides': { p: [{ b: [160, 119], A: [116, 62, 122, 90], Z: [204, 62, 198, 90], J: [148, 198], K: [172, 198] }, { b: [160, 119], A: [116, 26, 130, 49], Z: [204, 26, 190, 49], J: [148, 198], K: [172, 198] }], m: [['fond']], f: [[92, 84, 92, 60, 92, 32], [228, 84, 228, 60, 228, 32]] },
    'Dead Bug': { p: [{ d: 1, b: [170, 192], t: -90, A: [122, 138], Z: [124, 138], J: [210, 152, 170, 152], K: [212, 152, 172, 152] }, { d: 1, b: [170, 192], t: -90, A: [122, 138], Z: [70, 176], J: [248, 178], K: [212, 152, 172, 152] }], m: [], f: [[98, 134, 72, 138, 62, 158], [226, 138, 250, 142, 258, 162]] },
    'Thread the Needle': { p: [{ d: 1, b: [118, 152], s: [160, 172], A: [122, 190, 138, 182], Z: [196, 196], J: [80, 198, 118, 194, 999], K: [82, 198, 120, 194, 999], tt: [180, 184] }, { d: 1, b: [118, 152], s: [165, 146], A: [166, 91], Z: [168, 198, 0], J: [80, 198, 118, 194, 999], K: [82, 198, 120, 194, 999], h: -10 }], m: [], f: [[132, 128, 128, 100, 150, 84]], l: [['Bras sous le thorax', 'Arm under chest'], ['Ouverture', 'Open up']] },
    'Split Squat Backswing Load': { p: [
      { d: 1, b: [138, 123], t: 40, h: -8, ep: [2, 2], A: [176, 140], Z: [184, 140], J: [148, 198], K: [76, 170, null, null, 35] },
      { d: 1, b: [138, 123], t: 40, h: -8, ep: [9, 11], A: [146, 112, 134, 86], Z: [203, 146, 192, 122], J: [148, 198], K: [76, 170, null, null, 35] }],
      m: [['bloc', 44, 180, 50, 24], ['e', [150, 202], 'm1', 'av'], ['e', [150, 202], 'm2', 'av'], ['balle', [222, 200], 5]], f: [[180, 42, 144, 28, 116, 58], [214, 138, 226, 156, 224, 184]], l: [['Posture de golf, appui à droite', 'Golf posture, weight on right leg'], ['Droite tire, gauche vers la balle', 'Right pulls, left to the ball']], txt: ['Vu de profil, la balle devant toi', 'Side view, ball in front of you'] },
    'DC Décliné haltères': { p: [{ d: 1, b: [188, 144], t: -102, A: [141, 100], Z: [143, 100], J: [226, 184], K: [228, 184] }, { d: 1, b: [188, 144], t: -102, A: [158, 136, 160, 166], Z: [160, 136, 162, 166], J: [226, 184], K: [228, 184] }], m: [['l', [[212, 150], [100, 174]], 8], ['l', [[196, 156], [196, 204]], 6], ['l', [[116, 172], [116, 204]], 6], ['halt', 'm1', 0, 'av']], f: [[190, 96, 194, 112, 190, 130]], l: [['Haut', 'Top'], ['Bas', 'Bottom']] },
    'Landmine Press 1 bras': { p: [{ d: 1, b: [112, 119], t: 4, A: [134, 82], Z: [124, 116], J: [96, 198], K: [132, 198] }, { d: 1, b: [114, 119], t: 8, A: [166, 44], Z: [126, 116], J: [96, 198], K: [132, 198] }], m: [['l', [[302, 202], 'm1'], 6], ['balle', [302, 202], 6]], f: [[158, 88, 182, 78, 190, 54]] },
    'Tirage Vertical neutre': { p: [{ d: 1, b: [130, 152], t: -6, A: [146, 54], Z: [148, 54], J: [170, 198], K: [172, 198] }, { d: 1, b: [130, 152], t: -10, A: [146, 102], Z: [148, 102], J: [170, 198], K: [172, 198] }], m: [...chaise, ['l', [[146, 14], [262, 14], [262, 204]], 6], ['e', [147, 14], 'm1'], ['l', [[152, 148], [186, 148]], 8], ['balle', 'm1', 6, 'av']], f: [[186, 50, 186, 74, 186, 100]] },
    'Rowing 1 bras': { p: [{ d: 1, b: [118, 119], t: 78, A: [166, 164], Z: [178, 158], J: [112, 198], K: [92, 156, 128, 156] }, { d: 1, b: [118, 119], t: 78, A: [138, 124, 139, 97], Z: [178, 158], J: [112, 198], K: [92, 156, 128, 156] }], m: [['bloc', 78, 162, 122, 9], ['l', [[90, 172], [90, 204]], 6], ['l', [[188, 172], [188, 204]], 6], ['halt', 'm1', 0, 'av']], f: [[196, 150, 200, 128, 178, 84]] },
    'Tirage horizontal 1 bras': { p: [{ d: 1, b: [122, 120], A: [172, 92], Z: [130, 118], J: [138, 198], K: [106, 198] }, { d: 1, b: [122, 120], A: [128, 104, 102, 94], Z: [130, 118], J: [138, 198], K: [106, 198] }], m: [['mur', 280, 7], ['e', [280, 150], 'm1'], ['balle', 'm1', 5, 'av']], f: [[190, 74, 168, 66, 146, 74]] },
    'Cable Pullover': { p: [{ d: 1, b: [110, 125], t: 26, A: [176, 42], Z: [178, 42], J: [118, 198], K: [120, 198] }, { d: 1, b: [110, 125], t: 26, A: [142, 135], Z: [144, 135], J: [118, 198], K: [120, 198] }], m: [['mur', 280, 7], ['e', [280, 20], 'm1'], ['balle', 'm1', 6, 'av']], f: [[202, 64, 206, 102, 172, 132]] },
    'Gorilla Row rotatif': { p: [{ d: 1, b: [120, 128], t: 75, A: [164, 170], Z: [180, 170], J: [130, 198], K: [140, 198] }, { d: 1, b: [120, 126], t: 66, A: [138, 136, 140, 94], Z: [180, 170], J: [130, 198], K: [140, 198] }], m: [['kb', [180, 175]], ['kb', 'm1', 0, 'av']], f: [[206, 150, 208, 118, 176, 76]] },
    'Pallof': { haut: 1, p: [{ b: [150, 140], A: [-5, -26, -34, -20], Z: [5, -26, 34, -20] }, { b: [150, 140], A: [-4, -78, -18, -42], Z: [4, -78, 18, -42] }], m: [['mur', 292, 8], ['e', [292, 88], 'mm'], ['balle', 'mm', 6]], f: [[112, 104, 110, 84, 112, 60]], txt: ["Vu du dessus : l'élastique tire sur le côté, tu résistes", 'Seen from above: the band pulls sideways, you resist'] },
    'Bird Dog': { p: [{ d: 1, b: [122, 154], s: [170, 148], A: [170, 199, 0], Z: [172, 199, 0], J: [84, 199, 122, 194, 999], K: [86, 199, 124, 194, 999] }, { d: 1, b: [122, 152], s: [170, 148], A: [225, 142], Z: [172, 199, 0], J: [84, 199, 122, 194, 999], K: [43, 146] }], m: [], f: [[200, 118, 218, 110, 238, 116], [84, 122, 66, 114, 46, 120]] },
    'Bird Dog Bosu': { p: [{ d: 1, b: [122, 136], s: [170, 146], A: [170, 199, 0], Z: [172, 199, 0], J: [86, 186, 122, 176, 999], K: [88, 186, 124, 176, 999], h: -10 }, { d: 1, b: [122, 136], s: [170, 144], A: [225, 138], Z: [172, 199, 0], J: [86, 186, 122, 176, 999], K: [43, 130], h: -10 }], m: [['dome', 116, 22]], f: [[200, 114, 218, 106, 238, 112], [84, 106, 66, 98, 46, 104]] },
    'TGU (Turkish Get-Up)': { v: 3, boucle: 0, p: [{ d: 1, b: [172, 192], t: -90, A: [124, 138], Z: [92, 199], J: [212, 198], K: [251, 196] }, { d: 1, b: [172, 190], t: -38, A: [142, 98], Z: [112, 199], J: [212, 198], K: [251, 196] }, { d: 1, b: [172, 164], t: -62, A: [130, 87], Z: [110, 199], J: [212, 198], K: [134, 199, 154, 194, 999] }, { d: 1, b: [150, 156], t: 0, A: [150, 54], Z: [142, 160], J: [190, 198], K: [106, 199, 144, 194, 999] }, { d: 1, b: [156, 119], t: 0, A: [156, 32], Z: [150, 124], J: [164, 198], K: [148, 198] }], m: [['balle', 'm1', 10, 'av']], l: [['Allongé', 'Lying'], ['Coude, main', 'Elbow, hand'], ['Jambe passée', 'Leg through'], ['Fente', 'Lunge'], ['Debout', 'Standing']] },
    "RDL barre chargée d'un côté": { v: 0, p: [
      { b: [160, 119], s: [160, 71], A: [138, 124, 136, 98], Z: [182, 124, 184, 98], J: [148, 198], K: [172, 198], o: [76, 126], u: [244, 126] },
      { b: [160, 124], s: [160, 118], r: 20, w: 9, tt: [160, 104], A: [133, 166, 135, 142], Z: [187, 166, 185, 142], J: [149, 198, 149, 162], K: [171, 198, 171, 162], o: [76, 168], u: [244, 168] }],
      m: [['l', ['o', 'u'], 5, 'av'], ['plaque', 'u', -12, 'av']], f: [[286, 104, 286, 130, 286, 164]], txt: ["Vu de face : un disque d'un seul côté, garde la barre à plat", 'Front view: plate on one side only, keep the bar level'] },
    'Suitcase Carry + pivot 180°': { p: [{ d: 1, b: [70, 121], A: [70, 128], Z: [80, 122], J: [54, 197], K: [88, 198] }, { d: 1, b: [226, 121], A: [226, 128], Z: [236, 122], J: [242, 198], K: [210, 197] }, { d: -1, x: 1, b: [226, 120], A: [226, 128], Z: [220, 122], J: [222, 198], K: [230, 198] }], m: [['kb', 'm1', 0, 'pr']], f: [[110, 60, 140, 60, 178, 60], [252, 34, 226, 8, 200, 34]], l: [['Départ', 'Start'], ['Marche', 'Walk'], ['Pivot 180°', '180° pivot']] },
    'Planche latérale hip dip': { p: [{ r: 0, w: 0, d: 0, b: [142, 193], s: [188, 172], A: [214, 198, 188, 198], Z: [188, 117], J: [64, 197, 0], K: [64, 197, 0] }, { r: 0, w: 0, d: 0, b: [141, 174], s: [188, 169], A: [214, 198, 188, 197], Z: [188, 114], J: [64, 197, 0], K: [64, 197, 0] }], m: [], f: [[141, 154, 141, 142, 141, 124]], l: [['Bassin bas', 'Hips low'], ['Bassin haut', 'Hips high']] },
    'Reverse Lunge + Twist': { p: [{ d: 1, b: [160, 119], A: [180, 90], Z: [180, 90], J: [160, 198], K: [162, 198] }, { d: 1, b: [134, 156], t: 2, A: [156, 126], Z: [156, 126], J: [164, 198], K: [90, 194, 126, 194, 40] }, { d: 1, b: [134, 156], t: 2, A: [128, 128, 112, 124], Z: [130, 128, 152, 122], J: [164, 198], K: [90, 194, 126, 194, 40] }], m: [['balle', 'mm', 10, 'av']], f: [[162, 80, 136, 70, 108, 84]], l: [['Debout', 'Standing'], ['Fente arrière', 'Lunge back'], ['Rotation', 'Twist']] },
    'Chaise lombaire': { p: [{ d: 1, b: [142, 130], t: 135, A: [160, 158, 180, 148], Z: [162, 158, 182, 150], J: [86, 187, null, null, 45], K: [88, 187, null, null, 45] }, { d: 1, b: [142, 130], t: 45, A: [176, 118, 188, 104], Z: [178, 118, 190, 106], J: [86, 187, null, null, 45], K: [88, 187, null, null, 45] }], m: [['l', [[150, 144], [128, 166]], 12], ['l', [[138, 156], [176, 204]], 6], ['l', [[138, 156], [70, 204], [190, 204]], 6]], f: [[214, 160, 236, 124, 214, 92]], l: [['Bas', 'Bottom'], ['Haut, corps aligné', 'Top, body in line']] },
    'Landmine Rotation stance étroit': { v: 0, p: [{ b: [160, 120], r: 10, A: [106, 108, 126, 90], Z: [112, 104, 142, 90], J: [150, 198], K: [170, 198] }, { b: [160, 120], r: 15, A: [156, 40, 144, 56], Z: [164, 40, 176, 56], J: [150, 198], K: [170, 198], tt: [160, 62] }, { b: [160, 120], r: 10, A: [208, 104, 178, 90], Z: [214, 108, 194, 90], J: [150, 198], K: [170, 198] }], m: [['l', [[160, 208], 'mm'], 6, 'av'], ['balle', [160, 208], 6, 'av']], f: [[92, 84, 160, -8, 228, 84]], l: [['Un côté', 'One side'], ['Centre', 'Centre'], ["L'autre côté", 'Other side']] },
    'Goblet Squat': { p: [{ d: 1, b: [134, 119], t: 2, A: [155, 86], Z: [155, 86], J: [136, 198], K: [138, 198] }, { d: 1, b: [106, 162], t: 26, A: [146, 134], Z: [146, 134], J: [136, 198], K: [138, 198] }], m: [['kb', 'mm', 0, 'av']], f: [[206, 100, 206, 124, 206, 154]] },
    'Gladiator Deadlift': { v: 4, cycle: 1, p: [
      { b: [160, 119], s: [160, 71], A: [138, 124, 137, 98], Z: [182, 124, 183, 98], J: [148, 198], K: [172, 198], o: [198, 172], u: [122, 172] },
      { b: [160, 124], s: [160, 118], r: 19, q: 8, w: 10, tt: [160, 104], A: [197, 171, 174, 146], Z: [186, 142, 196, 128], J: [148, 198], K: [172, 198], o: [198, 172], u: [122, 172], f: [[226, 116, 236, 144, 218, 168]] },
      { b: [160, 119], s: [160, 71], A: [181, 125, 160, 104], Z: [194, 118, 190, 94], J: [148, 198], K: [172, 198], o: [182, 126], u: [122, 172], f: [[234, 164, 234, 140, 234, 104]] },
      { b: [160, 124], s: [160, 118], r: 19, q: -8, w: 10, tt: [160, 104], A: [192, 158, 174, 140], Z: [123, 171, 146, 146], J: [148, 198], K: [172, 198], o: [193, 159], u: [122, 172], f: [[94, 116, 84, 144, 102, 168]] },
      { b: [160, 119], s: [160, 71], A: [181, 125, 162, 104], Z: [139, 125, 158, 104], J: [148, 198], K: [172, 198], o: [182, 126], u: [138, 126], f: [[234, 164, 234, 140, 234, 104]] },
      { b: [160, 124], s: [160, 118], r: 19, w: 10, tt: [160, 104], A: [197, 171, 176, 146], Z: [123, 171, 144, 146], J: [148, 198], K: [172, 198], o: [198, 172], u: [122, 172], f: [[234, 104, 234, 128, 234, 164]] }],
      m: [['kb', 'o', 0, 'av'], ['kb', 'u', 0, 'av']], l: [['Debout, une KB de chaque côté', 'Stand, one KB each side'], ['Une main prend la KB opposée', 'One hand takes the opposite KB'], ['Remonte avec la 1re', 'Stand up with the 1st'], ["L'autre main prend la 2e", 'Other hand takes the 2nd'], ['Remonte avec les deux', 'Stand up with both'], ['Repose les deux ensemble', 'Lower both together']], txt: ['Vu de face', 'Front view'] },
    'Fentes Bulgares': { p: [{ d: 1, b: [136, 126], t: 4, A: [140, 132], Z: [144, 132], J: [164, 198], K: [80, 160, null, null, 50] }, { d: 1, b: [128, 160], t: 10, A: [138, 166], Z: [142, 166], J: [164, 198], K: [80, 160, null, null, 50] }], m: [['bloc', 48, 168, 48, 36], ['halt', 'm1', 0, 'av']], f: [[206, 104, 206, 128, 206, 156]] },
    'Explosive Rotational Step-up': { v: 2, p: [
      { b: [166, 134], s: [170, 87], r: 10, n: 0.95, tt: [171, 67], A: [196, 124, 172, 116], Z: [200, 118, 194, 98], J: [146, 166, 142, 134], K: [204, 197, 186, 168], kl: 1 },
      { b: [154, 104], s: [155, 56], r: 15, n: 0, A: [151, 84, 136, 82], Z: [159, 84, 174, 82], J: [146, 166, 140, 136], K: [188, 162, 180, 128], kl: 1, f: [[236, 176, 236, 140, 236, 92]] },
      { b: [150, 90], s: [148, 42], r: 9, n: -0.9, tt: [147, 22], A: [104, 60, 120, 66], Z: [108, 54, 134, 62], J: [146, 166, 146, 128], K: [178, 134, 176, 100], kl: 1, f: [[196, 34, 152, -12, 106, 24], [236, 176, 236, 130, 236, 70]] }],
      m: [['bloc', 114, 172, 62, 32], ['balle', 'mm', 10, 'av']], l: [['Pied sur le banc, KB côté opposé', 'Foot on bench, KB on far side'], ['Pousse fort, monte', 'Push hard, drive up'], ["Buste tourné vers la jambe d'appui", 'Chest turned to standing leg']], txt: ["Vu de face : tu montes et tu tournes le buste en même temps", 'Front view: drive up and turn your chest at the same time'] },
    'Landmine SL Hip Thrust': { p: [{ d: 1, b: [142, 186], s: [104, 156], A: [142, 172], Z: [144, 172], J: [192, 198], K: [214, 168], tt: [87, 144] }, { d: 1, b: [152, 156], s: [104, 154], A: [146, 144], Z: [148, 144], J: [192, 198], K: [230, 148], tt: [85, 148] }], m: [['bloc', 66, 164, 46, 40], ['l', [[302, 202], 'b'], 6, 'av'], ['balle', [302, 202], 6]], f: [[168, 128, 168, 116, 168, 92]] },
    'Landmine Squat with Shift': { p: [{ b: [160, 128], s: [160, 80], A: [154, 102, 140, 108], Z: [166, 102, 180, 108], J: [118, 198], K: [202, 198] }, { b: [130, 162], s: [138, 115], A: [138, 137, 122, 142], Z: [148, 137, 162, 142], J: [118, 198], K: [202, 198] }], m: [['l', [[160, 208], 'mm'], 6, 'av'], ['balle', [160, 208], 6, 'av']], f: [[214, 84, 212, 112, 186, 136]] },
    'Landmine Curtsy Lunge': { p: [{ b: [160, 119], A: [154, 94, 140, 100], Z: [166, 94, 180, 100], J: [148, 198], K: [172, 198] }, { b: [160, 150], s: [160, 102], A: [154, 125, 140, 131], Z: [166, 125, 180, 131], J: [222, 192, 190, 184], K: [172, 198, 180, 166] , jl: 1 }], m: [['l', [[150, 208], 'mm'], 6, 'av'], ['balle', [150, 208], 6, 'av']], f: [[196, 122, 226, 134, 236, 164]] },
    'SL Glute Bridge': { p: [{ d: 1, b: [144, 192], s: [96, 192], A: [146, 199, 120, 198], Z: [146, 199, 120, 198], J: [182, 198], K: [220, 168], tt: [76, 190] }, { d: 1, b: [141, 172], s: [97, 190], A: [146, 199, 120, 198], Z: [146, 199, 120, 198], J: [182, 198], K: [215, 142], tt: [77, 191] }], m: [], f: [[141, 150, 141, 138, 141, 118]] },
    'Fente croisée poulie': { p: [{ b: [160, 119], A: [170, 108, 142, 104], Z: [180, 108, 188, 92], J: [148, 198], K: [172, 198] }, { b: [160, 148], s: [158, 101], r: 10, A: [156, 140, 140, 128], Z: [166, 140, 174, 122], J: [220, 192, 188, 182], K: [174, 198, 182, 166] , jl: 1 }], m: [['mur', 290, 7], ['e', [290, 118], 'mm', 'av'], ['balle', 'mm', 5, 'av']], f: [[200, 134, 228, 142, 238, 168], [196, 72, 160, 48, 122, 76]] },
    'Med Ball Throw mur': { v: 1, p: [{ b: [146, 134], s: [146, 87], r: 9, A: [100, 116, 122, 108], Z: [104, 112, 136, 106], J: [126, 198], K: [176, 198], o: [94, 114] }, { b: [162, 122], s: [166, 74], r: 9, A: [210, 88, 186, 90], Z: [214, 84, 194, 80], J: [130, 198], K: [180, 198], o: [226, 84] }, { b: [162, 122], s: [166, 74], r: 9, A: [210, 88, 186, 90], Z: [214, 84, 194, 80], J: [130, 198], K: [180, 198], o: [274, 80] }], m: [['mur', 290, 10], ['balle', 'o', 13, 'av']], f: [[100, 74, 160, 22, 234, 52]], l: [['Charge, flexion', 'Load, bend'], ['Pousse et lance', 'Push and throw'], ['Mur', 'Wall']] },
    'Broad Jump': { v: 1, p: [{ d: 1, b: [52, 154], t: 42, A: [40, 140], Z: [42, 140], J: [68, 198], K: [70, 198] }, { d: 1, b: [146, 104], t: 26, A: [212, 36], Z: [214, 38], J: [104, 158, null, null, 40], K: [108, 162, null, null, 40] }, { d: 1, b: [230, 156], t: 38, A: [300, 128], Z: [300, 126], J: [252, 198], K: [254, 198] }], m: [], f: [[92, 182, 150, 150, 214, 184]], l: [['Élan', 'Load'], ['Saut', 'Jump'], ['Réception', 'Landing']] },
    'Box Jump': { v: 1, p: [{ d: 1, b: [70, 154], t: 42, A: [58, 140], Z: [60, 140], J: [86, 198], K: [88, 198] }, { d: 1, b: [150, 100], t: 18, A: [200, 28], Z: [202, 30], J: [160, 148], K: [164, 150] }, { d: 1, b: [206, 118], t: 32, A: [276, 88], Z: [276, 86], J: [230, 152], K: [232, 152] }], m: [['bloc', 204, 158, 72, 46]], f: [[104, 168, 128, 124, 184, 142]], l: [['Élan', 'Load'], ['Saut', 'Jump'], ['Réception souple', 'Soft landing']] },
    'KB Swing 1 bras': { p: [{ d: 1, b: [112, 130], t: 62, A: [116, 146, 138, 130], Z: [142, 142], J: [136, 198], K: [138, 198] }, { d: 1, b: [136, 119], t: -3, A: [187, 78], Z: [116, 118], J: [136, 198], K: [138, 198] }], m: [['kb', 'm1', 'bras', 'av']], f: [[172, 172, 232, 160, 236, 106]] },
    'Ski Erg': { p: [{ d: 1, b: [140, 119], t: 5, A: [174, 29], Z: [176, 29], J: [144, 198], K: [146, 198] }, { d: 1, b: [118, 134], t: 52, A: [140, 152], Z: [142, 152], J: [144, 198], K: [146, 198] }], m: [['mur', 276, 10], ['e', [276, 18], 'm1'], ['balle', 'm1', 6, 'av']], f: [[214, 52, 224, 104, 182, 148]] },
    'Wall Ball': { v: 1, p: [{ d: 1, b: [96, 162], t: 24, A: [138, 128], Z: [138, 128], J: [126, 198], K: [128, 198], o: [146, 120] }, { d: 1, b: [126, 119], t: 4, A: [152, 24], Z: [152, 24], J: [126, 198], K: [128, 198], o: [162, 18] }, { d: 1, b: [126, 119], t: 4, A: [152, 24], Z: [152, 24], J: [126, 198], K: [128, 198], o: [268, 22] }], m: [['mur', 284, 10], ['balle', 'o', 14, 'av']], f: [[186, 130, 190, 90, 214, 46]], l: [['Squat', 'Squat'], ['Remonte', 'Drive up'], ['Lance', 'Throw']] },
    'Rotation thoracique bassin bloqué': { haut: 1, zoom: 1.6, p: [{ b: [160, 124], A: [18, -22, -28, -22], Z: [-18, -22, 28, -22] }, { b: [160, 124], re: 48, A: [18, -22, -28, -22], Z: [-18, -22, 28, -22] }], m: [], f: [[150, 74, 190, 66, 208, 96]], txt: ['Vu du dessus : les épaules tournent, le bassin (gris) non', 'Seen from above: shoulders turn, hips (grey) stay'] },
    'Squat Timing': { v: 2, cycle: 1, p: [
      { b: [160, 124], s: [160, 84], tt: [160, 66], A: [157, 136, 150, 110], Z: [163, 136, 170, 110], J: [138, 198, 144, 161], K: [182, 198, 176, 161] },
      { b: [160, 124], s: [161, 84], r: 10, q: 14, tt: [160, 66], A: [110, 92, 130, 106], Z: [112, 87, 142, 87], J: [138, 198, 144, 161], K: [182, 198, 176, 161], f: [[142, 146, 104, 142, 96, 110]] },
      { b: [160, 143], s: [161, 103], r: 9, q: 18, tt: [160, 85], A: [118, 80, 128, 108], Z: [122, 76, 146, 92], J: [138, 198, 125, 170], K: [182, 198, 195, 170], f: [[228, 110, 228, 126, 228, 152], [92, 110, 92, 126, 92, 152]] },
      { b: [167, 120], s: [161, 79], r: 13, q: -6, tt: [160, 61], A: [158, 131, 149, 105], Z: [164, 131, 172, 105], J: [138, 198, 150, 160], K: [182, 198, 180, 159], f: [[228, 150, 228, 168, 228, 196], [92, 150, 92, 168, 92, 196]] }],
      m: [['balle', [166, 208], 4]], l: [['Posture de golf, sans club', 'Golf posture, no club'], ["Bras gauche à l'horizontale", 'Left arm level'], ['Squat avant le sommet', 'Squat before the top'], ['Pousse dans le sol, bras vers la balle', 'Push the ground, arms to the ball']], txt: ['Vu de face, golfeur droitier', 'Face-on, right-handed golfer'] },
    'Hip Airplane': { p: [{ d: 1, b: [136, 122], s: [180, 104], A: [184, 156], Z: [178, 54], J: [58, 112], K: [140, 198] }, { d: 1, b: [136, 120], s: [180, 102], A: [178, 48], Z: [184, 155], J: [60, 94], K: [140, 198] }], m: [], f: [[216, 140, 242, 104, 214, 62], [98, 88, 92, 78, 96, 62]], l: [['Hanche fermée', 'Hip closed'], ['Hanche ouverte', 'Hip open']] },
    'Knee-to-wall': { p: [{ d: 1, b: [140, 158], A: [190, 122], Z: [192, 120], J: [178, 198, 178, 158], K: [92, 198, 130, 196, 40] }, { d: 1, b: [164, 156], t: 4, A: [208, 116], Z: [208, 114], J: [178, 198, 203, 166], K: [106, 198, 142, 194, 40] }], m: [['mur', 212, 10]], f: [[162, 134, 176, 134, 196, 142]], txt: ['Le talon reste au sol', 'Heel stays down'] },
    'Deep Squat Hold': { p: [{ b: [160, 122], A: [156, 96, 138, 98], Z: [164, 96, 182, 98], J: [130, 198], K: [190, 198] }, { b: [160, 174], s: [160, 126], A: [157, 146, 130, 158], Z: [163, 146, 190, 158], J: [130, 198, 116, 160], K: [190, 198, 204, 160] }], m: [], f: [[108, 144, 98, 144, 82, 144], [212, 144, 222, 144, 238, 144]] },
    'Hip 90/90 Lift': { p: [{ b: [150, 184], s: [148, 136], A: [116, 184], Z: [172, 172], kl: 1, J: [146, 201, 104, 194, 999], K: [218, 184, 202, 197, 999] }, { b: [150, 184], s: [148, 136], A: [116, 184], Z: [172, 172], kl: 1, J: [146, 201, 104, 194, 999], K: [220, 184, 202, 171, 999] }], m: [], f: [[238, 184, 238, 170, 238, 150]], l: [['Genou au sol', 'Knee down'], ['Genou soulevé', 'Knee lifted']] },
    'Lateral Band Walk': { v: 1, p: [{ b: [110, 130], J: [92, 198], K: [128, 198], A: [106, 104, 90, 108], Z: [114, 104, 130, 108] }, { b: [138, 132], J: [92, 198], K: [184, 198], A: [134, 106, 118, 110], Z: [142, 106, 158, 110] }, { b: [166, 130], J: [148, 198], K: [184, 198], A: [162, 104, 146, 108], Z: [170, 104, 186, 108] }], m: [['l', ['g1', 'g2'], 7, 'av']], f: [[206, 150, 226, 150, 252, 150]], l: [['Départ', 'Start'], ['Écarte', 'Step out'], ['Ramène', 'Step in']] },
    'Pigeon Pose': { p: [{ d: 1, b: [128, 186], t: 4, A: [160, 180], Z: [162, 180], J: [138, 199, 168, 192, 999], K: [48, 197, null, null, 999] }, { d: 1, b: [128, 186], t: 66, A: [218, 194], Z: [220, 194], J: [138, 199, 168, 192, 999], K: [48, 197, null, null, 999] }], m: [], f: [[166, 122, 200, 122, 214, 148]] },
    'Foam roller': { p: [{ d: 1, b: [172, 180], s: [126, 170], A: [104, 154, 120, 146], Z: [106, 154, 122, 146], J: [210, 198], K: [212, 198], tt: [107, 162] }, { d: 1, b: [146, 180], s: [100, 168], A: [78, 152, 94, 144], Z: [80, 152, 96, 144], J: [210, 198], K: [212, 198], tt: [81, 160] }], m: [['balle', [116, 192], 12]], f: [[176, 126, 150, 122, 116, 126], [120, 126, 150, 122, 180, 126]] },
    'Cat-Cow': { p: [{ d: 1, b: [118, 154], s: [166, 152], c: -30, h: 62, A: [166, 199, 0], Z: [168, 199, 0], J: [80, 199, 118, 194, 999], K: [82, 199, 120, 194, 999] }, { d: 1, b: [118, 150], s: [166, 148], c: 22, h: -50, A: [166, 199, 0], Z: [168, 199, 0], J: [80, 199, 118, 194, 999], K: [82, 199, 120, 194, 999] }], m: [], l: [['Dos rond (expire)', 'Round (exhale)'], ['Dos creux (inspire)', 'Arch (inhale)']] }
  };
  const net = (s) => String(s || '').replace(/^[★⚠\uFE0F ]+/, '').trim();
  const trouve = (nom, lex, l) => (l && l.dessin && typeof l.dessin === 'object' && Array.isArray(l.dessin.p) ? l.dessin : E[net(nom)] || E[net(lex)] || null);

  let boucle = 0;
  const arret = () => { cancelAnimationFrame(boucle); boucle = 0; };
  function html(D, esc, en) {
    const L = (f, e) => (en ? e : f), n = D.p.length, lib = (i) => (D.l && D.l[i] ? D.l[i][en ? 1 : 0] : i === 0 ? L('Départ', 'Start') : i === n - 1 ? L('Arrivée', 'Finish') : '');
    return `<button class="anim" type="button" aria-label="${L('Mettre en pause ou relancer le mouvement', 'Pause or play the movement')}">${svg(image(D, D.p[0], true, esc, en), L('Mouvement animé', 'Animated movement'), 'schema')}<span class="etat"></span></button>${D.txt ? `<p class="petit gris centre">${esc(D.txt[en ? 1 : 0])}</p>` : ''}
<div class="poses n${Math.min(n, 5)}">${D.p.map((q, i) => `<figure>${svg(image(D, q, !!q.f || (i === n - 1 && n < 3), esc, en), esc(lib(i)))}<figcaption><b>${i + 1}</b> ${esc(lib(i))}</figcaption></figure>`).join('')}</div>`;
  }
  function anime(racine, D, esc, en) {
    arret(); const b = racine.querySelector('.anim'); if (!b) return; const s = b.querySelector('svg'), n = D.p.length, et = b.querySelector('.etat');
    const PAUSE = 650, PAS = 950, N = D.cycle ? n : 2 * (n - 1), tour = N * (PAUSE + PAS); let t0 = null, acc = 0, marche = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const aff = () => { et.textContent = marche ? '' : en ? '▶ Play' : '▶ Voir le mouvement'; };
    const pose = (t) => { const k = Math.floor((t % tour) / (PAUSE + PAS)), r = Math.max(0, (t % tour) - k * (PAUSE + PAS) - PAUSE) / PAS, i = D.cycle ? k : k < n - 1 ? k : N - k, j = D.cycle ? (k + 1) % n : k < n - 1 ? k + 1 : N - k - 1, e = r < 0.5 ? 2 * r * r : 1 - 2 * (1 - r) * (1 - r); return entre2(D, D.p[i], D.p[j], e); };
    const f = (t) => { if (!b.isConnected) return arret(); if (t0 === null) t0 = t; if (marche) { s.innerHTML = image(D, pose(acc + t - t0), true, esc, en); boucle = requestAnimationFrame(f); } };
    b.onclick = () => { const t = performance.now(); if (marche) { acc += t0 === null ? 0 : t - t0; marche = false; arret(); } else { marche = true; t0 = null; boucle = requestAnimationFrame(f); } aff(); };
    aff(); if (marche) boucle = requestAnimationFrame(f);
  }
  const entre2 = (D, a, b, k) => { if (!D.haut) return entre(a, b, k); const o = {}; ['b', 'A', 'Z'].forEach((n) => { o[n] = lerp(a[n], b[n], k); }); ['re', 'rb'].forEach((n) => { o[n] = lerp(a[n] || 0, b[n] || 0, k); }); return o; };
  const vignette = (D) => { const q = D.p[D.v ?? D.p.length - 1]; return svg(image(D, q, false, String, false), '').replace('role="img" aria-label=""', 'aria-hidden="true"'); };
  return { trouve, vignette, html, anime, arret, liste: () => Object.keys(E), E, image, entre2 };
})();
