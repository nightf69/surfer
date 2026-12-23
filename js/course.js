// Les deux jeux : la descente libre qui se note, et le border cross qui se gagne. Rien ici ne touche à l'écran.
import * as THREE from 'three';
import { V, borne, mel, doux, vers, ecart, hasard } from './outils.js';
import { Glisse } from './glisse.js';
import { Surfeur } from './surfeur.js';
import { Trace } from './poudre.js';

const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), m4 = new THREE.Matrix4(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1), av = V(), dr = V(), ha = V(), ar = V();
/** Un surfeur complet : sa glisse, son corps, sa trace. */
export class Skieur {
  constructor(jeu, o) { this.jeu = jeu; this.gl = new Glisse(jeu.monde); this.corps = new Surfeur(jeu.R, o); this.o = o; this.trace = new Trace(jeu.R, { n: o.joueur ? 900 : 320, creux: jeu.monde.libre ? 1 : 0 }); this.bras = [.95, .95]; this.cmd = { penche: 0, flex: .35, frein: 0, saut: 0, saisie: 0 }; this.goofy = !!o.goofy; this.joie = 0; this.elan = 0; this.portillon = 0; this.libreNeige = jeu.monde.libre ? 1 : .22; }
  /** Pose le corps d'après la glisse. k : fraction de pas restante, pour un mouvement continu. */
  montrer(dt, reste = 0) {
    const s = this.gl, c = this.corps, p = c.pose, enfonce = this.jeu.monde.libre && !s.air ? (.02 + .065 * doux(1, 6, s.v)) * (1 - doux(4, 17, s.v) * .55) : 0; av.set(Math.sin(s.cap), 0, -Math.cos(s.cap)); ha.copy(s.nl); av.addScaledVector(ha, -av.dot(ha)).normalize(); dr.crossVectors(av, ha); ar.copy(av).negate(); m4.makeBasis(dr, ha, ar); const q = c.g.quaternion.setFromRotationMatrix(m4);
    const vx = Math.sin(s.cap) * s.v + Math.cos(s.cap) * s.vl, vz = -Math.cos(s.cap) * s.v + Math.sin(s.cap) * s.vl; c.g.position.set(s.p.x + vx * reste, s.p.y + (s.air ? s.vy : s.vyS) * reste - enfonce + .012, s.p.z + vz * reste);
    const inc = s.incl * (s.air ? .35 : .86); q.multiply(qa.setFromAxisAngle(Z, -inc)); if (s.air) q.multiply(qb.setFromAxisAngle(Y, -s.vrille)); if (s.derape > .02 && !s.air) q.multiply(qb.setFromAxisAngle(Y, -(s.frein * 1.15 * (this.goofy ? -1 : 1) + borne(s.vl * .05, -.3, .3)))); // en travers au freinage
    if (s.chute > 0) { const t = s.tChute, r = s.roule; q.multiply(qa.setFromAxisAngle(X, Math.sin(Math.min(1, t * 2.2) * 1.57) * -1.35 * s.chute)).multiply(qb.setFromAxisAngle(Y, r * .55 * s.chute)); c.g.position.addScaledVector(s.n, .22 * s.chute + Math.abs(Math.sin(r * 1.1)) * .22 * borne(s.v / 8)); }
    p.flex = vers(p.flex, borne(s.flex * .92 + s.assise * 1.8 + (s.air ? .08 : 0), 0, 1), 26, dt); p.incl = inc; p.carre = s.air ? 0 : s.incl * .22; p.tangage = s.air ? borne(-s.vy * .02, -.25, .2) : 0; p.avant = vers(p.avant, s.air ? 0 : borne((s.v - 9) / 40, 0, .3), 4, dt); p.saisie = s.saisie; p.chute = s.chute; p.joie = vers(p.joie, this.joie, 6, dt); p.elan = vers(p.elan, this.elan, 9, dt); p.portillon = vers(p.portillon || 0, this.portillon, 9, dt);
    const eq = Math.abs(s.incl) * .55 + (s.air ? .75 : 0) + s.derape * .3; p.bras[0] = vers(p.bras[0], borne(this.bras[0] + eq * .6, .15, 2.9), 12, dt); p.bras[1] = vers(p.bras[1], borne(this.bras[1] + eq * .8, .15, 2.9), 12, dt); p.torsion = vers(p.torsion, .55 + s.incl * (this.goofy ? .35 : -.35) * -1 + borne(s.wVrille * .06, -.4, .4), 8, dt); if (c.goofy !== this.goofy) { c.goofy = this.goofy; const b = p.bras[0]; p.bras[0] = p.bras[1]; p.bras[1] = b; }
    c.u.uGivre.value = vers(c.u.uGivre.value, borne(this.givre || 0), 2, dt); c.u.uCuit.value = this.jeu.monde.G.masque(s.p.x, s.p.z, 1); c.poser(dt); this.trace.suivre(s, this.jeu.monde.libre ? .27 : .15); this.jeu.poudre.gerbe(s, dt, this.libreNeige, mel(.45, 1, c.u.uCuit.value));
  }
  cacher(non) { this.corps.g.visible = !non; this.trace.m.visible = !non; }
  jeter() { const { R } = this.jeu; R.scene.remove(this.corps.g, this.trace.m); this.trace.geo.dispose(); this.trace.m.material.dispose(); this.corps.m.dispose(); this.corps.maille.customDepthMaterial.dispose(); }
}

