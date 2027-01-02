/* On Point — © Bastian MAS, tous droits réservés.
   Principe : le PROGRAMME (fichier du coach) et le JOURNAL (saisies de l'athlète) sont stockés séparément.
   Recharger un programme ne touche jamais au journal. */
'use strict';
const VERSION = '1.9.1';
const PFX = 'bmsuivi:';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Stockage ---------- */
const lire = (k, d) => { try { const v = localStorage.getItem(PFX + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const ecrire = (k, v) => {
  try { localStorage.setItem(PFX + k, JSON.stringify(v)); return true; }
  catch (e) { toast(L('Mémoire pleine : fais une sauvegarde.', 'Storage full: make a backup.')); return false; }
};
let R = lire('reglages', { athlete: null, langue: null });
let P = null, D = null; // programme, données
const vide = () => ({ journal: {}, mesures: [], archives: {}, ordre: {}, absences: {}, activites: [], habitudes: {} });
function ouvrirAthlete(id) {
  R.athlete = id; P = lire('prog:' + id, null); D = Object.assign(vide(), lire('data:' + id, {}));
  ecrire('reglages', R);
}
if (R.athlete) ouvrirAthlete(R.athlete);
const sauver = () => { D.maj = new Date().toISOString(); return ecrire('data:' + R.athlete, D); };
function copieInterne(motif) {
  if (!P || !D) return;
  const c = lire('copies:' + R.athlete, []);
  c.unshift({ date: new Date().toISOString(), motif, data: D });
  let n = 5;
  while (n > 0) { try { localStorage.setItem(PFX + 'copies:' + R.athlete, JSON.stringify(c.slice(0, n))); return; } catch (e) { n--; } }
}

/* ---------- Langue ---------- */
const lang = () => R.langue || (P && P.athlete.langue) || ((navigator.language || 'fr').startsWith('fr') ? 'fr' : 'en');
const en = () => lang() === 'en';
const jeune = () => !!(P && P.athlete.mode === 'jeune');
const L = (f, e) => (en() ? e : f);
const T = (x) => (x && typeof x === 'object' ? x[lang()] ?? x.fr : x) ?? '';
const nb = (n, d = 1) => { if (n === null || n === undefined || n === '') return ''; const s = String(Math.round(n * 10 ** d) / 10 ** d); return en() ? s : s.replace('.', ','); };
const mil = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, en() ? ',' : ' ');
const num = (s) => { const v = parseFloat(String(s ?? '').replace(',', '.').replace(/[^\d.]/g, '')); return Number.isFinite(v) ? v : null; };

/* Fourchette « 6-8 » : on calcule sur le plus petit nombre, jamais 68 */
const nbReps = (s) => { const m = /\d+/.exec(String(s ?? '')); return m ? +m[0] : null; };

/* ---------- Dates ---------- */
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const jourDe = (s) => { const [a, m, j] = s.split('-').map(Number); return new Date(a, m - 1, j, 12); };
const auj = () => iso(new Date());
const loc = () => (en() ? 'en-GB' : 'fr-FR');
const fmtD = (s, o) => jourDe(s).toLocaleDateString(loc(), o);
const long = (s) => fmtD(s, { weekday: 'long', day: 'numeric', month: 'long' });
const court = (s) => fmtD(s, { day: 'numeric', month: 'short' });
const ecart = (a, b) => Math.round((jourDe(b) - jourDe(a)) / 864e5);

/* ---------- Lecture du programme ---------- */
const COUL = { muscu: '#A9C5FA', wod: '#FFC09C', cardio: '#A9DFBE', mobilite: '#A9DFBE', reco: '#A9DFBE', proam: '#FFC09C', tour: '#CDB8F5', competition: '#CDB8F5', voyage: '#F3D98B', repos: '#DDE2EA' };
const semaine = (n) => P.semaines.find((s) => s.n === n);
/* Jours d'une semaine dans l'ordre choisi par le sportif. Le programme n'est jamais modifié : seul le déplacement est noté. */
const cleSem = (n) => P.bloc.id + '|S' + n;
function joursDe(s) {
  const o = (D.ordre || {})[cleSem(s.n)]; if (!o) return s.jours;
  return s.jours.map((j) => (o[j.date] && o[j.date] !== j.date ? { ...j, date: o[j.date], prevu: j.date } : j)).sort((x, y) => (x.date < y.date ? -1 : 1));
}
const FIXES = ['voyage', 'competition', 'tour', 'proam'];
const semCourante = () => { const a = auj(); return (P.semaines.find((s) => a >= s.debut && a <= s.fin) || (a < P.semaines[0].debut ? P.semaines[0] : P.semaines[P.semaines.length - 1])).n; };
const selon = (o, n) => Object.assign({}, o, (o.sem && o.sem[n]) || {});
const cle = (n, sid, bloc = P.bloc.id) => bloc + '|S' + n + '|' + sid;
const entree = (n, sid) => D.journal[cle(n, sid)];
function entreeOuCree(n, sid) {
  const k = cle(n, sid);
  if (!D.journal[k]) D.journal[k] = { bloc: P.bloc.id, sem: n, seance: sid, titre: T(P.seances[sid].titre), date: auj(), exos: {}, tous: true };
  D.journal[k].maj = new Date().toISOString();
  return D.journal[k];
}
const parDose = (d) => { const m = /^(\d+)\s*[×x]\s*([\d-]+)/.exec(T(d)); return m ? { series: +m[1], reps: m[2] } : { series: 1, reps: (/^\d+/.exec(T(d)) || [''])[0] }; };
/* Liste à plat des éléments à cocher d'une séance, pour une semaine */
function elements(sid, n) {
  const out = [];
  (P.seances[sid] ? P.seances[sid].blocs : []).forEach((b0) => {
    const b = selon(b0, n);
    (b.exos || []).forEach((e0) => { let e = selon(e0, n); const j = entree(n, sid), q = j && j.exos[sid + '.' + e.id], w = q && q.va && (e.variantes || {})[q.va]; if (w) e = Object.assign({}, e, w); out.push({ id: sid + '.' + e.id, e, b, exo: true }); });
    if (b.liste || b.texte) out.push({ id: sid + '.bloc.' + b.id, e: b, b, exo: false });
  });
  return out;
}
const suivis = (sid, n) => { const j = entree(n, sid), x = elements(sid, n).filter((z) => dansCourt(z.b.id, sid, n)), y = x.filter((z) => z.exo); return j && !j.tous && y.length ? y : x; };
/* Version courte : les blocs gardés sont choisis par le coach dans le fichier */
const enCourt = (sid, n) => { const j = entree(n, sid), k = P.seances[sid].court; return !!(k && j && j.court); };
const dansCourt = (bid, sid, n) => !enCourt(sid, n) || P.seances[sid].court.blocs.includes(bid);
const net0 = (x) => T(x).replace(/^[★⚠\uFE0F ]+/, '');
/* Ce qui n'a pas été coché dans une séance commencée ou terminée */
function oublis(sid, n) {
  const j = entree(n, sid); if (!j || !j.tous) return [];
  const x = suivis(sid, n), vu = (z) => j.exos[z.id] && (j.exos[z.id].ok || j.exos[z.id].exc); if (!j.fin && !x.some(vu)) return [];
  const m = new Map(); x.forEach((z) => { const k = m.get(z.b.id) || { b: z.b, l: [] }; k.l.push(z); m.set(z.b.id, k); });
  return [...m.values()].flatMap(({ b, l }) => { const r = l.filter((z) => !vu(z)); return !r.length ? [] : r.length === l.length ? [net0(b.nom)] : r.map((z) => net0(z.exo ? z.e.nom : b.nom)); });
}
/* Dernière charge connue sur une semaine précédente */
function precedente(id, n) {
  const [sid] = id.split('.');
  for (let k = n - 1; k >= 1; k--) {
    const j = entree(k, sid), x = j && j.exos[id];
    if (x && x.ok && !x.exc && !x.va && x.kg && x.kg.some((v) => v !== null)) return { sem: k, ...x };
  }
  return null;
}
/* Dernière charge du même exercice dans un bloc plus ancien : affichée pour repère, jamais préremplie */
function blocAvant(nom) {
  const net = (x) => x.replace(/[★⚠\uFE0F ]+/g, ' ').trim().toLowerCase(), c = net(T(nom)); let r = null;
  Object.values(D.journal).forEach((j) => { if (j.bloc !== P.bloc.id) Object.values(j.exos).forEach((x) => { if (x.ok && !x.exc && x.nom && net(x.nom) === c && x.kg && x.kg.some((v) => v !== null) && (!r || j.date >= r.date)) r = { date: j.date, bloc: j.bloc, ...x }; }); });
  return r;
}
function proposition(el, n) {
  const c = el.e.charge, p = precedente(el.id, n), pal = c.paliers || null;
  const r = parDose(el.e.dose), nbC = pal ? pal.length : 1;
  const arr = (v) => { const pas = c.pas || 0; return pas ? Math.round(v / pas) * pas : Math.round(v * 10) / 10; };
  const kg = Array.from({ length: nbC }, (_, i) => {
    if (c.regle === 'fixe') return Array.isArray(c.kg) ? c.kg[i] : c.kg;
    const v = p ? p.kg[i] ?? p.kg[0] : null;
    if (v === null || v === undefined) return null;
    return c.regle === 'pct' ? arr(v * (1 + (c.pct || 0) / 100)) : v;
  });
  return { kg, reps: pal ? pal.map(String) : [r.reps], prec: p };
}
const maxEst = (kg, reps) => kg * (1 + reps / 30);
/* Meilleure valeur d'un exercice : max estimé pour la force, charge sinon */
function valeur(x) {
  if (!x || !x.ok || x.exc || !x.kg) return null;
  let m = null;
  x.kg.forEach((k, i) => { if (k === null || k === undefined) return; const r = nbReps(x.reps && (x.reps[i] ?? x.reps[0])) || 1; const v = x.type === 'force' ? maxEst(k, r) : k; if (m === null || v > m.v) m = { v, kg: k, reps: r }; });
  return m;
}
function tonnageSeance(j) {
  if (!j) return 0;
  return Object.values(j.exos).reduce((a, x) => {
    if (!x.ok) return a;
    if (x.exc) return a + (x.exc.kg && x.exc.series && x.exc.reps ? x.exc.kg * x.exc.series * x.exc.reps * (x.ton || 1) : 0);
    if (!x.ton || !x.kg) return a;
    const pal = x.kg.length > 1;
    return a + x.kg.reduce((s, k, i) => s + (k || 0) * (nbReps(x.reps[i]) || 0) * (pal ? 1 : x.series || 1), 0) * x.ton;
  }, 0);
}
const avancement = (sid, n) => { const j = entree(n, sid), s = suivis(sid, n); return { fait: s.filter((x) => j && j.exos[x.id] && j.exos[x.id].ok).length, total: s.length, fini: !!(j && j.fin) }; };

/* ---------- État d'affichage ---------- */
const V = { ecran: 'jour', sem: null, sid: null, ns: null, prog: 0, bouge: false, mes: false, mesT: 0, per: 'semaine', exc: null, motif: 0, install: null, sansInstall: false };
const estInstallee = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const iOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- Schémas (dessins.js) ---------- */
const schemaDe = (nom, lex) => Dessins.trouve(T(nom).replace(/^(Min )?\w?\d?\w?\. /, ''), lex, (P.lexique || {})[lex]);
const vignette = (nom, lex, attr = '') => { const d = schemaDe(nom, lex); return d ? `<button class="vign" data-a="fiche" ${attr} aria-label="${L('Voir le mouvement : ', 'See the movement: ')}${esc(T(nom))}">${Dessins.vignette(d)}</button>` : ''; };

/* ---------- Icônes ---------- */
const I = (d, t = 20) => `<svg width="${t}" height="${t}" viewBox="0 0 20 20" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const IC = { g: 'M12 4 L6 10 L12 16', d: 'M8 4 L14 10 L8 16', x: 'M5 5 L15 15 M15 5 L5 15', ech: 'M4 7 H15 M12 4 L15 7 L12 10 M16 13 H5 M8 10 L5 13 L8 16', menu: 'M4 6 H16 M4 10 H16 M4 14 H16' };
const chronoI = '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 1.5 H10 M8 4 V9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="9" r="5.6" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';

/* ---------- Écrans ---------- */
function entete() {
  return `<header class="tete"><img src="logo.svg" alt="" width="25" height="52"><div class="marque"><strong>Bastian MAS</strong><span>${L('Préparateur physique', 'Strength and conditioning')}</span></div>
<div class="langue" role="group" aria-label="Langue"><button data-a="lang" data-v="fr" aria-pressed="${!en()}">FR</button><button data-a="lang" data-v="en" aria-pressed="${en()}">EN</button></div>
${P ? `<button class="carre" data-a="va" data-v="reglages" aria-label="${L('Réglages', 'Settings')}">${I(IC.menu)}</button>` : ''}</header>`;
}
function nav() {
  const c = { exception: 'seance', fin: 'seance', conseils: 'semaine', reglages: '' }[V.ecran] ?? V.ecran;
  return `<nav class="nav">${[['jour', L("Aujourd'hui", 'Today')], ['semaine', L('Semaine', 'Week')], ['seance', L('Séance', 'Session')], ['bilan', L('Bilan', 'Report')]].map(([k, t]) => `<button data-a="va" data-v="${k}" ${c === k ? 'aria-current="page"' : ''}>${t}</button>`).join('')}</nav>`;
}
const E = {
  chargement() {
    if (!estInstallee() && !V.sansInstall) {
      return `<div class="page plein"><h1 class="grand">${L("Installe l'appli", 'Install the app')}</h1>
<p>${L("Fais-le avant d'entrer tes données : l'icône et le navigateur ne partagent pas la même mémoire.", 'Do this before you log anything: the icon and the browser do not share the same storage.')}</p>
<ol class="etapes">${(iOS ? [L('Ouvre cette page dans Safari.', 'Open this page in Safari.'), L('Appuie sur le bouton Partager.', 'Tap the Share button.'), L("Choisis « Sur l'écran d'accueil ».", 'Choose "Add to Home Screen".'), L("Ouvre l'appli depuis sa nouvelle icône.", 'Open the app from its new icon.')] : [L('Ouvre cette page dans Chrome.', 'Open this page in Chrome.'), L("Appuie sur « Installer », ou menu ⋮ puis « Ajouter à l'écran d'accueil ».", 'Tap "Install", or menu ⋮ then "Add to Home screen".'), L("Ouvre l'appli depuis sa nouvelle icône.", 'Open the app from its new icon.')]).map((x, i) => `<li><b>${i + 1}</b><span>${x}</span></li>`).join('')}</ol>
<div class="bas">${V.install ? `<button class="btn fort" data-a="installer">${L('Installer', 'Install')}</button>` : ''}<button class="btn" data-a="sansInstall">${L('Continuer sans installer', 'Continue without installing')}</button></div></div>`;
    }
    return `<div class="page plein"><h1 class="grand">${L('Charge ton programme', 'Load your program')}</h1>
<ol class="etapes">${[L('Enregistre sur ton téléphone le fichier reçu.', 'Save the file you received to your phone.'), L('Appuie sur « Choisir mon fichier ».', 'Tap "Choose my file".'), L("Ta semaine et tes séances s'affichent.", 'Your week and sessions appear.')].map((x, i) => `<li><b>${i + 1}</b><span>${x}</span></li>`).join('')}</ol>
<div class="bas"><button class="btn fort" data-a="fichier">${L('Choisir mon fichier', 'Choose my file')}</button><button class="btn" data-a="fichier">${L('Restaurer une sauvegarde', 'Restore a backup')}</button></div></div>`;
  },

  jour() {
    const a = auj(), n = semCourante(), s = semaine(n), j = joursDe(s).find((x) => x.date === a);
    const suivant = P.semaines.flatMap((x) => joursDe(x).map((y) => ({ ...y, n: x.n }))).find((x) => x.date > a && x.seance);
    let haut;
    if (j && j.seance) {
      const av = avancement(j.seance, n), se = P.seances[j.seance];
      haut = `<div><p class="gris">${esc(P.athlete.prenom)}, ${long(a)}</p><h1>${esc(T(se.titre))}</h1></div><p class="consigne">${esc(T(s.consigne))}</p>
<button class="btn fort" data-a="commence" data-s="${j.seance}" data-n="${n}">${av.fini ? L('Revoir la séance', 'Review session') : av.fait ? L('Reprendre la séance', 'Resume session') + ` (${av.fait}/${av.total})` : L('Commencer la séance', 'Start session')}</button>${av.fait || av.fini ? '' : `<button class="btn" data-a="bouge" data-d="${a}" data-n="${n}">${L("Pas possible aujourd'hui ? Déplacer", 'Not possible today? Move it')}</button>`}`;
    } else {
      const fini = a > P.semaines[P.semaines.length - 1].fin;
      haut = `<div><p class="gris">${esc(P.athlete.prenom)}, ${long(a)}</p><h1>${fini ? L('Bloc terminé', 'Block complete') : j ? esc(T(j.titre)) : L('Le bloc commence bientôt', 'Your block starts soon')}</h1></div>
${j && j.note ? `<p class="consigne">${esc(T(j.note))}</p>` : ''}${fini ? `<button class="btn fort" data-a="va" data-v="bilan">${L('Envoyer mon bilan', 'Send my report')}</button>` : suivant ? `<button class="btn" data-a="ouvre" data-s="${suivant.seance}" data-n="${suivant.n}">${L('Prochaine séance : ', 'Next session: ')}${esc(T(suivant.titre))}, ${court(suivant.date)}</button>` : ''}`;
    }
    return `<div class="page">${haut}${aCote()}<section><h2>${L('Cette semaine', 'This week')}</h2><div class="mini">${joursDe(s).map((x) => { const f = x.seance && avancement(x.seance, n).fini; return `<button ${x.seance ? `data-a="ouvre" data-s="${x.seance}" data-n="${n}"` : 'disabled'} class="${x.date === a ? 'ici' : ''}" aria-label="${esc(long(x.date) + ', ' + T(x.titre) + (f ? L(', faite', ', done') : ''))}"><span>${fmtD(x.date, { weekday: 'short' }).replace('.', '')}</span><b>${jourDe(x.date).getDate()}</b><i style="background:${COUL[x.type] || COUL.repos}"></i><em>${f ? '✓' : ''}</em></button>`; }).join('')}</div>
${P.rappel && !(P.habitudes || []).length ? `<p class="petit">★ ${esc(T(P.rappel))}</p>` : ''}</section></div>`;
  },

  semaine() {
    const n = V.sem ?? semCourante(), s = semaine(n), a = auj(), i = P.semaines.indexOf(s);
    const comp = (P.competitions || []).filter((c) => c.debut >= a).sort((x, y) => (x.debut < y.debut ? -1 : 1))[0];
    return `<div class="page"><div class="semtete"><button class="carre" data-a="sem" data-v="-1" ${i ? '' : 'disabled'} aria-label="${L('Semaine précédente', 'Previous week')}">${I(IC.g)}</button><div><h1>${L('Semaine', 'Week')} ${n}</h1><p class="gris">${court(s.debut)} ${L('au', 'to')} ${court(s.fin)}</p></div><button class="carre" data-a="sem" data-v="1" ${i < P.semaines.length - 1 ? '' : 'disabled'} aria-label="${L('Semaine suivante', 'Next week')}">${I(IC.d)}</button></div>
<p class="consigne">${esc(T(s.consigne))}</p>
${V.bouge ? `<p class="retenir">${L('Touche la séance à déplacer.', 'Tap the session you want to move.')}</p>` : ''}<div class="jours">${joursDe(s).map((x) => { const av = x.seance ? avancement(x.seance, n) : null, ab = x.seance && absence(n, x.seance); const dans = `<span class="date">${fmtD(x.date, { weekday: 'short' }).replace('.', '')}<b>${jourDe(x.date).getDate()}</b></span><i style="background:${COUL[x.type] || COUL.repos}"></i><span class="quoi"><strong>${esc(T(x.titre))}</strong><small>${esc(T(x.note))}</small>${x.prevu && x.seance ? `<small class="deplace">${L('Déplacée, prévue ', 'Moved, planned ')}${fmtD(x.prevu, { weekday: 'long' })}</small>` : ''}${ab && !av.fait ? `<small class="deplace">${L('Non faite : ', 'Not done: ')}${esc(ab)}</small>` : ''}</span>`; if (!x.seance) return `<div class="${x.date === a ? 'ici' : ''}">${dans}<span></span></div>`; const fige = V.bouge && (av.fini || av.fait === av.total); return `<button class="${x.date === a ? 'ici' : ''}" ${fige ? 'disabled' : ''} data-a="${V.bouge ? 'bouge' : 'ouvre'}" data-d="${x.date}" data-s="${x.seance}" data-n="${n}">${dans}<span class="etat">${av.fini ? '<b class="fait">✓</b>' : V.bouge ? I(IC.ech, 18) : av.fait ? av.fait + '/' + av.total : I(IC.d, 16)}</span></button>`; }).join('')}</div>
<div class="${V.bouge && D.ordre[cleSem(n)] ? 'g2' : ''}"><button class="btn ${V.bouge ? 'fort' : ''}" data-a="modeBouge">${V.bouge ? L('Terminé', 'Done') : L('Déplacer une séance', 'Move a session')}</button>${V.bouge && D.ordre[cleSem(n)] ? `<button class="btn" data-a="ordrePrevu" data-n="${n}">${L("Revenir à l'ordre prévu", 'Back to planned order')}</button>` : ''}</div>
${(P.conseils || P.axes) ? `<button class="btn" data-a="va" data-v="conseils">${L('Consignes du bloc et axes du coach', 'Block guidelines and coach focus')}</button>` : ''}
<div class="macro"><p><strong>${esc(T(P.bloc.nom))}${P.bloc.objectif ? ', ' + esc(T(P.bloc.objectif).toLowerCase()) : ''}</strong></p><div>${P.semaines.map((x) => `<i class="${x.n === n ? 'ici' : ''}"></i>`).join('')}</div>
${comp ? `<p><strong>${esc(T(comp.nom))}</strong><span>${L('dans', 'in')} ${ecart(a, comp.debut)} ${L('jours', 'days')}</span></p>` : ''}</div></div>`;
  },

  conseils() {
    const li = (t, x) => (x && x.length ? `<section><h2>${t}</h2>${x.map((c) => `<p class="ligne">${esc(T(c))}</p>`).join('')}</section>` : '');
    return `<div class="page"><h1>${L('Consignes du bloc', 'Block guidelines')}</h1>${li(L('Conseils', 'Advice'), P.conseils)}${li(L('Les axes du coach ★', 'Coach focus ★'), P.axes)}<button class="btn" data-a="va" data-v="semaine">${L('Fermer', 'Close')}</button></div>`;
  },

  seance() {
    if (!V.sid) { const n = semCourante(), s = semaine(n), a = auj(); const js = joursDe(s), j = js.find((x) => x.date === a && x.seance) || js.find((x) => x.seance && !avancement(x.seance, n).fini) || js.find((x) => x.seance); V.sid = j.seance; V.ns = n; }
    const { sid, ns: n } = V, se = P.seances[sid], j = entree(n, sid), av = avancement(sid, n);
    const ck = sid + n; if (V.ouvertCle !== ck) { V.ouvertCle = ck; const k = se.blocs.findIndex((b) => dansCourt(b.id, sid, n) && !etatBloc(selon(b, n), sid, n).fini); V.ouvert = k < 0 ? null : k; }
    const connus = new Set(elements(sid, n).map((x) => x.id));
    const anciens = j ? Object.entries(j.exos).filter(([id, x]) => !connus.has(id) && x.ok && x.nom) : [];
    return `<div class="page"><div><h1>${esc(T(se.titre))}</h1><p>${esc(T(se.sous))}</p><p class="petit gris">${esc((se.infos || []).map(T).join('. '))}</p>
<p class="gris suivi" id="avance">${texteAvance(sid, n)}</p><div class="barre"><i id="barre" style="width:${av.total ? (av.fait / av.total) * 100 : 0}%"></i></div></div>${carteForme(n, sid)}
${se.court && !av.fini ? `<button class="btn" data-a="court" aria-pressed="${enCourt(sid, n)}">${enCourt(sid, n) ? L('Revenir à la séance complète', 'Back to the full session') : L('Peu de temps ? Version courte', 'Short on time? Short version') + (se.court.duree ? ', ' + esc(T(se.court.duree)) : '')}</button>` : ''}${se.blocs.map((b0, bi) => { if (!dansCourt(b0.id, sid, n)) return ''; const b = selon(b0, n), suiv = se.blocs.findIndex((z, k) => k > bi && dansCourt(z.id, sid, n)), et = etatBloc(b, sid, n), ou = V.ouvert === bi; return `<section class="bloc" id="bl${bi}"><div class="btete" style="background:${esc(b.couleur || '#D6E4FF')}"><button class="volet" data-a="volet" data-b="${bi}" aria-expanded="${ou}"><span class="bnom">${esc(T(b.nom))}<i class="bfait" ${et.fini ? '' : 'hidden'}>✓</i></span><small class="long" ${ou ? '' : 'hidden'}>${esc(T(b.info))}</small><small class="court" ${ou ? 'hidden' : ''}>${esc(et.resume)}</small></button>${b.chrono ? `<button class="chrono" data-a="chrono" data-b="${bi}" data-c="${sid + n}|${bi}" data-s="${duree0(b.chrono)}" id="ch${bi}" ${ou ? '' : 'hidden'} aria-label="${L('Lancer le chrono', 'Start timer')}">${chronoI}<span>${mmss(duree0(b.chrono))}</span></button>` : ''}</div>
<div class="bcorps" ${ou ? '' : 'hidden'}>${elements(sid, n).filter((x) => x.b.id === b.id).map((x) => `<div class="exo" data-id="${esc(x.id)}">${carte(x, n)}</div>`).join('')}${suiv > 0 ? `<button class="btn suite" data-a="volet" data-b="${suiv}">${L('Suite : ', 'Next: ')}${esc(T(se.blocs[suiv].nom))}</button>` : ''}</div></section>`; }).join('')}
${anciens.length ? `<section class="bloc"><div class="btete" style="background:#EEF1F5"><div><h2>${L('Déjà fait avant la mise à jour', 'Done before the update')}</h2><p>${L('Ces exercices ne sont plus au programme. Tes données sont gardées.', 'No longer in the program. Your data is kept.')}</p></div></div>${anciens.map(([, x]) => `<p class="ligne"><strong>${esc(x.nom)}</strong> ${esc(resumeExo(x))}</p>`).join('')}</section>` : ''}
<label class="rem">${L('Une remarque ?', 'Any comment?')}<textarea id="rem" rows="3" placeholder="${L('Facultatif', 'Optional')}">${esc(j && j.rem)}</textarea></label>
<button class="btn fort" data-a="terminer">${j && j.fin ? L('Enregistrer les changements', 'Save changes') : L('Terminer la séance', 'Finish session')}</button></div>`;
  },

  exception() {
    const x = elements(V.sid, V.ns).find((y) => y.id === V.exc); if (!x) { V.ecran = 'seance'; return E.seance(); }
    const j = entree(V.ns, V.sid), q = (j && j.exos[x.id] && j.exos[x.id].exc) || {}, d = parDose(x.e.dose);
    const M = motifs(), vaa = j && j.exos[x.id] && j.exos[x.id].va;
    return `<div class="page plein"><div><h1>${L('Changer un exercice', 'Change an exercise')}</h1><p>${L('Prévu : ', 'Planned: ')}${esc(T(x.e.nom))}, ${esc(T(x.e.dose))}. ${L("Le changement ne vaut que pour cette séance.", 'The change applies to this session only.')}</p></div>
${x.e.variantes ? `<div class="vars"><h2>${L('Prévu par ton coach', 'Planned by your coach')}</h2>${[['facile', L('Plus facile', 'Easier')], ['dur', L('Plus dur', 'Harder')]].filter(([k]) => x.e.variantes[k]).map(([k, t]) => `<button class="btn" data-a="variante" data-v="${k}" aria-pressed="${vaa === k}">${t} : ${esc(T(x.e.variantes[k].nom))}</button>`).join('')}${vaa ? `<button class="btn" data-a="variante" data-v="">${L("Revenir à l'exercice prévu", 'Back to the planned exercise')}</button>` : ''}</div>` : ''}<div><h2>${L('Pourquoi ?', 'Why?')}</h2><div class="g2">${M.map((m, i) => `<button class="choix" data-a="motif" data-v="${i}" aria-pressed="${V.motif === i}">${m}</button>`).join('')}</div></div>
<div class="form"><h2>${L('Tu fais quoi à la place ?', 'What will you do instead?')}</h2><label>${L('Exercice', 'Exercise')}<input id="xn" value="${esc(q.nom)}" placeholder="${L('Ex. traction élastique', 'E.g. banded pull-up')}"></label>
<div class="g3"><label>${L('Séries', 'Sets')}<input id="xs" inputmode="numeric" value="${esc(q.series ?? d.series)}"></label><label>Reps<input id="xr" inputmode="numeric" value="${esc(q.reps ?? nbReps(d.reps) ?? '')}"></label><label>${L('Poids (kg)', 'Load (kg)')}<input id="xk" inputmode="decimal" value="${esc(q.kg ? nb(q.kg) : '')}" placeholder="–"></label></div></div>
<div class="bas"><button class="btn fort" data-a="remplacer">${L('Remplacer pour cette séance', 'Replace for this session')}</button><div class="g2"><button class="btn" data-a="passer">${L("Passer l'exercice", 'Skip exercise')}</button><button class="btn" data-a="va" data-v="seance">${L('Annuler', 'Cancel')}</button></div>${q.motif ? `<button class="btn" data-a="retablir">${L("Revenir à l'exercice prévu", 'Back to the planned exercise')}</button>` : ''}</div></div>`;
  },

  fin() {
    const j = entree(V.ns, V.sid), av = avancement(V.sid, V.ns), ton = tonnageSeance(j);
    const hausse = []; Object.entries(j.exos).forEach(([id, x]) => { const v = valeur(x), p = precedente(id, V.ns), w = p && valeur(p); if (v && w && v.v > w.v + 1e-9) hausse.push(x.nom); });
    const sc = Object.values(j.exos).filter((x) => x.score && (x.score.tours || x.score.reps)).map((x) => [x.nom, `${x.score.tours || 0} ${L('tours', 'rounds')} + ${x.score.reps || 0} reps`]);
    const li = [[L('Fait', 'Done'), av.fait + L(' sur ', ' of ') + av.total], ...(ton ? [[L('Tonnage', 'Volume load'), mil(ton) + ' kg']] : []), ...(hausse.length ? [[L('Exercices en progrès', 'Exercises up'), hausse.length]] : []), ...sc];
    li.splice(1, 0, ...(j.effort ? [[L('Difficulté, durée', 'Effort, duration'), `${jeune() ? VISAGES().find((v) => v[0] >= j.effort)[1] : j.effort + '/10'}, ${j.duree} min`], ...(jeune() ? [] : [[L('Charge', 'Load'), mil(charge(j))]])] : []), ...(totalForme(j) !== null ? [[L('Forme avant', 'Readiness before'), totalForme(j) + '/20']] : []));
    return `<div class="page plein"><div><h1 class="grand">${L('Séance terminée', 'Session complete')}</h1><p class="gris">${L('Bon travail ', 'Good work ')}${esc(P.athlete.prenom)}.</p></div><div class="table">${li.map(([a, b]) => `<p><span>${esc(a)}</span><strong>${esc(b)}</strong></p>`).join('')}</div>
<div class="vert"><h2>${L('Séance sauvegardée sur ton téléphone', 'Session saved on your phone')}</h2><p>${L('Garde aussi une copie dans ton cloud, au cas où tu changes de téléphone.', 'Keep a copy in your cloud too, in case you change phones.')}</p><button class="btn" data-a="sauvegarde">${L('Enregistrer dans mon cloud', 'Save to my cloud')}</button></div>
<div class="bas"><button class="btn fort" data-a="va" data-v="bilan">${L('Voir ma progression', 'See my progress')}</button></div></div>`;
  },

  bilan() {
    const pr = progression(), i = Math.min(V.prog, Math.max(0, pr.length - 1)), sel = pr[i], ton = tonnages();
    const tm = Math.max(1, ...ton.flatMap((t) => t.v.map((x) => x.kg)));
    return `<div class="page"><div><h1>${L('Bilan', 'Report')}</h1><p class="gris">${esc(T(P.bloc.nom))}, ${court(P.bloc.debut)} ${L('au', 'to')} ${court(P.bloc.fin)}</p></div>
<section><div class="g2"><button class="choix" data-a="per" data-v="semaine" aria-pressed="${V.per === 'semaine'}">${L('La semaine', 'This week')}</button><button class="choix" data-a="per" data-v="bloc" aria-pressed="${V.per === 'bloc'}">${L('Le bloc', 'This block')}</button></div>
${V.per === 'semaine' ? `<div class="gs">${P.semaines.map((s) => `<button class="choix" data-a="perS" data-v="${s.n}" aria-pressed="${(V.perS ?? semCourante()) === s.n}">${L('S', 'W')}${s.n}</button>`).join('')}</div>` : ''}
<div class="resume">${blocResume(semsBilan())}</div>
${(() => { const m = manquees(semsBilan()); return m.length ? `<p class="attention"><strong>${m.length} ${m.length > 1 ? L('séances non faites.', 'sessions not done.') : L('séance non faite.', 'session not done.')}</strong> ${m.every((x) => absence(x.n, x.seance)) ? L('Les raisons seront dans le bilan.', 'Your reasons will be in the report.') : L("Dis à ton coach pourquoi, ce sera dans le bilan.", 'Tell your coach why. It goes in the report.')}</p><button class="btn" data-a="raisons">${m.every((x) => absence(x.n, x.seance)) ? L('Modifier les raisons', 'Edit reasons') : L('Donner la raison', 'Give the reason')}</button>` : ''; })()}
<button class="btn fort" data-a="pdf">${L('Créer et partager le PDF', 'Create and share PDF')}</button></section>
${(P.mesures || []).length ? `<section><h2>${L('Mesures', 'Measurements')}</h2>${P.mesures.map((m) => { const v = D.mesures.filter((x) => x.id === m.id).sort((a, b) => (a.date < b.date ? 1 : -1)); return `<div class="mesure"><div><strong>${esc(T(m.nom))}</strong><small>${v[0] ? court(v[0].date) + (m.precision ? ', ' + esc(m.precision) : '') : L('Pas encore de mesure', 'Nothing logged yet')}</small></div><b>${v[0] ? nb(v[0].v, 2) + ' ' + esc(m.unite) : '–'}</b></div>${V.mes && v.length ? `<p class="histo">${v.map((x) => `<span>${court(x.date)} : ${nb(x.v, 2)} <button data-a="supMes" data-v="${D.mesures.indexOf(x)}" aria-label="${L('Supprimer', 'Delete')}">${I(IC.x, 14)}</button></span>`).join('')}</p>` : ''}`; }).join('')}
${V.mes ? `<div class="g2 ajout">${P.mesures.map((m, k) => `<button class="choix" data-a="mesT" data-v="${k}" aria-pressed="${V.mesT === k}">${esc(T(m.nom))}</button>`).join('')}<label>${esc(P.mesures[V.mesT].unite)}<input id="mv" inputmode="decimal"></label><label>Date<input id="md" type="date" value="${auj()}" max="${auj()}"></label><button class="btn fort" data-a="mesOk">${L('Enregistrer', 'Save')}</button><button class="btn" data-a="mes">${L('Fermer', 'Close')}</button></div>` : `<button class="btn" data-a="mes">${L('Ajouter ou corriger une mesure', 'Add or edit a measurement')}</button>`}</section>` : ''}
${progres()}${jeune() && !pr.length ? '' : `<section><button class="btn" data-a="detail" aria-expanded="${!!V.detail}">${V.detail ? L('Masquer le détail des charges', 'Hide load details') : L('Voir le détail des charges', 'Show load details')}</button></section>`}${V.detail ? `<section><h2>${L('Progression', 'Progress')}</h2>${pr.length ? `<p class="petit gris">${L('Force : max estimé. Autres : charge.', 'Strength: estimated max. Others: load.')}</p><div class="prog">${pr.map((p, k) => `<button data-a="prog" data-v="${k}" aria-pressed="${k === i}"><span>${esc(p.nom)}</span><span>${p.pts.length > 1 ? signe(p.d) + ' kg' : nb(p.pts[0].v) + ' kg'}</span><b class="${p.pts.length < 2 ? '' : p.d > 0 ? 'plus' : p.d < 0 ? 'moins' : ''}">${p.pts.length > 1 ? signe(p.pc) + L(' %', '%') : 'S' + p.pts[0].s}</b></button>`).join('')}</div>${sel && sel.pts.length > 1 ? courbe(sel) : ''}` : `<p class="vide">${L('Tes charges apparaîtront ici après ta première séance de muscu.', 'Your loads will appear here after your first strength session.')}</p>`}</section>
${ton.length ? `<section><h2>${L('Tonnage', 'Volume load')}</h2><p class="petit gris">${L("Sans le gainage. Il baisse quand les reps diminuent et que les charges montent : c'est prévu.", 'Core work not included. It drops when reps go down and loads go up. That is planned.')}</p>${ton.map((t) => `<h3>${esc(t.nom)}</h3><div class="tons">${t.v.map((x) => `<p><span>${L('S', 'W')}${x.s}</span><i style="width:${Math.max(28, (x.kg / tm) * 100)}%">${mil(x.kg)} kg</i></p>`).join('')}</div>`).join('')}</section>` : ''}` : ''}
${Object.keys(D.archives).filter((k) => k !== P.bloc.id).length ? `<section><h2>${L('Blocs terminés', 'Past blocks')}</h2>${Object.entries(D.archives).filter(([k]) => k !== P.bloc.id).sort((x, y) => (x[1].bloc.debut < y[1].bloc.debut ? 1 : -1)).map(([k, x]) => `<button class="btn" data-a="pdf" data-bloc="${esc(k)}">${L('Bilan PDF : ', 'PDF report: ')}${esc(T(x.bloc.nom))}</button>`).join('')}</section>` : ''}</div>`;
  },

  reglages() {
    const c = lire('copies:' + R.athlete, []);
    return `<div class="page"><h1>${L('Réglages', 'Settings')}</h1>
<section><h2>${L('Mon programme', 'My program')}</h2><p>${esc(P.athlete.prenom)}, ${esc(T(P.bloc.nom))}, ${L('version', 'version')} ${P.revision || 1}</p><p class="petit gris">${L('Si ton coach te renvoie un fichier, charge-le ici. Tout ce que tu as déjà noté est gardé.', 'If your coach sends a new file, load it here. Everything you have logged is kept.')}</p><button class="btn fort" data-a="fichier">${L('Charger un fichier', 'Load a file')}</button></section>
<section><h2>${L('Son du chrono', 'Timer sound')}</h2>${sonForcable() ? `<button class="btn" data-a="sonFort" aria-pressed="${!!R.sonFort}">${R.sonFort ? L('Son en mode silencieux : activé', 'Sound in silent mode: on') : L('Son en mode silencieux : désactivé', 'Sound in silent mode: off')}</button><p class="petit gris">${L('Activé, tu entends le chrono même téléphone en silencieux, mais ta musique peut se couper.', 'When on, you hear the timer even in silent mode, but your music may stop.')}</p>` : ''}<button class="btn" data-a="testSon">${L('Tester le son', 'Test the sound')}</button></section>
<section><h2>${L('Affichage', 'Display')}</h2><button class="btn" data-a="grand" aria-pressed="${grand()}">${grand() ? L('Revenir au texte normal', 'Back to normal text') : L('Agrandir le texte', 'Larger text')}</button></section>
<section><h2>${L('Mes données', 'My data')}</h2><p class="petit gris">${L("Chaque saisie est enregistrée tout de suite. Une copie interne est faite à chaque fin de séance.", 'Every entry is saved right away. An internal copy is made after each session.')}</p><button class="btn" data-a="sauvegarde">${L('Enregistrer une copie dans mon cloud', 'Save a copy to my cloud')}</button><button class="btn" data-a="fichier">${L('Restaurer une copie', 'Restore a copy')}</button>
${c.length ? `<details><summary>${L('Copies internes', 'Internal copies')} (${c.length})</summary>${c.map((x, i) => `<p class="ligne copie"><span>${new Date(x.date).toLocaleString(loc(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}<small>${esc(x.motif)}</small></span><button class="btn mini2" data-a="copie" data-v="${i}">${L('Restaurer', 'Restore')}</button></p>`).join('')}</details>` : ''}</section>
${presents().length > 1 ? `<section><h2>${L('Sportifs sur ce téléphone', 'Athletes on this phone')}</h2>${presents().map((q) => `<button class="btn" data-a="athlete" data-v="${esc(q.athlete.id)}" aria-pressed="${q.athlete.id === R.athlete}" ${q.athlete.id === R.athlete ? 'style="background:var(--accent)"' : ''}>${esc(q.athlete.prenom)}, ${esc(T(q.bloc.nom))}${q.athlete.id === R.athlete ? L(' (affiché)', ' (shown)') : ''}</button>`).join('')}</section>` : ''}
<section><h2>${L('Effacer', 'Erase')}</h2><p class="petit gris">${L(`Concerne seulement ${esc(P.athlete.prenom)}, sur ce téléphone.`, `Only for ${esc(P.athlete.prenom)}, on this phone.`)}</p><button class="btn" data-a="effacer">${L('Effacer les données de ', 'Erase data for ')}${esc(P.athlete.prenom)}</button></section>
<p class="petit gris">${L('Tes données restent sur ce téléphone. Ton coach ne reçoit que les bilans que tu lui envoies.', 'Your data stays on this phone. Your coach only gets the reports you send.')}</p><p class="petit gris">${L('Appli version', 'App version')} ${VERSION}</p></div>`;
  }
};
const motifs = () => [L('Matériel occupé', 'Equipment busy'), L('Manque de temps', 'Short on time'), L('Gêne musculaire', 'Muscle discomfort'), L('Autre', 'Other')];
const signe = (v, d = 1) => (v > 0 ? '+ ' : v < 0 ? '- ' : '') + nb(Math.abs(v), d);
const reste = (sid, n) => { const l = oublis(sid, n); return l.length ? `<ul class="reste">${l.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''; };
const texteAvance = (sid, n) => { const a = avancement(sid, n); return `${L('Semaine', 'Week')} ${n}. ${a.fait} ${L('sur', 'of')} ${a.total} ${a.fait > 1 ? L('cochés', 'done') : L('coché', 'done')}`; };
function resumeExo(x) {
  if (x.exc) return x.exc.nom ? `${x.exc.nom}, ${x.exc.series || '–'} × ${x.exc.reps || '–'}${x.exc.kg ? ', ' + nb(x.exc.kg) + ' kg' : ''}` : L('passé', 'skipped');
  if (x.score) return `${x.score.tours || 0} ${L('tours', 'rounds')} + ${x.score.reps || 0} reps`;
  return x.kg && x.kg.some((k) => k !== null) ? x.kg.map((k, i) => `${nb(k)} kg × ${x.reps[i] ?? ''}`).join(', ') : L('fait', 'done');
}

/* Volets de la séance : un seul bloc ouvert à la fois */
function etatBloc(b, sid, n) {
  const j = entree(n, sid), l = elements(sid, n).filter((x) => x.b.id === b.id), net = (x) => T(x).replace(/^[★⚠\uFE0F ]+/, '');
  return { fini: l.length > 0 && l.every((x) => j && j.exos[x.id] && (j.exos[x.id].ok || j.exos[x.id].exc)), resume: b.exos ? b.exos.map((e) => net(e.nom)).join(', ') : T(b.info).split(',')[0] };
}
function ouvreVolet(k, defile) {
  V.ouvert = V.ouvert === k ? null : k;
  document.querySelectorAll('section.bloc[id^=bl]').forEach((x) => { const o = +x.id.slice(2) === V.ouvert, q = (c) => x.querySelector(c); q('.volet').setAttribute('aria-expanded', o); q('.long').hidden = !o; q('.court').hidden = o; q('.bcorps').hidden = !o; if (q('.chrono')) q('.chrono').hidden = !o; });
  const e = V.ouvert !== null && $('#bl' + V.ouvert); if (e && defile) e.scrollIntoView({ block: 'start' });
}

/* Carte d'un exercice ou d'un bloc-liste */
function carte(el, n) {
  const { e, id } = el, [sid] = id.split('.'), j = entree(n, sid), x = (j && j.exos[id]) || {}, ok = !!x.ok;
  /* RPE par exercice : seulement les mouvements de force, une fois validés. Le reste est couvert par la note globale. */
  const rpe = el.exo && e.rpe && e.type === 'force' && ok ? `<div class="rpe" role="group" aria-label="RPE"><span>RPE</span>${[5, 6, 7, 8, 9, 10].map((k) => `<button data-a="rpe" data-v="${k}" aria-pressed="${x.rpe === k}">${k}</button>`).join('')}</div>` : '';
  const bFait = `<button class="fait1 ${ok ? 'ok' : ''}" data-a="fait" aria-pressed="${ok}">${ok ? L('Fait', 'Done') : L('Marquer comme fait', 'Mark as done')}</button>`;
  if (!el.exo) {
    const li = (e.liste || []).map((l, i) => (l.titre ? `<p class="stitre"><b>${esc(T(l.titre))}</b><b>${esc(T(l.dose))}</b></p>` : `<div class="mvt">${l.lex ? vignette(l.nom, l.lex, `data-l="${i}"`) : ''}<div><p>${l.lex ? `<button data-a="fiche" data-l="${i}">${esc(T(l.nom))}</button>` : `<b>${esc(T(l.nom))}</b>`}<span>${esc(T(l.dose))}</span></p>${l.consigne ? `<small>${esc(T(l.consigne))}</small>` : ''}${l.repos ? boutonRepos(id + '.' + i, l.repos, l.nom) : ''}</div></div>`)).join('');
    const pc = e.compte && comptePrec(id, n), cp = e.compte ? `<div class="compte"><p><strong>${esc(T(e.compte.nom))}</strong> <span class="gris">${L('facultatif', 'optional')}</span></p><div class="champs">${Array.from({ length: e.compte.n }, (_, i) => `<label>${esc(T(e.compte.par))} ${i + 1}<input data-k="compte" inputmode="numeric" value="${esc(x.compte && x.compte[i])}" placeholder="–"></label>`).join('')}</div>${pc ? `<p class="petit gris">${L('Semaine ', 'Week ')}${pc.sem} : ${pc.v.join(', ')}</p>` : ''}</div>` : '';
    const sc = e.score ? `<div class="champs"><label>${L('Tours complets', 'Full rounds')}<input data-k="tours" inputmode="numeric" value="${esc(x.score && x.score.tours)}" placeholder="0"></label><label>${L('Reps en plus', 'Extra reps')}<input data-k="sreps" inputmode="numeric" value="${esc(x.score && x.score.reps)}" placeholder="0"></label></div>` : '';
    return `${li}${e.texte ? `<p><strong>${esc(T(e.texte))}</strong></p>` : ''}${e.note ? `<p class="retenir"><strong>${L('À retenir :', 'Remember:')}</strong> ${esc(T(e.note))}</p>` : ''}${cp}${sc}${bFait}${rpe}`;
  }
  const va = /⚠/.test(T(e.nom) + T(e.consigne));
  const tete = `<div class="etete">${vignette(e.nom, e.lex)}<div class="enom"><h3>${esc(e.code ? e.code + '. ' : '')}${esc(T(e.nom))}</h3><p class="dose"><strong>${esc(T(e.dose))}</strong> <span>${/\d-\d-\d/.test(T(e.tempo)) ? 'tempo ' : ''}${esc(T(e.tempo))}</span></p></div><div>${schemaDe(e.nom, e.lex) ? '' : `<button class="mini1" data-a="fiche">${L('Fiche', 'How to')}</button>`}<button class="carre" data-a="changer" aria-label="${L('Changer cet exercice', 'Change this exercise')}">${I(IC.ech, 18)}</button></div></div>${e.consigne ? (va ? `<p class="attention"><strong>${L('Attention :', 'Careful:')}</strong> ${esc(T(e.consigne))}</p>` : `<p class="cons">${esc(T(e.consigne))}</p>`) : ''}`;
  const rep = e.repos ? boutonRepos(id, e.repos, e.nom) : '', g0 = P.reprise && !(semaine(n) || {}).allegee ? gestePrec(id, n) : null;
  const refais = g0 && T(g0.dose) !== T(e.dose) ? `<p class="attention">${L(`En semaine ${g0.sem}, pas encore propre : refais ${esc(g0.dose)}.`, `Week ${g0.sem} was not clean yet: repeat ${esc(g0.dose)}.`)}</p>` : '';
  const geste = el.exo && /★/.test(T(el.e.nom) + T((P.seances[sid].blocs.flatMap((b) => b.exos || []).find((z) => sid + '.' + z.id === id) || {}).nom)) && ok ? `<div class="geste" role="group"><span>${L('Geste propre ?', 'Clean movement?')}</span><button data-a="geste" data-v="1" aria-pressed="${x.geste === 1}">${L('Oui', 'Yes')}</button><button data-a="geste" data-v="0" aria-pressed="${x.geste === 0}">${L('Pas encore', 'Not yet')}</button></div>` : '';
  const mm = e.mesure && (P.mesures || []).find((m) => m.id === e.mesure), rc = mm && record(mm), mes = mm ? `<div class="champs mes"><label>${esc(T(mm.nom))} (${esc(mm.unite)})<input data-k="mes" inputmode="decimal" value="${esc(nb(x.mes, 2))}" placeholder="–"></label>${rc ? `<p class="rec">${L('Ton record', 'Your best')}<b>${nb(rc.v, 2)} ${esc(mm.unite)}</b></p>` : ''}</div>` : '';
  if (x.exc) return `${tete}<p class="change"><strong>${x.exc.nom ? L('Remplacé par ', 'Replaced by ') : L('Passé', 'Skipped')}</strong>${x.exc.nom ? esc(resumeExo(x)) : ''}. ${L('Motif : ', 'Reason: ')}${esc(motifs()[x.exc.motif])}.</p>${rpe}`;
  if (!e.charge) return tete + refais + rep + mes + bFait + rpe + geste;
  const p = proposition(el, n), pal = e.charge.paliers;
  const champ = (k, i, l, v, prop) => `<label>${esc(l)}<input data-k="${k}" data-i="${i}" inputmode="${k === 'kg' ? 'decimal' : 'numeric'}" value="${esc(v)}" class="${ok ? 'ok' : prop ? 'prop' : ''}" placeholder="–" autocomplete="off"></label>`;
  const vk = (i) => (x.kg && x.kg[i] !== undefined ? nb(x.kg[i], 2) : nb(p.kg[i], 2));
  const vr = (i) => (x.reps && x.reps[i] !== undefined ? x.reps[i] : p.reps[i]);
  const ch = pal ? pal.map((r, i) => champ('kg', i, r + ' reps', vk(i), !x.kg)).join('') : champ('kg', 0, T(e.charge.unite) || 'Poids (kg)', vk(0), !x.kg) + champ('reps', 0, T(e.charge.reps) || 'Reps', vr(0), !x.reps);
  const bp = p.prec ? null : blocAvant(e.nom), av0 = bp && T((D.archives[bp.bloc] || { bloc: { nom: L('Bloc précédent', 'Previous block') } }).bloc.nom);
  const v = valeur(x), info = p.prec ? `${p.prec.sem === n - 1 ? L('Semaine dernière', 'Last week') : L('Semaine ', 'Week ') + p.prec.sem} : ${p.prec.kg.map((k, i) => nb(k, 2) + (pal ? '' : ' kg × ' + p.prec.reps[i])).join(', ')}${e.charge.regle === 'pct' && e.charge.pct ? `. ${L('Cible', 'Target')} ${signe(e.charge.pct)}${L(' %', '%')}` : ''}` : av0 ? `${av0} : ${bp.kg.map((k, i) => nb(k, 2) + ' kg × ' + (bp.reps[i] ?? '')).join(', ')}` : L('Note le poids utilisé', 'Log the load you used');
  return `${tete}${refais}${rep}${mes}<div class="champs">${ch}<button class="okb ${ok ? 'ok' : ''}" data-a="valider" aria-pressed="${ok}">${ok ? L('Fait', 'Done') : 'OK'}</button></div><p class="prec"><span>${esc(info)}</span>${ok && x.type === 'force' && v ? `<b>${L('Max estimé', 'Est. max')} ${nb(v.v)} kg</b>` : ''}</p>${rpe}${geste}`;
}
const boutonRepos = (k, s, nom) => `<button class="chrono crepos" data-a="repos" data-c="${V.sid + V.ns}|${esc(k)}" data-s="${s}" data-nom="${esc(net0(nom))}" aria-label="${L('Lancer le repos', 'Start rest')}">${chronoI}${L('Repos', 'Rest')} <span>${mmss(s)}</span></button>`;
/* Semaine précédente : geste noté « pas encore », comptage du HIIT */
function gestePrec(id, n) { const [sid] = id.split('.'), j = entree(n - 1, sid), x = j && j.exos[id]; return x && x.geste === 0 ? { sem: n - 1, dose: x.dose } : null; }
function comptePrec(id, n) { const [sid] = id.split('.'); for (let k = n - 1; k >= 1; k--) { const j = entree(k, sid), x = j && j.exos[id], v = x && (x.compte || []).filter((z) => z !== null); if (v && v.length) return { sem: k, v }; } return null; }
/* Record d'une mesure : sens « bas » (un temps) ou « haut ». Sans sens, pas de record. */
function record(m, sauf) { if (!m.sens) return null; const v = D.mesures.filter((x) => x.id === m.id && x !== sauf); return v.length ? v.reduce((p, q) => ((m.sens === 'bas' ? q.v < p.v : q.v > p.v) ? q : p)) : null; }
function noteMesure(id) {
  const { e } = elements(V.sid, V.ns).find((x) => x.id === id), j = entree(V.ns, V.sid), x = j.exos[id], src = cle(V.ns, V.sid) + '|' + id, k = D.mesures.findIndex((z) => z.src === src), m = P.mesures.find((z) => z.id === e.mesure);
  if (x.mes === null || x.mes === undefined) { if (k >= 0) D.mesures.splice(k, 1); return; }
  const y = k >= 0 ? D.mesures[k] : { id: e.mesure, date: j.date, src }; if (k >= 0 && y.v === x.mes) return; y.v = x.mes; if (k < 0) D.mesures.push(y);
  const r = record(m, y); if (r && (m.sens === 'bas' ? y.v < r.v : y.v > r.v)) toast(L('Nouveau record : ', 'New best: ') + nb(y.v, 2) + ' ' + m.unite);
}

/* ---------- Progression ---------- */
function exosDuBloc() { // programme + exercices retirés mais déjà faits
  const m = new Map();
  Object.keys(P.seances).forEach((sid) => elements(sid, 1).filter((x) => x.exo && x.e.charge).forEach((x) => m.set(x.id, T(x.e.nom).replace(/^[★⚠\uFE0F ]+/, ''))));
  Object.values(D.journal).filter((j) => j.bloc === P.bloc.id).forEach((j) => Object.entries(j.exos).forEach(([id, x]) => { if (!m.has(id) && x.kg) m.set(id, x.nom.replace(/^[★⚠\uFE0F ]+/, '') + L(' (retiré)', ' (removed)')); }));
  return m;
}
function progression() {
  return [...exosDuBloc()].map(([id, nom]) => {
    const [sid] = id.split('.'), pts = P.semaines.map((s) => { const j = entree(s.n, sid), v = j && valeur(j.exos[id]); return v ? { s: s.n, ...v, rpe: j.exos[id].rpe, type: j.exos[id].type } : null; }).filter(Boolean);
    const d = pts.length > 1 ? pts[pts.length - 1].v - pts[0].v : 0;
    return { id, sid, nom, pts, d, pc: pts.length > 1 && pts[0].v ? (d / pts[0].v) * 100 : 0 };
  }).filter((p) => p.pts.length);
}
const tonnages = () => Object.keys(P.seances).map((sid) => ({ sid, nom: T(P.seances[sid].titre), v: P.semaines.map((s) => ({ s: s.n, kg: tonnageSeance(entree(s.n, sid)) })).filter((x) => x.kg) })).filter((t) => t.v.length);
function courbe(p) {
  const q = p.pts.map((x) => x.v), lo = Math.min(...q), hi = Math.max(...q), N = q.length;
  const pt = p.pts.map((x, i) => ({ x: 36 + (i * 278) / Math.max(1, N - 1), y: 100 - ((x.v - lo) / (hi - lo || 1)) * 60, t: nb(x.v) + ' kg', s: x.s }));
  return `<svg class="courbe" viewBox="0 0 350 150" role="img" aria-label="${esc(p.nom + ' : ' + pt.map((a) => a.t).join(', '))}"><path d="M20 122 H330" stroke="#E2E6EC" stroke-width="1.5"/><path d="M${pt.map((a) => a.x + ' ' + a.y).join(' L')}" fill="none" stroke="#6E97E6" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>${pt.map((a) => `<circle cx="${a.x}" cy="${a.y}" r="6" fill="#fff" stroke="#111B2E" stroke-width="2.5"/><text x="${a.x}" y="${a.y - 14}" text-anchor="middle" font-size="15" font-weight="700" fill="#111B2E">${a.t}</text><text x="${a.x}" y="143" text-anchor="middle" font-size="14" fill="#5A6475">${L('S', 'W')}${a.s}</text>`).join('')}</svg>`;
}

/* ---------- Rendu ---------- */
let defil = {};
function rendu(haut) {
  const app = $('#app'), avant = $('.defile');
  if (avant && avant.dataset.e) defil[avant.dataset.e] = avant.scrollTop;
  if (!P) V.ecran = 'chargement';
  document.documentElement.lang = lang();
  document.documentElement.style.setProperty('--accent', (P && P.athlete.accent) || '#D6E4FF');
  document.documentElement.classList.toggle('grand', grand());
  const cl = V.ecran === 'seance' ? 'seance' + V.sid + V.ns : V.ecran;
  app.innerHTML = `<div class="defile">${entete()}<main>${E[V.ecran]()}</main></div>${P ? `<div id="cbar" hidden></div>${nav()}` : ''}`;
  const d = $('.defile'); d.dataset.e = V.ecran === 'seance' ? 'seance' + V.sid + V.ns : cl;
  d.scrollTop = haut ? 0 : defil[d.dataset.e] || 0;
  afficheChrono();
}
const grand = () => R.grand ?? !!(P && P.athlete.texte === 'grand');
const aller = (e, haut = true) => { V.ecran = e; if (e === 'semaine') V.sem = V.sem ?? semCourante(); fermerFeuille(); rendu(haut); };
function majCarte(id) {
  if (V.ecran !== 'seance' || !P.seances[V.sid]) return;
  const c = document.querySelector(`.exo[data-id="${CSS.escape(id)}"]`), el = elements(V.sid, V.ns).find((x) => x.id === id);
  if (c && el) { c.innerHTML = carte(el, V.ns); afficheChrono(); }
  const bi = P.seances[V.sid].blocs.findIndex((b) => el && b.id === el.b.id), be = $('#bl' + bi + ' .bfait'); if (be) be.hidden = !etatBloc(selon(P.seances[V.sid].blocs[bi], V.ns), V.sid, V.ns).fini;
  const a = avancement(V.sid, V.ns); if ($('#avance')) { $('#avance').textContent = texteAvance(V.sid, V.ns); $('#barre').style.width = (a.total ? (a.fait / a.total) * 100 : 0) + '%'; }
}

/* ---------- Saisie ---------- */
function exoJournal(id) {
  const j = entreeOuCree(V.ns, V.sid), el = elements(V.sid, V.ns).find((x) => x.id === id), e = el.e, x = j.exos[id] || (j.exos[id] = {});
  const d = parDose(e.dose);
  // photo de la prescription : l'historique reste juste même si le programme change ensuite
  Object.assign(x, { nom: T(e.nom), code: e.code || '', dose: T(e.dose || e.info), type: e.type || '', series: d.series, ton: e.tonnage || 0 });
  return { j, el, x };
}
function lireChamps(id) {
  const c = document.querySelector(`.exo[data-id="${CSS.escape(id)}"]`), { el, x } = exoJournal(id);
  if (el.e.charge) {
    const pal = el.e.charge.paliers;
    x.kg = [...c.querySelectorAll('[data-k=kg]')].map((i) => num(i.value));
    x.reps = pal ? pal.map(String) : [...c.querySelectorAll('[data-k=reps]')].map((i) => i.value.trim());
  }
  if (el.e.score) x.score = { tours: num(c.querySelector('[data-k=tours]').value), reps: num(c.querySelector('[data-k=sreps]').value) };
  if (el.e.compte) x.compte = [...c.querySelectorAll('[data-k=compte]')].map((i) => num(i.value));
  const im = c.querySelector('[data-k=mes]'); if (im) x.mes = num(im.value);
  return x;
}

/* ---------- Chrono ---------- */
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
let C = null, ac = null, verrou = null;
/* Étapes du chrono. p : préparation, r : repos, q : exercice en cours, e : exercice suivant */
function phases(c, liste) {
  const p = [], tr = L('Travail', 'Work'), re = L('Repos', 'Rest'), to = L('tour', 'round'), noms = (liste || []).filter((l) => !l.titre).map((l) => net0(l.nom).replace(/^(Min )?\w?\d?\w?\. /, '').replace(/^[★⚠\uFE0F ]+/, ''));
  const nom = (i, k) => (noms.length === k ? noms[i % k] : '');
  if (c.type === 'circuit') for (let t = 1; t <= c.tours; t++) { for (let i = 1; i <= c.stations; i++) { p.push({ s: c.travail, t: `${tr} ${i}/${c.stations}, ${to} ${t}/${c.tours}`, q: nom(i - 1, c.stations) }); if (i < c.stations) p.push({ s: c.repos, t: `${re}, ${to} ${t}/${c.tours}`, r: 1, e: nom(i, c.stations) }); } if (t < c.tours) p.push({ s: c.entre, t: L('Repos entre les tours', 'Rest between rounds'), r: 1, e: nom(0, c.stations) }); }
  else if (c.type === 'etapes') for (let t = 1; t <= c.tours; t++) { c.etapes.forEach((x, i) => p.push({ s: x.s, t: `${i + 1}/${c.etapes.length}, ${to} ${t}/${c.tours}`, q: T(x.nom), r: x.repos ? 1 : 0 })); if (t < c.tours) p.push({ s: c.entre, t: L('Repos entre les tours', 'Rest between rounds'), r: 1, e: T(c.etapes[0].nom) }); }
  else if (c.type === 'emom') for (let i = 0; i < c.n; i++) p.push({ s: c.s, t: `Minute ${(i % c.stations) + 1}, ${to} ${Math.floor(i / c.stations) + 1}/${c.n / c.stations}`, q: nom(i, c.stations) });
  else if (c.type === 'amrap') for (let i = 1; i <= (c.n || 1); i++) { p.push({ s: c.s, t: `AMRAP ${i}/${c.n || 1}` }); if (i < (c.n || 1)) p.push({ s: c.entre, t: re, r: 1 }); }
  else p.push({ s: c.s, t: c.type === 'duree' ? tr : re, r: c.type !== 'duree' });
  if (c.type !== 'repos' && c.prepa !== 0) p.unshift({ s: c.prepa || 10, t: L('Mets-toi en place', 'Get ready'), p: 1, e: p[0].q });
  return p;
}
const duree0 = (c) => phases(c).find((x) => !x.p).s;
function bip(f = 880, d = 0.18, q = 0) { try { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.35, ac.currentTime + q); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + q + d); o.connect(g).connect(ac.destination); o.start(ac.currentTime + q); o.stop(ac.currentTime + q + d); } catch (e) { /* son indisponible */ } }
async function eveille(oui) { try { if (oui && 'wakeLock' in navigator && !verrou) { verrou = await navigator.wakeLock.request('screen'); verrou.addEventListener('release', () => { verrou = null; }); } else if (!oui && verrou) { await verrou.release(); verrou = null; } } catch (e) { /* facultatif */ } }
function lancer(bi) { const b = selon(P.seances[V.sid].blocs[bi], V.ns); demarre(V.sid + V.ns + '|' + bi, T(b.nom), phases(b.chrono, b.liste)); }
/* iPhone : « playback » fait passer le son du chrono même en mode silencieux, mais coupe la musique. Rendu à la fin. */
const sonForcable = () => 'audioSession' in navigator;
let finSon = 0;
function ouvreSon() {
  clearTimeout(finSon);
  try { if (sonForcable()) navigator.audioSession.type = R.sonFort ? 'playback' : 'auto'; } catch (e) { /* réglage refusé */ }
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* pas de son */ }
}
function fermeSon() {
  clearTimeout(finSon); if (!R.sonFort || !sonForcable() || !ac) return;
  finSon = setTimeout(() => { try { ac.suspend(); navigator.audioSession.type = 'auto'; } catch (e) { /* rien à rendre */ } }, 1500);
}
function demarre(cle0, nom, ph) {
  ouvreSon();
  if (C && C.cle === cle0) return stop();
  stop();
  clearTimeout(finSon); C = { cle: cle0, nom, ph, i: 0, fin: 0 };
  C.fin = Date.now() + C.ph[0].s * 1000; C.t = setInterval(tic, 250); eveille(true); tic();
}
function stop() { if (C) clearInterval(C.t); C = null; eveille(false); fermeSon(); afficheChrono(); }
function tic() {
  if (!C) return;
  let saute = false;
  while (C && Date.now() >= C.fin) {
    if (C.i + 1 >= C.ph.length) { bip(988, 0.25); bip(988, 0.25, 0.3); bip(1318, 0.5, 0.6); if (navigator.vibrate) navigator.vibrate([200, 100, 200, 100, 400]); const n = C.nom; stop(); toast(n + L(' : chrono terminé', ': timer done')); return; }
    C.i++; C.fin += C.ph[C.i].s * 1000; saute = true;
  }
  if (saute) { const q = $('#cbar'); if (q) { q.classList.remove('flash'); void q.offsetWidth; C.flash = Date.now(); } bip(C.ph[C.i].r ? 660 : 988, 0.35); if (navigator.vibrate) navigator.vibrate(250); }
  const r = Math.ceil((C.fin - Date.now()) / 1000);
  if (r <= 3 && r > 0 && r !== C.der) bip(740, 0.09); C.der = r;
  afficheChrono();
}
function afficheChrono() {
  const b = $('#cbar'); if (!b) return;
  document.querySelectorAll('.chrono').forEach((x) => { const a = C && C.cle === x.dataset.c; x.classList.toggle('on', !!a); x.querySelector('span').textContent = mmss(a ? Math.max(0, Math.ceil((C.fin - Date.now()) / 1000)) : +x.dataset.s); });
  if (!C) { b.hidden = true; b.innerHTML = ''; return; }
  const t = mmss(Math.max(0, Math.ceil((C.fin - Date.now()) / 1000)));
  if (b.hidden || !b.firstChild) b.innerHTML = `<div><b></b><span></span></div><button data-a="stop">${L('Arrêter', 'Stop')}</button>`;
  const h = C.ph[C.i], gros = h.q || (h.e ? L('Ensuite : ', 'Next: ') + h.e : '');
  b.hidden = false; b.className = (h.p ? 'prepa' : h.r ? 'repos' : 'travail') + (C.flash && Date.now() - C.flash < 900 ? ' flash' : ''); b.querySelector('b').textContent = t; const sp = b.querySelector('span'), v = gros + '|' + h.t; if (sp.dataset.v !== v) { sp.dataset.v = v; sp.innerHTML = (gros ? `<strong>${esc(gros)}</strong>` : '') + esc(gros ? h.t : C.nom + '. ' + h.t); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && C) { eveille(true); tic(); } });

