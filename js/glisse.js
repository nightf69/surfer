// La glisse : un point qui tombe dans la pente, une carre qui le fait tourner, et ce qui se passe quand le sol se dérobe.
import { V, borne, mel, doux, vers, ecart } from './outils.js';

const G = 9.81;
/** Neige : mu, frottement ; air, traînée debout et ramassé (par mètre) ; tenue, vitesse à laquelle la planche cesse de déraper ; penche, inclinaison à fond (rad). */
export const NEIGES = {
  poudreuse: { mu: .064, air: [.0062, .0034], tenue: 4.2, penche: .80, virage: 1.30, rappel: .55 },
  damee: { mu: .034, air: [.0040, .0021], tenue: 8.5, penche: .98, virage: 1.32, rappel: .30 } };

export class Glisse {
  /** monde : { G (grille), neige, axe(x, z, v) -> cap conseillé et écart au milieu, obstacles(self) } */
  constructor(monde) { this.monde = monde; this.p = V(); this.n = V(0, 1, 0); this.nl = V(0, 1, 0); this.ev = []; this.placer(0, 0, 0); }
  placer(x, z, cap, v = 0) {
    const s = this; s.p.set(x, s.monde.G.hauteur(x, z), z); s.monde.G.normale(x, z, s.n); s.nl.copy(s.n); Object.assign(s, { cap, v, vl: 0, vy: 0, air: false, tAir: 0, hSaut: 0, vrille: 0, wVrille: 0, incl: 0, flex: .3, choc: 0, chute: 0, tChute: 0, tenu: false, appui: 1, frein: 0, der: 0, aspire: 0, pousse: 0, dist: 0, vmax: 0, sol: s.p.y, assise: 0, vAssise: 0, charge: 0, derape: 0, saisie: 0, tSaisie: 0, intouchable: 0, malus: 0, elan: 0 }); s.vy = s.pente(cap) * v; return s;
  }
  /** Montée par mètre dans la direction du cap. */
  pente(cap, x = this.p.x, z = this.p.z) { const e = .5, dx = Math.sin(cap) * e, dz = -Math.cos(cap) * e, g = this.monde.G; return (g.hauteur(x + dx, z + dz) - g.hauteur(x - dx, z - dz)) / (2 * e); }
  /** c : { penche -1..1 (droite +), flex 0..1, frein 0..1, saut (impulsion 0..1 ce pas), saisie } */
  pas(dt, c) {
    const s = this, M = s.monde, N = M.neige, g = M.G, p = s.p; s.ev.length = 0; s.intouchable = Math.max(0, s.intouchable - dt); s.malus = Math.max(0, s.malus - dt);
    if (s.chute > 0) return s.tomber(dt);
    const but = borne(c.penche, -1, 1), vif = s.air ? 5 : mel(9, 5.5, doux(6, 24, s.v)); s.incl = vers(s.incl, but * N.penche, vif, dt); const f0 = s.flex; s.flex = vers(s.flex, c.flex, 13, dt); s.frein = vers(s.frein, c.frein || 0, 6, dt); const ram = doux(.35, .9, s.flex);
    if (s.air) {
      s.tAir += dt; s.vy -= G * dt; const v = Math.hypot(s.v, s.vl); s.v -= s.v * v * N.air[ram > .5 ? 1 : 0] * .5 * dt; s.vl *= Math.exp(-dt * .3);
      if (M.libre) { // en l'air, pencher fait tourner
        const w = Math.abs(c.penche) > .22 && s.tAir > .10 ? c.penche * mel(7.4, 9.4, ram) : 0; s.wVrille = vers(s.wVrille, w, w ? 7 : 2.5, dt); // on finit le demi-tour entamé, pour poser la planche dans l'axe
        const h = p.y - g.hauteur(p.x, p.z), reste = h > 0 ? (s.vy + Math.sqrt(s.vy * s.vy + 2 * G * h)) / G : 0; if (reste < .42) { const bon = Math.sign(s.vrille) * Math.floor(Math.abs(s.vrille) / Math.PI + .66) * Math.PI; s.wVrille = vers(s.wVrille, (bon - s.vrille) / Math.max(.06, reste), 14, dt); } s.vrille += s.wVrille * dt;
      } else s.cap += c.penche * .28 * dt;
      if (c.saisie && s.tAir > .12) { s.saisie = vers(s.saisie, 1, 10, dt); s.tSaisie += dt; } else s.saisie = vers(s.saisie, 0, 8, dt);
    } else {
      s.saisie = vers(s.saisie, 0, 10, dt); const pe = s.pente(s.cap), nx = s.n.x, nz = s.n.z, ny = s.n.y, sc = Math.sin(s.cap), cc = Math.cos(s.cap), cosP = 1 / Math.sqrt(1 + pe * pe);
      const aAv = -G * pe * cosP * cosP * 1.0, lat = G * (nx * cc + nz * sc) * ny; // pesanteur le long de la planche, puis en travers
      const carre = Math.abs(s.incl) / N.penche, ap = borne(s.appui, 0, 3); s.derape = vers(s.derape, borne(Math.abs(s.vl) / 5 + s.frein), 10, dt);
      let a = aAv - N.mu * G * ap * (1 + .35 * carre * carre) * Math.sign(s.v || 1) - s.v * Math.abs(s.v) * mel(N.air[0], N.air[1], ram) * (1 - .30 * s.aspire); a -= s.frein * (5.5 + s.v * .10) * doux(.3, 2, s.v); if (s.malus) a -= 3.2 * doux(5, 9, s.v);
      // relancer sur les bosses : pousser quand le sol soulève, se tasser quand il fuit
      const cj = -(s.flex - f0) / dt * .42 /* m/s de jambes, + quand on se grandit */; if (s.v > 2) a += borne((s.appui - 1) * G * cj / s.v, -1.6, 2.6) * (N.pompe || 1); s.v = Math.max(0, s.v + a * dt + s.pousse * dt);
      // carre
      const vv = Math.max(s.v, 4.2), wC = G * Math.tan(s.incl) * N.virage / vv * doux(.2, 3.5, s.v), libre = 1 - .62 * carre, wG = lat / Math.max(vv, 6) * .75 * libre, A = M.axe(p.x, p.z, s.v, s), wA = borne(ecart(s.cap, A.cap), -.7, .7) * N.rappel * (M.aide ?? 1) * (1 - .8 * carre) * doux(1, 6, s.v); let w = wC + wG + wA; const dev = ecart(A.cap, s.cap); if (Math.abs(dev) > 1.05 && w * dev > 0) w *= borne(1 - (Math.abs(dev) - 1.05) / .35); w = borne(w, -2.3, 2.3);
      s.cap += w * dt; s.vl -= w * s.v * dt * .30; s.vl += lat * libre * dt * .5; const perd = s.vl * (1 - Math.exp(-N.tenue * (s.frein > .3 ? .4 : 1) * dt)); s.vl -= perd; s.v = Math.max(0, s.v - Math.abs(perd) * .045); s.w = w; if (M.aide && Math.abs(dev) > 1.35) s.cap -= Math.sign(dev) * dt * .8;
      // élan de saut
      if (c.saut) { s.vy = s.vyS + mel(1.6, 3.3, c.saut); s.decolle(true); }
    }
    s.cap = Math.atan2(Math.sin(s.cap), Math.cos(s.cap)); const sc = Math.sin(s.cap), cc = Math.cos(s.cap), dx = (sc * s.v + cc * s.vl) * dt, dz = (-cc * s.v + sc * s.vl) * dt; p.x += dx; p.z += dz; s.dist += Math.hypot(dx, dz); s.vmax = Math.max(s.vmax, s.v);
    const h = g.hauteur(p.x, p.z), vS = (h - s.sol) / dt; s.sol = h; g.normale(p.x, p.z, s.n); 
    if (s.air) { p.y += s.vy * dt; if (p.y <= h) s.atterrir(h, vS, c); else s.hSaut = Math.max(s.hSaut, p.y - h); }
    else { // le sol fuit plus vite que la chute libre : on décolle
      const chuteLibre = s.vyS - G * dt; s.appui = vers(s.appui, borne(1 + (vS - s.vyS) / dt / G, -1.5, 5), 16, dt); if (vS < chuteLibre - .02) { s.jeu = (s.jeu || 0) + (chuteLibre - vS) * dt; } else s.jeu = 0; const jambes = .05 + .16 * s.flex; if (s.jeu > jambes * dt * 60 * .16 && s.v > 3) { s.vy = s.vyS; s.decolle(false); p.y += s.vy * dt; if (p.y < h) p.y = h; } else { p.y = h; s.vyS = vS; }
    }
    s.nl.lerp(s.air ? this._h ||= V(0, 1, 0) : s.n, 1 - Math.exp(-dt * (s.air ? .8 : 16))).normalize();
    // jambes : un ressort qui encaisse les bosses et les réceptions
    const but2 = s.air ? 0 : borne((s.appui - 1) * .055, -.10, .22); s.vAssise += ((but2 - s.assise) * 170 - s.vAssise * 19) * dt; s.assise += s.vAssise * dt; s.choc = vers(s.choc, 0, 5, dt); M.obstacles?.(s, dt); return s;
  }
  vyS = 0;
  decolle(voulu) { const s = this; s.air = true; s.tAir = 0; s.hSaut = 0; s.vrille = 0; s.wVrille = 0; s.jeu = 0; s.tSaisie = 0; s.y0 = s.p.y; s.d0 = s.dist; s.ev.push({ t: 'envol', voulu, v: s.v }); if (voulu) s.p.y += .02; }
  atterrir(h, vS, c) {
    const s = this, tape = Math.max(0, vS - s.vy), long = s.dist - s.d0; s.p.y = h; s.air = false; const demi = Math.round(s.vrille / Math.PI), biais = Math.abs(s.vrille - demi * Math.PI); s.vyS = vS; s.appui = 1; s.vAssise += borne(tape * .55, 0, 5.5); const dur = tape * (1 - .32 * doux(.2, .8, s.flex)); s.choc = borne(tape / 9);
    const M = s.monde; if (!s.intouchable && !s.distant && (dur > (M.dur || 11.5) || (s.tAir > .3 && biais > 1.05))) { s.tombe(biais > 1.05 ? 'travers' : 'dur'); return; } s.v *= 1 - borne((dur - 3) * .028, 0, .28) - (biais > .5 ? .18 : 0); if (demi % 2) s.switch = !s.switch; s.ev.push({ t: 'pose', air: s.tAir, haut: s.hSaut, long, tape, demi, biais, saisie: s.tSaisie }); s.vrille = 0; s.wVrille = 0; s.tSaisie = 0;
  }
  /** distant : ce surfeur est joué sur un autre PC, qui décide seul de ses chutes. */
  tombe(cause) { const s = this; if (s.chute > 0 || s.intouchable || s.distant) return; s.chute = 1e-6; s.tChute = 0; s.vChute = s.v; s.roule = 0; s.air = false; s.ev.push({ t: 'chute', cause, v: s.v }); s.vrille = 0; s.saisie = 0; }
  /** Une chute dure un peu plus de deux secondes, puis on se relève sur place. */
  tomber(dt) {
    const s = this, g = s.monde.G; s.tChute += dt; const T = 2.1; s.v = vers(s.v, 0, 2.6, dt); s.vl *= Math.exp(-dt * 3); s.chute = s.tChute < T ? borne(s.tChute * 6, 1e-6, 1) : borne(1 - (s.tChute - T) / .55); s.roule += (s.v * 1.1 + .3) * dt * (s.tChute < T ? 1 : 0); const sc = Math.sin(s.cap), cc = Math.cos(s.cap); s.p.x += sc * s.v * dt; s.p.z -= cc * s.v * dt; s.sol = s.p.y = g.hauteur(s.p.x, s.p.z); g.normale(s.p.x, s.p.z, s.n); s.nl.lerp(s.n, .2); s.vyS = 0; s.appui = 1;
    if (s.tChute > T + .55) { s.chute = 0; s.intouchable = 2.2; s.incl = 0; const A = s.monde.axe(s.p.x, s.p.z, 0, s); s.cap = A.cap; if (s.monde.relever) s.monde.relever(s); s.v = Math.max(s.v, 3.5); s.ev.push({ t: 'debout' }); } return s;
  }
}
export { G as PESANTEUR };
