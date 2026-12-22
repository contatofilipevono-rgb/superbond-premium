/**
 * Esculpe um primeiro molar inferior a partir de campos de distância e grava a malha.
 * Medidas em milímetros; y = 0 na junção amelocementária, x mesiodistal, z vestibular.
 * Saída: public/modelos/molar.bin + trinca.json (caminho da trinca projetado na superfície).
 */
import { writeFileSync } from 'node:fs';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = clamp(0.5 + 0.5 * (b - a) / k, 0, 1); return lerp(b, a, h) - k * h * (1 - h); };
const smax = (a, b, k) => -smin(-a, -b, k);
/** interpolação suave de uma tabela [y, valor] */
const perfil = (tab) => (y) => {
  if (y <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (y <= tab[i][0]) return lerp(tab[i - 1][1], tab[i][1], ss(tab[i - 1][0], tab[i][0], y));
  return tab.at(-1)[1];
};

const larguraMD = perfil([[-3.5, 4.15], [0, 4.45], [3.9, 5.55], [7.6, 4.35]]);
const larguraVL = perfil([[-3.5, 3.75], [0, 4.2], [3.0, 5.05], [7.6, 3.55]]);

// cúspides: x, z, altura, inclinação
const cuspides = [
  [-2.55, 2.55, 7.0, 0.80], [0.95, 2.75, 6.85, 0.84], [3.55, 1.5, 6.3, 0.86],
  [-2.35, -2.5, 7.65, 0.86], [2.0, -2.55, 7.45, 0.86],
];
const cristas = [[-4.55, 0.1, 5.75, 0.62], [4.75, -0.75, 5.6, 0.62]];

function oclusal(x, z) {
  let h = -99;
  for (const [cx, cz, p, inc] of cuspides) {
    // a crista triangular desce de cada cúspide para o centro: distância menor nessa direção
    const L = Math.hypot(cx, cz), ux = -cx / L, uz = -cz / L;
    const dx = x - cx, dz = z - cz;
    const ao = dx * ux + dz * uz, tr = dx * -uz + dz * ux;
    const d = Math.sqrt((ao > 0 ? ao * ao * 0.8 : ao * ao) + tr * tr * 1.15 + 0.42) - 0.648;
    h = smax(h, p - inc * d, 0.16);
  }
  for (const [cx, cz, p, inc] of cristas) {
    const d = Math.sqrt((x - cx) ** 2 * 1.3 + (z - cz) ** 2 * 0.35 + 0.3) - 0.547;
    h = smax(h, p - inc * d, 0.35);
  }
  // sulcos secundários
  h -= 0.10 * Math.exp(-(((Math.sin(x * 2.3 + z * 1.1) + Math.sin(z * 2.9 - x * 0.8)) * 1.6) ** 2));
  return h;
}

const superelipse = (x, z, a, b, n) => (Math.pow(Math.pow(Math.abs(x / a), n) + Math.pow(Math.abs(z / b), n), 1 / n) - 1) * Math.min(a, b);

function raiz(x, y, z, r) {
  const t = clamp(-y / r.L, 0, 1.15);
  const cx = r.x + r.abre * t + r.curva * t * t, afina = Math.sqrt(Math.max(0.0004, 1 - Math.pow(Math.min(t, 1), 3.2)));
  const a = lerp(r.a, r.a * 0.5, t) * afina, b = lerp(r.b, r.b * 0.42, t) * afina;
  // concavidade longitudinal nas faces proximais
  const conc = 0.32 * Math.exp(-((z / (b * 0.45 + 0.01)) ** 2)) * ss(0.15, 0.4, t) * (1 - ss(0.7, 1, t));
  let d = superelipse(x - cx, z, Math.max(0.05, a - conc), Math.max(0.05, b), 2.3);
  d = Math.max(d, y - 1.5);
  return Math.max(d, -(y + r.L) * 0.9);
}
const mesial = { x: -2.35, abre: -0.9, curva: 1.7, L: 14, a: 1.95, b: 3.75 };
const distal = { x: 2.4, abre: 1.0, curva: 0.3, L: 13, a: 1.85, b: 3.3 };

function molar(x, y, z) {
  const zi = z + 0.10 * (y - 3); // leve inclinação lingual da coroa
  const a = larguraMD(y), b = larguraVL(y);
  let col = superelipse(x, zi, a, b, 2.75);
  // sulcos vestibular e lingual descendo pela face
  const desce = ss(1.4, 5.2, y);
  col += 0.34 * desce * Math.exp(-(((x + 0.72) / 0.42) ** 2)) * ss(0, 2.5, zi);
  col += 0.24 * desce * Math.exp(-(((x - 2.5) / 0.38) ** 2)) * ss(0, 2.5, zi);
  col += 0.26 * desce * Math.exp(-(((x + 0.15) / 0.40) ** 2)) * ss(0, 2.5, -zi);
  const topo = (y - oclusal(x, zi)) * 0.78;
  let coroa = smax(col, topo, 0.95);
  coroa = smax(coroa, -(y + 2.9), 1.4);
  const raizes = smin(raiz(x, y, z, mesial), raiz(x, y, z, distal), 0.9);
  return smin(coroa, raizes, 1.1);
}

const grad = (f, x, y, z, e = 0.04) => {
  const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)];
  const l = Math.hypot(...g) || 1; return { n: g.map((v) => v / l), l: l / (2 * e) };
};

