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
  reset() { this.cadre = 'personne'; this.pieds = false; this.penche = 0; this.flex = 0; this.bas = 0; this.frein = 0; this.saisie = 0; this.bras = [.9, .9]; this.vu = false; this.neutre = null; this.t = null; this.incl = 0; this.tBras = 0; this.tSaut = -9; this.profil = 0; this.hist = []; this.fI.vider(); this.fB.vider(); this.brasDit = false; this.confP = 0; this.tFou = 0; this.mains = []; this.pend = 0; this.tMain = 0; this.sol = null; this.dernier = null; }
  /** Prend la position actuelle comme position droite. */
  droit() { if (this.m) { this.neutre = { ...this.m }; this.pend = this.mains.length ? this.mains.reduce((a, b) => a + b) / this.mains.length : 0; } this.fI.vider(); this.fB.vider(); this.hist.length = 0; }
  lire(wl, lm, asp, t) {
    if (!lm) { this.vu = false; this.cadre = 'personne'; this.calme(.1); return; } const v = i => lm[i]?.visibility ?? 1, P = i => ({ x: lm[i].x * asp, y: lm[i].y }), mil = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }), dt = borne(this.t === null ? .033 : t - this.t, .008, .2); this.t = t;
    const eG = P(11), eD = P(12), hG = P(23), hD = P(24), ep = mil(eG, eD), ha = mil(hG, hD), nez = P(0), okH = Math.max(v(23), v(24)) > .45 && v(23) + v(24) > .6 && ha.y < 1.06, okE = v(11) > .5 && v(12) > .5, T = Math.hypot(ep.x - ha.x, ep.y - ha.y), W = Math.hypot(eG.x - eD.x, eG.y - eD.y), S = Math.max(T, W * 1.35);
    const cheville = i => v(i) * (lm[i] && lm[i].y < .985 ? 1 : 0); this.confP += ((cheville(27) + cheville(28)) / 2 - this.confP) * Math.min(1, dt * 4); const avant = this.pieds; this.pieds = this.confP > (avant ? .54 : .74); // on ne change d'appui que si les chevilles restent visibles, ou cachées
    this.vu = okE && okH; this.cadre = !okE ? 'personne' : nez.y < .015 || Math.min(eG.y, eD.y) < .06 ? 'tete' : !okH ? 'hanches' : S > .46 ? 'pres' : S < .085 ? 'loin' : 'bon'; if (!this.vu) { this.calme(dt); return; }
    const N = this.neutre, prof = 1 - doux(.22, .42, W / Math.max(T, .01)); this.profil += (prof - this.profil) * Math.min(1, dt * (N ? .8 : 5)); const f = this.profil, S0 = N?.S || S;
    if (this.pieds) this.sol = mil(P(27), P(28)); else if (!N || !this.sol) this.sol = { x: ha.x, y: ha.y + S * 1.45 }; const cx = (ep.x + ha.x) / 2, cy = (ep.y + ha.y) / 2;
    // inclinaison : le tronc, et tout le corps au-dessus des pieds. x de l'image grandit vers la gauche du joueur. De face et de profil n'ont pas le même zéro.
    const mesure = sol => { const tronc = Math.atan2(ha.x - ep.x, ha.y - ep.y) * D, corpsE = Math.atan2(sol.x - ep.x, Math.max(sol.y - ep.y, S0)) * D, corpsC = Math.atan2(sol.x - cx, Math.max(sol.y - cy, S0 * .8)) * D; return [tronc * .55 + corpsE * .75, corpsC * 1.15 + corpsE * .35]; }, [LF, LP] = mesure(this.sol), haut = this.sol.y - ep.y;
    this.m = { L: LF * (1 - f) + LP * f, LF, LP, y: ep.y, S, haut }; if (!N) { this.calme(dt); this.lireBras(lm, asp, v, ep, ha, S, dt); return; }
    if (avant !== this.pieds) { const [a, b] = this.dernier || [LF, LP]; N.LF += LF - a; N.LP += LP - b; N.haut = haut + this.bas * N.S; } this.dernier = [LF, LP]; // l'appui change : la mesure reste continue
    const brut = (LF - N.LF) * (1 - f) + (LP - N.LP) * f, L = this.fI.lire(brut, dt); this.incl = L; const k = borne((Math.abs(L) - MORT) / (PLEIN - MORT)); this.penche = Math.sign(L) * k ** 1.12; this.tFou = Math.abs(L) > 19 ? this.tFou + dt : 0; if (Math.abs(L) < 3.5 || this.tFou > 2) { const r = dt * (this.tFou > 2 ? 1.5 : .06); N.LF += (LF - N.LF) * r; N.LP += (LP - N.LP) * r; } // la position droite dérive : on la suit, très lentement ; personne ne tient 19 degrés deux secondes, c'est que le zéro est faux
    // hauteur des épaules, mesurée depuis l'appui
    const b0 = (N.haut - haut) / N.S, b = this.fB.lire(b0, dt); this.bas = b; this.flex = borne((b - .05) / .50); if (b < .12) N.haut += (haut - N.haut) * dt * (b < 0 ? .5 : .05);
    // détente : les épaules montent vite après s'être tassé
    const H = this.hist; H.push([t, b0]); while (H.length && t - H[0][0] > .55) H.shift(); let creux = -9, tc = 0; for (const [q, z] of H) if (z >= creux) { creux = z; tc = q; } const montent = (v(15) > .12 && lm[15].y < ep.y - S * .1) && (v(16) > .12 && lm[16].y < ep.y - S * .1), monte = montent ? 0 : creux - b0, duree = Math.max(.03, t - tc), vit = monte / duree; if (t - this.tSaut > .55 && creux > .20 && monte > .17 && monte > creux * .42 && vit > 1.05) { this.tSaut = t; this.evt('impulsion', { force: borne((vit - 1.0) / 2.4) }); } else if (t - this.tSaut > .55 && !montent && b0 < -.13 && H.length > 3 && H[0][1] > -.05) { this.tSaut = t; this.evt('impulsion', { force: borne(.5 - b0 * 2) }); }
    this.lireBras(lm, asp, v, ep, ha, S, dt);
  }
  lireBras(lm, asp, v, ep, ha, S, dt) {
    const an = (e, c, m) => { const q = v(m) > .35 ? m : v(c) > .35 ? c : null; if (q === null) return null; return Math.atan2(Math.abs((lm[q].x - lm[e].x) * asp), lm[q].y - lm[e].y); }, r = 1 - Math.exp(-dt * 16); [[11, 13, 15], [12, 14, 16]].forEach((a, i) => { const x = an(...a); if (x !== null) this.bras[i] += (x - this.bras[i]) * r; });
    const nez = lm[0].y - S * .10, lev = (e, c, m) => v(m) > .12 && lm[m].y < nez && lm[c].y < lm[e].y - S * .06, g = lev(11, 13, 15), d = lev(12, 14, 16), cache = this.profil > .5 && (g ? v(14) < .5 : d ? v(13) < .5 : false), deux = (g && d) || ((g || d) && cache) || this.mainsHorsCadre(lm, asp, ep, S); // de profil, le bras du fond est souvent masqué
    this.tBras = deux ? this.tBras + dt : Math.max(0, this.tBras - dt * 3); this.frein += ((this.tBras > .10 ? 1 : 0) - this.frein) * (1 - Math.exp(-dt * 9)); if (this.tBras > .45 && !this.brasDit) { this.brasDit = true; this.evt('bras'); } if (this.tBras < .02) this.brasDit = false;
    // main basse : plus bas que là où pendent les mains de cette personne, debout
    const chute = i => v(i) > .3 ? (lm[i].y - ha.y) / S : -9, m = Math.max(chute(15), chute(16)); if (!this.neutre && m > -9) { this.mains.push(m); if (this.mains.length > 20) this.mains.shift(); }
    this.tMain = m > Math.max(.26, this.pend + .24) ? Math.min(.2, this.tMain + dt) : Math.max(0, this.tMain - dt * 2); this.saisie = this.tMain > .06 && (this.pieds || this.profil < .5) ? 1 : 0; // de profil et pieds hors cadre, la main se confond avec la hanche
  }
  /** Tête près du haut de l'image : les mains levées en sortent, et la lecture replie les bras contre les épaules, coudes en l'air. Bras tendus à l'horizontale, les coudes restent écartés. */
  mainsHorsCadre(lm, asp, ep, S) {
    if (ep.y > S * 1.05) return false; const y = (a, b) => ((lm[a].y + lm[b].y) / 2 - ep.y) / S, large = (e, c) => Math.abs(lm[c].x - lm[e].x) * asp / S;
    return y(13, 14) < .25 && y(15, 16) < .04 && large(11, 13) < .42 && large(12, 14) < .42;
  }
  calme(dt) { const k = Math.exp(-dt * 4); this.penche *= k; this.flex += (.3 - this.flex) * (1 - k); this.frein *= k; this.saisie = 0; this.tMain = 0; this.tBras = 0; this.hist.length = 0; }
}
