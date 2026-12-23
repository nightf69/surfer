// Le border cross en ligne. Chaque PC calcule ses propres surfeurs et envoie leur état ; ceux des autres sont prolongés ici jusqu'à maintenant.
import { V, borne, vers, ecart } from './outils.js';
import { Glisse } from './glisse.js';
import { Course } from './course.js';

const PAS = 1 / 120, CADENCE = .05, OUBLI = .5; // secondes : entre deux envois ; au-delà, on ne prolonge plus un état trop vieux
const PORTE = ['cap', 'v', 'vl', 'vy', 'vyS', 'tAir', 'incl', 'flex', 'frein', 'chute', 'tChute', 'roule', 'saisie', 'malus', 'pousse', 'intouchable', 'appui'], ORDRES = ['penche', 'flex', 'frein', 'saisie'], POSE = ['parti', 'elan', 'portillon', 'joie'];
/** Nombres par surfeur : place, position, en l'air, pied, puis les listes ci-dessus et les deux bras. */
const TAILLE = 6 + PORTE.length + ORDRES.length + POSE.length + 2, TETE = 3;

export class CourseLigne extends Course {
  /** depart() : l'heure commune, en secondes depuis l'ouverture du portillon ; négative ou nulle, personne ne bouge. partants : la liste envoyée par le créateur. moi : ma place. mienne(place) : ce surfeur se calcule ici. */
  constructor({ n, moi, partants, attente, mienne, ...o }) {
    const ordre = [...partants].sort((a, b) => (b.place === moi) - (a.place === moi)); super({ ...o, surfeurs: ordre.map(p => ({ ...p, tenue: p.place, numero: p.place + 1, joueur: p.place === moi })) });
    this.ligne = true; this.n = n; this.attente = attente; this.heure = null; this.faits = 0; this.envoye = -9; for (const k of this.tous) { k.place = k.o.place; k.humain = !k.force; k.distant = k.gl.distant = !mienne(k.place); k.recu = -9; k.dx = k.dz = k.da = 0; }
  }
  get miens() { return this.tous.filter(k => !k.distant); }
  /** Heure de la course : zéro au quatrième feu. */
  get h() { return this.phase === 'portillon' ? this.tP - this.attente : this.t; }
  /** Rattrape l'heure commune par pas de 1/120 s, même après un trou. Rend la fraction de pas qui reste. */
  avancer(suite) { if (!this.heure) return 0; const but = this.heure(); let n = 0; while ((this.faits + 1) * PAS <= but && n++ < 240) { this.faits++; this.pas(PAS); suite(); } return borne(but - this.faits * PAS, 0, PAS); }
  /** Les adversaires du jeu se règlent sur le milieu du groupe des joueurs encore en piste. */
  devant(S) { let a = 0, n = 0; for (const k of this.tous) if (k.humain && !k.arrive) { a += k.s; n++; } return n ? a / n - S : 0; }