/* ---------- Feuilles et messages ---------- */
let retour = null;
function feuille(html, nom) { retour = document.activeElement; const f = $('#feuille'); f.innerHTML = `<div class="fond" data-a="fermer"></div><div class="carton" role="dialog" aria-modal="true" aria-label="${esc(nom || '')}">${html}</div>`; f.hidden = false; const b = f.querySelector('.carton button'); if (b) b.focus({ preventScroll: true }); }
function fermerFeuille() { const f = $('#feuille'); if (f.hidden) return; Dessins.arret(); f.hidden = true; f.innerHTML = ''; actions = null; if (retour && retour.isConnected) retour.focus({ preventScroll: true }); }
let actions = null;
function question(titre, texte, boutons, extra = '') { feuille(`<h2>${esc(titre)}</h2>${texte ? `<p>${esc(texte)}</p>` : ''}${extra}<div class="bas">${boutons.map((b, i) => `<button class="btn ${b.fort ? 'fort' : ''}" data-a="rep" data-v="${i}">${esc(b.t)}</button>`).join('')}</div>`, titre); actions = boutons.map((b) => b.f); }
let tt; function toast(t, act) { const e = $('#toast'); e.innerHTML = `<span>${esc(t)}</span>${act ? `<button data-a="maj">${esc(act)}</button>` : ''}`; e.hidden = false; clearTimeout(tt); if (!act) tt = setTimeout(() => { e.hidden = true; }, 3200); }
function ficheDe(id, li) { const el = elements(V.sid, V.ns).find((x) => x.id === id); montreFiche(li !== undefined ? el.e.liste[li] : el.e); }
/* Routine quotidienne : la liste s'ouvre depuis l'accueil, chaque mouvement a sa fiche */
function routine(i) {
  const h = P.habitudes[i]; feuille(`<div class="ftete"><h2>${esc(T(h.nom))}</h2><button class="carre" data-a="fermer" aria-label="${L('Fermer', 'Close')}">${I(IC.x, 16)}</button></div>${h.info ? `<p>${esc(T(h.info))}</p>` : ''}${h.liste.map((s, k) => { if (s.titre) return `<p class="stitre"><b>${esc(T(s.titre))}</b><b>${esc(T(s.dose))}</b></p>`; const d = schemaDe(s.nom, s.lex), at = `data-a="routineEx" data-v="${i}" data-l="${k}"`; return `<div class="mvt">${d ? `<button class="vign" type="button" ${at} aria-label="${esc(T(s.nom))}">${Dessins.vignette(d)}</button>` : ''}<div><p>${d ? `<button type="button" ${at}>${esc(T(s.nom))}</button>` : `<b>${esc(T(s.nom))}</b>`}<span>${esc(T(s.dose))}</span></p>${s.consigne ? `<small>${esc(T(s.consigne))}</small>` : ''}</div></div>`; }).join('')}${h.note ? `<p class="retenir">${esc(T(h.note))}</p>` : ''}`, T(h.nom));
}
function montreFiche(s, suite) {
  const net = T(s.nom).replace(/^(Min )?\w?\d?\w?\. /, ''), l = { ...Dessins.texte(net, s.lex), ...((P.lexique || {})[s.lex] || {}) }, d = schemaDe(s.nom, s.lex), nom = T(s.nom).replace(/^(Min )?\w?\d?\w?\. /, '').replace(/^[★⚠\uFE0F ]+/, '');
  feuille(`<div class="ftete"><h2>${esc(nom)}</h2><button class="carre" data-a="fermer" aria-label="${L('Fermer', 'Close')}">${I(IC.x, 16)}</button></div>${d ? Dessins.html(d, esc, en()) : ''}${l.exec ? `<p>${esc(T(l.exec))}</p>` : ''}${l.points ? `<p class="retenir"><strong>${L('Points clés et erreurs :', 'Key points:')}</strong> ${esc(T(l.points))}</p>` : ''}${s.consigne ? `<p><strong>${L('Consigne coach :', 'Coach cue:')}</strong> ${esc(T(s.consigne))}</p>` : ''}${suite ? `<div class="bas"><button class="btn" id="fRet">${L('Retour à la routine', 'Back to routine')}</button></div>` : ''}`, nom);
  if (suite) $('#fRet').onclick = () => { Dessins.arret(); suite(); };
  if (d) Dessins.anime($('#feuille'), d, esc, en());
}

