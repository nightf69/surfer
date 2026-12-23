// La montagne de la poudreuse : une combe qui serpente dans la forêt, avec ses bosses, ses barres et ses clairières.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { V, Bruit, hasard, borne, doux, mel, attendre } from './outils.js';
import { Grille } from './terrain.js';
import { matiere, lumieres, AMB } from './rendu.js';
import { NEIGES } from './glisse.js';

export const LONG = 3600, DEMI = 190;
export class Montagne {
  constructor(R, graine) { this.R = R; this.graine = graine; this.g = new THREE.Group(); this.r = hasard(graine); this.B = new Bruit(graine); this.sauts = []; this.rochers = []; this.nom = 'poudreuse'; this.ambiance = 'aube'; this.long = LONG; this.passage = 0; }
  /** Milieu de la combe, à la distance d de la crête. */
  axeC(d) { const B = this.B, k = doux(0, 260, d) * (1 - doux(LONG - 420, LONG - 150, d)); return k * (B.n(d / 330, 3.7) * 62 + B.n(d / 145, 9.2) * 19); }
  largeur(d) { return 12 + 9 * borne(.5 + this.B.n(d / 210, 21.4) * 1.1) + 26 * doux(60, 0, d) + 34 * doux(LONG - 330, LONG - 120, d) + 10 * doux(.35, .75, this.B.n(d / 260, 77.1)); }
  async construire(pas = () => { }) {
    const { B, r } = this, nx = DEMI * 2 + 1, nz = LONG + 141, G = this.G = new Grille(-DEMI, -LONG - 80, nx, nz, 1), H = G.H; this.base = new Float32Array(nz); this.ax = new Float32Array(nz); this.la = new Float32Array(nz);
    // pente : des murs, des replats, puis le plat du chalet
    let y = LONG * .34; const pente = d => (.315 + .10 * B.n(d / 230, 40.5) + .05 * B.n(d / 90, 13.5)) * mel(.55, 1, doux(0, 90, d)) * (1 - .93 * doux(LONG - 260, LONG - 40, d)); for (let j = nz - 1; j >= 0; j--) { const d = -(G.z0 + j); this.base[j] = y; y -= d > -20 ? Math.max(.012, pente(d)) : .02; this.ax[j] = this.axeC(d); this.la[j] = this.largeur(d); }
    this.poserSauts(); pas(.1); await attendre();
    for (let j = 0; j < nz; j++) { const z = G.z0 + j, d = -z, c = this.ax[j], w = this.la[j], fin = doux(LONG - 300, LONG - 120, d), zs = this.sauts.filter(s => Math.abs(s.d - d) < 90); for (let i = 0; i < nx; i++) {
      const x = G.x0 + i, u = x - c, a = Math.abs(u), hors = doux(w * .72, w + 16, a), flanc = Math.max(0, a - w);
      let h = this.base[j] + hors * 2.4 + flanc * .105 + Math.max(0, a - w - 58) ** 1.32 * (.17 + .11 * B.n(d / 190 + (u > 0 ? 50 : 0), 61.3)) * (1 - fin * .55); h += B.fbm(x / 95, z / 95, 3) * mel(1.6, 11, hors) * (1 - fin * .8) + B.fbm(x / 21 + 9, z / 25, 2) * mel(.62, 2.1, hors) * (1 - fin) + (hors > 0 ? B.n(x / 5.2, z / 5.2) * .34 * hors : 0) + B.n(x / 7.5, z / 10 + 40) * .10 * (1 - fin);
      for (const s of zs) h += s.f(d, x, u); H[j * nx + i] = h; } if (j % 500 === 499) { pas(.1 + .35 * j / nz); await attendre(); } }
    this.planter(); pas(.6); await attendre(); await this.eclairer(pas); await G.textures(); pas(.95); return this;
  }
  /** Tremplins naturels, barres rocheuses à sauter, coussins de neige. Tous laissent un passage à côté. */
  poserSauts() {
    const { r } = this; let d = 230, n = 0; while (d < LONG - 420) {
      const k = r(), c = this.axeC(d), w = this.largeur(d), u0 = (r() - .5) * w * .5; let s;
      if (k < .52 || !n) { const L = 9.5 + r() * 3, h = 1.35 + r() * .95, l = 4.2 + r() * 2.4; s = { sorte: 'tremplin', d, u: u0, L, h, l, f: (D, x, u) => { const t = (D - d) / L, e = Math.abs(u - u0) / l; if (t < -.6 || t > 1.4 || e > 1.6) return 0; const c = 1 - doux(.55, 1.5, e); return c * h * (t < 0 ? 0 : t < 1 ? t * t * (1.55 - .55 * t) : Math.max(0, 1 - (t - 1) * 3.2)); } }; }
      else if (k < .80) { const h = 2 + r() * 2.2, l = 7 + r() * 5, L = 50; s = { sorte: 'barre', d, u: u0, L: 4, h, l, f: (D, x, u) => { const e = Math.abs(u - u0) / l; if (e > 1.5 || D < d - 14 || D > d + L) return 0; const c = 1 - doux(.8, 1.5, e); return c * (D < d ? h * .30 * doux(d - 14, d, D) : (h * .30) - h * 1.30 * doux(d, d + 1.8, D) + h * doux(d + 5, d + L, D)); } }; for (let q = 0; q < 8; q++) { const e = (q % 2 ? 1 : -1) * (.42 + r() * .62); this.rochers.push([c + u0 + e * l, -(d + .5 + r() * .9), .45 + r() * .95, r() * 6]); } }
      else { const M = Array.from({ length: 7 }, () => [d + r() * 34, u0 + (r() - .5) * 20, 1.5 + r() * 1.7, .5 + r() * .75]); s = { sorte: 'coussins', d, u: u0, L: 30, h: 1, l: 10, f: (D, x, u) => { let h = 0; for (const [a, b, R, y] of M) { const q = Math.hypot(D - a, u - b) / (R * 1.35); if (q < 1) h = Math.max(h, y * (1 - q * q) ** 1.4); } return h; } }; }
      this.sauts.push(s); n++; d += 50 + r() * 66; }
  }
  planter() {
    const { r, G, B } = this, L = this.arbres = [], g = new Map(), cle = (x, z) => Math.floor(x / 4) * 4099 + Math.floor(z / 4), libre = (x, z, e) => { const a = Math.floor(x / 4), b = Math.floor(z / 4); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const t of g.get((a + i) * 4099 + b + j) || []) if ((t[0] - x) ** 2 + (t[2] - z) ** 2 < e * e) return false; return true; };
    const poser = (x, z, h) => { const t = [x, G.hauteur(x, z) - .12, z, h, Math.floor(r() * 3), 1, .55 + r() * .45, .75 + r() * .5]; L.push(t); const k = cle(x, z); g.has(k) ? g.get(k).push(t) : g.set(k, [t]); return t; };
    const essais = LONG * DEMI * 2 / 15; for (let i = 0; i < essais; i++) { const x = (r() * 2 - 1) * (DEMI - 4), z = -r() * (LONG + 60) + 20, d = -z, j = Math.round(z - G.z0); if (j < 0 || j >= G.nz) continue; const a = Math.abs(x - this.ax[j]), w = this.la[j]; if (a < w * .82 || d < 24) continue;
      const lisiere = doux(w * .82, w + 12, a), clair = doux(-.18, .30, B.fbm(x / 58, z / 74, 2) + .10), p = lisiere * mel(.10, 1, clair) * (a > w + 60 ? 1 : .72); if (r() > p) continue; const h = (5 + r() ** 1.4 * 13) * mel(.55, 1, lisiere) + (r() < .06 ? 6 : 0); if (this.sauts.some(s => Math.abs(d - s.d - 14) < 34 && Math.abs(x - this.ax[j] - s.u) < s.l + 2.5)) continue; if (libre(x, z, 1.7 + h * .10)) poser(x, z, h); }
    // quelques arbres isolés dans la combe, qu'il faut contourner
    for (let d = 170; d < LONG - 380; d += 26 + r() * 46) { const j = Math.round(-d - G.z0), x = this.ax[j] + (r() * 2 - 1) * this.la[j] * .8; if (this.sauts.some(s => d - s.d > -30 && d - s.d < 48 && Math.abs(x - this.ax[j] - s.u) < s.l + 3.5)) continue; if (libre(x, -d, 5.5)) poser(x, -d, 3 + r() * 9).seul = true; }
    this.grilleArbres = g;
  }
  /** Pour la glisse : la neige, le sens de la combe et ce qu'on peut heurter. */
  get neige() { return NEIGES.poudreuse; }
  libre = true; aide = 1; dur = 13;
  cap(d) { const j = borne(Math.round(-d - this.G.z0), 8, this.G.nz - 9); return Math.atan2(this.ax[j - 8] - this.ax[j + 8], 16); }
  axe2(d) { return this.ax[borne(Math.round(-d - this.G.z0), 0, this.G.nz - 1)]; }
  /** Direction conseillée : celle de la combe, ramenée doucement vers son milieu quand on en sort. */
  axe(x, z, v = 10) { const d = -z, u = x - this.axe2(d), w = this.la[borne(Math.round(z - this.G.z0), 0, this.G.nz - 1)], hors = Math.max(0, Math.abs(u) - w * .75), D = Math.max(14, v * 1.6); this._a.cap = this.cap(d + D * .5) - Math.sign(u) * Math.min(.75, hors * .022); this._a.u = u; this._a.w = w; return this._a; }
  _a = { cap: 0, u: 0, w: 0 };
  /** Troncs et rochers. Un petit caillou racle la planche, un gros fait tomber. */
  obstacles(s) {
    if (s.chute) return; for (const t of this.proches(s.p.x, s.p.z)) { const dx = s.p.x - t[0], dz = s.p.z - t[2], D = Math.hypot(dx, dz), haut = s.p.y - t[1]; if (haut > t[3] * .8) continue; const R = .24 + t[3] * .016 + .30 + (haut > .5 ? t[3] * .02 : 0);
      if (D < R && !s.intouchable) { const fx = Math.sin(s.cap), fz = -Math.cos(s.cap), k = -(dx * fx + dz * fz) / Math.max(D, .01); if (s.v * k > 5.5) { s.p.x = t[0] + dx / D * R; s.p.z = t[2] + dz / D * R; s.v *= .25; s.tombe('sapin'); s.ev.push({ t: 'sapin', a: t }); return; } s.p.x = t[0] + dx / Math.max(D, .01) * R; s.p.z = t[2] + dz / Math.max(D, .01) * R; s.v *= .985; }
      else if (D < 2.3 && s.v > 9 && t.vu !== this.passage) { const f = -(dx * Math.sin(s.cap) - dz * Math.cos(s.cap)); if (f < 0) { t.vu = this.passage; s.ev.push({ t: 'frole', D, a: t, cote: Math.sign(-dx) }); } } }
    for (const r of this.rochers) if (Math.abs(r[1] - s.p.z) < 2.5 && !s.intouchable) { const D = Math.hypot(s.p.x - r[0], s.p.z - r[1]); if (D < r[2] * .7 + .15 && s.p.y - this.G.hauteur(r[0], r[1]) < r[2] * .35) { if (s.v > 9 && r[2] > .85) s.tombe('rocher'); else { s.v *= .94; if (r.vu !== this.passage) { r.vu = this.passage; s.ev.push({ t: 'racle' }); } } } }
  }
  relever(s) { const d = -s.p.z, x = this.axe2(d); if (Math.abs(s.p.x - x) > this.la[Math.round(s.p.z - this.G.z0)] * .8) { let X = x; for (let k = 0; k < 9; k++) { let ok = true; for (const t of this.proches(X, s.p.z, 8)) if (Math.hypot(t[0] - X, t[2] - s.p.z) < 4) ok = false; if (ok) break; X = x + (k % 2 ? 1 : -1) * (k + 1) * 1.6; } s.p.x = X; s.ev.push({ t: 'replace' }); } s.p.y = s.sol = this.G.hauteur(s.p.x, s.p.z); s.cap = this.cap(d); }
  /** Les arbres dont le tronc est à moins de e mètres. */
  *proches(x, z, e = 4) { const a = Math.floor(x / 4), b = Math.floor(z / 4), k = Math.ceil(e / 4); for (let i = -k; i <= k; i++) for (let j = -k; j <= k; j++) for (const t of this.grilleArbres.get((a + i) * 4099 + b + j) || []) yield t; }
  async eclairer(pas) {
    const { G, R } = this, A = R.constructor && AMBS(this.ambiance), M = G.M, S = A; for (let i = 0; i < M.length; i += 4) { M[i] = 0; M[i + 1] = 255; M[i + 2] = 255; M[i + 3] = 0; }
    let n = 0; for (const t of this.arbres) { G.ombre(t[0], t[2], t[3], t[3] * .19, S, .93); const R = t[3] * .30, i0 = Math.round(t[0] - G.x0), j0 = Math.round(t[2] - G.z0), k = Math.ceil(R); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const a = i0 + i, b = j0 + j; if (a < 0 || b < 0 || a >= G.nx || b >= G.nz) continue; const q = 1 - Math.hypot(i, j) / (R + .6); if (q <= 0) continue; const o = (b * G.nx + a) * 4; M[o + 2] = Math.max(70, M[o + 2] - 120 * q); M[o + 3] = Math.min(255, M[o + 3] + 190 * q); } if (++n % 4000 === 0) { pas(.6 + .25 * n / this.arbres.length); await attendre(); } }
    for (const t of this.arbres) t[5] = G.masque(t[0] - S.x * 2.5, t[2] - S.z * 2.5, 1);
    // au-delà de la grille, la forêt continue
    for (let j = 0; j < G.nz; j++) for (let i = 0; i < G.nx; i++) if (i < 3 || i > G.nx - 4) M[(j * G.nx + i) * 4 + 3] = 235;
  }
  /** Rochers coiffés de neige, chalet, piquets. */
  decor() {
    const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, B = new Bruit(5), v = V(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + B.n(v.x * 1.7 + 3, v.y * 1.7 + v.z * 1.3) * .42 + B.n(v.x * 4, v.z * 4 + v.y * 3) * .12; v.multiplyScalar(k); v.y *= .74; p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals();
    this.mRoc = matiere(new THREE.MeshLambertMaterial(), { cle: 'roc', sommet: v => v.replace('#include <common>', '#include <common>\nvarying vec3 vP, vNo;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ mat3 mi = mat3( modelMatrix ); vec3 q = normal;\n#ifdef USE_INSTANCING\nmi = mi * mat3( instanceMatrix );\n#endif\nvNo = normalize( mi * q ); vP = worldPosition.xyz; }'), point: f => f.replace('#include <common>', '#include <common>\nvarying vec3 vP, vNo; float hr( vec3 p ) { p = fract( p * .1031 ); p += dot( p, p.zyx + 31.32 ); return fract( ( p.x + p.y ) * p.z ); } float nr3( vec3 p ) { vec3 i = floor( p ), f = fract( p ); f = f * f * ( 3. - 2. * f ); return mix( mix( mix( hr( i ), hr( i + vec3( 1, 0, 0 ) ), f.x ), mix( hr( i + vec3( 0, 1, 0 ) ), hr( i + vec3( 1, 1, 0 ) ), f.x ), f.y ), mix( mix( hr( i + vec3( 0, 0, 1 ) ), hr( i + vec3( 1, 0, 1 ) ), f.x ), mix( hr( i + vec3( 0, 1, 1 ) ), hr( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z ); }').replace('#include <color_fragment>', 'float q1 = nr3( vP * 3. ), q2 = nr3( vP * 11. ); float nei = smoothstep( .30, .52, normalize( vNo ).y + ( q1 - .5 ) * .5 ); diffuseColor.rgb = mix( vec3( .15, .135, .14 ) * ( .55 + q1 * .6 + q2 * .3 ), vec3( .89, .92, .96 ), nei );') }); this.mRoc.fog = true;
    const n = this.rochers.length, o = new THREE.InstancedMesh(g, this.mRoc, Math.max(1, n)), m = new THREE.Matrix4(), q = new THREE.Quaternion(); this.rochers.forEach(([x, z, t, a], i) => { m.compose(V(x, this.G.hauteur(x, z) - t * .22, z), q.setFromAxisAngle(V(0, 1, 0), a), V(t, t, t)); o.setMatrixAt(i, m); }); o.count = n; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.g.add(o); this.chalet();
  }
  /** Au bout de la combe : deux mâts, une corde de fanions, et le chalet où l'on s'arrête. */
  chalet() {
    const r = hasard(8), G = this.G, pieces = [], feux = [], C = new THREE.Color(), boite = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), rond = new THREE.CylinderGeometry(1, 1, 1, 10).toNonIndexed(), E = new THREE.Euler(), Q = new THREE.Quaternion(), M = new THREE.Matrix4();
    const poser = (l, geo, coul, x, y, z, lx, ly, lz, rx = 0, ry = 0, rz = 0) => { const g = geo.clone(); g.deleteAttribute('uv'); g.applyMatrix4(M.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), V(lx, ly, lz))); C.set(coul); const n = g.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([C.r, C.g, C.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); l.push(g); return g; };
    const bois = () => ['#5a3a24', '#4e3220', '#63422a', '#553722'][Math.floor(r() * 4)], P = [], F = []; const L = 11, W = 8, h1 = 1.0, h2 = 5.4;
    poser(P, boite, '#77736e', 0, h1 / 2 - .6, 0, L + .3, h1 + 1.2, W + .3); for (let i = 0; i < 16; i++) { const y = h1 + .14 + i * .28; for (const z of [-1, 1]) poser(P, rond, bois(), 0, y, z * (W / 2 - .1), .155, L + .5, .155, 0, 0, Math.PI / 2); for (const x of [-1, 1]) poser(P, rond, bois(), x * (L / 2 - .1), y, 0, .155, W + .5, .155, Math.PI / 2); } poser(P, boite, '#3d2817', 0, h1 + 2.2, 0, L - .3, 4.5, W - .3);
    const pi = Math.atan2(2.5, W / 2), lp = Math.hypot(W / 2, 2.5) + 1.5; for (let i = 0; i < 9; i++) { const y = h2 + i * .28, lz = W * (1 - i / 9); for (const x of [-1, 1]) poser(P, boite, bois(), x * (L / 2 - .12), y + .14, 0, .2, .27, lz); }
    for (const z of [-1, 1]) { const m = lp / 2 - .1, y = h2 + 2.62 - Math.sin(pi) * m, zz = z * Math.cos(pi) * m; poser(P, boite, '#3d2817', 0, y, zz, L + 2.6, .16, lp, z * pi); poser(P, boite, '#eef3f8', 0, y + .30, zz - z * .02, L + 2.45, .44, lp - .15, z * pi); poser(P, rond, '#f3f7fa', 0, y + .30 - Math.sin(pi) * (m - .18), zz + z * Math.cos(pi) * (m - .1), .22, L + 2.4, .22, 0, 0, Math.PI / 2); } poser(P, rond, '#f3f7fa', 0, h2 + 2.92, 0, .36, L + 2.4, .30, 0, 0, Math.PI / 2);
    poser(P, boite, '#77736e', 2.6, h2 + 2.7, -1.4, .9, 2.4, .9); poser(P, boite, '#eef3f8', 2.6, h2 + 4.0, -1.4, 1.05, .32, 1.05); // cheminée
    poser(P, boite, '#4e3220', 0, h1 + 2.55, W / 2 + .8, L + .4, .16, 1.7); for (let i = 0; i <= 14; i++) poser(P, boite, '#63422a', -L / 2 + i * L / 14, h1 + 3.05, W / 2 + 1.55, .10, .9, .08); poser(P, boite, '#63422a', 0, h1 + 3.52, W / 2 + 1.55, L + .4, .12, .16); poser(P, boite, '#eef3f8', 0, h1 + 3.63, W / 2 + 1.55, L + .3, .13, .22);
    const vitre = (x, y, l, h) => { poser(P, boite, '#d9cbb0', x, y, W / 2 + .08, l + .28, h + .28, .12); for (const s of [-1, 1]) poser(P, boite, '#c23a1e', x + s * (l * .5 + .42), y, W / 2 + .10, .55, h + .2, .07); for (const i of [-1, 1]) for (const j of [-1, 1]) poser(F, boite, '#ffffff', x + i * l * .25, y + j * h * .25, W / 2 + .13, l * .5 - .07, h * .5 - .07, .06); }; for (const x of [-3.6, 0, 3.6]) vitre(x, h1 + 3.9, 1.15, 1.15); for (const x of [-3.6, 3.6]) vitre(x, h1 + 1.45, 1.3, 1.2); poser(P, boite, '#7a4a26', 0, h1 + 1.05, W / 2 + .1, 1.15, 2.1, .12); poser(F, boite, '#ffffff', 0, h1 + 1.55, W / 2 + .17, .6, .6, .05);
    poser(P, boite, '#5a3a24', 0, h1 - .1, W / 2 + 1.6, L + 1, .2, 3); for (let i = 0; i < 5; i++) for (let j = 0; j < 9; j++) poser(P, rond, ['#8a6238', '#7b5630', '#96703f'][Math.floor(r() * 3)], -L / 2 - .6, .78 + i * .26, -2 + j * .27 + (i % 2) * .13, .125, .8, .125, 0, 0, Math.PI / 2); poser(P, boite, '#eef3f8', -L / 2 - .6, 2.18, -.9, 1, .2, 2.7);
    ['#ff6a13', '#1668e3', '#0d8a5b', '#e2231a', '#ffd400'].forEach((c, i) => { poser(P, boite, c, L / 2 + .9 + i * .52, 1.30, W / 2 + 1.4 + (i % 2) * .2, .27, 1.5, .05, -.10 - r() * .1, r() * .4 - .2, r() * .16 - .08); }); // planches plantées dans la neige
    const x0 = this.axe2(LONG - 62) + 15, z0 = -(LONG - 62), y0 = G.hauteur(x0, z0 + 4) - .74, a = -.42, mat = new THREE.Matrix4().makeRotationY(a).setPosition(x0, y0, z0); for (const l of [P, F]) for (const g of l) g.applyMatrix4(mat); pieces.push(...P); feux.push(...F);
    // les mâts et la corde, là où la descente s'arrête
    const d = LONG - 150, xm = this.axe2(d), cs = ['#ff6a13', '#1668e3', '#ffd400', '#e2231a', '#f4f8fb'], e = 15; const h = x => G.hauteur(x, -d); for (const s of [-1, 1]) { const x = xm + s * e, y = h(x); poser(pieces, rond, '#0d1b2a', x, y + 2.6, -d, .09, 6, .09); poser(pieces, boite, '#ff6a13', x, y + 1.1, -d, .5, 2.2, .5); poser(pieces, boite, '#eef3f8', x, y + 2.3, -d, .6, .22, .6); }
    const ya = h(xm - e) + 5.4, yb = h(xm + e) + 5.4, tri = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, 0, -1, 0]), 3)); tri.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)); tri.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2)); const N = 34; for (let i = 0; i < N; i++) { const t = (i + .5) / N, y = mel(ya, yb, t) - Math.sin(t * Math.PI) * 1.0; poser(pieces, tri, cs[i % 5], xm - e + t * 2 * e, y, -d, .62, .85, 1, .12 * Math.sin(i * 2.1), 0, 0); poser(pieces, boite, '#0d1b2a', xm - e + t * 2 * e, y, -d, 2 * e / N + .02, .03, .03); }
    const m = new THREE.Mesh(mergeGeometries(pieces), matiere(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { cle: 'nue' })); m.material.fog = true; m.castShadow = m.receiveShadow = true; const f = new THREE.Mesh(mergeGeometries(feux), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.75, .62) })); this.g.add(m, f);
  }
}
import { AMBIANCES } from './rendu.js';
const AMBS = nom => { const A = AMBIANCES[nom]; return V(Math.sin(A.azimut) * Math.cos(A.hauteur), Math.sin(A.hauteur), -Math.cos(A.azimut) * Math.cos(A.hauteur)).normalize(); };
export { AMBS as soleilDe, lumieres, AMB };
