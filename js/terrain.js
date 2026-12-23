// Le relief : une grande grille de hauteurs, la même pour la physique et pour l'image, et la matière de la neige.
import * as THREE from 'three';
import { V, Bruit, borne, attendre, hasard } from './outils.js';
import { matiere, lumieres, AMB } from './rendu.js';

export class Grille {
  /** x0, z0 : coin de la grille en mètres ; nx, nz : nombre de points ; pas : mètres entre deux points. */
  constructor(x0, z0, nx, nz, pas) {
    Object.assign(this, { x0, z0, nx, nz, pas }); const n = nx * nz; this.H = new Float32Array(n);
    this.M = new Uint8Array(n * 4); /* travail de la piste, soleil, ciel visible, forêt lointaine */ this.L = null; /* distance signée au milieu de la piste */
  }
  /** Hauteur lissée (spline cubique) : sans marche d'une case à l'autre, les skis ne tremblent pas. */
  hauteur(x, z) {
    const { H, nx, nz } = this, u = borne((x - this.x0) / this.pas, 1, nx - 3.001), v = borne((z - this.z0) / this.pas, 1, nz - 3.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = (j - 1) * nx + i - 1;
    const a2 = a * a, a3 = a2 * a, b2 = b * b, b3 = b2 * b, w0 = (1 - 3 * a + 3 * a2 - a3) / 6, w1 = (4 - 6 * a2 + 3 * a3) / 6, w2 = (1 + 3 * a + 3 * a2 - 3 * a3) / 6, w3 = a3 / 6, l = k => H[k] * w0 + H[k + 1] * w1 + H[k + 2] * w2 + H[k + 3] * w3;
    return l(o) * (1 - 3 * b + 3 * b2 - b3) / 6 + l(o + nx) * (4 - 6 * b2 + 3 * b3) / 6 + l(o + 2 * nx) * (1 + 3 * b + 3 * b2 - 3 * b3) / 6 + l(o + 3 * nx) * b3 / 6;
  }
  normale(x, z, out, e = .35) { const a = this.hauteur(x + e, z) - this.hauteur(x - e, z), b = this.hauteur(x, z + e) - this.hauteur(x, z - e); return out.set(-a, 2 * e, -b).normalize(); }
  masque(x, z, k) { const i = Math.round(borne((x - this.x0) / this.pas, 0, this.nx - 1)), j = Math.round(borne((z - this.z0) / this.pas, 0, this.nz - 1)); return this.M[(j * this.nx + i) * 4 + k] / 255; }
  /** Ombre longue et douce d'un arbre, posée d'avance dans la grille. s : direction du soleil. */
  ombre(x, z, h, r, s, force = .9) {
    const hz = Math.hypot(s.x, s.z), L = h * hz / s.y, dx = -s.x / hz, dz = -s.z / hz, h0 = this.hauteur(x, z), { pas, nx, nz, M } = this; const A = x + dx * L, B = z + dz * L, i0 = Math.max(0, Math.floor((Math.min(x, A) - r - this.x0) / pas)), i1 = Math.min(nx - 1, Math.ceil((Math.max(x, A) + r - this.x0) / pas)), j0 = Math.max(0, Math.floor((Math.min(z, B) - r - this.z0) / pas)), j1 = Math.min(nz - 1, Math.ceil((Math.max(z, B) + r - this.z0) / pas));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = this.x0 + i * pas - x, Z = this.z0 + j * pas - z, o = j * nx + i, t = X * dx + Z * dz, bas = this.H[o] - h0 /* le sol qui descend allonge l'ombre */, k = (t * s.y / hz + bas) / h; if (k < -.12 || k > 1) continue; const l = Math.abs(X * dz - Z * dx), w = r * (1 - k) + .15, c = borne((w - l) / (.6 + w * .35)) * (k < 0 ? 1 + k * 8 : 1) * force; if (c > 0) { const q = o * 4 + 1; M[q] = Math.min(M[q], Math.round(255 * (1 - c))); } }
  }
  /** Envoie la grille à la carte graphique. À appeler quand le relief est fini. */
  async textures() {
    const { nx, nz, H, pas } = this, n = nx * nz, R = new Float32Array(n), N = new Uint16Array(n * (this.L ? 4 : 2)), hf = THREE.DataUtils.toHalfFloat, w = this.L ? 4 : 2;
    // la carte graphique reçoit la même surface lissée que la physique, prise aux nœuds de la grille
    const F = new Float32Array(n); for (let j = 0; j < nz; j++) for (let i = 0, o = j * nx; i < nx; i++, o++) F[o] = i && i < nx - 1 ? (H[o - 1] + 4 * H[o] + H[o + 1]) / 6 : H[o]; for (let j = 0; j < nz; j++) for (let i = 0, o = j * nx; i < nx; i++, o++) R[o] = j && j < nz - 1 ? (F[o - nx] + 4 * F[o] + F[o + nx]) / 6 : F[o]; await attendre();
    for (let j = 0; j < nz; j++) { const jm = Math.max(0, j - 1) * nx, jp = Math.min(nz - 1, j + 1) * nx, j0 = j * nx, dz = (Math.min(nz - 1, j + 1) - Math.max(0, j - 1)) * pas; for (let i = 0; i < nx; i++) { const im = Math.max(0, i - 1), ip = Math.min(nx - 1, i + 1), a = (R[j0 + ip] - R[j0 + im]) / ((ip - im) * pas), b = (R[jp + i] - R[jm + i]) / dz, o = j0 + i; N[o * w] = hf(a); N[o * w + 1] = hf(b); if (this.L) { N[o * w + 2] = hf(borne(this.L[o], -400, 400)); N[o * w + 3] = hf(this.peint ? this.peint[o] / 100 : 0); } } if (j % 400 === 399) await attendre(); }
    const T = (d, f, t, lin) => { const x = new THREE.DataTexture(d, nx, nz, f, t); x.magFilter = lin ? THREE.LinearFilter : THREE.NearestFilter; x.minFilter = lin === 2 ? THREE.LinearMipmapLinearFilter : x.magFilter; x.generateMipmaps = lin === 2; x.anisotropy = lin === 2 ? 8 : 1; x.needsUpdate = true; return x; };
    this.tH = T(R, THREE.RedFormat, THREE.FloatType, 0); this.tN = T(N, this.L ? THREE.RGBAFormat : THREE.RGFormat, THREE.HalfFloatType, 2); this.tM = T(this.M, THREE.RGBAFormat, THREE.UnsignedByteType, 2); return this;
  }
  jeter() { for (const k of ['tH', 'tN', 'tM']) this[k]?.dispose(); }
}