/* ---------- Fichiers : programme, mise à jour, sauvegarde ---------- */
function verifie(p) {
  if (!p || p.format !== 'bm-programme') return L("Ce fichier n'est pas un programme.", 'This file is not a program.');
  if (!p.athlete || !p.athlete.id || !p.bloc || !p.bloc.id || !Array.isArray(p.semaines) || !p.semaines.length || !p.seances) return L('Ce programme est incomplet. Demande un nouveau fichier à ton coach.', 'This program is incomplete. Ask your coach for a new file.');
  for (const s of p.semaines) for (const j of s.jours) if (j.seance && !p.seances[j.seance]) return L('Une séance manque dans ce programme. Demande un nouveau fichier à ton coach.', 'A session is missing from this program. Ask your coach for a new file.');
  return null;
}
async function recevoir(f) {
  let o; try { o = JSON.parse((await f.text()).replace(/^\uFEFF/, '')); } catch (e) { return question(L('Fichier illisible', 'Unreadable file'), L("Vérifie que tu as choisi le fichier envoyé par ton coach, ou ta sauvegarde.", 'Check that you picked the file your coach sent, or your backup.'), [{ t: 'OK', fort: 1 }]); }
  if (o && o.format === 'bm-sauvegarde') return restaurer(o);
  const err = verifie(o); if (err) return question(L('Fichier refusé', 'File rejected'), err, [{ t: 'OK', fort: 1 }]);
  proposer(o);
}
/* Compare l'ancien et le nouveau programme d'un même bloc */
function differences(a, b) {
  const plat = (p) => { const m = new Map(); Object.entries(p.seances).forEach(([sid, s]) => s.blocs.forEach((bl) => (bl.exos || []).forEach((e) => m.set(sid + '.' + e.id, { nom: T(e.nom).replace(/^[★⚠\uFE0F ]+/, ''), s: T(s.titre).split(',')[0], sig: JSON.stringify([e.dose, e.tempo, e.consigne, e.sem, e.charge]), dose: T(e.dose) })))); return m; };
  const x = plat(a), y = plat(b), r = [];
  y.forEach((v, k) => { if (!x.has(k)) r.push(`${v.s} : ${v.nom} ${L('ajouté', 'added')}`); else if (x.get(k).sig !== v.sig) r.push(`${v.s} : ${v.nom} ${x.get(k).dose !== v.dose ? L('passe à ', 'is now ') + v.dose : L('modifié', 'updated')}`); });
  x.forEach((v, k) => { if (!y.has(k)) r.push(`${v.s} : ${v.nom} ${L('retiré', 'removed')}`); });
  if (JSON.stringify(a.semaines) !== JSON.stringify(b.semaines)) r.push(L('Agenda modifié', 'Calendar updated'));
  return r;
}
function installer(p, msg) {
  if (P) copieInterne(L('Avant changement de programme', 'Before program change'));
  const id = p.athlete.id;
  if (R.athlete !== id) ouvrirAthlete(id);
  if (P && P.bloc.id === p.bloc.id) { P.semaines.forEach((s) => { const q = p.semaines.find((x) => x.n === s.n); if (JSON.stringify(q && q.jours) !== JSON.stringify(s.jours)) delete D.ordre[cleSem(s.n)]; }); sauver(); }
  if (P && P.bloc.id !== p.bloc.id) { D.archives[P.bloc.id] = P; sauver(); }
  if (!ecrire('prog:' + id, p)) return;
  P = p; stop(); Object.assign(V, { sid: null, ns: null, sem: null, prog: 0 });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  aller('jour'); toast(msg);
}
/* Athlètes enregistrés sur ce téléphone : la liste ne s'affiche que s'il y en a plusieurs */
const presents = () => Object.keys(localStorage).filter((k) => k.startsWith(PFX + 'prog:')).map((k) => lire(k.slice(PFX.length), null)).filter(Boolean).sort((x, y) => (x.athlete.prenom < y.athlete.prenom ? -1 : 1));
const neuf = () => { stop(); Object.assign(V, { sid: null, ns: null, sem: null, prog: 0, ouvertCle: null, exc: null, mes: false, detail: false, per: 'semaine', perS: null }); };
/* Effacement : seulement l'athlète affiché, toujours en deux confirmations */
function effacer(tout) {
  const id = R.athlete, nom = P.athlete.prenom;
  question(tout ? L(`Retirer ${nom} de ce téléphone ?`, `Remove ${nom} from this phone?`) : L(`Effacer les saisies de ${nom} ?`, `Erase ${nom}'s entries?`), L('Dernière confirmation. Impossible de revenir en arrière sans une copie enregistrée.', 'Last confirmation. This cannot be undone without a saved copy.'), [{ t: L('Annuler', 'Cancel'), fort: 1 }, { t: tout ? L('Oui, tout retirer', 'Yes, remove everything') : L('Oui, effacer', 'Yes, erase'), f: () => {
    neuf();
    try { localStorage.removeItem(PFX + 'copies:' + id); if (tout) { localStorage.removeItem(PFX + 'data:' + id); localStorage.removeItem(PFX + 'prog:' + id); } } catch (e) { /* rien à effacer */ }
    if (!tout) { D = vide(); sauver(); } else { const q = presents()[0]; if (q) ouvrirAthlete(q.athlete.id); else { P = null; D = null; R.athlete = null; ecrire('reglages', R); } }
    aller('jour'); toast(tout ? L(`${nom} retiré de ce téléphone`, `${nom} removed from this phone`) : L('Saisies effacées, programme gardé', 'Entries erased, program kept'));
  } }]);
}
function proposer(p) {
  if (!P) return installer(p, L('Programme chargé', 'Program loaded'));
  if (p.athlete.id !== P.athlete.id) return question(L('Programme de ', 'Program for ') + p.athlete.prenom, L(`Ce fichier n'est pas celui de ${P.athlete.prenom}. Les données de ${P.athlete.prenom} restent sur ce téléphone.`, `This file is not ${P.athlete.prenom}'s. ${P.athlete.prenom}'s data stays on this phone.`), [{ t: L('Annuler', 'Cancel'), fort: 1 }, { t: L('Passer à ', 'Switch to ') + p.athlete.prenom, f: () => installer(p, L('Programme chargé', 'Program loaded')) }]);
  const faites = Object.values(D.journal).filter((j) => j.bloc === P.bloc.id && Object.values(j.exos).some((x) => x.ok)).length;
  if (p.bloc.id === P.bloc.id) {
    const vieux = (p.revision || 1) < (P.revision || 1), d = differences(P, p);
    const li = d.length ? `<ul>${d.slice(0, 8).map((x) => `<li>${esc(x)}</li>`).join('')}${d.length > 8 ? `<li>${d.length - 8} ${L('autres changements', 'more changes')}</li>` : ''}</ul>` : '';
    return question(vieux ? L('Fichier plus ancien', 'Older file') : d.length ? L('Mise à jour du programme', 'Program update') : L('Même programme', 'Same program'), (vieux ? L('Ta version est plus récente que ce fichier. ', 'Your version is newer than this file. ') : d.length ? '' : L('Ce fichier ne change rien aux exercices. ', 'This file does not change any exercise. ')) + L(`Tout ce que tu as noté est gardé (${faites} séance${faites > 1 ? 's' : ''}).`, `Everything you logged is kept (${faites} session${faites === 1 ? '' : 's'}).`),
      vieux ? [{ t: L('Annuler', 'Cancel'), fort: 1 }, { t: L('Charger quand même', 'Load anyway'), f: () => installer(p, L('Programme chargé, données gardées', 'Program loaded, data kept')) }] : [{ t: L('Mettre à jour', 'Update'), fort: 1, f: () => installer(p, L('Programme mis à jour, données gardées', 'Program updated, data kept')) }, { t: L('Annuler', 'Cancel') }], li);
  }
  question(L('Nouveau bloc : ', 'New block: ') + T(p.bloc.nom), L("As-tu envoyé le bilan du bloc en cours ? Tu pourras aussi le créer plus tard, dans Bilan. Rien n'est effacé.", 'Have you sent the report for the current block? You can also create it later, in Report. Nothing is erased.'), [{ t: L('Envoyer le bilan avant', 'Send the report first'), fort: 1, f: () => { V.per = 'bloc'; aller('bilan'); } }, { t: L('Charger le nouveau bloc', 'Load the new block'), f: () => installer(p, L('Nouveau bloc chargé', 'New block loaded')) }]);
}
function fusion(a, b) { // garde la version la plus récente de chaque séance, n'efface rien
  const o = Object.assign(vide(), JSON.parse(JSON.stringify(a)));
  Object.entries(b.journal || {}).forEach(([k, v]) => { if (!o.journal[k] || (v.maj || '') > (o.journal[k].maj || '')) o.journal[k] = v; });
  (b.mesures || []).forEach((m) => { if (!o.mesures.some((x) => x.id === m.id && x.date === m.date && x.v === m.v)) o.mesures.push(m); });
  (b.activites || []).forEach((x) => { if (!o.activites.some((y) => y.id === x.id)) o.activites.push(x); });
  Object.entries(b.habitudes || {}).forEach(([k, l]) => { o.habitudes[k] = [...new Set([...(o.habitudes[k] || []), ...l])]; });
  ['archives', 'ordre', 'absences'].forEach((k) => { o[k] = Object.assign({}, b[k], o[k]); }); return o;
}
function restaurer(o) {
  if (!o.data || !o.programme || verifie(o.programme)) return question(L('Sauvegarde incomplète', 'Incomplete backup'), L('Essaie avec une autre copie.', 'Try another copy.'), [{ t: 'OK', fort: 1 }]);
  const n = Object.keys(o.data.journal || {}).length;
  question(L('Restaurer la sauvegarde', 'Restore backup'), L(`Copie de ${o.programme.athlete.prenom} du ${court(o.date.slice(0, 10))}, ${n} séance${n > 1 ? 's' : ''}. Elle complète ce qui est déjà sur ce téléphone, sans rien effacer.`, `${o.programme.athlete.prenom}'s copy from ${court(o.date.slice(0, 10))}, ${n} session${n === 1 ? '' : 's'}. It is added to what is already on this phone. Nothing is erased.`), [{ t: L('Restaurer', 'Restore'), fort: 1, f: () => {
    if (P) copieInterne(L('Avant restauration', 'Before restore'));
    const id = o.programme.athlete.id; ouvrirAthlete(id);
    const garde = P && (P.bloc.id === o.programme.bloc.id ? (P.revision || 1) >= (o.programme.revision || 1) : P.bloc.debut > o.programme.bloc.debut);
    if (!garde) { P = o.programme; ecrire('prog:' + id, P); }
    D = fusion(D, o.data); sauver(); Object.assign(V, { sid: null, ns: null, sem: null }); aller('jour'); toast(L('Données restaurées', 'Data restored'));
  } }, { t: L('Annuler', 'Cancel') }]);
}
async function partager(blob, nom, titre) {
  const f = new File([blob], nom, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [f] })) {
    try { await navigator.share({ files: [f], title: titre }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
  }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = nom; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 6e4);
  toast(L('Fichier téléchargé', 'File downloaded')); return true;
}
const propre = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w -]/g, '').trim();
const sauvegarde = () => partager(new Blob([JSON.stringify({ format: 'bm-sauvegarde', version: 1, appli: VERSION, date: new Date().toISOString(), programme: P, data: D })], { type: 'text/plain' }), `Sauvegarde ${propre(P.athlete.prenom)} ${auj()}.txt`, L('Sauvegarde', 'Backup'));

