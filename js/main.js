// Chef d'orchestre : chargement, menus, entrées (caméra, téléphone, clavier), boucle de jeu, affichage.
import * as THREE from 'three';
import { V, borne, mel, doux, vers, ecart, attendre } from './outils.js';
import { Rendu, QUALITE, ORDRE } from './rendu.js';
import { Sol } from './terrain.js';
import { Sapins } from './sapins.js';
import { Montagne } from './montagne.js';
import { Stade, LARG } from './stade.js';
import { Poudre } from './poudre.js';
import { Libre, Course, RIVAUX, NIVEAUX, piloterLibre } from './course.js';
import { Vue } from './vue.js';
import { Son } from './son.js';
import { Corps } from './corps.js';
import { Camera, dessiner } from './pose.js';
import { Hote } from './lien.js';
import { Echauffement } from './echauffement.js';
import { CourseLigne } from './ligne.js';
import { Partie, PLACES, battre, nomPropre, codePropre } from './partie.js';
import { TENUES } from './surfeur.js';
import { essai, deviner, Reglage } from './reglage.js';

const $ = id => document.getElementById(id), page = document.body, params = new URLSearchParams(location.search), PAS = 1 / 120;
const memo = { lire: k => { try { return localStorage.getItem('pentu-' + k); } catch { return null; } }, ecrire: (k, v) => { try { localStorage.setItem('pentu-' + k, v); } catch { } } };
const session = { lire: k => { try { return sessionStorage.getItem('pentu-' + k); } catch { return '9'; } }, ecrire: (k, v) => { try { sessionStorage.setItem('pentu-' + k, v); } catch { } } };
const son = new Son(), C = new Corps(geste); let R, sol, sapins, poudre, vue, J = null, monde = null, mode = 'clavier', cam, hote, ech, points = null, enPause = false, verrou = null, dernierPoint = 0, demo = true, occupe = false;
let partie = null, depart = null, equipe = false /* mes commandes sont choisies et prêtes */;
const ou = () => page.dataset.ecran, ecran = n => { if (ou() === n) return; page.dataset.ecran = n; const f = document.querySelector(`#${n} button.grand, #${n} button`); if (f && n !== 'calibrage' && n !== 'jeu') f.focus({ preventScroll: true }); };
const fr = t => t.replace(/ ([:!?»;])/g, '\u00a0$1').replace(/« /g, '«\u00a0'), relancer = (el, cl = 'va') => { el.classList.remove(cl); void el.offsetWidth; el.classList.add(cl); }, filme = () => mode !== 'clavier', choix = n => document.querySelector(`input[name=${n}]:checked`).value, piste = () => partie ? 'course' : choix('piste'), avance = (k, t) => { $('ch-barre').style.transform = `scaleX(${Math.min(1, k)})`; if (t) $('ch-texte').textContent = t; };
const temps = t => { const m = Math.floor(t / 60), s = t - m * 60; return (m ? m + ':' : '') + (m ? String(Math.floor(s)).padStart(2, '0') : Math.floor(s)) + ',' + String(Math.floor(s * 100 % 100)).padStart(2, '0'); }, milliers = n => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');

// ------------------------------------------------------------------ chargement
const mondes = {}; let graine = +(params.get('montagne') || 0) || 1 + Math.floor(Math.random() * 9999);
/** Fabrique le décor au premier besoin, le garde ensuite, et le met en place. */
async function aller(nom, pas = () => { }) {
  if (!mondes[nom]) { const M = nom === 'poudreuse' ? new Montagne(R, graine) : new Stade(R); R.ambiance(M.ambiance); await M.construire(k => pas(k * .9)); await M.decor(); R.scene.add(M.g); mondes[nom] = M; }
  const M = monde = mondes[nom]; for (const k in mondes) mondes[k].g.visible = mondes[k] === M; R.ambiance(M.ambiance); sol.montrer(M.G, nom === 'course' ? { piste: 1, large: LARG } : {}); sapins.planter(M.arbres); poudre.vider(); pas(1); return M;
}
function jeter(nom) { const M = mondes[nom]; if (!M) return; R.scene.remove(M.g); M.G.jeter(); M.g.traverse(o => { o.geometry?.dispose(); }); delete mondes[nom]; }
/** Installe une descente. opts : ce que demande Libre ou Course. */
function installer(Sorte, opts = {}) { J?.jeter(); J = new Sorte({ R, monde, poudre, goofy: choix('pied') === 'droit', ...opts }); return J; }
async function charger() {
  if (!document.createElement('canvas').getContext('webgl2')) { $('ch-texte').textContent = 'Ce navigateur ne sait pas afficher de 3D (WebGL 2). Essaie avec une version récente de Chrome, Edge ou Firefox.'; return; }
  try {
    avance(.05, 'La neige tombe'); await Promise.all([document.fonts.load('40px "Bowlby One"'), document.fonts.load('600 20px Familjen'), document.fonts.load('400 20px Familjen')]).catch(() => { });
    carte = essai(); const force = params.get('qualite') || memo.lire('image'), auto = !QUALITE[force], su = memo.lire('auto'); qualite = auto ? QUALITE[su] ? su : deviner(carte) : force; R = new Rendu($('scene'), { ...QUALITE[qualite] }); R.taille(innerWidth, innerHeight); avance(.12); await attendre(10);
    sol = new Sol(R); sapins = new Sapins(R); poudre = new Poudre(R); vue = new Vue(R.camera); avance(.2, 'Les sapins poussent'); await attendre(10); await aller('poudreuse', k => avance(.2 + .55 * k)); avance(.8, 'Le surfeur s’habille'); await attendre(10); accueillir(); for (let i = 0; i < 400; i++) tour(1 / 60, true); await prechauffer(); reglage = new Reglage(R, qualite, image);
    if (!carte.logiciel) { avance(.92, 'Réglage de l’image pour ta carte graphique'); await attendre(30); for (let i = 0; i < 6; i++) tour(1 / 60); const ok = reglage.eprouver(), i = ORDRE.indexOf(qualite), autre = !ok ? ORDRE[i - 1] : reglage.mesure.plein < 3.2 && !su ? ORDRE[i + 1] : null, essais = +(session.lire('essais') || 0);
      if (auto) { if (autre && essais < 3 && !('clavier' in page.dataset)) { memo.ecrire('auto', autre); session.ecrire('essais', essais + 1); location.reload(); return; } memo.ecrire('auto', autre && 'clavier' in page.dataset ? autre : qualite); } session.ecrire('essais', 0); } else reglage.taille(.5);
    $('carte').hidden = !carte.logiciel; image(1 / 60); avance(1); await attendre(60); choixImage(); ecran('titre'); requestAnimationFrame(boucle); if (params.get('partie') && !('clavier' in page.dataset)) entrer(codePropre(params.get('partie')));
  } catch (e) { console.error(e); $('ch-texte').textContent = 'Le chargement a échoué (' + (e.message || e) + '). Recharge la page.'; }
}
/** Compile les matières avant de jouer, pas en pleine descente. */
async function prechauffer() { const vus = []; R.scene.traverse(o => { if (o.isMesh) { vus.push([o, o.visible]); o.visible = true; } }); if (R.composer) R.renderer.setRenderTarget(R.composer.renderTarget1); try { await R.renderer.compileAsync(R.scene, R.camera); } catch { } R.renderer.setRenderTarget(null); image(1 / 60); for (const [o, a] of vus) o.visible = a; image(1 / 60); }
/** Derrière l'accueil, un surfeur descend tout seul. */
function accueillir() { demo = true; installer(Libre, { tenue: 0 }); J.j.gl.placer(monde.axe2(60), -60, monde.cap(60), 8); J.partir(); vue.aller('titre'); tDemo = 0; }
let tDemo = 0;

