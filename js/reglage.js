// Choix de la qualité d'image : on regarde la carte graphique, on la chronomètre, puis on ajuste pendant la partie.
import * as THREE from 'three';
import { ORDRE } from './rendu.js';

/** Nom de la carte et temps d'un petit calcul d'essai, en millisecondes. */
export function essai() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576; const g = c.getContext('webgl2', { antialias: false, depth: false, powerPreference: 'high-performance' }); if (!g) return { nom: '', logiciel: true, ms: 999 };
  const x = g.getExtension('WEBGL_debug_renderer_info'), nom = String(x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER)), logiciel = /swiftshader|llvmpipe|softpipe|basic render|software/i.test(nom); let ms = 999;
  if (!logiciel) {
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); return o; }, p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}'));
    g.attachShader(p, sh(g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;uniform sampler2D t;uniform float k;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/512.;vec4 s=vec4(0.);for(int i=0;i<24;i++){vec4 a=texture(t,u+s.xy*.013+float(i)*.037+k);s+=a*a.yzxw*.08+sqrt(abs(s.zwxy))*.01;s=s/(1.+dot(s,s)*.05);}o=vec4(s.rgb,.5);}')); g.linkProgram(p); g.useProgram(p);
    const d = new Uint8Array(512 * 512 * 4).map(() => Math.random() * 255); g.bindTexture(g.TEXTURE_2D, g.createTexture()); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, 512, 512, 0, g.RGBA, g.UNSIGNED_BYTE, d); g.generateMipmap(g.TEXTURE_2D); g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA);
    const k = g.getUniformLocation(p, 'k'), px = new Uint8Array(4), tour = () => { const t = performance.now(); for (let i = 0; i < 4; i++) { g.uniform1f(k, Math.random()); g.drawArrays(g.TRIANGLES, 0, 3); } g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return performance.now() - t; }, t0 = performance.now(); let l = [];
    while (performance.now() - t0 < 260 || l.length < 3) l.push(tour()); l = l.slice(-12).sort((a, b) => a - b); ms = l[l.length >> 1]; // les premiers passages réveillent la carte
  }
  g.getExtension('WEBGL_lose_context')?.loseContext(); return { nom: nom.replace(/^ANGLE \((.*)\)$/, '$1').replace(/ Direct3D.*$| \(0x.*$/, '').replace(/^[^,]*, /, ''), logiciel, ms };
}
/** Première idée de la qualité, avant de l'éprouver sur le vrai décor. */
export const deviner = e => /Mobi|Android/.test(navigator.userAgent) || e.logiciel || e.ms > 14 ? 'legere' : e.ms > 1.7 ? 'basse' : e.ms > .7 ? 'moyenne' : 'haute';

export class Reglage {
  /** R : rendu ; image() : calcule une image. */
  constructor(R, nom, image) { this.R = R; this.nom = nom; this.image = image; this.l = []; this.plafond = 1; this.plancher = nom === 'legere' ? .45 : .5; this.t = 0; this.tMonte = 0; this.fps = 0; this.lent = 0; this.pire = 0; }
  taille(e) { this.R.ech = e; this.R.taille(innerWidth, innerHeight); }
  chrono(n) { const g = this.R.renderer.getContext(), px = this.px || (this.px = new Uint8Array(4)), l = []; for (let i = 0; i < n; i++) { const t = performance.now(); this.image(1 / 60); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); l.push(performance.now() - t); if (l.reduce((a, b) => a + b, 0) > 700) break; } l.sort((a, b) => a - b); return l[l.length >> 1]; }
  /** Chronomètre le vrai décor à deux définitions, en déduit celle qui tient 60 images par seconde. Rend faux si la qualité est trop lourde. */
  eprouver() {
    this.taille(1); this.chrono(4); const a = this.chrono(7), f = .6; this.taille(f); this.chrono(2); const b = this.chrono(7), pente = Math.max(0, (a - b) / (1 - f * f)), fixe = Math.max(0, a - pente), BUT = 11; this.mesure = { plein: +a.toFixed(1), reduit: +b.toFixed(1) };
    let e = a <= BUT ? 1 : pente > .01 && fixe < BUT ? Math.sqrt((BUT - fixe) / pente) : 0; const mini = ORDRE.indexOf(this.nom) ? .72 : this.plancher, ok = e >= mini; e = Math.min(1, Math.max(this.plancher, e)); this.plafond = 1; this.taille(e); return ok;
  }
  /** Appelé à chaque image avec sa durée réelle. Baisse vite, remonte doucement. Moyenne sans les deux pires : une image sur huit en retard se voit déjà, un accroc isolé ne compte pas. */
  suivre(ms, t) {
    this.l.push(ms); const n = ms > 60 ? 8 : 40; if (this.l.length < n) return; const l = this.l.sort((a, b) => a - b), c = l.slice(0, -2), m = c.reduce((a, b) => a + b, 0) / c.length; this.pire = l[Math.floor(l.length * .95)]; this.fps = 1000 * l.length / l.reduce((a, b) => a + b, 0); this.l = []; const e = this.R.ech || 1; if (t < this.t) return;
    if (m > (this.cadence || 18.8)) { this.tMonte = t;
      // deux baisses sans effet : l'écran ou le processeur donne la cadence, autant garder une image nette
      if (!this.ref) this.ref = { m, e, n: 0 }; else if (this.ref.n >= 2 && m > this.ref.m * .93) { this.cadence = m * 1.13; this.plafond = 1; this.taille(this.ref.e); this.ref = null; this.t = t + 500; return; }
      if (e > this.plancher + .01) { this.plafond = Math.min(this.plafond, e * .97); this.ref.n++; this.taille(Math.max(this.plancher, e * Math.min(.92, Math.max(.7, Math.sqrt(15 / m))))); this.t = t + 500; this.lent = 0; } else if (m > 28) this.lent++; else this.lent = 0; }
    else { this.lent = m > 36 ? this.lent + 1 : 0; this.ref = null; if (m < 17.2 && e < this.plafond && t - this.tMonte > 7000) { this.taille(Math.min(this.plafond, e * 1.09)); this.tMonte = t; this.t = t + 500; } if (t - this.tMonte > 45000) { this.plafond = Math.min(1, this.plafond * 1.1); this.tMonte = t; } }
  }
}
