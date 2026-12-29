/* On Point — © Bastian MAS, tous droits réservés.
   Suivi du sportif : forme avant la séance, ressenti après, activités hors séance, résumé du bilan.
   Tout reste sur le téléphone. Aucun envoi vers un serveur. */

/* ---------- Forme avant la séance (1 à 5, 5 = le mieux) ---------- */
const FORME = () => [['s', L('Sommeil', 'Sleep'), L('mauvais', 'poor'), L('très bon', 'very good')], ['e', L('Énergie', 'Energy'), L('vidé', 'drained'), L('en forme', 'fresh')], ['m', L('Muscles', 'Muscles'), L('très courbaturé', 'very sore'), L('frais', 'fresh')], ['c', L('Stress', 'Stress'), L('très stressé', 'very stressed'), L('calme', 'calm')]];
const totalForme = (j) => (j && j.forme ? ['s', 'e', 'm', 'c'].reduce((a, k) => a + j.forme[k], 0) : null);
const SEUILS = () => Object.assign({ douleur: 4, forme: 10, charge: 30 }, P.seuils);
function demandeForme(n, sid, suite) {
  const j = entree(n, sid), q = Object.assign({}, j && j.forme);
  feuille(`<h2>${L("Comment tu te sens ?", 'How do you feel?')}</h2>${FORME().map(([k, t, a, b]) => `<div class="echelle" role="group" aria-label="${t}"><p><strong>${t}</strong></p><div class="g5">${[1, 2, 3, 4, 5].map((v) => `<button type="button" class="choix" data-fk="${k}" data-n="${v}" aria-pressed="${q[k] === v}">${v}</button>`).join('')}</div><p class="bornes"><span>1 : ${a}</span><span>5 : ${b}</span></p></div>`).join('')}<button class="btn" id="fNon">${suite ? L('Commencer sans noter', 'Start without logging') : L('Annuler', 'Cancel')}</button>`, L('Forme du jour', 'How you feel'));
  $('#feuille').querySelectorAll("[data-fk]").forEach((b) => { b.onclick = () => { q[b.dataset.fk] = +b.dataset.n; $('#feuille').querySelectorAll(`[data-fk="${b.dataset.fk}"]`).forEach((x) => x.setAttribute('aria-pressed', x === b)); if (suite ? FORME().every(([k]) => q[k]) : true) fini(); }; });
  const fini = () => { if (FORME().some(([k]) => !q[k])) return; entreeOuCree(n, sid).forme = q; sauver(); fermerFeuille(); if (suite) suite(); else rendu(); };
  $('#fNon').onclick = () => { fermerFeuille(); if (suite) suite(); };
}
function carteForme(n, sid) {
  const t = totalForme(entree(n, sid));
  return `<div class="forme"><p><strong>${L('Forme avant la séance', 'Before the session')}</strong> ${t === null ? L('non notée', 'not logged') : t + '/20'}</p><button class="btn mini2" data-a="forme">${t === null ? L('Noter', 'Log') : L('Modifier', 'Edit')}</button></div>`;
}