function malha(f, min, max, h) {
  const n = min.map((m, i) => Math.ceil((max[i] - m) / h) + 1);
  const id = (i, j, k) => i + n[0] * (j + n[1] * k);
  const v = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++)
    v[id(i, j, k)] = f(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  const cel = new Int32Array(v.length).fill(-1), pos = [], idx = [];
  const cantos = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
  const arestas = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const c = cantos.map(([a, b, d]) => v[id(i + a, j + b, k + d)]);
    let q = 0, p = [0, 0, 0];
    for (const [a, b] of arestas) if ((c[a] < 0) !== (c[b] < 0)) {
      const t = c[a] / (c[a] - c[b]); q++;
      for (let m = 0; m < 3; m++) p[m] += lerp(cantos[a][m], cantos[b][m], t);
    }
    if (!q) continue;
    cel[id(i, j, k)] = pos.length / 3;
    pos.push(min[0] + (i + p[0] / q) * h, min[1] + (j + p[1] / q) * h, min[2] + (k + p[2] / q) * h);
  }
  const quad = (a, b, c, d, inv) => inv ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const o = v[id(i, j, k)] < 0;
    if (o !== v[id(i + 1, j, k)] < 0) quad(cel[id(i, j - 1, k - 1)], cel[id(i, j, k - 1)], cel[id(i, j, k)], cel[id(i, j - 1, k)], !o);
    if (o !== v[id(i, j + 1, k)] < 0) quad(cel[id(i - 1, j, k - 1)], cel[id(i - 1, j, k)], cel[id(i, j, k)], cel[id(i, j, k - 1)], !o);
    if (o !== v[id(i, j, k + 1)] < 0) quad(cel[id(i - 1, j - 1, k)], cel[id(i, j - 1, k)], cel[id(i, j, k)], cel[id(i - 1, j, k)], !o);
  }
  // encaixa cada vértice na superfície exata
  for (let a = 0; a < pos.length; a += 3) for (let r = 0; r < 2; r++) {
    const g = grad(f, pos[a], pos[a + 1], pos[a + 2]);
    const d = clamp(f(pos[a], pos[a + 1], pos[a + 2]) / Math.max(g.l, 0.3), -h * 0.5, h * 0.5);
    for (let m = 0; m < 3; m++) pos[a + m] -= g.n[m] * d;
  }
  return { pos, idx };
}