/** Mots des figures. */
const TOURS = { 1: '180', 2: '360', 3: '540', 4: '720', 5: '900', 6: '1080' };
export class Libre {
  constructor({ R, monde, poudre, goofy, tenue = 0 }) { Object.assign(this, { R, monde, poudre }); this.nom = 'libre'; this.j = new Skieur(this, { tenue, sac: true, goofy, joueur: true }); this.tous = [this.j]; this.ev = []; this.recommencer(); }
  recommencer() { const M = this.monde; M.passage++; this.j.gl.placer(M.axe2(7), -7, M.cap(12), 0); this.j.trace.vider(); this.j.givre = 0; Object.assign(this, { t: 0, score: 0, serie: 0, tSerie: 0, phase: 'attente', fini: false, chutes: 0, sauts: 0, plusLong: 0, plusHaut: 0, froles: 0, figure: '', virage: 0, dVirage: 0, meilleurSerie: 1 }); }
  partir() { this.phase = 'descente'; this.j.gl.v = 3.5; }
  get avance() { return borne((-this.j.gl.p.z - 7) / (this.monde.long - 150)); }
  gagne(nom, pts, gros) { this.serie = Math.min(this.serie + 1, 12); this.tSerie = 4.5; const k = Math.min(5, 1 + Math.floor(this.serie / 2) * .5), p = Math.round(pts * k / 10) * 10; this.score += p; this.meilleurSerie = Math.max(this.meilleurSerie, k); this.ev.push({ t: 'points', nom, pts: p, k, gros }); }
  pas(dt) {
    const s = this.j.gl, c = this.j.cmd; if (this.phase === 'attente') return; this.t += this.fini ? 0 : dt; if (this.fini) { c.frein = 1; c.penche = 0; c.saut = 0; c.flex = .3; } s.pas(dt, c); c.saut = 0; if (this.tSerie > 0 && !s.air && (this.tSerie -= dt) <= 0) this.serie = 0;
    for (const e of s.ev) { this.ev.push(e); if (this.fini) continue;
      if (e.t === 'pose') { if (e.demi % 2) this.j.goofy = !this.j.goofy; const tr = Math.abs(e.demi); if (e.air > .34 || tr) { this.sauts++; this.plusLong = Math.max(this.plusLong, e.long); this.plusHaut = Math.max(this.plusHaut, e.haut); const sai = e.saisie > .18, nom = [tr ? TOURS[Math.min(6, tr)] : '', sai ? 'indy' : '', !tr && !sai ? e.air > 1.1 ? 'Gros saut' : 'Saut' : ''].filter(Boolean).join(' '); this.gagne(nom[0].toUpperCase() + nom.slice(1), e.air * 110 + e.haut * 45 + tr * 160 + (sai ? 90 + Math.min(1.5, e.saisie) * 160 : 0), e.air > 1 || tr > 1); } }
      else if (e.t === 'chute') { this.chutes++; this.serie = 0; this.j.givre = 1; } else if (e.t === 'debout') this.j.givre = .55; else if (e.t === 'frole') { this.froles++; this.gagne('Sapin frôlé', mel(90, 40, borne(e.D / 2.3)), false); } }
    if (this.j.givre > 0) this.j.givre = Math.max(0, this.j.givre - dt * .03); // les grandes courbes rapportent aussi
    if (!s.air && !s.chute && Math.abs(s.incl) > .30 && s.v > 8) { const sg = Math.sign(s.incl); if (sg !== this.virage) { this.virage = sg; this.dVirage = 0; } const a = this.dVirage; this.dVirage += Math.abs(s.incl) * s.v * dt; if (a < 14 && this.dVirage >= 14) this.gagne('Grande courbe', 60, false); } else if (Math.abs(s.incl) < .12) this.virage = 0;
    if (!this.fini && -s.p.z > this.monde.long - 150) { this.fini = true; this.ev.push({ t: 'fini' }); }
  }
  jeter() { this.j.jeter(); }
}