/** Grain de la neige, qui se répète sans couture : pente en x et z, hauteur, éclat. */
let grain = null;
export function textureGrain() {
  if (grain) return grain; const n = 512, h = new Float32Array(n * n), r = hasard(9), P = []; const ondes = (nb, f0, f1, a, sens) => { for (let i = 0; i < nb; i++) { const f = f0 + (f1 - f0) * r(), t = sens === undefined ? r() * 6.283 : sens + (r() - .5) * 1.3, kx = Math.round(Math.cos(t) * f), ky = Math.round(Math.sin(t) * f); if (kx || ky) P.push([kx, ky, r() * 6.283, a / Math.hypot(kx, ky) ** 1.15]); } };
  ondes(26, 2, 9, 1); ondes(30, 8, 26, .95, 1.25); ondes(34, 24, 70, .8);
  const cs = new Float32Array(n), sn = new Float32Array(n); for (let i = 0; i < n; i++) { cs[i] = Math.cos(i / n * 6.2831853); sn[i] = Math.sin(i / n * 6.2831853); }
  for (const [kx, ky, p, a] of P) for (let j = 0; j < n; j++) { const b = ((ky * j) % n + n) % n; for (let i = 0; i < n; i++) { const q = (((kx * i) % n + n) + b) % n; h[j * n + i] += a * (cs[q] * Math.cos(p) - sn[q] * Math.sin(p)); } }
  const d = new Uint8Array(n * n * 4), at = (i, j) => h[((j + n) % n) * n + (i + n) % n]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const o = (j * n + i) * 4; d[o] = borne(127.5 + (at(i + 1, j) - at(i - 1, j)) * 480, 0, 255); d[o + 1] = borne(127.5 + (at(i, j + 1) - at(i, j - 1)) * 480, 0, 255); d[o + 2] = borne(127.5 + at(i, j) * 46, 0, 255); d[o + 3] = r() * 255; }
  const t = grain = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/** GLSL partagé par le sol et par la trace : la neige qui s'éclaire par l'intérieur, et ses éclats. */