// ------------------------------------------------------------------ boucle
let t0 = 0, qualite = 'moyenne', carte = null, reglage = null, calcul = 0, reste = 0, ralenti = 1;
const vider = () => { for (const q of J.ev) evenement(q); J.ev.length = 0; };
/** Un temps de jeu : la glisse avance par pas de 1/120 s, le corps et la caméra une fois. */
function tour(dt, sansImage = false) {
  if (enPause || !J) return; const s = J.j.gl, e = ou(); if (e === 'calibrage') imiter(dt); else if (J.ligne) { reste = J.avancer(vider); const b = partie && J.ecrire(); if (b) partie.etats(b); } else { reste += dt * ralenti; let n = 0; while (reste >= PAS && n++ < 40) { reste -= PAS; if (demo) { piloterLibre(J.j, tDemo += PAS); if (J.fini) { J.recommencer(); J.j.gl.placer(monde.axe2(60), -60, monde.cap(60), 8); J.partir(); vue.net = true; } } J.pas(PAS); vider(); } if (n > 40) reste = 0; }
  if (sansImage) return; for (const k of J.tous) k.montrer(dt, reste); const g = J.j.corps.g.position; vue.face.set(J.j.goofy ? -1 : 1, 0, 0).applyQuaternion(J.j.corps.g.quaternion); vue.maj(dt, s, monde.G, g); if (!(vue.mode === 'titre')) R.secousse = Math.max(R.secousse, 0); poudre.uV.value.set(Math.sin(s.cap) * s.v, 0, -Math.cos(s.cap) * s.v); poudre.maj(dt, R.camera); R.fx.vitesse.value = vers(R.fx.vitesse.value, vue.mode === 'jeu' ? doux(13, 29, s.v) : 0, 3, dt); R.maj(dt);
}
const av = V(); function image(dt) { const c = R.camera; c.getWorldDirection(av); const p = J ? J.j.corps.g.position : c.position; av.y = 0; av.normalize().multiplyScalar(R.q.portee * .62); R.suivre(vue.mode === 'jeu' ? av.add(p) : av.multiplyScalar(.5).add(p)); sol.maj(c); sapins.maj(c); if (J?.nom === 'course') monde.uJoie.value = vers(monde.uJoie.value, J.j.arrive || J.j.s > monde.fin * .86 ? 1 : .35, 2, dt); R.dessiner(dt); }
function boucle(t) {
  requestAnimationFrame(boucle); const brut = (t - t0) / 1000; t0 = t; if (brut <= 0 || occupe) return; const d0 = performance.now(), dt = Math.min(brut, .12); entrees(dt); tour(dt); image(dt); if (ou() === 'jeu') tableau(dt); else if (ou() === 'fin' && J?.nom === 'course' && !$('f-ordre').hidden && J.tous.filter(k => k.arrive).length !== classes) classer(); bruits(); vues(t); calcul += (performance.now() - d0 - calcul) * .05; if (brut < 1) adapter(brut * 1000, t);
}
function adapter(ms, t) { reglage.suivre(ms, t); if (reglage.lent > 6 && qualite !== ORDRE[0]) { reglage.lent = 0; const suite = ORDRE[ORDRE.indexOf(qualite) - 1]; if (QUALITE[memo.lire('image')]) return; memo.ecrire('auto', suite); alerte('Ton PC peine. Image plus légère au prochain lancement, ou tout de suite dans le menu pause.', 7000); } }
const NOMS = { legere: 'légère', basse: 'simple', moyenne: 'belle', haute: 'maximale' };
function mesures() { const d = R.renderer.domElement, i = reglage; return `Image ${NOMS[qualite]}, ${d.width} × ${d.height}, ${Math.round(i.fps)} par seconde (calcul ${calcul.toFixed(0)} ms, pires ${Math.round(i.pire)} ms). ` + (mode === 'pc' && cam?.ips ? `Caméra lue ${Math.round(cam.ips)} fois par seconde (${cam.sorte || '?'}, ${Math.round(cam.ms)} ms). ` : '') + `Carte : ${carte.nom || 'inconnue'}.` + (monde?.graine && J?.nom === 'libre' ? ` Montagne n° ${graine}.` : ''); }
function choixImage() { const v = memo.lire('image') || 'auto'; for (const x of document.querySelectorAll('input[name=image]')) { x.checked = x.value === v; x.onchange = () => { memo.ecrire('image', x.value); if (x.value === 'auto') memo.ecrire('auto', ''); session.ecrire('essais', 0); if (params.has('qualite')) { params.delete('qualite'); location.search = params; } else location.reload(); }; } }

