import * as THREE from 'three';

/** Modelagem por campo de distância: uniões e cortes com filete, como em peça injetada. */
export type Campo = (x: number, y: number, z: number) => number;

export const uniao = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25;
};
export const corte = (a: number, b: number, k: number) => -uniao(-a, b, k);
export const bloco = (x: number, y: number, z: number, a: number, b: number, c: number, r: number) => {
  const p = Math.abs(x) - a + r, q = Math.abs(y) - b + r, s = Math.abs(z) - c + r;
  return Math.hypot(Math.max(p, 0), Math.max(q, 0), Math.max(s, 0)) + Math.min(Math.max(p, q, s), 0) - r;
};
/** Cilindro de eixo y com aresta arredondada. */
export const disco = (x: number, y: number, z: number, raio: number, meia: number, r: number) => {
  const p = Math.hypot(x, z) - raio + r, q = Math.abs(y) - meia + r;
  return Math.hypot(Math.max(p, 0), Math.max(q, 0)) + Math.min(Math.max(p, q), 0) - r;
};

/** Extrai a superfície zero (surface nets), com vértices projetados e normais do próprio campo. */
export function malhaDe(f: Campo, min: [number, number, number], max: [number, number, number], passo: number): THREE.BufferGeometry {
  const n = [0, 1, 2].map((i) => Math.ceil((max[i] - min[i]) / passo) + 1), [nx, ny, nz] = n;
  const v = new Float32Array(nx * ny * nz), id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++)
    v[id(i, j, k)] = f(min[0] + i * passo, min[1] + j * passo, min[2] + k * passo);
  const vert = new Int32Array(v.length).fill(-1), pos: number[] = [], nor: number[] = [], idx: number[] = [], e = passo * 0.08;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = 0, sx = 0, sy = 0, sz = 0, dentro = 0;
    for (let q = 0; q < 8; q++) if (v[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))] < 0) dentro++;
    if (dentro === 0 || dentro === 8) continue;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) {
      if (q & b) continue; const w = q | b;
      const a0 = v[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))], a1 = v[id(i + (w & 1), j + ((w >> 1) & 1), k + (w >> 2))];
      if (a0 < 0 === a1 < 0) continue;
      const t = a0 / (a0 - a1); c++;
      sx += (q & 1) + (b === 1 ? t : 0); sy += ((q >> 1) & 1) + (b === 2 ? t : 0); sz += (q >> 2) + (b === 4 ? t : 0);
    }
    let x = min[0] + (i + sx / c) * passo, y = min[1] + (j + sy / c) * passo, z = min[2] + (k + sz / c) * passo, gx = 0, gy = 1, gz = 0;
    for (let r = 0; r < 3; r++) {
      gx = f(x + e, y, z) - f(x - e, y, z); gy = f(x, y + e, z) - f(x, y - e, z); gz = f(x, y, z + e) - f(x, y, z - e);
      const g = Math.hypot(gx, gy, gz) || 1; gx /= g; gy /= g; gz /= g;
      if (r < 2) { const d = THREE.MathUtils.clamp(f(x, y, z), -passo, passo); x -= gx * d; y -= gy * d; z -= gz * d; }
    }
    vert[id(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx, gy, gz);
  }
  const quad = (a: number, b: number, c: number, d: number, inv: boolean) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (inv) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const a = v[id(i, j, k)] < 0;
    if (a !== v[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !a);
    if (a !== v[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !a);
    if (a !== v[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !a);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}