export const GLSL_NEIGE = `
float hN( vec2 p ) { p = fract( p * vec2( .1031, .1030 ) ); p += dot( p, p.yx + 33.33 ); return fract( ( p.x + p.y ) * p.x ); }
float eclats( vec3 P, vec3 v, float D ) { float s = 0., K = 34. / exp2( floor( log2( max( D, 2. ) / 2.5 ) ) ); vec2 q = P.xz * K, c = floor( q ); float r = hN( c ), f = fract( r * 7.31 + dot( v, vec3( 11.3, 7.7, 13.1 ) ) * ( .6 + r ) ); vec2 o = fract( q ) - .5; s = smoothstep( .965, 1., f ) * smoothstep( .45, .12, length( o ) ) * step( .55, hN( c + 7.7 ) ); return s * smoothstep( 90., 12., D ); }`;
/** Lumière propre à la neige : elle déborde un peu dans l'ombre, en bleu. À coller après les lumières. */
export const APRES_NEIGE = vis => `{ float nl = dot( nMonde, uSol ), w = smoothstep( -.35, .45, nl ) * .5 - max( nl, 0. ) * .10; reflectedLight.directDiffuse += max( w - .16, 0. ) * ${vis} * vec3( .30, .52, .95 ) * uSolC * .62; }`;

