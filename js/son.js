// Musique, vent, public, chocs : des enregistrements CC0 (sons/SOURCES.md). La carre, les bips et les cloches sont calculés ici.
// Si un fichier manque, le jeu continue sans lui.
const DOSSIER = new URL('../sons/', import.meta.url), VARIANTES = { chute: 0, corps: 3, bois: 2, clameur: 2, oh: 2, ovation: 0 }, BOUCLES = { poudreuse: 201.39859, course: 134.40501, accueil: 92.27066, vent: 27, foule: 24 };
const G = { maitre: .95, musique: .40 }, rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export class Son {
  constructor() { this.muet = false; this.sansMusique = false; this.t = {}; this.piste = null; this.voulue = null; this.dernier = {}; this.nappes = {}; this.estSourd = false; }
  /** À appeler depuis un geste : le navigateur l'exige. */
  demarrer() {
    if (this.c) { if (this.c.state !== 'running') this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { } // iPhone, iPad : le son sort même avec le bouton silence
    const c = this.c = new C(), gain = v => { const g = c.createGain(); g.gain.value = v; return g; }; this.g = gain(this.muet ? 0 : G.maitre); const k = c.createDynamicsCompressor(); k.threshold.value = -9; k.knee.value = 6; k.ratio.value = 10; k.attack.value = .002; k.release.value = .16; this.g.connect(k).connect(c.destination);
    const n = c.sampleRate * 3, b = this.bruit = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const L = c.sampleRate * 1.6, ir = c.createBuffer(2, L, c.sampleRate); for (let h = 0; h < 2; h++) { const x = ir.getChannelData(h); for (let i = 0; i < L; i++) x[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2) * (i < 900 ? i / 900 : 1); } this.rev = c.createConvolver(); this.rev.buffer = ir; this.revG = gain(.14); this.rev.connect(this.revG).connect(this.g);
    this.mus = gain(this.sansMusique ? 0 : G.musique); this.filtre = c.createBiquadFilter(); this.filtre.type = 'lowpass'; this.filtre.frequency.value = 19000; this.filtre.connect(this.mus).connect(this.g); this.amb = gain(1); this.amb.connect(this.g);
    // la planche : un bruit grave qui coule, un autre plus aigu qui crisse sur la carre
    const voie = (type, f, q) => { const s = c.createBufferSource(), e = c.createBiquadFilter(), g = gain(0); s.buffer = b; s.loop = true; e.type = type; e.frequency.value = f; e.Q.value = q; s.connect(e).connect(g).connect(this.amb); s.start(0, Math.random() * 2); return { e, g }; }; this.glisse = voie('lowpass', 500, .4); this.carre = voie('bandpass', 2600, .9); this.air = voie('bandpass', 700, .6); this.charger();
  }
  async lire(nom) { const r = await fetch(new URL(nom + '.mp3', DOSSIER)); if (!r.ok) throw new Error(nom + ' ' + r.status); return this.c.decodeAudioData(await r.arrayBuffer()); }
  async charger() {
    if (this.voulue) this.musique(this.voulue, true);
    await Promise.all(Object.entries(VARIANTES).flatMap(([n, v]) => (v ? Array.from({ length: v }, (_, i) => n + (i + 1)) : [n]).map(async nom => { try { const b = await this.lire(nom), x = b.getChannelData(0); let i = 0; while (i < x.length && Math.abs(x[i]) < .012) i++; (this.t[n] ||= []).push({ b, d: Math.max(0, i / b.sampleRate - .002) }); } catch (e) { console.warn('Son absent :', e.message); } })));
    for (const n of ['vent', 'foule']) try { const b = await this.lire(n), g = this.c.createGain(), s = this.boucler(b, n, g); g.gain.value = 0; g.connect(this.amb); s.start(0, rnd(.2, 10)); this.nappes[n] = g; } catch (e) { console.warn('Ambiance absente :', e.message); }
  }
  boucler(b, nom, vers) { const s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = .125; s.loopEnd = .125 + BOUCLES[nom]; s.connect(vers); return s; }
  jouer(nom, vol = 1, vit = 1, rev = 0, quand = 0, pan = 0) {
    if (!this.ok()) return true; const l = this.t[nom]; if (!l?.length) return false; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === this.dernier[nom]) i = (i + 1) % l.length; this.dernier[nom] = i;
    const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = l[i].b; s.playbackRate.value = vit; g.gain.value = vol; s.connect(g); let o = g; if (pan && c.createStereoPanner) { o = c.createStereoPanner(); o.pan.value = clamp(pan, -.8, .8); g.connect(o); } o.connect(this.g); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rev); } s.start(quand || c.currentTime, l[i].d); return true;
  }
  /** Passe à une musique en fondu : 'accueil', 'poudreuse', 'course'. */
  async musique(nom, force) {
    if (this.voulue === nom && !force) return; this.voulue = nom; if (!this.c) return; if (this.piste?.n === nom && !force) { this.enCours = null; return; } if (this.enCours === nom) return; this.enCours = nom;
    try {
      const b = (this.mem ||= {})[nom] ||= await this.lire(nom); if (this.enCours !== nom) return; const c = this.c, t = c.currentTime, g = c.createGain(), s = this.boucler(b, nom, g), a = this.piste, vif = nom !== 'accueil'; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (vif ? .35 : 1.8)); g.connect(this.filtre); s.start(t, .13); this.piste = { n: nom, s, g };
      if (a) { a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, vif ? .3 : .9); a.s.stop(t + (vif ? 2 : 5)); }
    } catch (e) { console.warn('Musique absente :', e.message); } if (this.enCours === nom) this.enCours = null;
  }
  /** La musique passe derrière un voile : chute, attente du départ. */
  sourd(oui) { if (this.estSourd === oui) return; this.estSourd = oui; if (!this.c) return; this.filtre.frequency.setTargetAtTime(oui ? 520 : 19000, this.c.currentTime, oui ? .10 : .12); }
  couper(oui) { this.muet = oui; if (this.g) this.g.gain.setTargetAtTime(oui ? 0 : G.maitre, this.c.currentTime, .02); }
  couperMusique(oui) { this.sansMusique = oui; if (this.mus) this.mus.gain.setTargetAtTime(oui ? 0 : G.musique, this.c.currentTime, .05); }
  /** s : la glisse ; damee : sur piste ; foule : proximité du public, 0 à 1. */
  ambiance(s, damee, foule = 0, marche = true) {
    if (!this.c) return; const t = this.c.currentTime; if (t - (this.ambT || 0) < .05) return; this.ambT = t; const va = marche ? 1 : 0, sol = s && !s.air && !(s.chute > .6 && s.v < 1) ? va : 0, v = s ? s.v : 0, k = clamp(v / 24), c = s ? clamp(Math.abs(s.incl) * 1.25 + s.derape * .9) : 0, p = (q, x, r = .07) => q.setTargetAtTime(x, t, r);
    p(this.glisse.g.gain, sol * (.05 + .30 * k) * (damee ? .8 : 1.15)); p(this.glisse.e.frequency, 220 + 900 * k + (damee ? 500 : 0)); p(this.carre.g.gain, sol * c * k * (damee ? .34 : .12)); p(this.carre.e.frequency, (damee ? 2100 : 1100) + 1700 * k + 700 * c); p(this.air.g.gain, va * k * k * .26); p(this.air.e.frequency, 420 + 900 * k); if (this.nappes.vent) p(this.nappes.vent.gain, va * (.35 + .5 * k), .3); if (this.nappes.foule) p(this.nappes.foule.gain, va * foule * .55, .25);
    if (foule > .25 && damee && t > (this.tCloche || 0)) { this.tCloche = t + rnd(.12, .5) / (.3 + foule); this.clarine(foule * rnd(.02, .055)); }
  }
  souffler(t, d, f0, f1, vol, type = 'bandpass', q = 1, rev = 0) { const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.bruit; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * 1.5, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + d); s.connect(b).connect(g).connect(this.g); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rev); } s.start(t, Math.random() * 2); s.stop(t + d + .05); }
  ton(t, d, f0, f1, vol, type = 'sine', rev = 0) { const c = this.c, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d * .7); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g).connect(this.g); if (rev) { const r = c.createGain(); r.gain.value = rev; g.connect(r).connect(this.rev); } o.start(t); o.stop(t + d + .05); }
  ok() { return this.c && !this.muet && this.c.state === 'running'; } get T() { return this.c.currentTime; }
  clarine(v) { if (!this.ok()) return; const t = this.T, f = rnd(.8, 1.35); this.ton(t, .16, 562 * f, 560 * f, v, 'square', .4); this.ton(t, .12, 845 * f, 842 * f, v * .8, 'square', .4); }
  envol(fort) { if (this.ok()) this.souffler(this.T, .30, 380, 1500, .10 + .14 * fort, 'bandpass', 1.1, .2); }
  pose(k, damee) { if (!this.ok()) return; const t = this.T; this.souffler(t, .22 + k * .22, damee ? 900 : 480, 90, .22 + .5 * k, 'lowpass', .6, .1); this.ton(t, .16, 95, 42, .18 + .5 * k); if (k > .45) this.jouer('corps', .35 * k, .72); }
  tombe(sapin) { if (!this.ok()) return; this.jouer('chute', .9, .92, .2); this.souffler(this.T, .9, 700, 120, .5, 'lowpass', .5, .2); if (sapin) { this.jouer('bois', .7, .8, .3); this.jouer('corps', .8, .8); } }
  frole(c) { if (this.ok()) { this.souffler(this.T, .26, 900, 2600, .30, 'bandpass', 1.5, .1); } }
  points(n, gros) { if (!this.ok()) return; const t = this.T, b = 440 * 2 ** (Math.min(n, 9) * 2 / 12); this.ton(t, .14, b, b, .10, 'triangle', .35); this.ton(t + .07, .22, b * 1.5, b * 1.5, .10, 'triangle', .45); if (gros) this.ton(t + .14, .4, b * 2, b * 2, .11, 'triangle', .6); }
  valider() { if (this.ok()) { const t = this.T; this.ton(t, .12, 440, 440, .15, 'triangle', .3); this.ton(t + .09, .22, 660, 660, .15, 'triangle', .4); } }
  bip(n) { if (!this.ok()) return; const t = this.T; if (n < 4) this.ton(t, .16, 620, 620, .20, 'square', .2); else { this.ton(t, .55, 1040, 1040, .22, 'square', .3); this.jouer('bois', .5, .7, .2); } }
  coude() { if (this.ok()) this.jouer('corps', .55, rnd(.9, 1.1), .1); }
  filet() { if (this.ok()) { this.souffler(this.T, .3, 1500, 500, .30, 'bandpass', 1.1); this.jouer('corps', .3, .8); } }
  balise() { if (this.ok()) { this.souffler(this.T, .10, 2600, 1200, .30, 'bandpass', 2); this.ton(this.T, .10, 240, 160, .2, 'triangle'); } }
  manque() { if (this.ok()) { const t = this.T; this.ton(t, .18, 330, 320, .16, 'square', .2); this.ton(t + .16, .3, 247, 240, .16, 'square', .3); } }
  public(k) { if (!this.ok()) return; k >= 1 ? this.jouer('ovation', .75) : this.jouer('clameur', .7 * k); }
  oh() { if (this.ok()) this.jouer('oh', .5); }
  fanfare(g) { if (!this.ok()) return; const t = this.T + .1, N = g ? [523, 659, 784, 1047, 784, 1047] : [523, 494, 440, 392]; N.forEach((f, i) => { this.ton(t + i * .17, i === N.length - 1 ? 1.1 : .22, f, f, .13, 'sawtooth', .6); this.ton(t + i * .17, i === N.length - 1 ? 1.1 : .22, f / 2, f / 2, .12, 'triangle', .5); }); }
}
