// Du squelette aux commandes : pencher, se tasser, sauter, freiner. Aucune image ici, seulement des points.
// Ce module sert aussi au téléphone : il ne dépend de rien d'autre.
const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Points envoyés par le téléphone : nez, oreilles, bras, mains, bassin, jambes. */
export const UTILES = [0, 7, 8, 11, 12, 13, 14, 15, 16, 19, 20, 23, 24, 25, 26, 27, 28];
const D = 180 / Math.PI, MORT = 2.4, PLEIN = 15.5; // degrés : zone morte et inclinaison à fond

/** Filtre à un euro : doux quand le corps est calme, rapide quand il bouge. */
class Euro { constructor(f = 1.6, b = .06) { this.f = f; this.b = b; this.x = null; this.d = 0; } vider() { this.x = null; this.d = 0; } lire(x, dt) { if (this.x === null) { this.x = x; return x; } const a = c => { const r = 6.2832 * c * dt; return r / (r + 1); }, v = (x - this.x) / dt; this.d += (v - this.d) * a(1.2); return this.x += (x - this.x) * a(this.f + this.b * Math.abs(this.d)); } }

export class Corps {
  /** evt('impulsion', {force}), evt('bras') quand les deux bras restent levés. */
  constructor(evt = () => { }) { this.evt = evt; this.fI = new Euro(1.7, .05); this.fB = new Euro(2.2, 1.2); this.reset(); }
  reset() { this.cadre = 'personne'; this.pieds = false; this.penche = 0; this.flex = 0; this.bas = 0; this.frein = 0; this.saisie = 0; this.bras = [.9, .9]; this.vu = false; this.neutre = null; this.t = null; this.incl = 0; this.tBras = 0; this.tSaut = -9; this.profil = 0; this.hist = []; this.fI.vider(); this.fB.vider(); this.brasDit = false; }
  /** Prend la position actuelle comme position droite. */
  droit() { if (this.m) this.neutre = { ...this.m }; this.fI.vider(); this.fB.vider(); this.hist.length = 0; }
  lire(wl, lm, asp, t) {
    if (!lm) { this.vu = false; this.cadre = 'personne'; this.calme(.1); return; } const v = i => lm[i]?.visibility ?? 1, P = i => ({ x: lm[i].x * asp, y: lm[i].y }), mil = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), dt = borne(this.t === null ? .033 : t - this.t, .008, .2); this.t = t;
    const eG = P(11), eD = P(12), hG = P(23), hD = P(24), ep = mil(eG, eD), ha = mil(hG, hD), nez = P(0), okH = v(23) > .45 && v(24) > .45 && ha.y < 1.03, okE = v(11) > .5 && v(12) > .5, T = Math.hypot(ep.x - ha.x, ep.y - ha.y), W = Math.hypot(eG.x - eD.x, eG.y - eD.y), S = Math.max(T, W * 1.35);
    this.vu = okE && okH; this.pieds = v(27) > .5 && v(28) > .5 && lm[27].y < 1.02 && lm[28].y < 1.02; this.cadre = !okE ? 'personne' : nez.y < .015 || Math.min(eG.y, eD.y) < .06 ? 'tete' : !okH ? 'hanches' : S > .46 ? 'pres' : S < .085 ? 'loin' : 'bon'; if (!this.vu) { this.calme(dt); return; }
    const N = this.neutre, ch = this.pieds ? mil(P(27), P(28)) : null, prof = 1 - doux(.22, .42, W / Math.max(T, .01)); this.profil += (prof - this.profil) * .1; const f = this.profil;
    // inclinaison : le tronc, et tout le corps au-dessus des pieds. x de l'image grandit vers la gauche du joueur.
    const tronc = Math.atan2(ha.x - ep.x, ha.y - ep.y) * D, S0 = N?.S || S, sol = ch || (N ? { x: N.sx, y: N.sy } : { x: ha.x, y: ha.y + S * 1.55 }), corpsE = Math.atan2(sol.x - ep.x, Math.max(sol.y - ep.y, S0)) * D, cx = (ep.x + ha.x) / 2, cy = (ep.y + ha.y) / 2, corpsC = Math.atan2(sol.x - cx, Math.max(sol.y - cy, S0 * .8)) * D;
    const brut = (tronc * .55 + corpsE * .75) * (1 - f) + (corpsC * 1.15 + corpsE * .35) * f; const haut = ch ? (ch.y - ep.y) : null; this.m = { L: brut, y: ep.y, S, haut, sx: ch ? ch.x : ha.x, sy: ch ? ch.y : ha.y + S * 1.55 }; if (!N) { this.calme(dt); this.lireBras(lm, asp, v, ep, ha, S, dt); return; }
    const L = this.fI.lire(brut - N.L, dt); this.incl = L; const k = borne((Math.abs(L) - MORT) / (PLEIN - MORT)); this.penche = Math.sign(L) * k ** 1.12; if (Math.abs(L) < 3.5) N.L += (brut - N.L) * dt * .06; // la position droite dérive : on la suit, très lentement
    // hauteur des épaules, mesurée depuis les pieds quand on les voit
    if (haut !== null && N.haut === null) N.haut = haut + Math.max(0, this.bas) * N.S; const b0 = haut !== null && N.haut !== null ? (N.haut - haut) / N.S : (ep.y - N.y) / N.S, b = this.fB.lire(b0, dt); this.bas = b; this.flex = borne((b - .05) / .50); if (b < .12) { const r = dt * (b < 0 ? .5 : .05); if (N.haut !== null && haut !== null) N.haut += (haut - N.haut) * r; N.y += (ep.y - N.y) * r; }
    // détente : les épaules montent vite après s'être tassé
    const H = this.hist; H.push([t, b0]); while (H.length && t - H[0][0] > .55) H.shift(); let creux = -9, tc = 0; for (const [q, z] of H) if (z >= creux) { creux = z; tc = q; } const monte = creux - b0, duree = Math.max(.03, t - tc), vit = monte / duree; if (t - this.tSaut > .55 && creux > .20 && monte > .17 && monte > creux * .42 && vit > 1.05) { this.tSaut = t; this.evt('impulsion', { force: borne((vit - 1.0) / 2.4) }); } else if (t - this.tSaut > .55 && b0 < -.13 && H.length > 3 && H[0][1] > -.05) { this.tSaut = t; this.evt('impulsion', { force: borne(.5 - b0 * 2) }); }
    this.lireBras(lm, asp, v, ep, ha, S, dt);
  }
  lireBras(lm, asp, v, ep, ha, S, dt) {
    const an = (e, c, m) => { const q = v(m) > .35 ? m : v(c) > .35 ? c : null; if (q === null) return null; return Math.atan2(Math.abs((lm[q].x - lm[e].x) * asp), lm[q].y - lm[e].y); }, r = 1 - Math.exp(-dt * 16); [[11, 13, 15], [12, 14, 16]].forEach((a, i) => { const x = an(...a); if (x !== null) this.bras[i] += (x - this.bras[i]) * r; });
    const tete = lm[0].y - S * .16, lev = i => v(i) > .3 && lm[i].y < tete, deux = lev(15) && lev(16); this.tBras = deux ? this.tBras + dt : Math.max(0, this.tBras - dt * 3); this.frein += ((this.tBras > .10 ? 1 : 0) - this.frein) * (1 - Math.exp(-dt * 9)); if (this.tBras > .45 && !this.brasDit) { this.brasDit = true; this.evt('bras'); } if (this.tBras < .02) this.brasDit = false;
    const bas = i => v(i) > .3 && lm[i].y > ha.y + S * .34; this.saisie = bas(15) || bas(16) ? 1 : 0;
  }
  calme(dt) { const k = Math.exp(-dt * 4); this.penche *= k; this.flex += (.3 - this.flex) * (1 - k); this.frein *= k; this.saisie = 0; this.tBras = 0; this.hist.length = 0; }
}