export const RIVAUX = [['Mado', 1], ['Gaspard', 2], ['Lison', 3], ['Yvon', 4], ['Ingrid', 5], ['Tao', 2], ['Kenji', 3], ['Colette', 5], ['Bastien', 1], ['Freya', 4], ['Marius', 2], ['Zoé', 5]];
/** force : allure des adversaires (1 = trajectoire et position parfaites) ; ecart : différence d'un adversaire à l'autre ; monte : ce qu'ils gagnent à chaque manche ; suit : à quel point ils attendent ou rattrapent le joueur ; aide : la main qui ramène vers la piste. */
export const NIVEAUX = { facile: { force: .895, ecart: .05, monte: .014, aide: 1.7, suit: .50 }, normal: { force: .945, ecart: .055, monte: .014, aide: 1.0, suit: .36 }, difficile: { force: .985, ecart: .05, monte: .014, aide: .55, suit: .20 } };
export class Course {
  /** adversaires : [[nom, tenue, force]] ; vide pour le contre-la-montre. surfeurs : la liste déjà faite, pour une course en ligne ; le joueur d'ici vient en premier. */
  constructor({ R, monde, poudre, goofy, niveau = 'normal', adversaires = [], tenue = 0, graine = 1, surfeurs = null }) {
    Object.assign(this, { R, monde, poudre, niveau }); this.nom = 'course'; this.N = NIVEAUX[niveau]; monde.aide = this.N.aide; this.r = hasard(graine); this.ev = []; if (surfeurs) { this.tous = surfeurs.map(o => Object.assign(new Skieur(this, o), { nomJ: o.nom, couloir: o.couloir, force: o.force, ligne: (this.r() - .5) * 2.2 })); this.j = this.tous[0]; this.recommencer(); return; } const places = adversaires.length ? [1, 0, 2, 3] : [1]; this.j = new Skieur(this, { tenue, numero: 1, goofy, joueur: true }); this.j.nomJ = 'Toi'; this.j.couloir = 1;
    this.tous = [this.j, ...adversaires.map(([nom, t, f], i) => { const k = new Skieur(this, { tenue: t, numero: i + 2, goofy: i % 2 === 0 }); k.nomJ = nom; k.force = f; k.couloir = places[i + 1]; k.ligne = (this.r() - .5) * 2.2; return k; })]; this.recommencer();
  }
  recommencer() { const M = this.monde; for (const k of this.tous) { const p = M.point(5.0, M.lignes ? M.lignes[k.couloir] : k.couloir * 2 - 3); k.gl._i = -1; k.gl.placer(p.x, p.z, M.capA(5), 0); k.gl._i = undefined; Object.assign(k, { temps: 0, arrive: 0, rang: 1, parti: 0, bal: 0, manquees: 0, joie: 0, elan: 0, portillon: 1, s: 5, inter: 0 }); k.trace.vider(); k.cmd.frein = 0; k.gl.s = 5; k.gl.u = 0; k.reac = .14 + this.r() * .26 + (this.niveau === 'facile' ? .18 : 0); k.err = 0; k.tErr = 2 + this.r() * 5; } Object.assign(this, { t: 0, tP: 0, phase: 'portillon', fini: false, bip: 0, attente: 2.6 + this.r() * 1.5, inters: [] }); M.ouvrirVolet?.(0); }
  /** Le volet ne descend qu'après les bips. En se redressant au bon moment, on part plus vite. */
  portillon(dt) {
    this.tP += dt; const A = this.attente, b = this.tP > A ? 4 : this.tP > .7 ? Math.min(3, 1 + Math.floor((this.tP - .7) / ((A - .7) / 2.4))) : 0; if (b > this.bip) { this.bip = b; this.ev.push({ t: 'bip', n: b }); } if (b === 4) { this.phase = 'course'; this.ev.push({ t: 'depart' }); }
    for (const k of this.tous) { if (k.distant) continue; k.elan = k.o.joueur ? doux(.4, .8, k.cmd.flex) : 1; if (k.o.joueur && k.cmd.saut) { k.cmd.saut = 0; if (!this.tropTot) { this.tropTot = true; this.ev.push({ t: 'troptot' }); } } k.gl.flex = vers(k.gl.flex, k.o.joueur ? k.cmd.flex : .75, 10, dt); }
  }
  lance(k, reac) { k.parti = this.t || 1e-6; k.elan = 0; k.portillon = 0; const bon = 1 - doux(.12, .85, reac); k.gl.v = mel(2.6, 5.6, bon) * (k.force ? Math.min(1, k.force) : 1); k.gl.vyS = k.gl.pente(k.gl.cap) * k.gl.v; if (k === this.j) this.ev.push({ t: 'reaction', reac, bon }); }
  piloter(k, dt) {
    const s = k.gl, M = this.monde, c = k.cmd, S = k.s, v = Math.max(s.v, 6), D = 5 + v * .62; k.tErr -= dt; if (k.tErr < 0) { k.err = (this.r() - .5) * mel(3.2, 1.2, borne((k.force - .85) / .2)); k.tErr = 2.5 + this.r() * 5; }
    const cb = M.courbe(S + D * .9) / M.kMax, cote = Math.sign(cb) * Math.min(1, Math.abs(cb) * 1.3); let u = cote * 2.1 + k.ligne * (1 - Math.abs(cote) * .5) + k.err; // à la corde, sans la toucher
    for (const o of this.tous) if (o !== k) { const ds = o.s - S; if (ds > -1.2 && ds < 7 && Math.abs((o.gl.u || 0) - (s.u || 0)) < 1.5) u += ((s.u || 0) >= (o.gl.u || 0) ? 1 : -1) * 1.9 * (1 - Math.max(0, ds) / 8); } u = borne(u, cb > .3 ? -4.8 : -4.4, cb < -.3 ? 4.8 : 4.4);
    const p = M.point(S + D, u, k._p ||= V()), cap = Math.atan2(p.x - s.p.x, -(p.z - s.p.z)); c.penche = borne(ecart(s.cap, cap) * 2.6, -1, 1); const m0 = M.relief(S + v * .22), m1 = M.relief(S + v * .22 + 1.2), monte = m1 - m0; k.fl = vers(k.fl ?? .7, Math.abs(cb) > .35 ? .55 : monte > .05 ? .85 : monte < -.05 ? .35 : .85, 6, dt); c.flex = k.fl; c.frein = 0; c.saut = 0; if (Math.abs(c.penche) > .75 && v > 17) c.frein = .25;
    const dj = this.devant(S), N = this.N; s.pousse = (k.force - 1) * 6.5 + borne(dj * .030, -.75, .9) * N.suit * 1.4;
  }
  /** De combien le joueur précède le point S : les adversaires l'attendent ou le rattrapent un peu. */
  devant(S) { const j = this.j; return j.arrive ? 0 : j.s - S; }
  pas(dt) {
    const M = this.monde, T = this.tous; if (this.phase === 'portillon') { this.portillon(dt); return; } this.t += dt; M.ouvrirVolet?.(borne(this.t * 6)); for (const k of T) { if (k.distant) { this.suivre(k, dt); continue; } const j = k.o.joueur; if (!k.parti) { if (!j) { if (this.t > k.reac) this.lance(k, k.reac); } else { k.elan = doux(.4, .8, k.cmd.flex); const f = k.gl.flex; k.gl.flex = vers(f, k.cmd.flex, 14, dt); const ret = this.tropTot ? .35 : 0; if (this.t > ret && (k.cmd.saut || (k.cmd.flex < .42 && f > .5))) this.lance(k, this.t); else if (this.t > .95) this.lance(k, .95); } k.cmd.saut = 0; continue; }
      if (!j && !k.arrive) this.piloter(k, dt); if (k.arrive) { const S = k.s; k.cmd.frein = S > M.fin + 26 ? 1 : .25; k.cmd.flex = .3; k.cmd.saut = 0; k.cmd.penche = borne(ecart(k.gl.cap, M.capA(S) - (k.gl.u - (k.couloir - 1.5) * 4) * .05) * 2, -1, 1); if (k.gl.v < 1.5) k.gl.v = Math.max(0, k.gl.v - dt * 3); k.gl.pousse = 0; }
      const s = k.gl, S0 = k.s; s.pas(dt, k.cmd); k.cmd.saut = 0; const q = M.situer(s.p.x, s.p.z, s); s.s = q.s; s.u = q.u; k.s = q.s; s.i = q.i;
      for (const e of s.ev) { e.qui = k; this.ev.push(e); if (e.t === 'chute') k.givre = .8; if (e.t === 'pose' && e.demi % 2) k.goofy = !k.goofy; } k.givre = Math.max(0, (k.givre || 0) - dt * .05);
      const B = M.balises; while (k.bal < B.length && B[k.bal].s < k.s) { const b = B[k.bal++]; if (k.arrive || Math.abs(b.s - S0) > 6) continue; const du = (s.u - b.u) * b.cote; if (Math.abs(du - .5) < .75 && s.p.y - b.p.y < 1.4) { b.touche = 1; if (j) this.ev.push({ t: 'touche', b }); } else if (du > 1.2 && j) { k.manquees++; s.malus = 1.6; this.ev.push({ t: 'manquee', b }); } }
      if (!k.arrive && k.s >= M.fin) { const f = (M.fin - S0) / Math.max(1e-3, k.s - S0); k.arrive = this.t - dt + dt * borne(f); if (T.length === 1 || !T.some(o => o !== k && o.arrive && o.arrive < k.arrive)) k.joie = 1; this.ev.push({ t: 'arrivee', qui: k, temps: k.arrive }); if (k.o.joueur) { this.fini = true; } }
      if (j && !k.arrive) for (const [i, d] of [[1, .33], [2, .66]]) if (k.inter < i && k.s > M.fin * d) { k.inter = i; this.inters[i] = this.t; this.ev.push({ t: 'inter', i, temps: this.t }); }
    }
    this.contacts(dt); const o = [...T].sort((a, b) => (a.arrive && b.arrive) ? a.arrive - b.arrive : a.arrive ? -1 : b.arrive ? 1 : b.s - a.s); o.forEach((k, i) => { if (k.o.joueur && k.rang !== i + 1 && !k.arrive && this.t > 2) this.ev.push({ t: 'rang', de: k.rang, a: i + 1 }); k.rang = i + 1; }); this.ordre = o;
  }
  /** Coudes, épaules, et l'aspiration derrière un autre. */
  contacts(dt) {
    const T = this.tous; for (const a of T) a.gl.aspire = vers(a.gl.aspire, 0, 3, dt); for (let i = 0; i < T.length; i++) for (let k = 0; k < T.length; k++) { if (i === k) continue; const a = T[i], b = T[k], ga = a.gl, gb = b.gl, ds = b.s - a.s, du = gb.u - ga.u; if (ds > 1.8 && ds < 13 && Math.abs(du) < 1.3 && ga.v > 8 && !gb.chute) ga.aspire = Math.max(ga.aspire, vers(ga.aspire, (1 - Math.abs(du) / 1.3) * (1 - (ds - 1.8) / 11.5), 8, dt));
      if (k > i && !(a.distant && b.distant) && !ga.chute && !gb.chute && !ga.intouchable && !gb.intouchable && a.parti && b.parti && Math.abs(ds) < 1.35 && Math.abs(du) < .92 && Math.abs(ga.p.y - gb.p.y) < 1.2) { const n = du >= 0 ? 1 : -1, e = (.92 - Math.abs(du)) * .5, ca = this.monde.capA(a.s), cx = Math.cos(ca), cz = Math.sin(ca), choc = Math.max(0, (Math.sin(ecart(ca, ga.cap)) * ga.v - Math.sin(ecart(ca, gb.cap)) * gb.v) * n), pa = a.distant ? 0 : b.distant ? 1 : .5, pb = 1 - pa, dv = n * (.4 + choc * .4); ga.p.x -= cx * n * e * pa; ga.p.z -= cz * n * e * pa; gb.p.x += cx * n * e * pb; gb.p.z += cz * n * e * pb; if (pa) ga.vl -= dv; if (pb) gb.vl += dv; // venu du réseau, un surfeur n'est poussé que chez lui
         if (!(a.tC > this.t - .5)) { a.tC = b.tC = this.t; this.ev.push({ t: 'contact', a, b, fort: choc }); if (choc > 6) (ds > 0 ? ga : gb).tombe('contact'); } } }
  }
  jeter() { this.tous.forEach(k => k.jeter()); }
}

