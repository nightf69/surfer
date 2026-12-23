// Petites briques communes : bornes, hasard à graine, bruit de Perlin.
import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const borne = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mel = (a, b, k) => a + (b - a) * k;
export const doux = (a, b, x) => { const k = borne((x - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Rapproche x de but, au rythme r par seconde, quelle que soit la cadence d'image. */
export const vers = (x, but, r, dt) => x + (but - x) * (1 - Math.exp(-r * dt));
export const ecart = (a, b) => { const d = b - a; return Math.atan2(Math.sin(d), Math.cos(d)); };
export const hasard = graine => { let s = (Math.abs(Math.floor(graine)) % 2147483646) + 1; const f = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646; f(); f(); f(); return f; };
export const attendre = (ms = 0) => new Promise(r => setTimeout(r, ms));

/** Bruit de Perlin à deux dimensions, entre -1 et 1 environ. */
export class Bruit {
  constructor(graine = 1) {
    const r = hasard(graine), p = Array.from({ length: 256 }, (_, i) => i); for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
    this.p = new Uint8Array(512); for (let i = 0; i < 512; i++) this.p[i] = p[i & 255]; this.gx = new Float32Array(256); this.gy = new Float32Array(256); for (let i = 0; i < 256; i++) { const a = r() * Math.PI * 2; this.gx[i] = Math.cos(a); this.gy[i] = Math.sin(a); }
  }
  n(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi, X = xi & 255, Y = yi & 255, p = this.p, gx = this.gx, gy = this.gy, a = p[p[X] + Y], b = p[p[X + 1] + Y], c = p[p[X] + ((Y + 1) & 255)], d = p[p[X + 1] + ((Y + 1) & 255)];
    const fu = u * u * u * (u * (u * 6 - 15) + 10), fv = v * v * v * (v * (v * 6 - 15) + 10), A = gx[a] * u + gy[a] * v, B = gx[b] * (u - 1) + gy[b] * v, C = gx[c] * u + gy[c] * (v - 1), D = gx[d] * (u - 1) + gy[d] * (v - 1); const h = A + (B - A) * fu; return (h + (C + (D - C) * fu - h) * fv) * 1.5;
  }
  fbm(x, y, o = 4) { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * this.n(x * f + i * 17.3, y * f - i * 9.1); a *= .5; f *= 2.03; } return s; }
  /** Crêtes : pour les montagnes du fond. */
  crete(x, y, o = 5) { let s = 0, a = .5, f = 1, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(this.n(x * f + i * 31.7, y * f + i * 11.9)); n *= n * w; w = borne(n * 1.6); s += a * n; a *= .5; f *= 2.05; } return s; }
}
