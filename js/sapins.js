// Les sapins : branches découpées et enneigées de près, images planes au loin, avec un fondu entre les deux.
import * as THREE from 'three';
import { V, borne, hasard, mel, doux } from './outils.js';
import { matiere, lumieres, AMB } from './rendu.js';

/** Une palme de sapin vue de dessus, dessinée aiguille par aiguille. Rouge et vert : teinte ; bleu : neige ; alpha : découpe. */
function palme() {
  const W = 512, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), r = hasard(41); x.lineCap = 'round';
  const brin = (x0, y0, a, L, ep, k) => { // un rameau et ses aiguilles
    const n = Math.floor(L / 2.6); let X = x0, Y = y0, A = a; for (let i = 0; i < n; i++) { const t = i / n, l = (15 * (1 - t * .55) + 5) * k; for (const s of [-1, 1]) for (let e = 0; e < 2; e++) { const b = A + s * (.75 + r() * .4), g = 60 + r() * 105 - t * 10; x.strokeStyle = `rgb(${g * .55 | 0},${g | 0},0)`; x.lineWidth = 1.5 + r() * 1.5; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(b) * l, Y + Math.sin(b) * l); x.stroke(); } X += Math.cos(A) * 2.6; Y += Math.sin(A) * 2.6; A += (r() - .5) * .05; } };
  // la tige part du haut (tronc) et descend ; les rameaux s'ouvrent en éventail
  const R = []; for (let i = 0; i < 15; i++) { const t = i / 15, y = 18 + t * 400, L = (1 - t) ** .75 * 212 * (.8 + r() * .3) + 34; for (const s of [-1, 1]) R.push([W / 2, y + r() * 14, Math.PI / 2 - s * (1.12 - t * .34 + r() * .1), L]); } R.push([W / 2, 12, Math.PI / 2, 470]);
  for (const q of R) { brin(...q, 3, 1); const n = 3 + Math.floor(q[3] / 55); for (let k = 1; k < n; k++) { const t = k / n; for (const s of [-1, 1]) brin(q[0] + Math.cos(q[2]) * q[3] * t, q[1] + Math.sin(q[2]) * q[3] * t, q[2] + s * .72, q[3] * .30 * (1 - t * .5), 2, .8); } }
  // la neige : paquets ronds posés le long des rameaux, seulement sur ce qui est déjà peint
  x.globalCompositeOperation = 'source-atop'; for (const q of R) for (let k = 0; k < q[3] / 7; k++) { const t = k * 7 / q[3], w = (12.5 * (1 - t * .55) + 3.5) * (.55 + r() * .75); if (r() < .24 + t * .30) continue; const X = q[0] + Math.cos(q[2]) * q[3] * t + (r() - .5) * 10, Y = q[1] + Math.sin(q[2]) * q[3] * t + (r() - .5) * 10, g = x.createRadialGradient(X, Y, 0, X, Y, w); g.addColorStop(0, 'rgba(120,150,255,1)'); g.addColorStop(.72, 'rgba(120,150,255,.92)'); g.addColorStop(1, 'rgba(120,150,255,0)'); x.fillStyle = g; x.beginPath(); x.arc(X, Y, w, 0, 7); x.fill(); }
  // bord effiloché : on garde l'alpha net pour la découpe
  const d = x.getImageData(0, 0, W, H), p = d.data; for (let i = 0; i < p.length; i += 4) if (p[i + 3] < 8) { p[i] = 50; p[i + 1] = 92; p[i + 2] = 60; } const out = new Uint8Array(p.buffer.slice(0)); const t = new THREE.DataTexture(out, W, H, THREE.RGBAFormat); t.flipY = false; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Un sapin d'un mètre de haut : étages de palmes en toit, qui ploient sous la neige. Attributs : ombre propre et part de neige. */