// ------------------------------------------------------------------ affichage pendant la descente
const ecrire = (el, t) => { if (el._t !== t) { el._t = t; el.textContent = t; } }, H = Object.fromEntries(['h-rang', 'r-n', 'r-sur', 'h-gros', 'h-petit', 'h-serie', 's-n', 'h-tour', 'v-n', 't-n', 't-moi', 'h-trace', 'h-carre'].map(i => [i, $(i)])); let points0 = 0, jalons = [];
function preparerTableau() { H['h-rang'].hidden = J.nom !== 'course' || J.tous.length < 2; jalons.forEach(([, e]) => e.remove()); jalons = J.nom === 'course' ? J.tous.slice(1).map(k => { const e = document.createElement('i'); e.style.background = '#' + k.corps.u.uC1.value.getHexString(); H['h-trace'].append(e); return [k, e]; }) : []; H['h-serie'].classList.remove('va'); points0 = 0; ecrire(H['h-petit'], ''); $('h-noms').replaceChildren(); noms = J.ligne ? J.tous.slice(1).filter(k => k.humain).map(k => { const e = document.createElement('span'); e.textContent = k.nomJ; $('h-noms').append(e); return [k, e]; }) : []; }
/** Le nom des autres joueurs suit leur surfeur à l'écran. */
let noms = []; const oeil = V(); function etiqueter() {
  const mis = []; for (const n of noms) n[2] = n[0].corps.g.position.distanceTo(R.camera.position); noms.sort((a, b) => a[2] - b[2]); // le plus proche garde sa place, les autres montent d'un cran s'ils le cachent
  for (const [k, e, d] of noms) { oeil.copy(k.corps.g.position); oeil.y += 2.1; oeil.project(R.camera); const vu = oeil.z < 1 && d < 90 && Math.abs(oeil.x) < 1.05 && Math.abs(oeil.y) < 1.05; e.style.opacity = vu ? 1 - .4 * doux(40, 90, d) : 0; if (!vu) continue; const x = (oeil.x * .5 + .5) * innerWidth, l = e._l ||= e.offsetWidth / 2 + 3; let y = (.5 - oeil.y * .5) * innerHeight; for (const [a, b, m] of mis) if (Math.abs(a - x) < l + m && Math.abs(b - y) < 30) y = b - 30; mis.push([x, y, l]); e.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`; }
}
const placer = (e, k) => { e.style.left = (14 + 32 * k) / 60 * 100 + '%'; e.style.top = (1.5 + 97 * k) + '%'; };
function tableau(dt) {
  const s = J.j.gl; ecrire(H['v-n'], String(Math.round(s.v * 3.6)));
  if (J.nom === 'libre') { points0 = Math.abs(J.score - points0) < 3 ? J.score : points0 + (J.score - points0) * (1 - Math.exp(-dt * 7)); ecrire(H['h-gros'], milliers(Math.round(points0 / 10) * 10)); const k = Math.min(5, 1 + Math.floor(J.serie / 2) * .5); H['h-serie'].classList.toggle('va', k > 1); ecrire(H['s-n'], '×' + String(k).replace('.', ',')); placer(H['t-moi'], J.avance); ecrire(H['t-n'], String(Math.max(1, Math.ceil((1 - J.avance) * 9)))); }
  else { const n = J.j.rang; if (H['r-n']._t !== n) { H['r-n']._t = n; H['r-n'].innerHTML = n + `<sup>${n === 1 ? 'er' : 'e'}</sup>`; } ecrire(H['h-gros'], temps(J.j.arrive || J.t)); const k = borne(J.j.s / monde.fin); placer(H['t-moi'], k); ecrire(H['t-n'], String(Math.max(1, Math.ceil((1 - k) * 9)))); for (const [q, e] of jalons) placer(e, borne(q.s / monde.fin)); ecrire(H['r-sur'], 'sur ' + J.tous.length); etiqueter(); }
  if (filme()) H['h-carre'].firstElementChild.style.transform = `translateX(${(C.penche * 34).toFixed(1)}px) rotate(${(C.penche * 26).toFixed(1)}deg) scaleY(${(1.25 - C.flex * .5).toFixed(2)})`;
}
function bruits() { const e = ou(); if (e === 'jeu' || e === 'fin') { const s = J.j.gl; let f = 0; if (J.nom === 'course') { const q = J.j.s; f = Math.max(doux(monde.fin - 260, monde.fin - 40, q), .28); } son.ambiance(s, J.nom === 'course', f, !enPause); } else son.ambiance(null, false, 0, false); }
let al = '', alT = 0; function alerte(m, d = 5000) { $('h-alerte').textContent = al = fr(m); clearTimeout(alT); alT = setTimeout(() => { if (al) $('h-alerte').textContent = al = ''; }, d); }
const mot = $('mot'), grand = $('grand'), dire = (t, d = 1.5, s = '') => { grand.textContent = fr(t); if (s) { const x = document.createElement('small'); x.textContent = fr(s); grand.append(x); } grand.style.setProperty('--d', d + 's'); relancer(grand); }, lancerMot = (t, s = '') => { mot.textContent = fr(t); if (s) { const x = document.createElement('small'); x.textContent = s; mot.append(x); } relancer(mot); };
let lieuT = 0; function lieu(nom, aide = '', d = 6500) { $('l-nom').textContent = fr(nom); $('l-aide').textContent = fr(aide); $('lieu').classList.toggle('bas', J.nom === 'course'); $('lieu').classList.add('va'); clearTimeout(lieuT); lieuT = setTimeout(() => $('lieu').classList.remove('va'), d); }
const feux = n => { const f = $('feux'); f.classList.toggle('va', n > 0); f.classList.toggle('go', n > 3); [...f.children].forEach((e, i) => e.classList.toggle('on', i < n)); if (n > 3) setTimeout(() => f.classList.remove('va'), 1100); };

const CHUTES = { sapin: 'Sapin', rocher: 'Rocher', dur: 'Trop dur', travers: 'De travers', filet: 'Dans le filet', contact: 'Accrochage' };
function evenement(e) {
  if (demo) { if (e.t === 'chute') poudre.eclat(J.j.gl.p, 60, 4); if (e.t === 'pose' && e.tape > 3) poudre.eclat(J.j.gl.p, 30 * borne(e.tape / 7), 3); return; }
  const moi = !e.qui || e.qui === J.j, g = (e.qui || J.j).gl, damee = J.nom === 'course';
  switch (e.t) {
    case 'envol': if (moi) son.envol(e.voulu ? 1 : .3); break;
    case 'pose': { const k = borne(e.tape / 8); if (e.air > .2) poudre.eclat(g.p, (damee ? 26 : 60) * (k + .15), 2 + 3 * k, damee ? .6 : 1); if (moi && e.air > .2) { son.pose(k, damee); R.secousse = Math.max(R.secousse, k * 1.3); if (damee && e.air > .75) son.public(.4 * doux(.3, 1, J.j.s / monde.fin)); } break; }
    case 'chute': poudre.eclat(g.p, 90, 4.5); if (moi) { son.tombe(e.cause === 'sapin'); R.secousse = 3; son.sourd(true); lancerMot(CHUTES[e.cause] || 'Chute'); hote?.dire('bip'); if (damee) son.oh(); } break;
    case 'debout': if (moi) son.sourd(false); break;
    case 'racle': if (moi) { son.filet(); R.secousse = Math.max(R.secousse, 1.4); } break;
    case 'sapin': for (let i = 0; i < 26; i++) poudre.lance(e.a[0] + (Math.random() - .5) * 2.4, e.a[1] + 2 + Math.random() * 3, e.a[2] + (Math.random() - .5) * 2.4, 0, -1.5, 0, 1.6, .25, .6); break;
    case 'frole': son.frole(e.cote); break;
    case 'points': lancerMot(e.nom, `+${milliers(e.pts)}` + (e.k > 1 ? `  ×${String(e.k).replace('.', ',')}` : '')); son.points(J.serie, e.gros); break;
    case 'bip': son.bip(e.n); feux(e.n); hote?.dire('bip'); break;
    case 'depart': son.musique('course'); son.sourd(false); son.public(.6); break;
    case 'troptot': alerte('Trop tôt : attends le quatrième feu', 1800); break;
    case 'reaction': lancerMot(e.bon > .82 ? 'Départ canon' : e.bon > .5 ? 'Bon départ' : 'Départ lent', `${e.reac.toFixed(2).replace('.', ',')} s`); break;
    case 'rang': if (e.a < e.de) lancerMot(e.a === 1 ? 'En tête' : `${e.a}e place`); break;
    case 'contact': if (e.a === J.j || e.b === J.j) { son.coude(); R.secousse = Math.max(R.secousse, .8); } break;
    case 'filet': if (moi) { son.filet(); R.secousse = Math.max(R.secousse, .9); } break;
    case 'touche': son.balise(); break;
    case 'manquee': son.manque(); lancerMot('Balise manquée', 'tu ralentis'); break;
    case 'inter': { const r = record('inter' + e.i); let t = ''; if (r && J.tous.length === 1) { const d = e.temps - r; t = (d >= 0 ? '+' : '−') + Math.abs(d).toFixed(2).replace('.', ','); } $('h-tour').textContent = `Intermédiaire ${e.i} : ${temps(e.temps)}` + (t ? ` (${t})` : ''); break; }
    case 'arrivee': if (J.ligne && !e.qui.distant) partie?.arrivee(e.qui.place, e.temps); if (moi) finCourse(); else if (e.qui.rang === 1) son.public(.6); break;
    case 'fini': finLibre(); break;
  }
}
const cleRecord = q => `${q}-${choix('niveau')}`, record = q => +(memo.lire(cleRecord(q)) || 0);

// ------------------------------------------------------------------ fins
const stats = l => { const z = $('f-stats'); z.replaceChildren(); for (const [a, b] of l) for (const [t, k] of [[a, ''], [b, 'n']]) { const x = document.createElement('span'); x.textContent = t; x.className = k; z.append(x); } };
function finir(t = 1700) { vue.aller('fin', false); vue.k = 0; J.j.joie = 1; page.classList.remove('souris'); setTimeout(() => { if (ou() === 'jeu' && !demo) { son.musique('accueil'); ecran('fin'); } }, t); $('f-bras').textContent = filme() ? 'Lève les deux bras pour continuer.' : ''; $('f-ordre').hidden = true; $('b-autre').hidden = true; }
function finLibre() {
  const j = J, s = j.j.gl, m = +(memo.lire('score') || 0), rec = j.score > m; if (rec) memo.ecrire('score', j.score); son.fanfare(true); dire('En bas', 1.6); finir(2300); $('f-quand').textContent = `Montagne n° ${graine}, ${j.t >= 60 ? Math.floor(j.t / 60) + ' min ' : ''}${Math.floor(j.t % 60)} s de descente`; $('f-titre').textContent = `${milliers(j.score)} points`; $('f-texte').textContent = rec ? m ? `Ton record était à ${milliers(m)}.` : 'Premier score enregistré.' : m ? `Ton record tient toujours : ${milliers(m)} points.` : 'Aucune figure cette fois : saute, tourne, frôle les sapins.';
  stats([['Vitesse maximale', Math.round(s.vmax * 3.6) + ' km/h'], ['Distance', milliers(Math.round(s.dist)) + ' m'], ['Sauts', j.sauts], ['Saut le plus long', j.plusLong ? Math.round(j.plusLong) + ' m' : 'aucun'], ['Sapins frôlés', j.froles], ['Meilleur multiplicateur', '×' + String(j.meilleurSerie).replace('.', ',')], ['Chutes', j.chutes]]); $('b-suite').textContent = 'Redescendre'; suite = () => partir(); $('b-autre').hidden = false; $('b-autre').textContent = 'Changer de montagne';
}
const TOURNOI = [['Quart de finale', 'quart de finale'], ['Demi-finale', 'demi-finale'], ['Finale', 'finale']], MEDAILLES = ['Médaille d’or', 'Médaille d’argent', 'Médaille de bronze', 'Médaille en chocolat']; let manche = 0, suite = () => { }, tableauRivaux = [];
/** Le tableau d'arrivée ; il se complète tant que des surfeurs descendent encore. */
let classes = -1; function classer() {
  classes = J.tous.filter(k => k.arrive).length; const ordre = [...J.tous].sort((a, b) => (a.arrive || 999) - (b.arrive || 999) || b.s - a.s); $('f-ordre').replaceChildren(...ordre.map((k, i) => { const li = document.createElement('li'); li.className = k === J.j ? 'moi' : ''; for (const [tag, txt, c] of [['b', i + 1, ''], ['span', k.nomJ, ''], ['span', k.arrive ? i ? '+' + (k.arrive - ordre[0].arrive).toFixed(2).replace('.', ',') : temps(k.arrive) : 'en course', 't']]) { const x = document.createElement(tag); x.textContent = txt; x.className = c; li.append(x); } return li; })); $('f-ordre').hidden = false;
  if (J.ligne) { const n = ordre.indexOf(J.j) + 1; $('f-titre').textContent = n === 1 ? 'Premier' : `${n}e`; $('f-texte').textContent = n === 1 ? 'Tu gagnes la course.' : `${ordre[0].nomJ} gagne la course.`; }
}
function finCourse() {
  const j = J.j, n = j.rang, t = j.arrive; son.public(n <= 2 ? 1 : .6); if (J.tous.length === 1 && !J.ligne) return finChrono(t); dire(n === 1 ? 'Premier' : `${n}e`, 1.8, temps(t)); son.fanfare(n <= 2); finir(3600); if (n > 2) J.j.joie = 0;
  const jeu = J; setTimeout(() => { if (!demo && J === jeu) classer(); }, 3500);
  if (J.ligne) { $('f-quand').textContent = `Course en ligne, ${J.niveau}`; stats([['Vitesse maximale', Math.round(j.gl.vmax * 3.6) + ' km/h'], ['Balises manquées', j.manquees]]); $('b-suite').textContent = 'Retour au salon'; suite = salon; return; }
  const passe = n <= 2, fin = manche === 2; $('f-quand').textContent = `${TOURNOI[manche][0]}, ${choix('niveau')}`; stats([['Vitesse maximale', Math.round(j.gl.vmax * 3.6) + ' km/h'], ['Balises manquées', j.manquees]]);
  if (fin) { $('f-titre').textContent = MEDAILLES[n - 1]; $('f-texte').textContent = n === 1 ? 'Tu gagnes les Jeux de Dré-les-Cimes.' : n === 4 ? 'Quatrième de la finale. Elle se mange, au moins.' : 'Tu montes sur le podium de Dré-les-Cimes.'; $('b-suite').textContent = 'Refaire les Jeux'; suite = () => { manche = 0; partir(); }; }
  else if (passe) { $('f-titre').textContent = 'Qualifié'; $('f-texte').textContent = `Les deux premiers passent. Prochaine manche : ${TOURNOI[manche + 1][1]}, contre plus fort.`; $('b-suite').textContent = TOURNOI[manche + 1][0]; suite = () => { manche++; partir(); }; }
  else { $('f-titre').textContent = 'Éliminé'; $('f-texte').textContent = 'Il fallait finir dans les deux premiers.'; $('b-suite').textContent = 'Recourir cette manche'; suite = () => partir(); }
}
function finChrono(t) { const m = record('chrono'), rec = !m || t < m; if (rec) { memo.ecrire(cleRecord('chrono'), t); for (const i of [1, 2]) if (J.inters[i]) memo.ecrire(cleRecord('inter' + i), J.inters[i]); } dire(temps(t), 1.8, rec && m ? 'record battu' : ''); son.fanfare(rec); finir(2800); $('f-quand').textContent = 'Contre la montre'; $('f-titre').textContent = temps(t); $('f-texte').textContent = rec ? m ? `Record battu de ${(m - t).toFixed(2).replace('.', ',')} s.` : 'Premier temps enregistré.' : `À ${(t - m).toFixed(2).replace('.', ',')} s de ton record (${temps(m)}).`; stats([['Premier intermédiaire', J.inters[1] ? temps(J.inters[1]) : 'manqué'], ['Deuxième intermédiaire', J.inters[2] ? temps(J.inters[2]) : 'manqué'], ['Vitesse maximale', Math.round(J.j.gl.vmax * 3.6) + ' km/h'], ['Balises manquées', J.j.manquees]]); $('b-suite').textContent = 'Recourir'; suite = () => partir(); }

// ------------------------------------------------------------------ entrées
const touches = {}; let kp = 0, espace = 0, saute = 0;
function entrees(dt) {
  if (!J || demo || ou() !== 'jeu') return; const c = J.j.cmd; if (J.nom === 'libre' ? J.fini : J.j.arrive) return;
  if (!filme()) { const b = (touches.ArrowRight || touches.KeyD ? 1 : 0) - (touches.ArrowLeft || touches.KeyA || touches.KeyQ ? 1 : 0); kp = vers(kp, b, b && Math.sign(b) === Math.sign(kp || b) ? 5.5 : 10, dt); c.penche = kp; espace = touches.Space ? Math.min(1, espace + dt * 2.6) : 0; c.flex = Math.max(touches.ArrowUp || touches.KeyW || touches.KeyZ || touches.ShiftLeft || touches.ShiftRight ? .95 : .30, touches.Space ? .5 + espace * .45 : 0); c.frein = touches.ArrowDown || touches.KeyS ? 1 : 0; c.saisie = touches.KeyX || touches.KeyC ? 1 : 0; if (saute) { c.saut = saute; saute = 0; } J.j.bras[0] = J.j.bras[1] = .95; return; }
  const vu = performance.now() - dernierPoint < 600 && C.vu; c.penche = vu ? C.penche : c.penche * .95; c.flex = vu ? C.flex : .3; c.frein = vu ? C.frein : 0; c.saisie = vu ? C.saisie : 0; if (saute) { c.saut = saute; saute = 0; } const av = J.j.goofy ? 1 : 0; if (vu) { J.j.bras[0] = C.bras[av]; J.j.bras[1] = C.bras[1 - av]; }
  const m = performance.now() - dernierPoint > 1500 ? (mode === 'telephone' ? 'Le téléphone n’envoie plus rien' : 'La caméra ne répond plus') : !C.vu ? 'Je ne te vois plus' : C.cadre === 'pres' ? 'Tu es trop près de la caméra' : C.cadre === 'tete' ? 'Ta tête sort de l’image' : ''; if (m !== vuAl) { vuAl = m; $('h-alerte').textContent = m; }
}
let vuAl = '';
/** Pendant les essais, le surfeur refait les gestes sur place. */
let bond = 0, vBond = 0; function imiter(dt) { const k = J.j, s = k.gl, vu = performance.now() - dernierPoint < 600 && C.vu; s.incl = vers(s.incl, vu ? C.penche * .62 : 0, 10, dt); s.flex = vers(s.flex, vu ? C.flex : .3, 14, dt); s.frein = vers(s.frein, vu ? C.frein : 0, 8, dt); s.derape = Math.max(.03, s.frein); if (vu) { const a = k.goofy ? 1 : 0; k.bras[0] = C.bras[a]; k.bras[1] = C.bras[1 - a]; } vBond -= 9.81 * dt; bond = Math.max(0, bond + vBond * dt); if (!bond) vBond = 0; s.p.y = s.sol + bond; }
function lirePoints(d) { points = d; dernierPoint = performance.now(); C.lire(d.wl, d.lm, d.asp, d.t); if (ou() === 'calibrage') ech?.suivre(); }
function geste(e, d) {
  const s = ou();
  if (e === 'impulsion') { if (s === 'jeu' && !enPause) saute = Math.max(.15, d.force); else if (s === 'calibrage') { ech?.impulsion(); if (!bond) { vBond = 2.4 + d.force * 1.6; bond = .01; } } }
  else if (e === 'bras') { if (s === 'calibrage' && ech?.passable && !ech.fini && ech.geste !== 'Frein') partir(); else if (s === 'pause') pause(false); else if (s === 'salon') { if (partie?.chef && partie.joueurs.length > 1 && partie.joueurs.every(j => j.etat === 'pret')) lancer(); } else if (s === 'fin' && performance.now() - tFin > 1500) $('b-suite').click(); }
}
let tFin = 0; new MutationObserver(() => { if (ou() === 'fin') tFin = performance.now(); }).observe(page, { attributes: true, attributeFilter: ['data-ecran'] });
addEventListener('keydown', e => {
  if (e.repeat) { if (touches[e.code]) e.preventDefault(); return; } const s = ou(); if (e.target.matches?.('input:not([type=radio])')) { if (e.code === 'Escape') e.target.blur(); return; } if (e.key.toLowerCase() === 'm') { muet(); return; } if (e.code === 'Escape') { if (s === 'jeu') pause(true); else if (s === 'pause') pause(false); else if (['regles', 'telephone', 'calibrage', 'fin'].includes(s) || (s === 'salon' && !partie)) retour(); return; }
  if (s !== 'jeu' || filme()) return; touches[e.code] = true; if (/Arrow|Space|Key[WASDQZXC]/.test(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { if (e.code === 'Space' && touches.Space && ou() === 'jeu') saute = .25 + espace * .75; touches[e.code] = false; }); addEventListener('blur', () => { for (const k in touches) touches[k] = false; });
let souris = 0; addEventListener('pointermove', () => { page.classList.add('souris'); clearTimeout(souris); souris = setTimeout(() => page.classList.remove('souris'), 2200); });
document.addEventListener('visibilitychange', () => { if (document.hidden && ou() === 'jeu' && !J?.ligne) pause(true); if (son.c && !enPause) document.hidden ? son.c.suspend() : son.c.resume(); });
son.musique('accueil'); for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (!enPause) son.demarrer(); }, { capture: true });

// ------------------------------------------------------------------ vignettes caméra
const pip = $('pip'), pipX = pip.getContext('2d'), cal = $('cal-vue'), calX = cal.getContext('2d'); let vT = 0;
function vues(t) { if (t - vT < 32 || !filme()) return; vT = t; const s = ou(), v = mode === 'pc' ? $('video') : null, vieux = performance.now() - dernierPoint > 700, o = { axe: '#ff6a13' }; if (s === 'calibrage') { dessiner(calX, cal.width, cal.height, v, vieux ? null : points, o); $('cal-info').textContent = mode === 'pc' ? (cam?.ips ? `${Math.round(cam.ips)} lectures par seconde${cam.ips < 14 && ech?.n ? '. C’est peu : ferme les autres onglets, ou passe par le téléphone.' : ''}` : 'Démarrage de la lecture du corps') : 'Points reçus du téléphone'; } else if (s === 'jeu') dessiner(pipX, pip.width, pip.height, v, vieux ? null : points, o); }

// ------------------------------------------------------------------ parcours
async function veiller() { try { verrou = await navigator.wakeLock?.request('screen'); } catch { } }
/** Prépare le décor demandé derrière l'écran de chargement si c'est la première fois. */
async function decor() { const nom = piste(); if (monde === mondes[nom] && monde) return; const neuf = !mondes[nom]; occupe = true; if (neuf) { avance(0, nom === 'course' ? 'La dameuse prépare le stade' : 'La neige tombe'); ecran('chargement'); await attendre(40); } J?.jeter(); J = null; try { await aller(nom, k => avance(k)); installerDescente(); if (neuf) { vue.aller('jeu'); vue.maj(.016, J.j.gl, monde.G); await prechauffer(); } } finally { occupe = false; t0 = performance.now(); } }
function installerDescente() {
  demo = false; memo.ecrire('niveau', choix('niveau')); memo.ecrire('pied', choix('pied')); if (partie) { installer(CourseLigne, { n: 0, moi: partie.place, niveau: partie.niveau, attente: 9, partants: [{ place: partie.place, nom: partie.moi?.nom || 'Toi', couloir: 1, goofy: choix('pied') === 'droit' }], mienne: () => true }); return; } memo.ecrire('piste', choix('piste')); const niveau = choix('niveau'), N = NIVEAUX[niveau]; if (choix('piste') === 'poudreuse') { monde.aide = N.aide; installer(Libre); } else { const solo = choix('epreuve') === 'chrono', f = N.force + (manche - 1) * N.monte; if (!manche) tableauRivaux = [...RIVAUX].sort(() => Math.random() - .5); const l = tableauRivaux.slice(manche * 3, manche * 3 + 3), prises = [0]; installer(Course, { niveau, graine: Math.floor(Math.random() * 9999), adversaires: solo ? [] : l.map(([n, t], i) => { while (prises.includes(t)) t = t % 5 + 1; prises.push(t); return [n, t, f + (i - 1) * N.ecart + (Math.random() - .5) * .036]; }) }); }
}
/** Lance la descente choisie. */
async function partir() {
  if (occupe) return; ech = null; page.classList.toggle('filme', filme()); if (partie) { equipe = true; return salon(); } remettre(); if (monde !== mondes[piste()]) await decor(); else installerDescente(); paraitre();
  if (J.nom === 'libre') { son.musique('poudreuse'); lieu(`Montagne n° ${graine}`, filme() ? 'Penche tout ton corps pour tourner. Plie les genoux pour filer.' : 'Flèches gauche et droite pour tourner, flèche haut pour filer, Espace pour sauter.'); J.partir(); }
  else auPortillon(J.tous.length > 1 ? TOURNOI[manche][0] : 'Contre la montre');
}
/** Avant une descente : plus rien de la précédente. */
function remettre() { enPause = false; saute = 0; kp = 0; espace = 0; for (const k in touches) touches[k] = false; reste = 0; }
/** La descente installée passe à l'écran. */
function paraitre() { poudre.vider(); if (monde.passage !== undefined) monde.passage++; R.fx.vitesse.value = 0; vuAl = ''; al = ''; $('h-alerte').textContent = ''; $('h-tour').textContent = ''; mot.classList.remove('va'); grand.classList.remove('va'); feux(0); hote?.dire('jeu'); veiller(); preparerTableau(); vue.aller('jeu'); son.sourd(false); ecran('jeu'); }
function auPortillon(titre) { son.musique('accueil'); son.sourd(true); lieu(titre, (J.tous.length > 1 ? `Contre ${J.tous.slice(1).map(k => k.nomJ).join(', ').replace(/, ([^,]*)$/, ' et $1')}. ` : '') + (filme() ? 'Tasse-toi, et détends-toi quand le quatrième feu passe au vert.' : 'Maintiens Espace, et relâche quand le quatrième feu passe au vert.'), 3300); vue.p0.copy(R.camera.position); }
async function autreMontagne() { if (occupe) return; graine = 1 + Math.floor(Math.random() * 9999); occupe = true; avance(0, 'La neige tombe'); ecran('chargement'); await attendre(40); J?.jeter(); J = null; jeter('poudreuse'); monde = null; try { await aller('poudreuse', k => avance(k)); } finally { occupe = false; t0 = performance.now(); } partir(); }
async function accueil() { if (occupe) return; quitterPartie(); enPause = false; son.c?.resume(); son.musique('accueil'); son.sourd(false); ech = null; cam?.fermer(); hote?.fermer(); hote = null; points = null; mode = 'clavier'; manche = 0; page.classList.remove('filme'); verrou?.release?.().catch(() => { }); verrou = null; if (monde !== mondes.poudreuse) { J?.jeter(); J = null; await aller('poudreuse'); } accueillir(); feux(0); ecran('titre'); }
/** En ligne, personne ne peut arrêter les autres : le menu s'ouvre et la course continue. */
function pause(oui) { const l = !!J?.ligne; if (oui === (l ? ou() === 'pause' : enPause)) return; if (oui) { $('mesures').textContent = mesures(); $('p-titre').textContent = l ? 'La course continue' : 'Pause'; $('b-recommencer').textContent = l ? 'Abandonner la course' : 'Recommencer la descente'; $('p-accueil').textContent = l ? 'Quitter la partie' : 'Retour à l\'accueil'; } if (l) { if (oui) Object.assign(J.j.cmd, { penche: 0, flex: .3, frein: 0, saut: 0, saisie: 0 }); ecran(oui ? 'pause' : J.j.arrive ? 'fin' : 'jeu'); return; } enPause = oui; ecran(oui ? 'pause' : 'jeu'); t0 = performance.now(); if (son.c) oui ? son.c.suspend() : son.c.resume(); }
function erreur(titre, texte, encore) { $('e-titre').textContent = titre; $('e-texte').textContent = texte; $('e-encore').onclick = encore; $('e-accueil').textContent = partie ? 'Retour au salon' : 'Retour à l\'accueil'; ecran('erreur'); }
const CAUSES = { NotAllowedError: ['La caméra est bloquée', 'Le navigateur a refusé l’accès. Clique sur l’icône de caméra ou de cadenas dans la barre d’adresse, autorise la caméra, puis réessaie.'], NotFoundError: ['Aucune caméra trouvée', 'Branche une webcam, ou joue avec le téléphone comme caméra.'], NotReadableError: ['La caméra est déjà prise', 'Une autre application l’utilise (visioconférence, enregistrement). Ferme-la, puis réessaie.'] };
let cameras = [], iCam = -1;
async function jouerPC(id) {
  son.demarrer(); mode = 'pc'; manche = 0; C.reset(); await calibrer(); if (mode !== 'pc') return; $('cal-titre').textContent = 'Ouverture de la caméra'; $('cal-aide').textContent = 'Le navigateur te demande l’autorisation.';
  try { cam = cam || new Camera($('video'), lirePoints); cam.essais = params.get('lecture') ? [params.get('lecture').split('-')] : R.q.direct ? [['CPU', 'lite'], ['GPU', 'lite']] : null; await cam.ouvrir({ id: id || memo.lire('camera') || undefined }); if (mode !== 'pc') return cam.fermer(); cameras = await Camera.liste(); $('cal-camera').hidden = cameras.length < 2; const act = cam.flux.getVideoTracks()[0]?.getSettings?.().deviceId; iCam = cameras.findIndex(c => c.deviceId === act); $('cal-titre').textContent = 'Préparation de la lecture du corps'; $('cal-aide').textContent = 'Quelques secondes la première fois.'; await cam.demarrer(params.get('lecteur') || 'full'); if (mode === 'pc') ech?.afficher(); }
  catch (e) { console.error(e); cam?.fermer(); if (mode !== 'pc') return; const c = CAUSES[e.name] || (e.message === 'camera-absente' ? ['Caméra indisponible ici', 'Ce navigateur ne donne pas accès à la caméra. Il faut une adresse en https et un navigateur récent.'] : ['La lecture du corps n’a pas démarré', String(e.message || e)]); erreur(...c, () => jouerPC(id)); }
}
async function jouerTel() {
  son.demarrer(); mode = 'telephone'; manche = 0; C.reset(); ecran('telephone'); $('tel-etat').textContent = 'Ouverture de la liaison'; hote?.fermer();
  hote = new Hote(async (e, d) => {
    if (e === 'ouvert') { $('tel-code').textContent = d; const u = new URL('telephone.html', location.href); u.search = ''; u.searchParams.set('c', d); if (params.get('relais')) u.searchParams.set('relais', params.get('relais')); window.adresseTel = u.href; const { default: qr } = await import('../vendor/qrcode.mjs'), q = qr(0, 'M'); q.addData(u.href); q.make(); $('tel-qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); $('tel-etat').textContent = 'En attente du téléphone'; }
    else if (e === 'relie') { $('tel-etat').textContent = 'Téléphone relié'; son.valider(); if (ou() === 'telephone') { await calibrer(); ech?.afficher(); } } else if (e === 'points') lirePoints(d);
    else if (e === 'perdu') { if (ou() === 'calibrage') ecran('telephone'); $('tel-etat').textContent = 'Téléphone déconnecté, il va réessayer'; } else if (e === 'erreur' && ou() === 'telephone') $('tel-etat').textContent = d + ' Vérifie la connexion, ou joue avec la caméra du PC.';
  }); hote.ouvrir();
}
async function calibrer() { quitterCourse(); equipe = false; partie?.dire('prepare', choix('pied') === 'droit'); son.musique('accueil'); if (monde !== mondes[piste()]) await decor(); else installerDescente(); if (!filme()) return; J.j.portillon = 0; for (const k of J.tous.slice(1)) k.cacher(true); const s = J.j.gl; if (J.nom === 'course') { const p = monde.point(61, 0); s.placer(p.x, p.z, monde.capA(61)); } bond = vBond = 0; vue.aller('calibrage'); ecran('calibrage'); ech = new Echauffement(C, { pret: () => { if (ou() === 'calibrage') partir(); }, valider: () => { son.valider(); hote?.dire('bip'); }, lu: () => { } }); }

// ------------------------------------------------------------------ à plusieurs, en ligne
let fond = null;
/** L'écran d'entrée : son nom, puis créer ou rejoindre. */
function entrer(code = '') { son.demarrer(); $('sl-entree').hidden = false; $('sl-partie').hidden = true; $('sl-souci').textContent = ''; $('sl-nom').value ||= memo.lire('nom') || ''; if (code) $('sl-saisie').value = code; accorder(); occuper(false); ecran('salon'); ($('sl-nom').value ? $(code ? 'sl-joindre' : 'sl-creer') : $('sl-nom')).focus({ preventScroll: true }); }
const occuper = oui => { $('sl-creer').disabled = $('sl-joindre').disabled = oui; };
/** Les réglages du salon et ceux de l'accueil disent la même chose. */
function accorder() { for (const n of ['pied', 'niveau']) document.querySelector(`input[name=sl-${n}][value=${n === 'niveau' && partie ? partie.niveau : choix(n)}]`).checked = true; }
function ouvrirPartie(agir) {
  const nom = nomPropre($('sl-nom').value, ''); if (!nom) { $('sl-souci').textContent = 'Écris ton nom : les autres le verront au-dessus de ton surfeur.'; $('sl-nom').focus(); return; } memo.ecrire('nom', nom); if (!window.Peer) { $('sl-souci').textContent = 'La page n’a pas chargé de quoi se relier. Recharge-la.'; return; }
  occuper(true); $('sl-souci').textContent = 'Liaison en cours'; equipe = false; depart = null; const p = partie = new Partie((q, d) => { if (partie === p) recu(q, d); }); fond?.(); fond = battre(50, () => { if (document.hidden && J?.ligne && !occupe) { entrees(.05); tour(.05, true); } }); agir(p, { nom, goofy: choix('pied') === 'droit', niveau: choix('niveau') });
}
const creer = () => ouvrirPartie((p, moi) => p.creer(moi)), joindre = () => { const c = codePropre($('sl-saisie').value); if (c.length !== 5) { $('sl-souci').textContent = 'Le code compte cinq caractères.'; $('sl-saisie').focus(); return; } ouvrirPartie((p, moi) => p.rejoindre(c, moi)); };
function recu(q, d) {
  switch (q) {
    case 'ouvert': son.valider(); $('sl-code').textContent = partie.code; $('sl-lien').textContent = 'Copier le lien à envoyer'; salon(); break;
    case 'salon': if (ou() === 'salon') dessinerSalon(); break;
    case 'entre': son.valider(); break;
    case 'parti': if (ou() === 'jeu') alerte(`${d.nom} a quitté la partie`); break;
    case 'abandon': if (J?.ligne && J.n === partie.course?.n) { const k = J.retirer(d.place), vire = l => l.filter(([z, e]) => z !== k || e.remove()); if (k) { jalons = vire(jalons); noms = vire(noms); if (k.humain && ou() === 'jeu') alerte(`${k.nomJ} a quitté la course`); if (ou() === 'fin') classer(); } } break;
    case 'course': courir(d); break;
    case 'depart': depart = { ...d, decalage: partie.decalage }; donnerDepart(); break;
    case 'etat': if (J?.ligne) J.recevoir(d.b, d.permis); break;
    case 'arrivee': if (J?.ligne && J.n === partie.course?.n) J.arriver(d.place, d.temps); break;
    case 'fini': { const { code, chef, dite } = partie; partie = null; fond?.(); fond = null; if (J?.ligne) { J.heure = null; J.quittee = true; } if (dite) { if (son.c?.state === 'suspended') son.c.resume(); erreur('La partie s’arrête', d, () => { cam?.fermer(); hote?.fermer(); hote = null; mode = 'clavier'; entrer(chef ? '' : code); }); } else { occuper(false); $('sl-souci').textContent = d; } break; }
  }
}
/** Le salon : qui est là, qui est prêt. Une course qui n'est pas finie continue derrière. */
async function salon() {
  const p = partie; if (!p || occupe) return; if (monde !== mondes.course) await decor(); else if (!J?.ligne || J.quittee) installerDescente(); if (partie !== p) return; son.sourd(false); son.musique('accueil'); feux(0); p.dire(equipe ? 'pret' : 'prepare', choix('pied') === 'droit'); if (vue.mode !== 'fin') vue.aller('fin'); $('sl-entree').hidden = true; $('sl-partie').hidden = false; accorder(); dessinerSalon(); ecran('salon');
}
const ETATS = { prepare: 'choisit ses commandes', pret: 'attend le départ', course: 'en course', fin: 'à l’arrivée' }, enumerer = l => l.join(', ').replace(/, ([^,]*)$/, ' et $1');
function dessinerSalon() {
  const { joueurs, chef, place } = partie, autres = partie.autres, prets = autres.filter(j => j.etat === 'pret'), absents = autres.filter(j => j.etat !== 'pret').map(j => j.nom), createur = joueurs.find(j => !j.place);
  $('sl-liste').replaceChildren(...Array.from({ length: PLACES }, (_, i) => { const j = joueurs.find(q => q.place === i), li = document.createElement('li'); li.className = j ? j.place === place ? 'moi' : '' : 'vide'; for (const [tag, txt, c] of [['b', i + 1, ''], ['span', j ? j.nom : 'Place libre', ''], ['span', j ? (j.victoires ? `${j.victoires} victoire${j.victoires > 1 ? 's' : ''}, ` : '') + (ETATS[j.etat] || '') : '', 'e']]) { const x = document.createElement(tag); x.textContent = txt; x.className = c; if (tag === 'b' && j) x.style.borderColor = TENUES[i].c1; li.append(x); } return li; }));
  $('sl-niveaux').hidden = !chef; $('sl-commandes').hidden = $('sl-clavier').hidden = equipe; $('sl-changer').hidden = !equipe; const b = $('sl-lancer'); b.hidden = !chef || !equipe; b.disabled = !prets.length;
  $('sl-etat').textContent = fr(!equipe ? 'Choisis comment tu joues.' : !chef ? `${partie.enCours ? 'Une course est en cours. La suivante' : 'La course'} partira quand ${createur?.nom || 'le créateur'} la lancera. Difficulté : ${partie.niveau}.` : !autres.length ? 'Personne d’autre pour l’instant. Envoie le code ou le lien.' : !prets.length ? `On attend ${enumerer(absents)}.` : absents.length ? `Si tu lances maintenant, ce sera sans ${enumerer(absents)}.` : filme() ? 'Tout le monde est là. Lève les deux bras pour lancer la course.' : 'Tout le monde est là.');
}
/** Le créateur compose la course : les joueurs prêts, puis les adversaires du jeu dans les places vides. */
function lancer() {
  if (occupe || !partie?.chef) return; const melange = l => [...l].sort(() => Math.random() - .5), N = NIVEAUX[partie.niveau]; partie.lancer(prets => { const couloirs = melange([0, 1, 2, 3]), rivaux = melange(RIVAUX.map(r => r[0]).filter(n => !prets.some(j => j.nom.toLowerCase() === n.toLowerCase()))), nb = PLACES - prets.length; let i = 0; return { graine: Math.floor(Math.random() * 9999), attente: 3.8 + Math.random() * 1.5, partants: couloirs.map((couloir, place) => { const j = prets.find(q => q.place === place); return j ? { place, nom: j.nom, goofy: j.goofy, couloir } : { place, nom: rivaux[i], goofy: place % 2 === 0, couloir, force: N.force + (i++ - (nb - 1) / 2) * N.ecart + (Math.random() - .5) * .036 }; }) }; });
}
/** La course annoncée s'installe ; elle ne part qu'une fois tout le monde en place. */
function courir(a) {
  if (occupe || monde !== mondes.course || !equipe) return partie.abandon([partie.place]); const { place, chef } = partie, jeu = new Set(a.partants.filter(k => k.force).map(k => k.place)); remettre(); demo = false; installer(CourseLigne, { n: a.n, moi: place, niveau: a.niveau, graine: a.graine, attente: a.attente, partants: a.partants, mienne: q => q === place || (chef && jeu.has(q)) }); paraitre(); auPortillon('Course en ligne'); partie.pret(a.n); donnerDepart();
}
function donnerDepart() { if (!depart || !J?.ligne || J.n !== depart.n || J.heure) return; const { h, decalage } = depart; J.heure = () => performance.now() / 1000 + decalage - h; }
/** Je laisse la course en cours, avec les adversaires que je faisais courir. */
function quitterCourse() { if (!J?.ligne || J.quittee) return; J.quittee = true; const l = J.miens.filter(k => !k.arrive).map(k => k.place); if (J.n && l.length && partie?.course?.n === J.n) partie.abandon(l); J.heure = null; }
function quitterPartie() { quitterCourse(); partie?.fermer(); partie = null; equipe = false; depart = null; fond?.(); fond = null; }
/** Du choix des commandes au salon. */
function retourSalon() { ech = null; cam?.fermer(); hote?.fermer(); hote = null; points = null; mode = 'clavier'; equipe = false; page.classList.remove('filme'); salon(); }
const retour = () => !partie ? accueil() : ou() === 'fin' ? salon() : retourSalon();
addEventListener('pagehide', () => partie?.fermer());
$('sl-creer').onclick = creer; $('sl-joindre').onclick = joindre; $('sl-nom').onkeydown = $('sl-saisie').onkeydown = e => { if (e.key === 'Enter') $('sl-saisie').value ? joindre() : e.target.id === 'sl-nom' && creer(); }; $('sl-pc').onclick = () => jouerPC(); $('sl-tel').onclick = jouerTel; $('sl-clavier').onclick = () => { son.demarrer(); mode = 'clavier'; partir(); }; $('sl-lancer').onclick = lancer; $('sl-changer').onclick = retourSalon;
$('sl-lien').onclick = async () => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('partie', partie.code); if (params.get('relais')) u.searchParams.set('relais', params.get('relais')); try { await navigator.clipboard.writeText(u.href); $('sl-lien').textContent = 'Lien copié'; } catch { $('sl-lien').textContent = u.href; } };
for (const n of ['pied', 'niveau']) document.querySelectorAll(`input[name=sl-${n}]`).forEach(i => i.onchange = () => { document.querySelector(`input[name=${n}][value=${i.value}]`).checked = true; memo.ecrire(n, i.value); if (n === 'niveau') partie?.changerNiveau(i.value); });

if (!('clavier' in page.dataset)) { $('b-pc').onclick = () => jouerPC(); $('b-tel').onclick = jouerTel; $('b-ligne').onclick = () => entrer(); } $('b-clavier').onclick = () => { son.demarrer(); mode = 'clavier'; manche = 0; partir(); }; $('b-regles').onclick = () => ecran('regles'); $('b-suite').onclick = () => { son.valider(); suite(); }; $('b-autre').onclick = autreMontagne; $('cal-passer').onclick = () => partir(); $('b-reprendre').onclick = () => pause(false); $('b-pause').onclick = () => pause(true); $('b-recommencer').onclick = () => { if (J?.ligne) { quitterCourse(); salon(); return; } enPause = false; son.c?.resume(); partir(); };
$('cal-camera').onclick = () => { iCam = (iCam + 1) % cameras.length; memo.ecrire('camera', cameras[iCam].deviceId); jouerPC(cameras[iCam].deviceId); };
const texteSon = () => { $('b-son').textContent = son.muet ? 'Remettre le son' : 'Couper le son'; $('b-musique').textContent = son.sansMusique ? 'Remettre la musique' : 'Couper la musique'; $('b-muet').classList.toggle('non', son.muet); $('b-muet').title = son.muet ? 'Remettre le son (M)' : 'Couper le son (M)'; $('b-muet').setAttribute('aria-pressed', son.muet); };
const muet = () => { son.couper(!son.muet); texteSon(); }; $('b-son').onclick = $('b-muet').onclick = muet; $('b-musique').onclick = () => { son.couperMusique(!son.sansMusique); memo.ecrire('musique', son.sansMusique ? 'non' : 'oui'); texteSon(); }; if (memo.lire('musique') === 'non') son.couperMusique(true); texteSon();
$('b-plein').onclick = () => { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.().catch(() => { }); };
document.querySelectorAll('[data-retour]').forEach(b => b.onclick = retour); document.querySelectorAll('[data-accueil]').forEach(b => b.onclick = () => partie && ou() === 'erreur' ? retourSalon() : accueil()); for (const n of ['niveau', 'pied', 'piste']) { const v = params.get(n) || memo.lire(n), r = v && document.querySelector(`input[name=${n}][value="${v}"]`); if (r) r.checked = true; } const epreuve = () => { $('c-epreuve').hidden = choix('piste') !== 'course'; }; document.querySelectorAll('input[name=piste]').forEach(i => i.addEventListener('change', epreuve)); epreuve();
let rT = 0; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(() => R?.taille(innerWidth, innerHeight), 120); });
window.jeu = { NIVEAUX, get J() { return J; }, get R() { return R; }, get monde() { return monde; }, get vue() { return vue; }, get C() { return C; }, get cam() { return cam; }, get ech() { return ech; }, get son() { return son; }, get poudre() { return poudre; }, get sapins() { return sapins; }, get reglage() { return reglage; }, get mode() { return mode; }, get demo() { return demo; }, get partie() { return partie; }, tour, image, entrees, tableau, lirePoints, evenement, partir, accueil, touches, piloterLibre, calibrer, set mode(v) { mode = v; }, set occupe(v) { occupe = v; }, set manche(v) { manche = v; } };
charger();