  // ---------------------------------------------------------------- états envoyés et reçus
  /** L'état de mes surfeurs, si le moment est venu d'en envoyer un. */
  ecrire() {
    if (!this.heure || this.h - this.envoye < CADENCE) return null; this.envoye = this.h; const l = this.miens, a = new Float32Array(TETE + l.length * TAILLE); let i = TETE; a[0] = this.n; a[1] = l.length; a[2] = this.h;
    for (const k of l) { const s = k.gl; a[i++] = k.place; a[i++] = s.p.x; a[i++] = s.p.y; a[i++] = s.p.z; a[i++] = s.air ? 1 : 0; a[i++] = k.goofy ? 1 : 0; for (const c of PORTE) a[i++] = s[c] || 0; for (const c of ORDRES) a[i++] = k.cmd[c] || 0; for (const c of POSE) a[i++] = k[c] || 0; a[i++] = k.bras[0]; a[i++] = k.bras[1]; } return a.buffer;
  }
  /** Prend un paquet du réseau. permis(place) : l'expéditeur a le droit de parler pour ce surfeur. */
  recevoir(b, permis) {
    const a = new Float32Array(b); if (!lisible(a) || a[0] !== this.n) return false; const h = a[2]; for (let i = TETE; i < a.length; i += TAILLE) { const k = this.tous.find(q => q.place === a[i]); if (k?.distant && permis(k.place) && h > k.recu) { k.recu = h; this.recaler(k, a, i + 1, h); } } return true;
  }
  recaler(k, a, i, h) {
    const s = k.gl, M = this.monde, q = k.vrai ||= new Glisse(M), c = k.cmd; q.distant = true; q._i = s._i; q.sol = a[i + 1]; q.p.set(a[i++], a[i++], a[i++]); q.air = a[i++] > .5; k.goofy = a[i++] > .5; for (const n of PORTE) q[n] = a[i++]; for (const n of ORDRES) c[n] = a[i++]; c.saut = 0; for (const n of POSE) k[n] = a[i++]; k.bras[0] = a[i++]; k.bras[1] = a[i++];
    q.v = borne(q.v, 0, 60); if (!k.parti) { s.flex = q.flex; return; } q.vrille = q.wVrille = 0; q.y0 = q.p.y; q.d0 = q.dist; if (!q.air) q.sol = M.G.hauteur(q.p.x, q.p.z); M.G.normale(q.p.x, q.p.z, q.n);
    for (let n = Math.round(borne(this.h - h, 0, OUBLI) / PAS); n > 0; n--) q.pas(PAS, c); // de l'instant de l'envoi à maintenant
    const futur = borne(h - this.h, 0, .25); if (futur) { q.p.x -= Math.sin(q.cap) * q.v * futur; q.p.z += Math.cos(q.cap) * q.v * futur; } // deux horloges ne tombent jamais tout à fait d'accord
    if (q.chute > 0 && !s.chute) this.ev.push({ t: 'chute', cause: '', v: q.v, qui: k }); const dx = q.p.x - s.p.x, dz = q.p.z - s.p.z, loin = Math.hypot(dx, dz) > 7; for (const n of PORTE) if (n !== 'cap' && n !== 'incl' && n !== 'flex') s[n] = q[n]; if (q.air) { if (!s.air || loin) { s.y0 = q.p.y; s.d0 = s.dist; } s.p.y = q.p.y; } s.air = q.air;
    if (loin) { s.p.copy(q.p); s.cap = q.cap; s._i = -1; k.dx = k.dz = k.da = 0; k.trace.vider(); } else { k.dx = dx; k.dz = dz; k.da = ecart(s.cap, q.cap); } this.reposer(s);
  }
  /** Après un déplacement forcé, on remet la planche au sol : sinon la physique y verrait une bosse. */
  reposer(s) { s.sol = this.monde.G.hauteur(s.p.x, s.p.z); if (!s.air) s.p.y = s.sol; else if (s.p.y < s.sol) s.p.y = s.sol + .01; }
  /** Un pas pour un surfeur venu d'ailleurs : la même physique que chez lui, plus un glissement doux vers sa vraie place. */
  suivre(k, dt) {
    const s = k.gl, M = this.monde, c = k.cmd; if (!k.parti) return; if (this.t - k.recu > 1.2) { c.frein = 1; c.penche = 0; s.pousse = 0; }
    s.pas(dt, c); for (const e of s.ev) if (e.t === 'pose') { e.qui = k; this.ev.push(e); } const f = 1 - Math.exp(-dt * 9), x = k.dx * f, z = k.dz * f, a = k.da * f; k.dx -= x; k.dz -= z; k.da -= a; s.p.x += x; s.p.z += z; s.cap += a; this.reposer(s); const q = M.situer(s.p.x, s.p.z, s); s.s = k.s = q.s; s.u = q.u; s.i = q.i;
    const B = M.balises; while (k.bal < B.length && B[k.bal].s < k.s) { const b = B[k.bal++]; if (Math.abs((s.u - b.u) * b.cote - .5) < .75 && s.p.y - b.p.y < 1.4) b.touche = 1; }
  }
  /** Le temps d'un autre, mesuré chez lui. */
  arriver(place, temps) { const k = this.tous.find(q => q.place === place); if (!k?.distant || k.arrive || !(temps > 0)) return; k.arrive = temps; k.joie = 1; this.ev.push({ t: 'arrivee', qui: k, temps }); }
  /** Quelqu'un quitte la course. Rend le surfeur retiré. */
  retirer(place) { const i = this.tous.findIndex(q => q.place === place); if (i < 1) return null; const [k] = this.tous.splice(i, 1); k.jeter(); return k; }
}
/** Un paquet du réseau peut être n'importe quoi : on vérifie sa forme et que tout y est un nombre. */
export function lisible(a) { if (a.length < TETE + TAILLE || (a.length - TETE) % TAILLE || (a.length - TETE) / TAILLE !== a[1] || a[1] > 4) return false; for (const x of a) if (!(Math.abs(x) < 1e5)) return false; return true; }