/* ---------- PDF (toujours en français, pour le coach) ---------- */
/* ---------- Séances non faites ---------- */
const MOTIFS_ABS = () => [L('Fatigue', 'Fatigue'), L('Gêne ou douleur', 'Discomfort or pain'), L('Maladie', 'Illness'), L('Voyage', 'Travel'), L('Compétition', 'Competition'), L('Manque de temps', 'Short on time'), L('Pas de salle', 'No gym'), L('Autre', 'Other')];
function absence(n, sid) { const x = (D.absences || {})[cle(n, sid)]; return x ? [x.m === null ? '' : MOTIFS_ABS()[x.m], x.t].filter(Boolean).join('. ') : ''; }
const semsBilan = () => (V.per === 'bloc' ? P.semaines : [semaine(V.perS ?? semCourante())]);
/* Passées et pas terminées (une séance commencée compte aussi, avec son avancement) */
function manquees(sems) { const a = auj(), r = []; sems.forEach((s) => joursDe(s).forEach((j) => { if (!j.seance || j.date >= a) return; const av = avancement(j.seance, s.n); if (!av.fini && av.fait < av.total) r.push({ ...j, n: s.n, av }); })); return r; }
/* Travaille un instant sur un ancien bloc (sans rien changer à l'écran) */
function surBloc(id, f) { const p0 = P, v0 = V.per; if (id && D.archives[id]) { P = D.archives[id]; V.per = 'bloc'; } try { return f(); } finally { P = p0; V.per = v0; } }
function demandeRaisons(bloc, envoi) {
  const m = surBloc(bloc, () => manquees(semsBilan()).map((x) => ({ ...x, k: cle(x.n, x.seance) }))), M = MOTIFS_ABS();
  const lignes = m.map((x, i) => { const q = D.absences[x.k] || {}; return `<div class="raison"><p><strong>${esc(T(x.titre).split(',')[0])}</strong> <span class="gris">${long(x.date)}${x.av.fait ? `, ${x.av.fait}/${x.av.total}` : ''}</span></p><select data-r="${i}" aria-label="${L('Raison', 'Reason')}"><option value="">${L('Choisis une raison', 'Pick a reason')}</option>${M.map((t, k) => `<option value="${k}" ${q.m === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select><input data-t="${i}" maxlength="160" value="${esc(q.t)}" placeholder="${L('En une phrase (facultatif)', 'In one sentence (optional)')}" aria-label="${L('Précision', 'Details')}"></div>`; }).join('');
  const garde = () => m.forEach((x, i) => { const v = $(`[data-r="${i}"]`).value, t = $(`[data-t="${i}"]`).value.trim(); if (v !== '' || t) D.absences[x.k] = { m: v === '' ? null : +v, t }; else delete D.absences[x.k]; });
  feuille(`<h2>${m.length > 1 ? m.length + L(' séances non faites', ' sessions not done') : L('Séance non faite', 'Session not done')}</h2><p>${L('Ton coach verra la raison dans le bilan. Ça lui sert à adapter la suite.', 'Your coach will see the reason in the report and can adapt your plan.')}</p>${lignes}<div class="bas"><button class="btn fort" id="rOk">${envoi ? L('Envoyer le bilan', 'Send the report') : L('Enregistrer', 'Save')}</button><button class="btn" id="rNon">${envoi ? L('Envoyer sans préciser', 'Send without a reason') : L('Annuler', 'Cancel')}</button></div>`, L('Séances non faites', 'Sessions not done'));
  $('#rOk').onclick = () => { const vide0 = m.findIndex((x, i) => $(`[data-r="${i}"]`).value === '' && !$(`[data-t="${i}"]`).value.trim()); if (vide0 >= 0) { const e = $(`[data-r="${vide0}"]`); e.classList.add('manque'); e.focus(); return toast(L('Choisis une raison pour chaque séance.', 'Pick a reason for each session.')); } garde(); sauver(); fermerFeuille(); rendu(); if (envoi) envoi(); };
  $('#rNon').onclick = () => { if (envoi) { garde(); sauver(); } fermerFeuille(); rendu(); if (envoi) envoi(); };
}
function demandePdf(bloc) {
  const go = () => pdf(bloc).catch((e) => { console.error(e); toast(L("Le PDF n'a pas pu être créé.", 'The PDF could not be created.')); });
  if (surBloc(bloc, () => manquees(semsBilan()).some((x) => !absence(x.n, x.seance)))) demandeRaisons(bloc, go); else go();
}

/* ---------- Déplacer une séance ---------- */
function deplacer(n, date) {
  const s = semaine(n), js = joursDe(s), a = auj(), src = js.find((x) => x.date === date); if (!src || !src.seance) return;
  const finie = (x) => { if (!x.seance) return false; const v = avancement(x.seance, n); return v.fini || v.fait === v.total; };
  const cib = js.filter((x) => x.date !== date && x.date >= a && !FIXES.includes(x.type) && !finie(x));
  const nomC = (x) => T(x.titre).split(',')[0];
  if (!cib.length) return question(L('Aucun jour libre', 'No day available'), L("Il n'y a plus de jour disponible cette semaine. Tu pourras donner la raison dans ton bilan.", 'No day is left this week. You can give the reason in your report.'), [{ t: 'OK', fort: 1 }]);
  question(L('Déplacer ', 'Move ') + nomC(src), L('Vers quel jour ? Si une séance est déjà prévue, les deux sont échangées.', 'To which day? If a session is already planned, they are swapped.'), [...cib.map((c) => ({ t: `${fmtD(c.date, { weekday: 'long', day: 'numeric' })} : ${c.seance ? L('échanger avec ', 'swap with ') + nomC(c) : L('jour libre', 'free day')}`, f: () => {
    const futur = js.map((x) => (x === src ? { ...x, date: c.date } : x === c ? { ...x, date: src.date } : x)).sort((x, y) => (x.date < y.date ? -1 : 1)), alerte = [];
    if (c.seance && src.date < a) alerte.push(L(`${nomC(c)} passerait à ${fmtD(src.date, { weekday: 'long' })}, déjà passé : elle comptera comme non faite.`, `${nomC(c)} would move to ${fmtD(src.date, { weekday: 'long' })}, already past. It will count as not done.`));
    const suite = (l) => l.flatMap((x, i) => (i && x.seance && l[i - 1].seance && P.seances[x.seance].jambes && P.seances[l[i - 1].seance].jambes ? [[l[i - 1], x]] : []));
    const avant = suite(js).map((p) => p.map((x) => x.seance).join()); suite(futur).filter((p) => !avant.includes(p.map((x) => x.seance).join())).forEach((p) => alerte.push(L(`${nomC(p[0])} et ${nomC(p[1])} se suivraient. Ton coach conseille d'éviter deux séances jambes lourdes à moins de 24 h d'écart.`, `${nomC(p[0])} and ${nomC(p[1])} would be back to back. Your coach advises against two heavy leg sessions within 24 h.`)));
    const fait = () => { const o = {}; js.forEach((x) => { const d = x === src ? c.date : x === c ? src.date : x.date, org = x.prevu || x.date; if (d !== org) o[org] = d; }); if (Object.keys(o).length) D.ordre[cleSem(n)] = o; else delete D.ordre[cleSem(n)]; sauver(); V.sid = null; rendu(); toast(L('Séance déplacée', 'Session moved')); };
    if (alerte.length) question(L('À vérifier', 'Please check'), alerte.join(' '), [{ t: L('Annuler', 'Cancel'), fort: 1 }, { t: L('Déplacer quand même', 'Move anyway'), f: fait }]); else fait();
  } })), { t: L('Annuler', 'Cancel'), fort: 1 }]);
}

async function pdf(ancien) {
  const { jsPDF } = window.jspdf, doc = new jsPDF({ unit: 'mm', format: 'a4' }), g = 15, W = 180;
  const anc = R.langue, P0 = P, per0 = V.per; let rendu0 = false; const remet = () => { if (!rendu0) { rendu0 = true; R.langue = anc; P = P0; V.per = per0; } };
  R.langue = 'fr'; if (ancien && D.archives[ancien]) { P = D.archives[ancien]; V.per = 'bloc'; }
  try {
    const c = (s) => String(s ?? '').replace(/[★⚠\uFE0F\u2060]/g, '').replace(/≈/g, 'env.').replace(/[\u202F\u00A0]/g, ' ').replace(/[’]/g, "'").replace(/[^\x00-\xFF–œŒ€]/g, '').trim();
    const sems = V.per === 'bloc' ? P.semaines : [semaine(V.perS ?? semCourante())], a = auj();
    const J = []; sems.forEach((s) => joursDe(s).forEach((j) => { if (j.seance) J.push({ ...j, n: s.n, e: entree(s.n, j.seance), av: avancement(j.seance, s.n) }); }));
    const du = J.filter((j) => j.date < a || j.av.fait || j.av.fini), faites = J.filter((j) => j.av.fini || j.av.fait === j.av.total).length, part = J.filter((j) => j.av.fait && !j.av.fini && j.av.fait < j.av.total).length;
    let y = 16; const img = $('#logoPdf');
    try { if (img.naturalWidth) doc.addImage(img, 'PNG', g, 12, 8.5, 18); } catch (e) { /* sans logo */ }
    doc.setTextColor(17, 27, 46).setFont('helvetica', 'bold').setFontSize(12).text('Bastian MAS', g + 12, 20); doc.setFont('helvetica', 'normal').setFontSize(11).text('Préparateur physique', g + 12, 25.5);
    y = 42; doc.setFont('helvetica', 'bold').setFontSize(24).text(c('Bilan de ' + P.athlete.prenom), g, y);
    doc.setFont('helvetica', 'normal').setFontSize(12).text(c(`${T(P.bloc.nom)}, ${V.per === 'bloc' ? 'tout le bloc' : 'semaine ' + sems[0].n}, du ${court(sems[0].debut)} au ${court(sems[sems.length - 1].fin)}`), g, y + 7);
    const pas = `${faites} séance${faites > 1 ? 's' : ''} sur ${Math.max(du.length, faites)}${part ? ', ' + part + ' en cours' : ''}`; doc.setFontSize(12).setFont('helvetica', 'bold'); const lw = doc.getTextWidth(pas) + 10; doc.setFillColor(205, 239, 217).roundedRect(g + W - lw, y - 7, lw, 10, 2, 2, 'F'); doc.text(pas, g + W - lw + 5, y - 0.6);
    y += 17;
    const place = (h) => { if (y + h > 282) { doc.addPage(); y = 18; } };
    const titre = (t, h = 24) => { place(h); doc.setFont('helvetica', 'bold').setFontSize(14).setTextColor(17, 27, 46).text(c(t), g, y); y += 3; };
    const table = (head, body, opt = {}) => { doc.autoTable({ startY: y, margin: { left: g, right: g, top: 16, bottom: 16 }, head: [head.map(c)], body: body.map((r) => r.map((x) => (x && x.content !== undefined ? { ...x, content: c(x.content) } : c(x)))), theme: 'plain', styles: { font: 'helvetica', fontSize: 10, textColor: [17, 27, 46], cellPadding: { top: 1.7, bottom: 1.7, left: 2, right: 2 }, lineColor: [226, 230, 236], lineWidth: { bottom: 0.2 } }, headStyles: { fillColor: [214, 228, 255], fontStyle: 'bold', lineWidth: 0 }, ...opt }); y = doc.lastAutoTable.finalY + 9; };
    const VERT = [221, 245, 230], ROUGE = [255, 220, 216];
    // résumé
    const re0 = resume(sems), bx = (x, t, v, p) => { doc.setFillColor(243, 246, 251).roundedRect(x, y - 5, 42.75, 21, 2, 2, 'F'); doc.setTextColor(90, 100, 117).setFont('helvetica', 'normal').setFontSize(9).text(c(t), x + 4, y + 0.5); doc.setTextColor(17, 27, 46).setFont('helvetica', 'bold').setFontSize(15).text(c(v), x + 4, y + 7.5); doc.setTextColor(90, 100, 117).setFont('helvetica', 'normal').setFontSize(8).text(c(p), x + 4, y + 12.5); };
    const pz = Object.entries(re0.douleurs).map(([z, l]) => [z, Math.max(...l.map((q) => q.v))]).sort((p, q) => q[1] - p[1])[0];
    bx(g, 'Séances faites', `${re0.faites}/${re0.prevues}`, re0.dues < re0.prevues ? `${re0.prevues - re0.dues} encore à venir` : 'sur la période'); bx(g + 45.75, 'Charge (RPE × min)', re0.charge ? mil(re0.charge) : '–', re0.sansNote ? `${re0.sansNote} séance${re0.sansNote > 1 ? 's' : ''} sans note` : `dont ${mil(re0.autres)} hors séance`); bx(g + 91.5, 'Forme moyenne', re0.forme === null ? '–' : nb(re0.forme) + '/20', 'avant les séances'); bx(g + 137.25, 'Douleur la plus haute', pz ? pz[1] + '/10' : '–', pz && pz[1] ? re0.nomZone(pz[0]) : 'après les séances');
    y += 24;
    if (re0.alertes.length) { const h = 9 + re0.alertes.length * 5.2; place(h + 4); doc.setFillColor(255, 240, 201).roundedRect(g, y - 5, W, h, 2, 2, 'F'); doc.setTextColor(17, 27, 46).setFont('helvetica', 'bold').setFontSize(11).text('À surveiller', g + 4, y + 0.5); doc.setFont('helvetica', 'normal').setFontSize(10); re0.alertes.forEach((t, i) => doc.text(c('- ' + t), g + 4, y + 6 + i * 5.2, { maxWidth: W - 8 })); y += h + 6; }
    // semaines (bilan de bloc)
    const zs = zones().filter((z) => re0.douleurs[z.id]), mx = (l) => (l ? Math.max(...l.map((q) => q.v)) + '/10' : '–');
    if (sems.length > 1) { titre('Semaine par semaine'); table(['Semaine', 'Séances', 'Charge', 'Forme', ...zs.map((z) => T(z.nom))], re0.R.filter((q) => q.s.debut <= a).map((q) => ['S' + q.s.n, `${q.faites}/${q.prevues}`, q.charge ? mil(q.charge) : '–', q.forme.length ? nb(moy(q.forme.map((f) => f.v))) + '/20' : '–', ...zs.map((z) => mx(q.douleurs[z.id]))])); }
    // gestes et oublis
    const og = J.map((j) => [j, oublis(j.seance, j.n)]).filter(([, l]) => l.length);
    // séances
    titre('Séances');
    table(['Date', 'Séance', 'État', 'Forme', 'RPE', 'Durée', 'Charge', ...zs.map((z) => T(z.nom))], (du.length ? du : J).map((j) => { const q = j.e || {}; return [court(j.date), T(j.titre).split(',')[0] + (j.prevu ? ` (prévue le ${court(j.prevu)})` : ''), j.av.fini || j.av.fait === j.av.total ? 'Faite' + (q.court ? ', version courte' : '') + (j.av.fait < j.av.total ? ` (${j.av.fait}/${j.av.total})` : '') : j.av.fait ? `En cours (${j.av.fait}/${j.av.total})` : j.date < a ? 'Non faite' : 'À venir', totalForme(j.e) === null ? '–' : totalForme(j.e) + '/20', q.effort || '–', q.duree ? q.duree + ' min' : '–', charge(q) ? mil(charge(q)) : '–', ...zs.map((z) => (q.douleur && q.douleur[z.id] !== undefined ? q.douleur[z.id] + '/10' : '–'))]; }), { styles: { font: 'helvetica', fontSize: 9, textColor: [17, 27, 46], cellPadding: { top: 1.7, bottom: 1.7, left: 1.5, right: 1.5 }, lineColor: [226, 230, 236], lineWidth: { bottom: 0.2 } } });
    if (jeune()) { y -= 4; place(8); doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(90, 100, 117).text(c('RPE donné avec 5 visages : très facile 2, facile 4, moyen 6, dur 8, très dur 10.'), g, y); y += 10; }
    if (og.length) { titre('Pas coché dans ces séances'); table(['Date', 'Séance', 'Blocs ou exercices'], og.map(([j, l]) => [court(j.date), T(j.titre).split(',')[0], l.join(', ')]), { columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 42 } }, headStyles: { fillColor: [255, 240, 201], fontStyle: 'bold', lineWidth: 0 } }); }
    const gs = gestes(sems); if (gs.length) { titre('Gestes techniques (avis du sportif)'); table(['Exercice', ...sems.map((s) => 'S' + s.n)], gs.map((x) => [x.nom, ...sems.map((s) => (x.v[s.n] === 1 ? 'Propre' : x.v[s.n] === 0 ? 'Pas encore' : '–'))])); }
    // à côté des séances
    const hb = (P.habitudes || []).map((h) => { const v = re0.R.filter((q) => q.s.debut <= a); return [T(h.nom), `${v.reduce((p, q) => p + faitesHab(h, q.s), 0)} fois sur ${v.reduce((p, q) => p + cibleA(h, q.s), 0)}`, h.par === 'jour' ? 'Chaque jour' : `${cibleHab(h)} par semaine`]; });
    if (hb.length) { titre('Travail en autonomie'); table(['Quoi', 'Fait', 'Prévu'], hb); }
    const ac = re0.R.flatMap((q) => q.activites); if (ac.length) { titre('Activités hors séance'); table(['Date', 'Activité', 'Durée', 'RPE', 'Charge'], ac.map((q) => [court(q.date), (q.h ? T(((P.habitudes || []).find((h) => h.id === q.h) || { nom: TYPES()[q.type] }).nom) : TYPES()[q.type]) + (q.note ? ', ' + q.note : ''), q.duree + ' min', q.effort, mil(q.effort * q.duree)])); }
    const nf = manquees(sems); if (nf.length) { titre(nf.length > 1 ? 'Séances non faites' : 'Séance non faite'); table(['Date', 'Séance', 'Raison'], nf.map((j) => [court(j.date), T(j.titre).split(',')[0] + (j.av.fait ? ` (${j.av.fait}/${j.av.total})` : ''), absence(j.n, j.seance) || 'Aucune raison donnée']), { columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 50 } }, headStyles: { fillColor: [255, 240, 201], fontStyle: 'bold', lineWidth: 0 } }); }
    // progression
    const pr = progression(), max = V.per === 'bloc' ? Math.max(1, ...du.map((j) => j.n)) : sems[0].n, cols = P.semaines.filter((s) => s.n <= max);
    const corps = [], nc = cols.length + 3; Object.keys(P.seances).forEach((sid) => {
      const li = pr.filter((p) => p.sid === sid && (V.per === 'bloc' || p.pts.some((q) => q.s === max))); if (!li.length) return;
      const tn = cols.map((s) => [s.n, tonnageSeance(entree(s.n, sid))]).filter((q) => q[1]).map((q) => `S${q[0]} ${mil(q[1])} kg`).join(', ');
      corps.push([{ content: T(P.seances[sid].titre) + (tn ? `. Tonnage : ${tn}` : ''), colSpan: nc, styles: { fontStyle: 'bold', fillColor: [238, 241, 245] } }]);
      li.forEach((p) => { const q = p.pts.filter((z) => z.s <= max), d = q.length > 1 ? q[q.length - 1].v - q[0].v : 0, rp = cols.map((s) => { const e = entree(s.n, sid), x = e && e.exos[p.id]; return x && x.rpe; }).filter(Boolean); corps.push([p.nom, ...cols.map((s) => { const z = q.find((k) => k.s === s.n); return z ? `${nb(z.kg, 2)} × ${z.reps}` : '–'; }), { content: q.length > 1 && d ? `${signe(d)} kg, ${signe((d / q[0].v) * 100)} %` : q.length > 1 ? 'stable' : '–', styles: { fontStyle: 'bold', fillColor: q.length < 2 || !d ? false : d > 0 ? VERT : ROUGE } }, rp.join(', ') || '–']); });
    });
    if (corps.length) { titre('Détail des charges', 40); table(['Exercice', ...cols.map((s) => 'S' + s.n), 'Écart', 'RPE'], corps, { styles: { font: 'helvetica', fontSize: 8.5, textColor: [17, 27, 46], cellPadding: { top: 1.1, bottom: 1.1, left: 2, right: 2 }, lineColor: [226, 230, 236], lineWidth: { bottom: 0.2 } } }); }
    if (pr.length) { y -= 4; place(8); doc.setFont('helvetica', 'normal').setFontSize(9).setTextColor(90, 100, 117).text(c('Meilleure charge, en kg × reps. Écart depuis la première mesure : max estimé pour la force, charge pour le reste.'), g, y); y += 10; }
    // scores
    const sc = []; J.forEach((j) => j.e && Object.values(j.e.exos).forEach((x) => { if (x.score && (x.score.tours || x.score.reps)) sc.push(['S' + j.n, T(j.titre), `${x.score.tours || 0} tours + ${x.score.reps || 0} reps`]); }));
    J.forEach((j) => j.e && Object.values(j.e.exos).forEach((x) => { const v = (x.compte || []).filter((z) => z !== null); if (v.length) sc.push(['S' + j.n, T(j.titre), `${x.nom} : ${v.join(', ')}`]); }));
    if (sc.length) { titre('WOD et finishers'); table(['Sem.', 'Séance', 'Résultat'], sc, { columnStyles: { 0: { cellWidth: 16 } } }); }
    // mesures
    const ms = (P.mesures || []).map((m) => { const v = D.mesures.filter((x) => x.id === m.id && (V.per !== 'bloc' || x.date >= P.bloc.debut) && x.date <= (V.per === 'bloc' ? P.bloc.fin : sems[0].fin)).sort((p, q) => (p.date < q.date ? -1 : 1)); if (!v.length) return null; const p = v[0], q = v[v.length - 1]; return [T(m.nom) + (m.precision ? ` (${m.precision})` : ''), `${nb(p.v, 2)} ${m.unite}, ${court(p.date)}`, `${nb(q.v, 2)} ${m.unite}, ${court(q.date)}`, v.length > 1 ? `${signe(q.v - p.v, 2)} ${m.unite}` : '–']; }).filter(Boolean);
    if (ms.length) { titre('Mesures'); table(['Mesure', 'Première', 'Dernière', 'Écart'], ms); }
    // exceptions
    const ex = []; J.forEach((j) => j.e && Object.values(j.e.exos).forEach((x) => { if (x.va) ex.push([court(j.date), x.code ? x.code + '. ' + x.nom : x.nom, x.dose, x.va === 'facile' ? 'Variante plus facile du coach' : 'Variante plus dure du coach']); if (x.exc) ex.push([court(j.date), x.nom, x.exc.nom ? resumeExo(x) : 'Passé', motifs()[x.exc.motif]]); }));
    if (ex.length) { titre('Exercices changés'); table(['Date', 'Prévu', 'Réalisé', 'Motif'], ex, { headStyles: { fillColor: [255, 224, 204], fontStyle: 'bold', lineWidth: 0 } }); }
    const re = J.filter((j) => j.e && j.e.rem).map((j) => [court(j.date), T(j.titre).split(',')[0], j.e.rem]);
    if (re.length) { titre('Remarques'); table(['Date', 'Séance', 'Remarque'], re, { columnStyles: { 0: { cellWidth: 24 }, 1: { cellWidth: 32 } }, headStyles: { fillColor: [233, 223, 252], fontStyle: 'bold', lineWidth: 0 } }); }
    const N = doc.getNumberOfPages(); for (let i = 1; i <= N; i++) { doc.setPage(i).setFont('helvetica', 'normal').setFontSize(9).setTextColor(90, 100, 117).text(c(`Bilan de ${P.athlete.prenom}, ${T(P.bloc.nom)}`), g, 290); doc.text(`${i} / ${N}`, g + W, 290, { align: 'right' }); }
    const nom = `Bilan ${propre(P.athlete.prenom)} ${propre(T(P.bloc.nom))}${V.per === 'bloc' ? '' : ' S' + sems[0].n}.pdf`;
    remet(); window.__pdf = doc;
    await partager(doc.output('blob'), nom, nom);
  } finally { remet(); }
}

/* ---------- Actions ---------- */
const A = {
  va: (b) => aller(b.dataset.v), lang: (b) => { R.langue = b.dataset.v; ecrire('reglages', R); rendu(); },
  fichier: () => { const f = $('#choix'); f.value = ''; f.click(); }, sansInstall: () => { V.sansInstall = true; rendu(true); },
  installer: async () => { if (V.install) { V.install.prompt(); await V.install.userChoice; V.install = null; rendu(); } },
  ouvre: (b) => { V.sid = b.dataset.s; V.ns = +b.dataset.n; aller('seance', false); }, sem: (b) => { V.sem = Math.min(P.semaines.length, Math.max(1, (V.sem ?? semCourante()) + +b.dataset.v)); rendu(true); },
  commence: (b) => { const n = +b.dataset.n, sid = b.dataset.s, e = entree(n, sid), go = () => { V.sid = sid; V.ns = n; const x = entreeOuCree(n, sid); if (!x.debut) { x.debut = new Date().toISOString(); sauver(); } aller('seance', false); }; if (e && (e.fin || e.forme || e.debut)) { V.sid = sid; V.ns = n; aller('seance', false); } else demandeForme(n, sid, go); },
  forme: () => demandeForme(V.ns, V.sid), hab: (b) => toucheHabitude(+b.dataset.v), activite: () => ajoutActivite(), detail: () => { V.detail = !V.detail; rendu(); },
  supAct: (b) => { const x = D.activites.find((y) => y.id === b.dataset.v); question(L('Supprimer cette activité ?', 'Delete this activity?'), `${TYPES()[x.type]}, ${x.duree} min`, [{ t: L('Garder', 'Keep'), fort: 1 }, { t: L('Supprimer', 'Delete'), f: () => { D.activites = D.activites.filter((y) => y !== x); sauver(); rendu(); } }]); },
  fermer: fermerFeuille, rep: (b) => { const f = actions && actions[+b.dataset.v]; fermerFeuille(); if (f) f(); },
  fiche: (b, id) => ficheDe(id, b.dataset.l !== undefined ? +b.dataset.l : undefined),
  routine: (b) => routine(+b.dataset.v), routineEx: (b) => { const i = +b.dataset.v; montreFiche(P.habitudes[i].liste[+b.dataset.l], () => routine(i)); },
  repos: (b) => demarre(b.dataset.c, b.dataset.nom, [{ s: +b.dataset.s, t: L('Repos', 'Rest'), r: 1 }]),
  geste: (b, id) => { const x = lireChamps(id), v = +b.dataset.v; x.geste = x.geste === v ? null : v; sauver(); majCarte(id); },
  court: () => { const j = entreeOuCree(V.ns, V.sid); j.court = !j.court; V.ouvertCle = null; stop(); sauver(); rendu(); },
  variante: (b) => { const { x } = exoJournal(V.exc); delete x.exc; if (b.dataset.v) x.va = b.dataset.v; else delete x.va; x.ok = false; exoJournal(V.exc); sauver(); aller('seance', false); },
  athlete: (b) => { if (b.dataset.v === R.athlete) return; neuf(); ouvrirAthlete(b.dataset.v); aller('jour'); },
  effacer: () => question(L('Effacer les données de ', 'Erase data for ') + P.athlete.prenom, L("Si tu veux garder ce qui est noté, enregistre d'abord une copie.", 'To keep what is logged, save a copy first.'), [{ t: L('Annuler', 'Cancel'), fort: 1 }, { t: L("Enregistrer une copie d'abord", 'Save a copy first'), f: () => A.sauvegarde() }, { t: L('Effacer les saisies, garder le programme', 'Erase entries, keep the program'), f: () => effacer(false) }, { t: L('Tout retirer : saisies et programme', 'Remove all: entries and program'), f: () => effacer(true) }]),
  sonFort: () => { R.sonFort = !R.sonFort; ecrire('reglages', R); rendu(); },
  testSon: () => { ouvreSon(); bip(880, 0.25, 0.1); bip(1175, 0.4, 0.45); fermeSon(); },
  grand: () => { R.grand = !grand(); ecrire('reglages', R); rendu(); },
  fait: (b, id) => { const x = lireChamps(id); x.ok = !x.ok; if (x.mes !== undefined) noteMesure(id); sauver(); majCarte(id); },
  valider: (b, id) => { const { x } = exoJournal(id); if (x.ok) x.ok = false; else { lireChamps(id); x.ok = true; if (!x.kg.some((k) => k !== null)) toast(L('Validé sans poids. Ajoute-le si tu l\'as.', 'Logged without a load. Add it if you have it.')); } sauver(); majCarte(id); },
  rpe: (b, id) => { const x = lireChamps(id), v = +b.dataset.v; x.rpe = x.rpe === v ? null : v; if (x.rpe) x.ok = true; sauver(); majCarte(id); },
  changer: (b, id) => { V.exc = id; const j = entree(V.ns, V.sid), q = j && j.exos[id] && j.exos[id].exc; V.motif = q ? q.motif : 0; aller('exception'); },
  motif: (b) => { V.motif = +b.dataset.v; document.querySelectorAll('[data-a=motif]').forEach((x) => x.setAttribute('aria-pressed', x === b)); },
  remplacer: () => { const nom = $('#xn').value.trim(); if (!nom) { $('#xn').focus(); return toast(L("Écris l'exercice que tu fais à la place.", 'Enter the exercise you do instead.')); } const { x } = exoJournal(V.exc); x.exc = { motif: V.motif, nom, series: num($('#xs').value), reps: num($('#xr').value), kg: num($('#xk').value) }; x.ok = true; sauver(); aller('seance', false); },
  passer: () => { const { x } = exoJournal(V.exc); x.exc = { motif: V.motif }; x.ok = false; sauver(); aller('seance', false); },
  retablir: () => { const { x } = exoJournal(V.exc); delete x.exc; x.ok = false; sauver(); aller('seance', false); },
  volet: (b) => ouvreVolet(+b.dataset.b, true), chrono: (b) => lancer(+b.dataset.b), stop,
  terminer: () => { const a = avancement(V.sid, V.ns), f0 = () => { const j = entreeOuCree(V.ns, V.sid); j.fin = new Date().toISOString(); sauver(); copieInterne(T(P.seances[V.sid].titre) + ', S' + V.ns); stop(); aller('fin'); }, f = () => demandeRessenti(V.ns, V.sid, f0); if (a.fait < a.total) question(L('Terminer la séance ?', 'Finish session?'), L(`Il reste ${a.total - a.fait} élément${a.total - a.fait > 1 ? 's' : ''} non validé${a.total - a.fait > 1 ? 's' : ''}.`, `${a.total - a.fait} item${a.total - a.fait === 1 ? '' : 's'} not logged yet.`), [{ t: L('Continuer la séance', 'Keep going'), fort: 1 }, { t: L('Terminer', 'Finish'), f }], reste(V.sid, V.ns)); else f(); },
  sauvegarde, pdf: (b) => demandePdf(b.dataset.bloc), raisons: () => demandeRaisons(),
  modeBouge: () => { V.bouge = !V.bouge; rendu(); }, bouge: (b) => deplacer(+b.dataset.n, b.dataset.d),
  ordrePrevu: (b) => { delete D.ordre[cleSem(+b.dataset.n)]; sauver(); V.sid = null; rendu(); toast(L('Ordre prévu rétabli', 'Planned order restored')); },
  prog: (b) => { V.prog = +b.dataset.v; rendu(); }, mes: () => { V.mes = !V.mes; rendu(); }, mesT: (b) => { const v = $('#mv').value, d = $('#md').value; V.mesT = +b.dataset.v; rendu(); $('#mv').value = v; $('#md').value = d; },
  mesOk: () => { const v = num($('#mv').value), d = $('#md').value || auj(); if (v === null) { $('#mv').focus(); return toast(L('Entre une valeur.', 'Enter a value.')); } D.mesures.push({ id: P.mesures[V.mesT].id, v, date: d }); sauver(); V.mes = false; rendu(); toast(L('Mesure enregistrée', 'Measurement saved')); },
  supMes: (b) => { const i = +b.dataset.v; question(L('Supprimer cette mesure ?', 'Delete this measurement?'), `${court(D.mesures[i].date)} : ${nb(D.mesures[i].v, 2)}`, [{ t: L('Garder', 'Keep'), fort: 1 }, { t: L('Supprimer', 'Delete'), f: () => { D.mesures.splice(i, 1); sauver(); rendu(); } }]); },
  per: (b) => { V.per = b.dataset.v; rendu(); }, perS: (b) => { V.perS = +b.dataset.v; rendu(); },
  copie: (b) => { const c = lire('copies:' + R.athlete, [])[+b.dataset.v]; question(L('Revenir à cette copie ?', 'Go back to this copy?'), L("Tes données actuelles sont d'abord copiées, tu pourras revenir en arrière.", 'Your current data is copied first, so you can undo this.'), [{ t: L('Annuler', 'Cancel'), fort: 1 }, { t: L('Restaurer', 'Restore'), f: () => { copieInterne(L('Avant restauration', 'Before restore')); D = Object.assign(vide(), c.data); sauver(); aller('jour'); toast(L('Copie restaurée', 'Copy restored')); } }]); },
  maj: () => { const w = window.__sw; if (w) { window.__maj = true; w.postMessage('maj'); } }
};
document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-a]'); if (!b || b.disabled) return; const x = b.closest('.exo'); A[b.dataset.a](b, x && x.dataset.id); });
document.addEventListener('input', (ev) => {
  const i = ev.target, c = i.closest('.exo');
  if (i.id === 'rem') { entreeOuCree(V.ns, V.sid).rem = i.value; sauver(); }
  else if (c && i.dataset.k) { i.classList.remove('prop'); lireChamps(c.dataset.id); sauver(); }
});
document.addEventListener('change', (ev) => {
  const i = ev.target, c = i.closest('.exo');
  if (i.id === 'choix') { if (i.files[0]) recevoir(i.files[0]); return; }
  if (c && i.dataset.k) { const x = lireChamps(c.dataset.id); if (i.dataset.k === 'mes') noteMesure(c.dataset.id); if (i.value.trim() && (!['reps', 'compte', 'mes'].includes(i.dataset.k) || (i.dataset.k === 'compte' && x.compte.every((z) => z !== null)))) x.ok = true; sauver(); setTimeout(() => { const act = document.activeElement; if (!(act && act.dataset && act.dataset.k && c.contains(act))) majCarte(c.dataset.id); else { const a = $('#avance'); if (a) a.textContent = texteAvance(V.sid, V.ns); } }, 180); }
});
document.addEventListener('focusin', (ev) => { if (ev.target.dataset && ev.target.dataset.k) ev.target.select(); });
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') fermerFeuille(); if (ev.key === 'Enter' && ev.target.dataset && ev.target.dataset.k) ev.target.blur(); });
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); V.install = e; if (!P) rendu(); });
let jourAff = auj(); document.addEventListener('visibilitychange', () => { if (!document.hidden && auj() !== jourAff) { jourAff = auj(); if (V.ecran === 'jour') rendu(true); } });

/* ---------- Service worker ---------- */
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then((r) => {
    const pret = (w) => { window.__sw = w; toast(L("Nouvelle version de l'appli", 'New app version'), L('Actualiser', 'Refresh')); };
    if (r.waiting && navigator.serviceWorker.controller) pret(r.waiting);
    r.addEventListener('updatefound', () => { const w = r.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) pret(w); }); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); });
  }).catch(() => {});
  let rec = false; const avait = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if ((avait || window.__maj) && !rec) { rec = true; location.reload(); } });
}
rendu(true);