function arbre(graine, { etages = 23, large = .205, ploie = 1, bas = .06 } = {}) {
  const r = hasard(graine), P = [], N = [], U = [], E = [], I = [], tri = (a, b, c) => I.push(a, b, c);
  const tr = 7; for (let k = 0; k <= 3; k++) for (let i = 0; i <= tr; i++) { const a = i / tr * 6.2832, y = k / 3 * .96, e = .017 * (1 - y * .93) + (k ? 0 : .007); P.push(Math.cos(a) * e, y - .02, Math.sin(a) * e); N.push(Math.cos(a), 0, Math.sin(a)); U.push(-1, -1); E.push(.45, 0); } for (let k = 0; k < 3; k++) for (let i = 0; i < tr; i++) { const a = k * (tr + 1) + i, b = a + tr + 1; tri(a, b, a + 1); tri(a + 1, b, b + 1); }
  for (let e = 0; e < etages; e++) {
    const t = e / (etages - 1), y = bas + (1 - bas) * (1 - (1 - t) ** 1.22) * .985, L = large * ((1 - t) ** .86) * (.86 + r() * .28) + .020, nb = t > .93 ? 4 : t > .6 ? 5 : 6, a0 = r() * 6.28;
    for (let b = 0; b < nb; b++) {
      const a = a0 + (b + (r() - .5) * .5) / nb * 6.2832, l = L * (.80 + r() * .36), w = l * (.56 + r() * .12) + .008, pente = mel(.66, .05, t) * ploie + (r() - .5) * .34, ca = Math.cos(a), sa = Math.sin(a), o = P.length / 3, S = 3;
      for (let i = 0; i <= S; i++) { const k = i / S, R = k * l * (1 - .10 * k), Y = y - pente * R * .75 - k * k * l * .40 * ploie * (1 - t * .3) + .010 * (1 - t); for (let j = -1; j <= 1; j++) { const cote = j * w * (.98 - .15 * k), tomb = -Math.abs(j) * w * .46; P.push(ca * R - sa * cote, Y + tomb, sa * R + ca * cote); const n = V(ca * .75 - sa * j * .55, .62 + .1 * k, sa * .75 + ca * j * .55).normalize(); N.push(n.x, n.y, n.z); U.push(.5 + j * .5, k); E.push(mel(.30, 1, k ** .7) * mel(.72, 1, t), 1); } }
      for (let i = 0; i < S; i++) for (let j = 0; j < 2; j++) { const q = o + i * 3 + j; tri(q, q + 1, q + 3); tri(q + 1, q + 4, q + 3); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2)); g.setIndex(I); return g;
}
const TRAME = 'float trame = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );';
// iP : pied de l'arbre et hauteur ; iQ : cap, soleil au pied, neige, teinte
const SOMMET = v => v.replace('#include <common>', '#include <common>\nattribute vec2 aE; attribute vec4 iP, iQ; uniform float uT; varying vec2 vU, vE; varying vec4 vQ; varying float vY, vD;')
  .replace('#include <beginnormal_vertex>', 'float cR = cos( iQ.x ), sR = sin( iQ.x ); vec3 objectNormal = vec3( normal.x * cR + normal.z * sR, normal.y, -normal.x * sR + normal.z * cR );')
  .replace('#include <begin_vertex>', 'float cR2 = cos( iQ.x ), sR2 = sin( iQ.x ); vec3 transformed = vec3( position.x * cR2 + position.z * sR2, position.y, -position.x * sR2 + position.z * cR2 ) * iP.w; { float b = position.y * position.y * iP.w * .010; transformed.xz += b * vec2( sin( uT * 1.1 + iP.x ), cos( uT * .9 + iP.z ) ); } transformed += iP.xyz; vU = uv; vE = aE; vQ = iQ; vY = position.y; vD = distance( iP.xz, cameraPosition.xz );');
const sommetOmbre = v => v.replace('#include <common>', '#include <common>\nattribute vec4 iP, iQ; varying vec2 vU;').replace('#include <begin_vertex>', 'float cR2 = cos( iQ.x ), sR2 = sin( iQ.x ); vec3 transformed = vec3( position.x * cR2 + position.z * sR2, position.y, -position.x * sR2 + position.z * cR2 ) * iP.w + iP.xyz; vU = uv;');
/** Du dessin à la couleur : aiguilles sombres, neige bleutée dans les creux. */
const COULEUR = `vec4 tx = vU.x < -.5 ? vec4( .5, .35, 0., 1. ) : texture2D( tP, vU ); float neige = vU.x < -.5 ? 0. : smoothstep( .35, .62, tx.b ) * smoothstep( .0, .25, vQ.z );`;

export class Sapins {
  constructor(R) {
    this.R = R; this.g = new THREE.Group(); R.scene.add(this.g); this.tP = { value: palme() }; const q = R.q; this.proche = { value: q.sapins }; this.loin = { value: q.loin };
    this.G = [arbre(5), arbre(23, { etages: 26, large: .158, ploie: 1.25 }), arbre(71, { etages: 20, large: .245, ploie: .85, bas: .035 })]; this.cadres();
    const a2c = q.msaa > 0 || R.lisse, m = this.mat = matiere(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: .45, alphaToCoverage: a2c }), { cle: 'sapin', u: { tP: this.tP, uProche: this.proche }, sommet: SOMMET, point: f => f
      .replace('#include <common>', '#include <common>\nuniform sampler2D tP; uniform float uProche; uniform vec3 uSolC; varying vec2 vU, vE; varying vec4 vQ; varying float vY, vD;')
      .replace('#include <color_fragment>', `${TRAME} if ( vD > uProche - 9. && trame < ( vD - uProche + 9. ) / 9. ) discard; if ( vD < 3.4 && trame > ( vD - 1.2 ) / 2.2 ) discard; ${COULEUR} diffuseColor.a = tx.a; bool dessus = gl_FrontFacing; if ( !dessus ) neige *= .18;
        vec3 vert = mix( vec3( .012, .034, .030 ), vec3( .055, .105, .062 ), tx.g * 1.5 ) * vQ.w; if ( vU.x < -.5 ) vert = vec3( .060, .043, .036 ); diffuseColor.rgb = mix( vert, vec3( .87, .905, .955 ), neige ); float creux = mix( vE.x, 1., neige * .35 );`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal = normalize( vNormal ); if ( !dessus ) normal = normalize( normal - 1.1 * ( viewMatrix * vec4( 0., 1., 0., 0. ) ).xyz );')
      .replace('#include <lights_fragment_begin>', lumieres('mix( vQ.y, 1., smoothstep( .15, .85, vY ) )'))
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= creux; reflectedLight.directDiffuse *= .35 + .65 * creux; { float dos = pow( max( dot( normalize( vViewPosition ), -normalize( ( viewMatrix * vec4( uSol, 0. ) ).xyz ) ), 0. ), 4. ); reflectedLight.directDiffuse += uSolC * dos * mix( vec3( .05, .07, .02 ), vec3( .50, .46, .44 ), neige ) * creux * mix( vQ.y, 1., vY ) * 1.2; }') });
    m.fog = true; const om = matiere(new THREE.MeshDepthMaterial({ depthPacking: THREE.BasicDepthPacking, alphaTest: .45, side: THREE.DoubleSide }), { cle: 'sapin-ombre', u: { tP: this.tP }, sommet: sommetOmbre, point: f => f.replace('#include <common>', '#include <common>\nuniform sampler2D tP; varying vec2 vU;').replace('#include <map_fragment>', 'if ( vU.x > -.5 ) diffuseColor.a = texture2D( tP, vU ).a;') });
    const max = 520; this.mailles = this.G.map(g => { const b = new THREE.InstancedBufferGeometry(); b.index = g.index; for (const k in g.attributes) b.setAttribute(k, g.attributes[k]); const o = this.lot(b, m, max); o.castShadow = true; o.receiveShadow = true; o.customDepthMaterial = om; return o; });
    this.images(q);
  }
  lot(b, m, max) { for (const k of ['iP', 'iQ']) b.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage)); b.instanceCount = 0; const o = new THREE.Mesh(b, m); o.frustumCulled = false; o.max = max; this.g.add(o); return o; }
  /** Photographie chaque sapin une fois, de face : couleur et neige d'un côté, orientation de l'autre. */
  cadres() {
    const r = this.R.renderer, w = 256, h = 512, n = this.G.length, cible = () => new THREE.WebGLRenderTarget(w * n, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4 }), A = cible(), B = cible(), s = new THREE.Scene(), c = new THREE.OrthographicCamera(-.26, .26, 1.0, -.04, -2, 2);
    const mk = nor => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { tP: this.tP }, vertexShader: 'attribute vec2 aE; varying vec2 vU, vE; varying vec3 vN; varying float vY; void main() { vU = uv; vE = aE; vN = normal; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }', fragmentShader: `uniform sampler2D tP; varying vec2 vU, vE; varying vec3 vN; varying float vY; const vec4 vQ = vec4( 0., 1., 1., 1. ); void main() { ${COULEUR} if ( tx.a < .42 ) discard; if ( !gl_FrontFacing ) neige *= .18; float creux = mix( vE.x, 1., neige * .35 ); ${nor ? 'gl_FragColor = vec4( normalize( vN + vec3( 0., gl_FrontFacing ? 0. : -.8, 0. ) ) * .5 + .5, 1. );' : 'gl_FragColor = vec4( tx.g, neige, creux, 1. );'} }` });
    const vieux = r.getClearColor(new THREE.Color()), va = r.getClearAlpha(), tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping; for (const [t, m, cl] of [[A, mk(false), 0x4c3090], [B, mk(true), 0x80c0c0]]) { r.setRenderTarget(t); r.setClearColor(cl, 0); r.clear(); this.G.forEach((g, i) => { const o = new THREE.Mesh(g, m); s.add(o); t.viewport.set(i * w, 0, w, h); r.setRenderTarget(t); r.autoClear = false; r.render(s, c); s.remove(o); }); t.viewport.set(0, 0, w * n, h); } r.autoClear = true; r.setRenderTarget(null); r.setClearColor(vieux, va); r.toneMapping = tm; this.tA = { value: A.texture }; this.tB = { value: B.texture };
  }
  images(q) {
    const b = new THREE.InstancedBufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute([-.26, -.04, 0, .26, -.04, 0, .26, 1, 0, -.26, 1, 0], 3)); b.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); b.setIndex([0, 1, 2, 0, 2, 3]);
    const m = matiere(new THREE.MeshLambertMaterial({ alphaTest: .36, alphaToCoverage: q.msaa > 0 || this.R.lisse, side: THREE.DoubleSide }), { cle: 'sapin-image', u: { tA: this.tA, tB: this.tB, uProche: this.proche, uLoin: this.loin },
      sommet: v => v.replace('#include <common>', '#include <common>\nattribute vec4 iP, iQ; varying vec2 vU; varying vec4 vQ; varying float vY, vD; varying vec3 vDr;')
        .replace('#include <begin_vertex>', 'vec2 dv = normalize( cameraPosition.xz - iP.xz ); vec3 dr = vec3( dv.y, 0., -dv.x ); vec3 transformed = iP.xyz + ( dr * position.x + vec3( 0., position.y, 0. ) ) * iP.w; float va = floor( iQ.x ); float mi = step( .5, fract( iQ.x ) ); vU = vec2( ( va + mix( uv.x, 1. - uv.x, mi ) ) / 3., uv.y ); vDr = dr * ( 1. - 2. * mi ); vQ = iQ; vY = position.y; vD = distance( iP.xz, cameraPosition.xz );'),
      point: f => f.replace('#include <common>', '#include <common>\nuniform sampler2D tA, tB; uniform float uProche, uLoin; uniform vec3 uSolC; varying vec2 vU; varying vec4 vQ; varying float vY, vD; varying vec3 vDr;')
        .replace('#include <color_fragment>', `${TRAME} if ( vD < uProche && trame > ( vD - uProche + 9. ) / 9. ) discard; if ( vD > uLoin - 80. && trame < ( vD - uLoin + 80. ) / 80. ) discard; vec4 tx = texture2D( tA, vU ); diffuseColor.a = tx.a; float neige = tx.g * smoothstep( 0., .25, vQ.z ), creux = tx.b; diffuseColor.rgb = mix( mix( vec3( .012, .034, .030 ), vec3( .055, .105, .062 ), tx.r * 1.5 ) * vQ.w, vec3( .87, .905, .955 ), neige );`)
        .replace('#include <normal_fragment_begin>', 'vec3 nT = texture2D( tB, vU ).xyz * 2. - 1.; vec3 nM = normalize( vDr * nT.x + vec3( 0., nT.y, 0. ) + cross( vDr, vec3( 0., 1., 0. ) ) * abs( nT.z ) * sign( dot( cross( vDr, vec3( 0., 1., 0. ) ), vec3( 0. ) + vBr * -1. ) ) ); vec3 normal = normalize( ( viewMatrix * vec4( nM, 0. ) ).xyz ); vec3 nonPerturbedNormal = normal; float faceDirection = 1.;')
        .replace('#include <lights_fragment_begin>', C_LUM('mix( vQ.y, 1., smoothstep( .15, .85, vY ) )'))
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= creux; reflectedLight.directDiffuse *= .35 + .65 * creux; { float dos = pow( max( dot( -normalize( vBr ), -uSol ), 0. ), 4. ); reflectedLight.directDiffuse += uSolC * dos * mix( vec3( .05, .07, .02 ), vec3( .50, .46, .44 ), neige ) * creux * mix( vQ.y, 1., vY ) * 1.2; }') });
    m.fog = true; this.planches = this.lot(b, m, 6000); this.planches.renderOrder = 1;
  }
  /** L : liste d'arbres [x, y, z, hauteur, variante, soleil au pied, neige, teinte], rangée ici par tranches de 24 m. */
  planter(L) { this.L = L; const n = this.T = new Map(); L.forEach(a => { const k = Math.floor(-a[2] / 24); let t = n.get(k); if (!t) n.set(k, t = []); t.push(a); }); this.der = null; }
  maj(cam) {
    if (!this.L) return; const p = cam.position, d = cam.getWorldDirection(this._d ||= V()); if (this.der && this.der.distanceTo(p) < 2.5 && this.dd.dot(d) > .985) return; this.der = (this.der || V()).copy(p); this.dd = (this.dd || V()).copy(d);
    const R = this.proche.value + 5, F = this.loin.value + 5, k0 = Math.floor((-p.z - F) / 24), k1 = Math.floor((-p.z + F) / 24), nb = [0, 0, 0], M = this.mailles.map(o => [o.geometry.attributes.iP.array, o.geometry.attributes.iQ.array]), I = [this.planches.geometry.attributes.iP.array, this.planches.geometry.attributes.iQ.array]; let ni = 0; const hz = Math.hypot(d.x, d.z) || 1, fx = d.x / hz, fz = d.z / hz;
    for (let k = k0; k <= k1; k++) { const t = this.T.get(k); if (!t) continue; for (const a of t) { const x = a[0] - p.x, z = a[2] - p.z, D = Math.hypot(x, z); if (D > F) continue; const av = x * fx + z * fz; if (D < R && av > -26) { const v = a[4], i = nb[v]; if (i < this.mailles[v].max) { M[v][0].set([a[0], a[1], a[2], a[3]], i * 4); M[v][1].set([a[0] * 7.3 + a[2] * 3.1, a[5], a[6], a[7]], i * 4); nb[v]++; } } if (D > R - 16 && av > D * .28 && ni < this.planches.max) { I[0].set([a[0], a[1], a[2], a[3]], ni * 4); I[1].set([a[4] + (Math.abs(a[0] * 13.7) % 1) * .98, a[5], a[6], a[7]], ni * 4); ni++; } } }
    const fini = (o, n) => { for (const k of ['iP', 'iQ']) { const a = o.geometry.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; } o.geometry.instanceCount = n; o.visible = n > 0; }; this.mailles.forEach((o, i) => fini(o, nb[i])); fini(this.planches, ni); this.nb = [...nb, ni];
  }
}
const C_LUM = cuit => lumieres(cuit).replace('if ( loin < 1. && receiveShadow )', 'if ( false )').replace('float loin = smoothstep', 'float loin = 1. + 0. * smoothstep');
export { AMB, borne, doux };