// ---------- trinca mesiodistal ----------
const N = 180, S = 15, MEIA = 1.05;
const serra = (t) => 0.30 * Math.sin(t * 9.1) + 0.17 * Math.sin(t * 23.7 + 1) + 0.09 * Math.sin(t * 51 + 2);
const pivo = [-0.4, 2.2];
function atinge(ang, z) {
  const dx = Math.cos(ang), dy = Math.sin(ang);
  let a = 0, b = 9;
  for (let r = 0.2; r < 9; r += 0.06) if (molar(pivo[0] + dx * r, pivo[1] + dy * r, z) > 0) { b = r; a = r - 0.06; break; }
  for (let i = 0; i < 24; i++) { const m = (a + b) / 2; molar(pivo[0] + dx * m, pivo[1] + dy * m, z) > 0 ? (b = m) : (a = m); }
  return [pivo[0] + dx * a, pivo[1] + dy * a, z];
}
const a0 = (52 * Math.PI) / 180, a1 = (192 * Math.PI) / 180;
const bruto = [];
let comp = 0;
for (let i = 0; i <= 1200; i++) {
  const t = i / 1200, p = atinge(lerp(a0, a1, t), 0.15 + serra(t));
  if (i) comp += Math.hypot(...p.map((v, m) => v - bruto[i - 1].p[m]));
  bruto.push({ t, p, s: comp });
}
const grade = [], normais = [];
for (let i = 0, j = 0; i < N; i++) {
  const alvo = (i / (N - 1)) * comp;
  while (j < bruto.length - 1 && bruto[j].s < alvo) j++;
  const t = bruto[j].t;
  for (let s = 0; s < S; s++) {
    const p = atinge(lerp(a0, a1, t), 0.15 + serra(t) + ((s / (S - 1)) * 2 - 1) * MEIA);
    grade.push(...p.map((v) => +v.toFixed(3)));
    normais.push(...grad(molar, ...p, 0.12).n.map((v) => +v.toFixed(3)));
  }
}
const centro = [];
for (let i = 0; i < N; i++) { const o = (i * S + (S - 1) / 2) * 3; centro.push(grade.slice(o, o + 3)); }
writeFileSync(new URL('../public/modelos/trinca.json', import.meta.url), JSON.stringify({ N, S, comprimento: +comp.toFixed(2), grade, normais }));

// ---------- malha, cor e oclusão ----------
const { pos, idx } = malha(molar, [-7.2, -15, -6.6], [7.2, 8.6, 6.6], 0.19);
const nv = pos.length / 3;
const nor = new Int8Array(nv * 4), cor = new Uint8Array(nv * 4), pq = new Int16Array(nv * 4);
const mix3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
for (let i = 0; i < nv; i++) {
  const [x, y, z] = pos.slice(i * 3, i * 3 + 3);
  const { n } = grad(molar, x, y, z, 0.06);
  let oc = 0;
  for (const [d, w] of [[0.3, 0.9], [0.7, 0.6], [1.4, 0.35], [2.6, 0.16]]) {
    const q = [x + n[0] * d, y + n[1] * d, z + n[2] * d];
    oc += w * clamp((d - molar(...q) / Math.max(0.5, grad(molar, ...q).l)) / d, 0, 1);
  }
  const ao = clamp(1 - oc * 0.62, 0.12, 1);
  const ang = Math.atan2(z, x);
  const jac = 0.15 + 0.55 * Math.cos(2 * ang); // junção sobe nas faces proximais
  const esm = ss(jac - 0.10, jac + 0.14, y);
  const incisal = ss(4.6, 7.4, y) * ao;
  const esmalte = mix3([236, 222, 192], [240, 236, 224], ss(0.3, 4.2, y));
  const c0 = mix3(mix3([224, 202, 160], [208, 180, 132], ss(-3, -13, y)), mix3(esmalte, [228, 231, 229], incisal * 0.55), esm);
  const sulco = ss(0.62, 0.22, ao) * ss(3.2, 4.6, y) * ss(0.2, 0.6, n[1]);
  const c = mix3(c0, [150, 104, 58], sulco * 0.6);
  // zona da trinca: usada para o brilho do primer
  let dm = 99;
  for (let k = 0; k < N; k += 3) dm = Math.min(dm, Math.hypot(x - centro[k][0], y - centro[k][1], z - centro[k][2]));
  for (let m = 0; m < 3; m++) {
    pq[i * 4 + m] = Math.round(pos[i * 3 + m] * 2000);
    nor[i * 4 + m] = Math.round(n[m] * 127);
    cor[i * 4 + m] = Math.round(c[m] * lerp(0.62, 1, Math.pow(ao, 0.8)));
  }
  cor[i * 4 + 3] = Math.round(255 * ss(2.6, 1.0, dm));
}
const cab = new Uint32Array([nv, idx.length]);
const partes = [cab, pq, nor, cor, new Uint32Array(idx)].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength));
const saida = Buffer.concat(partes);
writeFileSync(new URL('../public/modelos/molar.bin', import.meta.url), saida);
console.log(`molar: ${nv} vértices, ${idx.length / 3} triângulos, ${(saida.length / 1024).toFixed(0)} KB; trinca ${comp.toFixed(1)} mm`);