const N0 = 'vec2( position.x, position.z )';
export class Sol {
  /** Anneaux de mailles emboîtés autour de la caméra : fin de près, large au loin, un seul relief. */
  constructor(R) {
    this.R = R; this.g = new THREE.Group(); R.scene.add(this.g); const n = R.q.maille, q = n / 4; this.n = n; this.u = { tH: { value: null }, tN: { value: null }, tM: { value: null }, tG: { value: textureGrain() }, uMap: { value: new THREE.Vector4() }, uDim: { value: new THREE.Vector2() }, uPiste: { value: 0 }, uLarge: { value: 7 } }; this.niveaux = [];
    const grille = trou => { const p = [], id = [], m = n + 1; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) p.push(i - n / 2, 0, j - n / 2); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (trou && i >= q + 2 && i < 3 * q - 2 && j >= q + 2 && j < 3 * q - 2) continue; const a = j * m + i; id.push(a, a + m, a + m + 1, a, a + m + 1, a + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(id); return g; };
    const plein = grille(false), creux = grille(true);
    for (let l = 0; l < 6; l++) { const u = { ...this.u, uC: { value: new THREE.Vector4() }, uF: { value: new THREE.Vector4(0, 0, -1, 0) }, uCam2: { value: new THREE.Vector2() } }, m = new THREE.Mesh(l ? creux : plein, this.matiere(u)); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = 2; m.matrixAutoUpdate = false; this.g.add(m); this.niveaux.push({ m, u }); }
  }
  matiere(u) {
    const d = this.R.q.detail, simple = !!this.R.q.simple;
    return matiere(new THREE.MeshLambertMaterial({ color: 0xffffff }), { cle: 'neige' + d, u,
      sommet: v => v.replace('#include <common>', `#include <common>\nuniform highp sampler2D tH; uniform vec4 uMap, uC; uniform vec2 uDim, uCam2; varying vec3 vP; varying vec2 vUvN;
        float lisH( vec2 p ) { ivec2 q = ivec2( clamp( floor( ( p - uMap.xy ) * uMap.z + .5 ), vec2( 0. ), uDim - 1. ) ); return texelFetch( tH, q, 0 ).r; }`)
        .replace('#include <begin_vertex>', `vec2 pG = uC.xy + ${N0} * uC.z; vec2 imp = mod( ${N0} + 4096., 2. ); float bord = max( abs( position.x ), abs( position.z ) ) / uC.w, a = smoothstep( .76, .98, bord ); float hf = lisH( pG ), hg = .5 * ( lisH( pG - imp * uC.z ) + lisH( pG + imp * uC.z ) );
          vec3 transformed = vec3( pG.x, mix( hf, hg, a ), pG.y ); { vec2 mx = uMap.xy + ( uDim - 1. ) / uMap.z, de = max( max( uMap.xy - pG, pG - mx ), vec2( 0. ) ); transformed.y -= length( de ) * .55; } vP = transformed; vUvN = ( pG - uMap.xy ) * uMap.z / uDim + .5 / uDim;`),
      point: f => f.replace('#include <common>', `#include <common>\nuniform sampler2D tN, tM, tG; uniform vec4 uF, uMap; uniform float uPiste, uLarge; uniform vec3 uSolC; varying vec3 vP; varying vec2 vUvN; vec3 nMonde; vec4 mk; vec4 nr;\n${GLSL_NEIGE}`)
        .replace('#include <clipping_planes_fragment>', 'if ( uF.z > 0. && max( abs( vP.x - uF.x ), abs( vP.z - uF.y ) ) < uF.z - .02 ) discard;')
        .replace('#include <color_fragment>', `mk = texture2D( tM, vUvN ); nr = texture2D( tN, vUvN ); float D = distance( vP, cameraPosition ), bosse = .5; vec2 pente = nr.xy;
          ${d > 0 ? `{ vec4 g1 = texture2D( tG, vP.xz * .043 ), g2 = texture2D( tG, vP.zx * .31 + g1.xy * .02 ); float lisse = mix( 1., .35, mk.r ); bosse = g1.b * .6 + g2.b * .4; pente += ( g1.xy - .5 ) * .34 * lisse * smoothstep( 240., 40., D ) + ( g2.xy - .5 ) * .30 * lisse * smoothstep( 46., 6., D ); ${d > 1 ? 'vec4 g3 = texture2D( tG, vP.xz * 1.9 ); pente += ( g3.yx - .5 ) * .30 * smoothstep( 15., 2., D );' : ''} }` : ''}
          if ( uPiste > .5 ) { float l = nr.z, strie = sin( l * 41. ) * .5 + .5, f = mk.r * smoothstep( 38., 6., D ); vec2 dl = vec2( dFdx( l ), dFdy( l ) ); float rq = sin( l * 41. + bosse * 5. ); vec3 sx = dFdx( vP ), sy = dFdy( vP ); float det = sx.x * sy.z - sx.z * sy.x; if ( abs( det ) > 1e-9 ) { vec2 gl = vec2( dl.x * sy.z - dl.y * sx.z, dl.y * sx.x - dl.x * sy.x ) / det; pente += gl * cos( l * 41. + bosse * 5. ) * .16 * f; } diffuseColor.rgb *= 1. - .05 * f * ( rq * .5 + .5 ); }
          vec3 encre = vec3( 1. ); if ( uPiste > .5 ) { float bd = smoothstep( .26, .14, abs( abs( nr.z ) - uLarge ) ) * step( .5, mk.r ), tq = max( bd * .85, min( nr.w, 1. ) ); encre = mix( encre, vec3( .10, .30, .92 ), tq * ( .72 + .28 * bosse ) ); if ( nr.w > 1.05 ) encre = mix( encre, vec3( .86, .06, .05 ), smoothstep( 1.05, 1.5, nr.w ) ); }
          nMonde = normalize( vec3( -pente.x, 1., -pente.y ) );
          diffuseColor.rgb *= mix( vec3( .905, .925, .955 ), vec3( .80, .865, .94 ), mk.r * .55 ) * ( .965 + .07 * bosse ) * encre;
          float foret = mk.a * smoothstep( 260., 620., D ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( .075, .115, .125 ) * ( .6 + bosse * .9 ), foret * .82 ); float cielV = mk.b;`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize( ( viewMatrix * vec4( nMonde, 0. ) ).xyz );')
        .replace('#include <lights_fragment_begin>', lumieres('mk.g'))
        .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= mix( vec3( .42, .50, .66 ), vec3( 1. ), cielV ); ${APRES_NEIGE('( .25 + .75 * mk.g )')} ${simple ? '' : 'totalEmissiveRadiance += eclats( vP, normalize( vP - cameraPosition ), D ) * uSolC * 5. * mk.g * smoothstep( .0, .3, dot( nMonde, uSol ) ) * ( 1. - mk.r * .6 );'}`) });
  }
  montrer(G, { piste = 0, large = 7 } = {}) { this.G = G; const u = this.u; u.tH.value = G.tH; u.tN.value = G.tN; u.tM.value = G.tM; u.uMap.value.set(G.x0, G.z0, 1 / G.pas, G.pas); u.uDim.value.set(G.nx, G.nz); u.uPiste.value = piste; u.uLarge.value = large; }
  maj(cam) {
    if (!this.G) return; const n = this.n, d = cam.getWorldDirection(this._d ||= V()), p = this.G.pas; let av = null; const hz = Math.hypot(d.x, d.z) || 1;
    this.niveaux.forEach(({ m, u }, l) => { const c = p * 2 ** l, k = Math.min(n * p * .30, 40) * (l ? 1 : 1), cx = cam.position.x + d.x / hz * k, cz = cam.position.z + d.z / hz * k, x = Math.floor((cx - this.G.x0) / (2 * c)) * 2 * c + this.G.x0, z = Math.floor((cz - this.G.z0) / (2 * c)) * 2 * c + this.G.z0; u.uC.value.set(x, z, c, n / 2); if (av) u.uF.value.set(av.x, av.z, av.r, 0); av = { x, z, r: n / 2 * c }; m.visible = c * n < 9000; });
  }
}
export { Bruit, AMB };
