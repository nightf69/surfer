// Avant de partir : cadrage, position droite, puis chaque geste une fois. Le surfeur à l'écran fait la même chose.
const $ = id => document.getElementById(id);
const CADRE = { personne: ['Place-toi devant la caméra', 'Je dois te voir de la tête aux pieds, ou au moins jusqu’aux hanches.'], tete: ['Recule un peu', 'Ta tête sort de l’image.'], pres: ['Recule d’un pas', 'Tu es trop près.'], loin: ['Avance', 'Tu es trop loin pour que je lise bien tes mouvements.'], hanches: ['Recule encore', 'Tes hanches doivent entrer dans l’image.'], bon: ['Parfait, ne bouge plus', ''] }, SAUT = ' Pour passer, lève les deux bras.';
/** court : le nom sous la barre. dur : secondes à tenir. secours : ce qui s'affiche si le geste tarde à être lu. */
export const PAS = [
  { court: 'Cadrage' },
  { court: 'Droit', titre: 'Tiens-toi droit', aide: 'Pieds écartés, genoux souples, le poids au milieu. C’est ta position de départ.', secours: 'Reste immobile une seconde.', dur: 1.1 },
  { court: 'Droite', titre: 'Penche-toi à droite', aide: 'Laisse tout le corps partir sur le côté, comme sur une carre.', secours: 'Penche plus : les épaules doivent dépasser ton pied droit.', dur: .55, lu: C => C.penche > .45 },
  { court: 'Gauche', titre: 'Penche-toi à gauche', aide: 'La même chose de l’autre côté.', secours: 'Penche plus : les épaules doivent dépasser ton pied gauche.', dur: .55, lu: C => C.penche < -.45 },
  { court: 'Tassé', titre: 'Plie les genoux', aide: 'Plus tu es bas, moins l’air te freine. Tiens la position.', secours: 'Descends encore, les cuisses vers l’horizontale.', dur: .7, lu: C => C.flex > .55 },
  { court: 'Saut', titre: 'Tasse-toi, puis détends-toi d’un coup', aide: 'C’est ce qui te fait décoller sur une bosse. Les pieds peuvent rester au sol.', secours: 'Descends bien, marque un temps, puis remonte très vite.' },
  { court: 'Frein', titre: 'Lève les deux bras', aide: 'Mains au-dessus de la tête : tu mets la planche en travers et tu ralentis.', secours: 'Monte les deux mains plus haut que la tête, et tiens.', dur: .5, lu: C => C.frein > .6 }];
export class Echauffement {
  /** io : { pret(), valider(), lu() } */
  constructor(C, io) { Object.assign(this, { C, io, n: 0, k: 0, depuis: 0, fini: false, pret: false, passable: false, t: performance.now() }); $('cal-pas').replaceChildren(...PAS.map(p => { const d = document.createElement('span'); d.textContent = p.court; return d; })); $('cal-passer').hidden = true; this.barre(0); }
  get geste() { return this.fini ? '' : PAS[this.n].court; }
  dire(e, t, a = '') { const d = e + t + a; if (d === this._d) return; this._d = d; $('cal-etape').textContent = e; $('cal-titre').textContent = t; $('cal-aide').textContent = a; }
  marquer() { [...$('cal-pas').children].forEach((d, i) => { d.className = i < this.n ? 'fait' : i === this.n ? 'ici' : ''; }); }
  afficher() { this._d = ''; this.pret = true; this.dire('Cadrage', ...CADRE.personne); this.marquer(); }
  barre(k) { $('cal-barre').style.transform = `scaleX(${Math.min(1, k)})`; }
  suite() {
    if (this.n === 1) this.C.droit(); this.n++; this.k = 0; this.depuis = 0; this.io.valider(); this.barre(0); if (this.n > 1) { this.passable = true; $('cal-passer').hidden = false; } this.marquer(); if (this.n < PAS.length) return this.expliquer();
    this.fini = true; this.barre(1); this.dire('Prêt', 'On y va', ''); setTimeout(() => this.io.pret(), 1100);
  }
  expliquer() { const p = PAS[this.n]; this.dire(`Geste ${this.n} sur ${PAS.length - 1}`, p.titre, (this.depuis > 8 ? p.secours : p.aide) + (this.passable && p.court !== 'Frein' ? SAUT : '')); }
  suivre() {
    if (!this.pret || this.fini) return; const C = this.C, t = performance.now(), dt = Math.min(.1, (t - this.t) / 1000), p = PAS[this.n]; this.t = t;
    if (this.n === 0) { this.dire('Cadrage', ...(CADRE[C.cadre] || CADRE.personne)); if (C.cadre === 'bon' && !C.pieds) $('cal-aide').textContent = this._d && 'Si tu peux, recule jusqu’à ce que tes pieds soient visibles : la lecture sera plus précise.'; this.k = C.cadre === 'bon' ? this.k + dt / 1.4 : Math.max(0, this.k - dt * 2); }
    else if (this.n === 1) { this.expliquer(); this.depuis += dt; const m = C.m, a = this.ref; const calme = C.vu && a && Math.abs(m.L - a.L) < 3 && Math.abs(m.y - a.y) < m.S * .12; if (!calme) { this.ref = m && { ...m }; this.k = 0; } else this.k += dt / p.dur; }
    else { this.depuis += dt; this.expliquer(); if (p.lu) this.k = p.lu(C) ? this.k + dt / p.dur : Math.max(0, this.k - dt * .9); else this.k = Math.max(0, Math.min(.6, C.flex)); }
    this.barre(this.k); if (this.k >= 1) this.suite();
  }
  impulsion() { if (this.geste === 'Saut' && this.depuis > .4) this.suite(); }
}