/* ---------- Ressenti après la séance ---------- */
const zones = () => (P.zones && P.zones.length ? P.zones : [{ id: 'douleur', nom: { fr: 'Douleur ou gêne', en: 'Pain or discomfort' } }]);
const charge = (j) => (j && j.effort && j.duree ? j.effort * j.duree : 0);
function demandeRessenti(n, sid, suite) {
  const j = entreeOuCree(n, sid), ec = j.debut && !j.fin ? Math.round((Date.now() - new Date(j.debut)) / 6e4) : null; let ef = j.effort || null;
  let dl = j.douleur ? (Object.values(j.douleur).some((v) => v > 0) ? 1 : 0) : null;
  const d0 = j.duree || (ec >= 10 && ec <= 180 ? ec : '');
  feuille(`<h2>${L('Ta séance en 10 secondes', 'Your session in 10 seconds')}</h2>
<div class="echelle" role="group" aria-label="RPE"><p><strong>${L('Difficulté globale', 'Overall effort')}</strong></p><div class="g5">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => `<button type="button" class="choix" data-ef="${v}" aria-pressed="${ef === v}">${v}</button>`).join('')}</div><p class="bornes"><span>1 : ${L('très facile', 'very easy')}</span><span>10 : ${L('maximum', 'maximum')}</span></p></div>
<label class="lig"><strong>${L('Durée (min)', 'Duration (min)')}</strong><input id="rd" inputmode="numeric" value="${esc(d0)}" placeholder="–"></label>
<div class="lig" role="group" aria-label="${L('Douleur', 'Pain')}"><strong>${L('Une douleur ?', 'Any pain?')}</strong><div class="g2 ouinon"><button type="button" class="choix" data-dl="0" aria-pressed="${dl === 0}">${L('Non', 'No')}</button><button type="button" class="choix" data-dl="1" aria-pressed="${dl === 1}">${L('Oui', 'Yes')}</button></div></div>
<div id="zd" ${dl === 1 ? '' : 'hidden'}>${zones().map((z, i) => { const v = (j.douleur && j.douleur[z.id]) || 0; return `<label class="glisse"><span><strong>${esc(T(z.nom))}</strong><output id="o${i}">${v}/10</output></span><input type="range" min="0" max="10" step="1" value="${v}" data-z="${esc(z.id)}" data-i="${i}"></label>`; }).join('')}</div>
<div class="bas"><button class="btn fort" id="rsOk">${L('Terminer', 'Finish')}</button><button class="btn" id="rsNon">${L('Terminer sans noter', 'Finish without logging')}</button></div>`, L('Ressenti', 'Session feedback'));
  const f = $('#feuille');
  f.querySelectorAll('[data-ef]').forEach((b) => { b.onclick = () => { ef = +b.dataset.ef; f.querySelectorAll('[data-ef]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }; });
  f.querySelectorAll('[type=range]').forEach((r) => { r.oninput = () => { $('#o' + r.dataset.i).textContent = r.value + '/10'; }; });
  f.querySelectorAll('[data-dl]').forEach((b) => { b.onclick = () => { dl = +b.dataset.dl; f.querySelectorAll('[data-dl]').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('#zd').hidden = !dl; }; });
  $('#rsOk').onclick = () => {
    const du = num($('#rd').value); if (!ef) return toast(L('Choisis la difficulté de 1 à 10.', 'Pick the effort from 1 to 10.')); if (!du || du > 400) { $('#rd').focus(); return toast(L('Entre la durée en minutes.', 'Enter the duration in minutes.')); }
    if (dl === null) return toast(L('Une douleur : oui ou non ?', 'Any pain: yes or no?'));
    if (dl && ![...f.querySelectorAll('[type=range]')].some((r) => +r.value)) return toast(L('Règle le niveau de douleur.', 'Set the pain level.'));
    j.effort = ef; j.duree = Math.round(du); j.douleur = {}; f.querySelectorAll('[type=range]').forEach((r) => { j.douleur[r.dataset.z] = dl ? +r.value : 0; }); fermerFeuille(); suite();
  };
  $('#rsNon').onclick = () => { fermerFeuille(); suite(); };
}

/* ---------- À côté des séances ---------- */
const TYPES = () => [L('Practice', 'Practice'), L('Parcours', 'Round'), L('Cardio', 'Cardio'), L('Compétition', 'Competition'), L('Autre', 'Other')];
const semDe = (d) => P.semaines.find((s) => d >= s.debut && d <= s.fin);
const activites = (s) => (D.activites || []).filter((x) => x.date >= s.debut && x.date <= s.fin).sort((a, b) => (a.date < b.date ? -1 : 1));
function faitesHab(h, s) { return h.duree ? activites(s).filter((x) => x.h === h.id).length : ((D.habitudes || {})[h.id] || []).filter((d) => d >= s.debut && d <= s.fin).length; }
const cibleHab = (h) => (h.par === 'jour' ? 7 : h.cible || 1);
/* Objectif à ce jour : les jours à venir ne comptent pas */
const cibleA = (h, s) => (h.par === 'jour' ? Math.min(7, Math.max(0, ecart(s.debut, auj()) + 1)) : cibleHab(h));
function aCote() {
  const a = auj(), s = semDe(a); if (!s) return '';
  const hs = P.habitudes || [], ac = activites(s).filter((x) => x.date === a);
  return `<section><h2>${L('À côté des séances', 'Outside sessions')}</h2>${hs.map((h, i) => { const n = faitesHab(h, s), ok = h.duree ? ac.some((x) => x.h === h.id) : ((D.habitudes || {})[h.id] || []).includes(a); return `<div class="hab"><div><strong>${esc(T(h.nom))}</strong><small>${h.par === 'jour' ? L('Chaque jour', 'Every day') + ', ' : ''}${n}/${cibleHab(h)} ${L('cette semaine', 'this week')}</small></div><button class="btn mini2 ${ok ? 'fait2' : ''}" data-a="hab" data-v="${i}" aria-pressed="${ok}">${ok ? L('Fait ✓', 'Done ✓') : L('Fait ?', 'Done?')}</button></div>`; }).join('')}
${ac.filter((x) => !x.h).map((x) => `<div class="hab"><div><strong>${esc(TYPES()[x.type])}</strong><small>${x.duree} min${x.effort ? ', RPE ' + x.effort : ''}${x.note ? ', ' + esc(x.note) : ''}</small></div><button class="carre" data-a="supAct" data-v="${x.id}" aria-label="${L('Supprimer', 'Delete')}">${I(IC.x, 14)}</button></div>`).join('')}
<button class="btn" data-a="activite">${L('Ajouter practice, parcours, cardio', 'Add practice, round, cardio')}</button></section>`;
}
function ajoutActivite(h) {
  let ty = h ? h.type ?? 2 : 0, ef = null; const s0 = P.semaines[0].debut;
  feuille(`<h2>${h ? esc(T(h.nom)) : L('Ajouter une activité', 'Add an activity')}</h2>${h ? '' : `<div class="g2">${TYPES().map((t, i) => `<button type="button" class="choix" data-ty="${i}" aria-pressed="${i === ty}">${t}</button>`).join('')}</div>`}
<div class="g2"><label class="lig2">${L('Durée (min)', 'Duration (min)')}<input id="ad" inputmode="numeric" value="${h ? h.duree : ''}" placeholder="–"></label><label class="lig2">Date<input id="aj" type="date" value="${auj()}" min="${s0}" max="${auj()}"></label></div>
<div class="echelle" role="group" aria-label="RPE"><p><strong>${L('Difficulté', 'Effort')}</strong></p><div class="g5">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) => `<button type="button" class="choix" data-ef="${v}" aria-pressed="false">${v}</button>`).join('')}</div><p class="bornes"><span>1 : ${L('très facile', 'very easy')}</span><span>10 : ${L('maximum', 'maximum')}</span></p></div>
${h ? '' : `<label class="lig2">${L('Précision (facultatif)', 'Details (optional)')}<input id="an" maxlength="80"></label>`}<div class="bas"><button class="btn fort" id="aOk">${L('Enregistrer', 'Save')}</button><button class="btn" id="aNon">${L('Annuler', 'Cancel')}</button></div>`, L('Activité', 'Activity'));
  const f = $('#feuille'), groupe = (k, g) => f.querySelectorAll(`[data-${k}]`).forEach((b) => { b.onclick = () => { g(+b.dataset[k]); f.querySelectorAll(`[data-${k}]`).forEach((x) => x.setAttribute('aria-pressed', x === b)); }; });
  groupe('ty', (v) => { ty = v; }); groupe('ef', (v) => { ef = v; }); $('#aNon').onclick = fermerFeuille;
  $('#aOk').onclick = () => {
    const du = num($('#ad').value), d = $('#aj').value || auj(); if (!du || du > 900) { $('#ad').focus(); return toast(L('Entre la durée en minutes.', 'Enter the duration in minutes.')); } if (!ef) return toast(L('Choisis la difficulté de 1 à 10.', 'Pick the effort from 1 to 10.'));
    if (d > auj()) return toast(L("La date n'est pas encore passée.", 'That date is in the future.'));
    D.activites.push({ id: 'a' + Date.now() + Math.random().toString(36).slice(2, 6), date: d, type: ty, duree: Math.round(du), effort: ef, note: h ? '' : $('#an').value.trim(), ...(h ? { h: h.id } : {}) }); sauver(); fermerFeuille(); rendu(); toast(L('Activité ajoutée', 'Activity added'));
  };
}
function toucheHabitude(i) {
  const h = P.habitudes[i], a = auj();
  if (h.duree) { const x = D.activites.find((y) => y.h === h.id && y.date === a); if (!x) return ajoutActivite(h); return question(L('Retirer cette activité ?', 'Remove this activity?'), `${T(h.nom)}, ${x.duree} min`, [{ t: L('Garder', 'Keep'), fort: 1 }, { t: L('Retirer', 'Remove'), f: () => { D.activites = D.activites.filter((y) => y !== x); sauver(); rendu(); } }]); }
  const l = D.habitudes[h.id] || (D.habitudes[h.id] = []), k = l.indexOf(a); if (k < 0) l.push(a); else l.splice(k, 1); sauver(); rendu();
}

/* ---------- Résumé d'une période (écran Bilan et PDF) ---------- */
const moy = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
function resumeSem(s) {
  const a = auj(), js = joursDe(s).filter((j) => j.seance).map((j) => ({ ...j, n: s.n, e: entree(s.n, j.seance), av: avancement(j.seance, s.n) }));
  const faite = (j) => j.av.fini || j.av.fait === j.av.total, faites = js.filter(faite), ac = activites(s);
  const cs = faites.reduce((x, j) => x + charge(j.e), 0), ca = ac.reduce((x, y) => x + y.effort * y.duree, 0);
  const fo = js.map((j) => ({ v: totalForme(j.e), j })).filter((x) => x.v !== null), dl = {};
  js.forEach((j) => j.e && j.e.douleur && Object.entries(j.e.douleur).forEach(([z, v]) => (dl[z] = dl[z] || []).push({ v, d: j.date })));
  return { s, js, dues: js.filter((j) => j.date < a || faite(j)).length, prevues: js.length, faites: faites.length, charge: cs + ca, chargeSeances: cs, chargeAutres: ca, sansNote: faites.filter((j) => !charge(j.e)).length, forme: fo, douleurs: dl, activites: ac, finie: s.fin < a || (s.fin === a && js.every((j) => faite(j) || j.date < a)) };
}
function resume(sems) {
  const R0 = sems.map(resumeSem), S = SEUILS(), som = (k) => R0.reduce((a, r) => a + r[k], 0), fo = R0.flatMap((r) => r.forme), dl = {};
  R0.forEach((r) => Object.entries(r.douleurs).forEach(([z, l]) => (dl[z] = dl[z] || []).push(...l)));
  const al = [], nz = (z) => { const q = zones().find((x) => x.id === z); return q ? T(q.nom) : z; };
  Object.entries(dl).forEach(([z, l]) => { const m = l.reduce((a, x) => (x.v > a.v ? x : a)); if (m.v >= S.douleur) al.push(L(`${nz(z)} : douleur à ${m.v}/10 le ${court(m.d)}.`, `${nz(z)}: pain ${m.v}/10 on ${court(m.d)}.`)); else if (l.length > 1 && l[l.length - 1].v - l[0].v >= 2) al.push(L(`${nz(z)} : la douleur monte, de ${l[0].v} à ${l[l.length - 1].v}/10.`, `${nz(z)}: pain is rising, from ${l[0].v} to ${l[l.length - 1].v}/10.`)); });
  const bas = fo.filter((x) => x.v <= S.forme); if (bas.length) al.push(L(`Forme basse avant ${bas.length} séance${bas.length > 1 ? 's' : ''} (${bas.map((x) => x.v + '/20 le ' + court(x.j.date)).join(', ')}).`, `Low readiness before ${bas.length} session${bas.length > 1 ? 's' : ''} (${bas.map((x) => x.v + '/20 on ' + court(x.j.date)).join(', ')}).`));
  R0.forEach((r) => { const av = P.semaines.find((x) => x.n === r.s.n - 1), q = av && resumeSem(av); if (q && r.finie && q.charge && r.charge && !q.sansNote && !r.sansNote) { const p = Math.round((r.charge / q.charge - 1) * 100); if (p > S.charge) al.push(L(`Charge en hausse de ${p} % entre la semaine ${av.n} et la semaine ${r.s.n}.`, `Load up ${p}% from week ${av.n} to week ${r.s.n}.`)); } });
  const mq = manquees(sems).filter((j) => !j.av.fait); if (mq.length) al.push(L(`${mq.length} séance${mq.length > 1 ? 's' : ''} non faite${mq.length > 1 ? 's' : ''}.`, `${mq.length} session${mq.length > 1 ? 's' : ''} not done.`));
  al.forEach((t, i) => { al[i] = t.replace(/\.\.$/, '.'); });
  return { R: R0, faites: som('faites'), dues: som('dues'), prevues: som('prevues'), charge: som('charge'), autres: som('chargeAutres'), sansNote: som('sansNote'), forme: moy(fo.map((x) => x.v)), douleurs: dl, alertes: al, nomZone: nz };
}
function blocResume(sems) {
  const r = resume(sems), dm = Object.entries(r.douleurs).map(([z, l]) => [z, Math.max(...l.map((x) => x.v))]), pire = dm.length ? dm.reduce((a, x) => (x[1] > a[1] ? x : a)) : null;
  const c = (t, v, p) => `<div><span>${t}</span><strong>${v}</strong><small>${p}</small></div>`;
  const hs = (P.habitudes || []).map((h) => { const v = r.R.filter((x) => x.s.debut <= auj()); return `<p><span>${esc(T(h.nom))}</span><strong>${v.reduce((a, x) => a + faitesHab(h, x.s), 0)}/${v.reduce((a, x) => a + cibleA(h, x.s), 0)}</strong></p>`; }).join('');
  return `<div class="cases">${c(L('Séances', 'Sessions'), `${r.faites}/${r.prevues}`, L('faites', 'done'))}${c(L('Charge', 'Load'), r.charge ? mil(r.charge) : '–', r.sansNote ? L(`${r.sansNote} sans note`, `${r.sansNote} not rated`) : L('RPE × minutes', 'RPE × minutes'))}${c(L('Forme', 'Readiness'), r.forme === null ? '–' : nb(r.forme) + '/20', L('moyenne', 'average'))}${c(L('Douleur', 'Pain'), pire ? pire[1] + '/10' : '–', pire && pire[1] ? esc(r.nomZone(pire[0])) : L('la plus haute', 'highest'))}</div>
${r.alertes.length ? `<div class="surv"><strong>${L('À surveiller', 'Worth watching')}</strong><ul>${r.alertes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}${hs ? `<div class="habs">${hs}</div>` : ''}`;
}