/** Pilote automatique de la poudreuse : choisit, parmi neuf caps, celui qui passe entre les arbres. Il tient l'accueil et les essais. */
export function piloterLibre(k, t, vagues = .42) {
  const s = k.gl, M = k.jeu.monde, c = k.cmd, A = M.axe(s.p.x, s.p.z, s.v, s), D = 9 + s.v * 1.5, but = A.cap + Math.sin(t * .72) * vagues; let best = 1e9, cap = but; const pres = [...M.proches(s.p.x + Math.sin(s.cap) * D * .55, s.p.z - Math.cos(s.cap) * D * .55, D * .62)];
  for (let i = -4; i <= 4; i++) { const a = but + i * .17, fx = Math.sin(a), fz = -Math.cos(a); let co = Math.abs(i) * .5 + Math.abs(ecart(s.cap, a)) * .8; for (const q of pres) { const dx = q[0] - s.p.x, dz = q[2] - s.p.z, av = dx * fx + dz * fz, la = Math.abs(dx * fz - dz * fx); if (av > 0 && av < D * 1.15 && la < 2.6) co += (2.6 - la) * 9 * (1.3 - av / D); } if (co < best) { best = co; cap = a; } }
  c.penche = borne(ecart(s.cap, cap) * 2.3, -1, 1); c.flex = .42 + .25 * Math.sin(t * .72 * 2); c.frein = 0; c.saut = 0; c.saisie = s.air && s.tAir > .25 ? 1 : 0; if (s.air) c.penche = 0;
}
