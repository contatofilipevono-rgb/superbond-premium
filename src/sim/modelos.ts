import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ------------------------------------------------------------------ util */

type P2 = [number, number];
const v2 = (p: P2[]) => p.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y));

/** Torno com cantos arredondados: cada ponto pode trazer um raio de filete. */
export function torno(pontos: [number, number, number?][], seg = 72): THREE.BufferGeometry {
  const out: P2[] = [];
  pontos.forEach(([x, y, r], i) => {
    const a = pontos[i - 1], b = pontos[i + 1];
    if (!r || !a || !b) return void out.push([x, y]);
    const da = Math.hypot(a[0] - x, a[1] - y), db = Math.hypot(b[0] - x, b[1] - y);
    const k = Math.min(r, da * 0.49, db * 0.49);
    const p0: P2 = [x + ((a[0] - x) / da) * k, y + ((a[1] - y) / da) * k];
    const p1: P2 = [x + ((b[0] - x) / db) * k, y + ((b[1] - y) / db) * k];
    for (let t = 0; t <= 6; t++) {
      const u = t / 6, w = 1 - u;
      out.push([w * w * p0[0] + 2 * w * u * x + u * u * p1[0], w * w * p0[1] + 2 * w * u * y + u * u * p1[1]]);
    }
  });
  return new THREE.LatheGeometry(v2(out), seg);
}

export function malha(g: THREE.BufferGeometry, m: THREE.Material, sombra = true) {
  const o = new THREE.Mesh(g, m);
  o.castShadow = sombra; o.receiveShadow = true;
  return o;
}

/** Tampa canelada: cilindro com relevo vertical real. */
function canelada(r0: number, r1: number, h: number, dentes: number, prof: number, mat: THREE.Material) {
  const g = new THREE.CylinderGeometry(r1, r0, h, dentes * 6, 6, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i) / h + 0.5;
    const borda = Math.min(1, Math.min(y, 1 - y) * 6);
    const k = 1 - (prof / r0) * borda * (0.5 + 0.5 * Math.cos(Math.atan2(z, x) * dentes));
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals();
  return malha(g, mat);
}

export function tubo(pts: [number, number, number][], raio: number | ((t: number) => number), mat: THREE.Material, seg = 80, lados = 20) {
  const curva = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal');
  const g = new THREE.TubeGeometry(curva, seg, 1, lados, false);
  const p = g.attributes.position, c = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    const t = i / seg; curva.getPointAt(t, c);
    const r = typeof raio === 'number' ? raio : raio(t);
    for (let j = 0; j <= lados; j++) {
      const k = i * (lados + 1) + j;
      q.fromBufferAttribute(p, k).sub(c).multiplyScalar(r).add(c); p.setXYZ(k, q.x, q.y, q.z);
    }
  }
  g.computeVertexNormals();
  return malha(g, mat);
}

/* ------------------------------------------------------------- materiais */

export const fis = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);

function texturaRecartilha() {
  const t = rotuloTextura(64, 64, (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#000'; c.lineWidth = 11;
    for (const s of [-1, 1]) for (const d of [-64, 0, 64]) { c.beginPath(); c.moveTo(d, s > 0 ? 0 : 64); c.lineTo(d + 64, s > 0 ? 64 : 0); c.stroke(); }
  });
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(22, 16); return t;
}
function texturaPo() {
  const n = 256, t = rotuloTextura(n, n, (c) => {
    const im = c.createImageData(n, n); let s = 7;
    for (let i = 0; i < n * n; i++) { s = (s * 16807) % 2147483647; const v = 90 + (s % 165); im.data.set([v, v, v, 255], i * 4); }
    c.putImageData(im, 0, 0);
  });
  t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function criarMateriais() {
  return {
    ambar: fis({ color: '#6a2412', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.93, envMapIntensity: 1.25 }),
    bico: fis({ color: '#8a4526', roughness: 0.4, clearcoat: 0.3 }),
    azulTampa: fis({ color: '#86bdf0', roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    azulPrimer: fis({ color: '#2f6ae0', roughness: 0.34, clearcoat: 0.35, clearcoatRoughness: 0.35 }),
    marinho: fis({ color: '#132c57', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 }),
    pretoTampa: fis({ color: '#141617', roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
    rosado: fis({ color: '#f2e6eb', roughness: 0.36, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    roxo: fis({ color: '#a45bc4', roughness: 0.35, clearcoat: 0.4 }),
    pretoFosco: fis({ color: '#292b2d', roughness: 0.52, clearcoat: 0.12, clearcoatRoughness: 0.5 }),
    fume: fis({ color: '#23292d', roughness: 0.18, transparent: true, opacity: 0.9, clearcoat: 1 }),
    prata: fis({ color: '#b4bbc1', metalness: 0.85, roughness: 0.34 }),
    niquel: fis({ color: '#dcd3bd', metalness: 1, roughness: 0.2 }),
    recartilha: fis({ color: '#d3d7da', metalness: 1, roughness: 0.3, bumpMap: texturaRecartilha(), bumpScale: 2.2 }),
    branco: fis({ color: '#f4f4f1', roughness: 0.36, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    menta: fis({ color: '#b5dcc4', roughness: 0.36, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    creme: fis({ color: '#efe6c8', roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
    suporte: fis({ color: '#b3babd', roughness: 0.46, clearcoat: 0.12, clearcoatRoughness: 0.5 }),
    casulo: fis({ color: '#4a5259', roughness: 0.34, metalness: 0.25, clearcoat: 0.4, clearcoatRoughness: 0.3, side: THREE.DoubleSide }),
    aco: fis({ color: '#d3d7da', metalness: 1, roughness: 0.2 }),
    acoFosco: fis({ color: '#b3babf', metalness: 1, roughness: 0.38 }),
    preto: fis({ color: '#17191b', roughness: 0.5 }),
    borracha: fis({ color: '#26302f', roughness: 0.72 }),
    base: fis({ color: '#1d3a36', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    tampo: fis({ color: '#f1f5f3', roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
    pontaAzul: fis({ color: '#3d8fd6', roughness: 0.35 }),
    pontaVerde: fis({ color: '#46b48c', roughness: 0.4 }),
    cerdas: fis({ color: '#efe9dc', roughness: 0.8 }),
    po: fis({ color: '#fbfaf5', roughness: 1, sheen: 0.6, sheenRoughness: 0.9, bumpMap: texturaPo(), bumpScale: 1.6 }),
    resina: fis({ color: '#f2e6c6', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.12 }),
    guta: fis({ color: '#d9683c', roughness: 0.6 }),
    fibra: fis({ color: '#e6efe9', roughness: 0.16, clearcoat: 1, transparent: true, opacity: 0.92 }),
    gota: fis({ color: '#e9f4f4', roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.82, envMapIntensity: 1.8 }),
    plastico: fis({ color: '#e8eeec', roughness: 0.22, transparent: true, opacity: 0.5, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }),
    vidroBase: fis({ color: '#dfeeea', roughness: 0.12, transparent: true, opacity: 0.34, clearcoat: 1, depthWrite: false }),
  };
}
export type Materiais = ReturnType<typeof criarMateriais>;

/* --------------------------------------------------------------- rótulos */

export const FONTE = '"Host Grotesk Variable", system-ui, sans-serif';

export function rotuloTextura(w: number, h: number, desenha: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  desenha(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

export function faixa(r: number, h: number, tex: THREE.Texture, volta = Math.PI * 1.5) {
  const g = new THREE.CylinderGeometry(r, r, h, 64, 1, true, -volta / 2, volta);
  return malha(g, fis({ map: tex, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.4 }), false);
}

/** Aplicador descartável com ponta felpuda. */
export function criarAplicador(M: Materiais) {
  const g = new THREE.Group();
  const pts: [number, number, number][] = [[0, 0.1, 0], [0, 0.5, 0], [0.12, 0.95, 0], [0.5, 1.7, 0], [2.2, 4.9, 0]];
  g.add(tubo(pts, (t) => 0.05 + 0.065 * THREE.MathUtils.smoothstep(t, 0.12, 0.3), M.pontaVerde));
  const f = malha(new THREE.IcosahedronGeometry(0.13, 5), M.cerdas);
  const p = f.geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.12 * Math.sin(p.getX(i) * 90) * Math.sin(p.getY(i) * 80) * Math.sin(p.getZ(i) * 85);
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 1.25, p.getZ(i) * k);
  }
  f.geometry.computeVertexNormals(); f.position.y = 0.1; g.add(f);
  return g;
}

/** Seringa tríplice: bico metálico curvo e corpo. */
export function criarAr(M: Materiais) {
  const g = new THREE.Group();
  g.add(tubo([[0, 0, 0], [0.05, 0.5, 0], [0.45, 1.25, 0], [1.4, 2.3, 0], [2.3, 3.2, 0]], (t) => 0.075 + 0.05 * t, M.aco));
  g.add(malha(torno([[0.03, 0.1], [0.03, -0.02], [0.05, -0.05, 0.01], [0.085, -0.04, 0.015], [0.085, 0.07, 0.01], [0.07, 0.08]], 32), M.aco));
  const corpo = new THREE.Group();
  corpo.add(malha(torno([[0, 0], [0.2, 0, 0.05], [0.27, 0.25, 0.1], [0.4, 0.55, 0.15], [0.42, 1.2, 0.1], [0.3, 1.45, 0.15], [0.33, 3.1, 0.2], [0.24, 3.4, 0.08], [0, 3.4]], 48), M.acoFosco));
  for (const s of [-1, 1]) {
    const b = malha(torno([[0, 0], [0.13, 0, 0.02], [0.13, 0.14, 0.05], [0, 0.14]], 24), s < 0 ? M.pontaAzul : M.pontaVerde);
    b.rotation.z = -Math.PI / 2; b.position.set(0.36, 0.88 + s * 0.17, 0); corpo.add(b);
  }
  corpo.position.set(2.25, 3.15, 0); corpo.rotation.z = -Math.PI / 4; g.add(corpo);
  return g;
}

/** Pino de fibra cônico. Origem na ponta apical. */
export function criarPino(M: Materiais, L: number, r0: number, r1: number) {
  const g = new THREE.Group();
  g.add(malha(torno([[0, 0], [r0, 0.05, 0.05], [r1, L * 0.72, 0.1], [r1, L, 0.05], [0, L]], 48), M.fibra));
  // feixes de fibra visíveis dentro do pino
  const n = 20, fi = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.005, L * 0.97, 5), fis({ color: '#b6cbc3', roughness: 0.4 }), n);
  const m = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { const a = i * 2.4, r = r0 * 0.8 * Math.sqrt((i + 0.5) / n); fi.setMatrixAt(i, m.makeTranslation(Math.cos(a) * r, L / 2, Math.sin(a) * r)); }
  g.add(fi);
  const an = malha(new THREE.TorusGeometry(r1 + 0.002, 0.018, 8, 48), M.pontaAzul); an.rotation.x = Math.PI / 2; an.position.y = L * 0.86; g.add(an);
  return g;
}

/** Sonda exploradora. */
export function criarSonda(M: Materiais) {
  const g = new THREE.Group();
  g.add(tubo([[0, 0, 0], [0.18, 0.12, 0], [0.34, 0.45, 0], [0.22, 0.95, 0], [0.45, 1.7, 0], [1.0, 2.6, 0]], (t) => 0.014 + 0.085 * t, M.aco, 90));
  const c = new THREE.Group();
  c.add(malha(torno([[0, 0], [0.09, 0, 0.03], [0.2, 0.4, 0.15], [0.2, 4.2, 0.1], [0.12, 4.5, 0.08], [0, 4.5]], 48), M.aco));
  const rec = canelada(0.225, 0.225, 1.6, 28, 0.03, M.acoFosco); rec.position.y = 1.5; c.add(rec);
  c.position.set(0.97, 2.54, 0); c.rotation.z = -0.55; g.add(c);
  return g;
}

/* ------------------------------------------------------ casulos e suporte */

/** Montinho de pó: superfície irregular, com ruído determinístico. */
export function monte(r: number, h: number) {
  const g = new THREE.CircleGeometry(r, 72, 0, Math.PI * 2);
  const aneis = 18, seg = 64, pos: number[] = [0, h, 0], idx: number[] = [];
  const ru = (x: number, z: number) => Math.sin(x * 11 / r) * Math.sin(z * 13 / r) * 0.5 + Math.sin(x * 31 / r + 2) * Math.sin(z * 27 / r) * 0.25;
  for (let i = 1; i <= aneis; i++) for (let j = 0; j < seg; j++) {
    const t = i / aneis, a = (j / seg) * Math.PI * 2, x = Math.cos(a) * r * t, z = Math.sin(a) * r * t;
    pos.push(x, h * (1 - t * t) * (1 + 0.1 * ru(x, z)) + 0.03 * h * ru(z, x), z);
  }
  for (let j = 0; j < seg; j++) idx.push(0, 1 + ((j + 1) % seg), 1 + j);
  for (let i = 0; i < aneis - 1; i++) for (let j = 0; j < seg; j++) {
    const a = 1 + i * seg + j, b = 1 + i * seg + ((j + 1) % seg); idx.push(a, b, a + seg, b, b + seg, a + seg);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const uv: number[] = []; for (let i = 0; i < pos.length; i += 3) uv.push(pos[i] * 0.9, pos[i + 2] * 0.9);
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.deleteAttribute('normal'); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export const CASULO = { r: 1.12, fundo: -1.0, topo: 0.12 };
/** raio interno do casulo em função da altura local */
export const raioCasulo = (y: number) => {
  const t = THREE.MathUtils.clamp((y - CASULO.fundo) / (CASULO.topo - CASULO.fundo), 0, 1);
  return 0.38 + 0.68 * Math.pow(t, 0.62);
};
export function criarCasulo(M: Materiais) {
  const int: [number, number, number?][] = [];
  for (let i = 0; i <= 14; i++) { const y = CASULO.fundo + (i / 14) * (CASULO.topo - CASULO.fundo); int.push([raioCasulo(y), y]); }
  return malha(torno([[0, CASULO.fundo - 0.02], ...int, [1.1, 0.17, 0.03], [1.3, 0.18, 0.04], [1.32, 0.08, 0.04], [1.14, 0.05, 0.03], [0.5, -1.1, 0.1], [0, -1.12]], 80), M.casulo);
}

export function criarGaze() {
  const tex = rotuloTextura(512, 512, (c) => {
    c.fillStyle = '#fdfdfb'; c.fillRect(0, 0, 512, 512); c.strokeStyle = 'rgba(120,135,132,.30)'; c.lineWidth = 2.2;
    for (let i = 0; i < 512; i += 9) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + Math.sin(i) * 3, 512); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(512, i + Math.cos(i) * 3); c.stroke(); }
  });
  const g = new THREE.Group(), mat = fis({ map: tex, roughness: 1, side: THREE.DoubleSide });
  for (let k = 0; k < 3; k++) {
    const p = new THREE.PlaneGeometry(2.4, 2.4, 30, 30), a = p.attributes.position;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); a.setZ(i, 0.035 * Math.sin(x * 2.1 + k * 2) * Math.cos(y * 2.6 + k) + 0.02 * Math.sin(x * 7 + y * 5)); }
    p.computeVertexNormals();
    const m = malha(p, mat); m.rotation.set(-Math.PI / 2, 0, 0.12 + k * 0.07); m.position.y = 0.05 + k * 0.05; g.add(m);
  }
  const mancha = malha(new THREE.CircleGeometry(0.3, 32), fis({ color: '#efe3bd', roughness: 0.6, transparent: true, opacity: 0 }), false);
  mancha.rotation.x = -Math.PI / 2; mancha.position.y = 0.23; g.add(mancha); g.userData = { mancha };
  return g;
}

/* ---------------------------------------------------------------- molar */

export const ESCALA_MOLAR = 0.44;

export async function carregarMolar(base: string) {
  const [bin, trinca] = await Promise.all([
    fetch(`${base}modelos/molar.bin`).then((r) => { if (!r.ok) throw new Error('molar'); return r.arrayBuffer(); }),
    fetch(`${base}modelos/trinca.json`).then((r) => r.json() as Promise<{ N: number; S: number; grade: number[]; normais: number[] }>),
  ]);
  const [nv, ni] = new Uint32Array(bin, 0, 2);
  let o = 8;
  const pq = new Int16Array(bin, o, nv * 4); o += nv * 8;
  const nq = new Int8Array(bin, o, nv * 4); o += nv * 4;
  const cq = new Uint8Array(bin, o, nv * 4); o += nv * 4;
  const idx = new Uint32Array(bin, o, ni);
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), cor = new Float32Array(nv * 3), zona = new Float32Array(nv);
  const c = new THREE.Color();
  for (let i = 0; i < nv; i++) {
    for (let m = 0; m < 3; m++) { pos[i * 3 + m] = pq[i * 4 + m] / 2000; nor[i * 3 + m] = nq[i * 4 + m] / 127; }
    c.setRGB(cq[i * 4] / 255, cq[i * 4 + 1] / 255, cq[i * 4 + 2] / 255, THREE.SRGBColorSpace);
    cor.set([c.r, c.g, c.b], i * 3); zona[i] = cq[i * 4 + 3] / 255;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(cor, 3));
  g.setAttribute('zona', new THREE.BufferAttribute(zona, 1));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return { geometria: g, trinca };
}

/** Esmalte com brilho localizado onde a superfície está molhada. */
export function materialDente(molhado: { value: number }) {
  const m = fis({ vertexColors: true, roughness: 0.3, clearcoat: 0.55, clearcoatRoughness: 0.18, sheen: 0.25, sheenColor: new THREE.Color('#fff1d8'), sheenRoughness: 0.6 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uMolhado = molhado;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zona; varying float vZona;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvZona = zona;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vZona; uniform float uMolhado;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nfloat umido = vZona * uMolhado; roughnessFactor = mix(roughnessFactor, 0.04, umido); diffuseColor.rgb *= 1.0 - 0.14 * umido;');
  };
  return m;
}

/** Faixa que acompanha a trinca. `perfil` devolve [meia-largura 0..1, altura em mm]. */
export class FaixaTrinca {
  geometria = new THREE.BufferGeometry();
  private pos: Float32Array;
  /** superfície alisada: é sobre ela que o cimento assenta, preenchendo os sulcos */
  private liso: Float32Array; private nLiso: Float32Array; private relevo: Float32Array;
  constructor(private t: { N: number; S: number; grade: number[]; normais: number[] }) {
    const { N, S } = t;
    this.pos = new Float32Array(t.grade);
    const alisar = (o: ArrayLike<number>, vezes: number) => {
      let a = Float32Array.from(o);
      for (let v = 0; v < vezes; v++) {
        const b = new Float32Array(a.length);
        for (let i = 0; i < N; i++) for (let s = 0; s < S; s++) for (let m = 0; m < 3; m++) {
          const q = (ii: number, ss: number) => { const ci = Math.min(N - 1, Math.max(0, ii)), cs = Math.min(S - 1, Math.max(0, ss)); let r = a[(ci * S + cs) * 3 + m]; if (ii !== ci) r = 2 * r - a[((2 * ci - ii) * S + cs) * 3 + m]; if (ss !== cs) r = 2 * r - a[(ci * S + 2 * cs - ss) * 3 + m]; return r; };
          b[(i * S + s) * 3 + m] = (q(i, s) * 2 + q(i - 2, s) + q(i + 2, s) + q(i, s - 1) + q(i, s + 1)) / 6;
        }
        a = b;
      }
      return a;
    };
    this.liso = alisar(t.grade, 34); this.nLiso = alisar(t.normais, 34); this.relevo = new Float32Array(N * S);
    for (let k = 0; k < N * S; k++) {
      const o = k * 3, l = Math.hypot(this.nLiso[o], this.nLiso[o + 1], this.nLiso[o + 2]) || 1; let d = 0;
      for (let m = 0; m < 3; m++) { this.nLiso[o + m] /= l; d += (t.grade[o + m] - this.liso[o + m]) * this.nLiso[o + m]; }
      this.relevo[k] = d;
    }
    const idx: number[] = [];
    for (let i = 0; i < N - 1; i++) for (let s = 0; s < S - 1; s++) { const a = i * S + s; idx.push(a, a + S, a + 1, a + 1, a + S, a + S + 1); }
    this.geometria.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.geometria.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(t.normais), 3));
    this.geometria.setIndex(idx);
  }
  ponto(u: number, alvo: THREE.Vector3, normal?: THREE.Vector3) {
    const { N, S, grade, normais } = this.t, k = (Math.round(u * (N - 1)) * S + (S - 1) / 2) * 3;
    normal?.set(normais[k], normais[k + 1], normais[k + 2]);
    return alvo.set(grade[k], grade[k + 1], grade[k + 2]);
  }
  /** Cimento: `perfil` devolve a espessura em mm; zero recolhe a borda para dentro do dente. */
  depositar(perfil: (u: number, lado: number) => number) {
    const { N, S, grade, normais } = this.t;
    for (let i = 0; i < N; i++) for (let s = 0; s < S; s++) {
      const k = i * S + s, o = k * 3, h = perfil(i / (N - 1), (s / (S - 1)) * 2 - 1), b = this.relevo[k];
      const alto = 0.5 * (b + Math.sqrt(b * b + 0.02)) + h, t = THREE.MathUtils.smoothstep(h, 0.0, 0.16);
      for (let m = 0; m < 3; m++) this.pos[o + m] = THREE.MathUtils.lerp(grade[o + m] - normais[o + m] * 0.12, this.liso[o + m] + this.nLiso[o + m] * alto, t);
    }
    this.geometria.attributes.position.needsUpdate = true;
    this.geometria.computeVertexNormals();
  }
  modelar(perfil: (u: number, lado: number) => number) {
    const { N, S, grade, normais } = this.t;
    for (let i = 0; i < N; i++) for (let s = 0; s < S; s++) {
      const k = (i * S + s) * 3, h = perfil(i / (N - 1), (s / (S - 1)) * 2 - 1);
      for (let m = 0; m < 3; m++) this.pos[k + m] = grade[k + m] + normais[k + m] * h;
    }
    this.geometria.attributes.position.needsUpdate = true;
    this.geometria.computeVertexNormals();
  }
}

/** Fenda escura desenhada sobre a superfície, com largura que afina nas pontas. */
export function criarFenda(t: { N: number; S: number; grade: number[]; normais: number[] }) {
  const f = new FaixaTrinca(t), uv: number[] = [];
  for (let i = 0; i < t.N; i++) for (let s = 0; s < t.S; s++) uv.push(i / (t.N - 1), s / (t.S - 1));
  f.geometria.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  f.modelar(() => 0.018);
  const tex = rotuloTextura(2048, 128, (c) => {
    c.clearRect(0, 0, 2048, 128);
    let y = 64;
    for (let x = 0; x < 2048; x++) {
      const u = x / 2048, ponta = Math.min(1, u * 6, (1 - u) * 5);
      y = 64 + 2.6 * Math.sin(x * 0.031) + 1.6 * Math.sin(x * 0.083 + 1) + 1.1 * Math.sin(x * 0.21);
      const w = ponta * (3.4 + 1.3 * Math.sin(x * 0.017) + 0.8 * Math.sin(x * 0.061));
      const g = c.createLinearGradient(0, y - 15, 0, y + 15);
      g.addColorStop(0, 'rgba(120,78,40,0)'); g.addColorStop(0.5, `rgba(120,78,40,${0.34 * ponta})`); g.addColorStop(1, 'rgba(120,78,40,0)');
      c.fillStyle = g; c.fillRect(x, y - 15, 1, 30);
      c.fillStyle = 'rgba(38,20,8,.94)'; c.fillRect(x, y - w / 2, 1, Math.max(0.6, w));
    }
  });
  const m = new THREE.Mesh(f.geometria, fis({ map: tex, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.receiveShadow = true;
  return m;
}

/* ------------------------------------------------- raiz em corte (bulk) */

export const RAIZ = { topo: 3.4, apice: -15, fundoPreparo: -8.2, fundoGuta: -13.6, escala: 0.35 };
const L = THREE.MathUtils.lerp, SS = THREE.MathUtils.smoothstep;
export const eixoRaiz = (y: number) => 0.55 * Math.pow(Math.max(0, -y) / 15, 2.2);
const raioRaiz = (y: number) => {
  if (y > 0) return L(3.55, 3.95, SS(y, 0, 2.2));
  const t = Math.min(1, -y / 15); return L(3.55, 1.7, Math.pow(t, 0.95)) * Math.sqrt(Math.max(0, 1 - Math.pow(t, 7)));
};
/** raio do conduto preparado */
export const raioCanal = (y: number) => {
  if (y >= RAIZ.fundoPreparo) return L(0.86, 1.42, SS(y, RAIZ.fundoPreparo, RAIZ.topo));
  const t = (RAIZ.fundoPreparo - y) / (RAIZ.fundoPreparo - RAIZ.fundoGuta); return L(0.5, 0.2, Math.min(1, t));
};

/** meia casca em torno do eixo da raiz (z <= 0) */
function meiaCasca(y0: number, y1: number, raio: (y: number) => number, dentro: boolean, ny = 90, na = 48) {
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= ny; i++) for (let j = 0; j <= na; j++) {
    const y = L(y0, y1, i / ny), a = Math.PI + (j / na) * Math.PI, r = raio(y);
    pos.push(eixoRaiz(y) + Math.cos(a) * r, y, Math.sin(a) * r);
  }
  for (let i = 0; i < ny; i++) for (let j = 0; j < na; j++) {
    const a = i * (na + 1) + j, b = a + 1, c = a + na + 1, d = c + 1;
    dentro ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/* Trinca do conduto: desce pela parede do fundo, desvia para a direita e sai na face do corte. */
export const TRINCA = { y0: 2.75, y1: -4.6 };
const trincaT = (y: number) => THREE.MathUtils.clamp((TRINCA.y0 - y) / (TRINCA.y0 - TRINCA.y1), 0, 1);
const trincaAng = (y: number) => {
  const t = trincaT(y), k = 1 - SS(t, 0.8, 1);
  return Math.PI * 1.5 - 0.1 + (Math.PI / 2 + 0.1) * Math.pow(Math.max(0, t - 0.6) / 0.4, 6) + k * (0.085 * Math.sin(y * 2.3) + 0.045 * Math.sin(y * 5.7 + 1) + 0.02 * Math.sin(y * 13));
};
const trincaMeia = (y: number) => 0.085 * (1 + 0.22 * Math.sin(y * 3.1) + 0.12 * Math.sin(y * 7.9));

/** Parede do conduto com o sulco da trinca. As colunas da malha acompanham o sulco, que sai nítido. */
function paredeTrincada() {
  const pos: number[] = [], cor: number[] = [], idx: number[] = [], ny = 260, nl = 36, nr = 24;
  const d = [-3, -2, -1.35, -1, -0.7, -0.35, 0, 0.35, 0.7, 1, 1.35, 2, 3], col = nl + d.length + nr, fim = Math.PI * 2;
  const base = new THREE.Color('#cfae76'), mancha = new THREE.Color('#8a5a2c'), fundo = new THREE.Color('#1d0f06'), c = new THREE.Color();
  for (let i = 0; i <= ny; i++) {
    const y = L(RAIZ.fundoPreparo, RAIZ.topo, i / ny), r = raioCanal(y), t = trincaT(y), f = Math.min(1, t * 6) * (y < TRINCA.y1 ? 0 : 1);
    const ac = trincaAng(y), w = L(0.02, trincaMeia(y), f) / r, a0 = ac - 3 * w, a1 = ac + 3 * w;
    for (let j = 0; j < col; j++) {
      const g = j - nl, u = g >= 0 && g < d.length ? d[g] : null;
      const livre = u !== null ? ac + u * w : g < 0 ? L(Math.PI, a0, j / nl) : L(a1, fim, (g - d.length + 1) / nr);
      const a = Math.min(livre, fim - (col - 1 - j) * 0.0015), m = u === null ? 9 : Math.abs(u);
      const rr = r + 0.34 * f * (1 - SS(m, 0.3, 1));
      pos.push(eixoRaiz(y) + Math.cos(a) * rr, y, Math.sin(a) * rr);
      c.copy(base).lerp(mancha, f * 0.75 * (1 - SS(m, 1, 3))).lerp(fundo, f * (1 - SS(m, 0.55, 1.05))); cor.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < ny; i++) for (let j = 0; j < col - 1; j++) { const a = i * col + j, b = a + 1, e = a + col, h = e + 1; idx.push(a, b, e, b, h, e); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Eixo da trinca na face do corte, da parede do conduto (u = 0) para dentro da dentina (u = 1). */
const trincaCorte = (u: number): [number, number] => [
  eixoRaiz(TRINCA.y1) + raioCanal(TRINCA.y1) - 0.03 + 1.5 * u, TRINCA.y1 - 1.75 * Math.pow(u, 1.15) + Math.min(1, u * 5) * (0.075 * Math.sin(u * 15) + 0.04 * Math.sin(u * 37)),
];
const NT = 90;
/** Fita da trinca na face do corte. `cheia` é o cimento, abaulado; sem ela, é a fenda vazia. */
function fitaTrinca(cheia: boolean) {
  const pos: number[] = [], idx: number[] = [], s = [-1, -0.5, 0, 0.5, 1];
  for (let i = 0; i <= NT; i++) {
    const u = i / NT, [x, y] = trincaCorte(u), [xa, ya] = trincaCorte(Math.max(0, u - 0.01)), [xb, yb] = trincaCorte(Math.min(1, u + 0.01)), l = Math.hypot(xb - xa, yb - ya);
    const w = 0.1 * (1 - Math.pow(u, 1.6)) * (1 + 0.18 * Math.sin(u * 23)) + 0.006;
    for (const k of s) pos.push(x - ((yb - ya) / l) * w * k, y + ((xb - xa) / l) * w * k, cheia ? 0.016 + 0.045 * (1 - k * k) * Math.min(1, w / 0.06) : 0.008);
  }
  for (let i = 0; i < NT; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 1, c = a + 5, e = c + 1; idx.push(a, c, b, b, c, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Cimento que entra na trinca. `nivel` segue a altura do cimento no conduto (0 a 1). */
export class CimentoTrinca {
  malha: THREE.Mesh;
  constructor(mat: THREE.Material) { this.malha = new THREE.Mesh(fitaTrinca(true), mat); this.malha.receiveShadow = true; this.nivel(0); }
  nivel(k: number) {
    const y = L(RAIZ.fundoPreparo, RAIZ.topo, k), n = Math.round(NT * SS(y, TRINCA.y1 - 0.1, TRINCA.y1 + 3.6));
    this.malha.visible = n > 0; this.malha.geometry.setDrawRange(0, n * 24);
  }
}

export function criarRaiz(M: Materiais, molhado: { value: number }) {
  const g = new THREE.Group();
  const cemento = fis({ color: '#d9bd8c', roughness: 0.62 }), esmalte = fis({ color: '#f1ece0', roughness: 0.22, clearcoat: 0.7 });
  g.add(malha(meiaCasca(RAIZ.apice, 0, raioRaiz, false), cemento), malha(meiaCasca(0, RAIZ.topo, raioRaiz, false, 20), esmalte));
  const parede = fis({ color: '#ffffff', vertexColors: true, roughness: 0.6, side: THREE.DoubleSide });
  g.add(malha(paredeTrincada(), parede));
  const fenda = new THREE.Mesh(fitaTrinca(false), fis({ color: '#1d0f06', roughness: 0.9 })); fenda.receiveShadow = true; g.add(fenda);

  // face do corte: textura com esmalte, dentina e túbulos dentinários
  const W = 1024, H = 2048, sx = W / 10, sy = H / 19.4, X = (x: number) => (x + 5) * sx, Y = (y: number) => (RAIZ.topo + 0.4 - y) * sy;
  const tex = rotuloTextura(W, H, (c) => {
    c.fillStyle = '#ecd3a0'; c.fillRect(0, 0, W, H);
    for (let y = RAIZ.apice; y < RAIZ.topo; y += 0.045) for (const s of [-1, 1]) {
      const ex = eixoRaiz(y), r0 = raioCanal(y), r1 = raioRaiz(y); if (r1 < r0) continue;
      c.strokeStyle = `rgba(${s * Math.sin(y * 57) > 0.2 ? '178,136,78' : '255,248,228'},.17)`; c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(X(ex + s * r0), Y(y)); const q = (r1 - r0);
      c.bezierCurveTo(X(ex + s * (r0 + q * 0.35)), Y(y + 0.12), X(ex + s * (r0 + q * 0.6)), Y(y + 0.75), X(ex + s * r1), Y(y + 0.95)); c.stroke();
    }
    for (const s of [-1, 1]) {
      c.beginPath(); // esmalte
      for (let y = 0; y <= RAIZ.topo + 0.3; y += 0.1) c.lineTo(X(s * (raioRaiz(y) + 0.3)), Y(y));
      for (let y = RAIZ.topo + 0.3; y >= 0; y -= 0.1) c.lineTo(X(s * (raioRaiz(y) - 1.15 * Math.sqrt(y / 3.7))), Y(y));
      c.fillStyle = '#fffdf8'; c.fill(); c.strokeStyle = 'rgba(170,140,90,.5)'; c.lineWidth = 3; c.stroke();
      c.beginPath(); // cemento
      for (let y = 0; y >= RAIZ.apice; y -= 0.1) c.lineTo(X(eixoRaiz(y) + s * raioRaiz(y)), Y(y));
      c.strokeStyle = '#c29a5e'; c.lineWidth = 26; c.stroke();
    }
    // dentina manchada em volta da trinca
    c.lineCap = c.lineJoin = 'round';
    for (const [lw, al] of [[46, 0.1], [32, 0.14], [21, 0.22]]) { c.beginPath(); for (let u = 0; u <= 1; u += 0.02) { const [x, y] = trincaCorte(u); c.lineTo(X(x), Y(y)); } c.strokeStyle = `rgba(138,90,44,${al})`; c.lineWidth = lw; c.stroke(); }
  });
  const fa = new THREE.Shape();
  const n = 120, contorno: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) { const y = L(RAIZ.topo, RAIZ.apice, i / n); contorno.push(new THREE.Vector2(eixoRaiz(y) - raioRaiz(y), y)); }
  for (let i = n; i >= 0; i--) { const y = L(RAIZ.topo, RAIZ.apice, i / n); contorno.push(new THREE.Vector2(eixoRaiz(y) + raioRaiz(y), y)); }
  for (let i = 0; i <= 60; i++) { const y = L(RAIZ.topo, RAIZ.fundoPreparo, i / 60); contorno.push(new THREE.Vector2(eixoRaiz(y) + raioCanal(y), y)); }
  for (let i = 60; i >= 0; i--) { const y = L(RAIZ.topo, RAIZ.fundoPreparo, i / 60); contorno.push(new THREE.Vector2(eixoRaiz(y) - raioCanal(y), y)); }
  fa.setFromPoints(contorno);
  const cg = new THREE.ShapeGeometry(fa), cp = cg.attributes.position, uv = cg.attributes.uv;
  for (let i = 0; i < cp.count; i++) uv.setXY(i, X(cp.getX(i)) / W, 1 - Y(cp.getY(i)) / H);
  const corte = malha(cg, fis({ map: tex, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 })); g.add(corte);

  // borda superior (meio anel)
  const anel = new THREE.Shape(); anel.absarc(0, 0, raioRaiz(RAIZ.topo), 0, Math.PI, false); anel.absarc(0, 0, raioCanal(RAIZ.topo), Math.PI, 0, true);
  const topo = malha(new THREE.ShapeGeometry(anel, 48), fis({ color: '#eddcb6', roughness: 0.45, side: THREE.DoubleSide })); topo.rotation.x = -Math.PI / 2; topo.position.y = RAIZ.topo; g.add(topo);
  const chao = malha(new THREE.CircleGeometry(raioCanal(RAIZ.fundoPreparo), 40, 0, Math.PI), M.guta); chao.rotation.x = -Math.PI / 2; chao.position.set(eixoRaiz(RAIZ.fundoPreparo), RAIZ.fundoPreparo, 0); g.add(chao);

  // guta-percha, levemente saliente do corte
  const gp = new THREE.Shape();
  for (let i = 0; i <= 40; i++) { const y = L(RAIZ.fundoPreparo, RAIZ.fundoGuta, i / 40); gp[i ? 'lineTo' : 'moveTo'](eixoRaiz(y) - (i ? raioCanal(y) : raioCanal(RAIZ.fundoPreparo)), y); }
  for (let i = 40; i >= 0; i--) { const y = L(RAIZ.fundoPreparo, RAIZ.fundoGuta, i / 40); gp.lineTo(eixoRaiz(y) + (i ? raioCanal(y) : raioCanal(RAIZ.fundoPreparo)), y); }
  const guta = malha(new THREE.ExtrudeGeometry(gp, { depth: 0.04, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 4 }), M.guta); guta.position.z = 0.02; g.add(guta);

  g.userData = { parede, molhado };
  return g;
}

/** Coluna de cimento dentro do conduto, recortada no mesmo plano da raiz. */
export class ColunaCimento {
  geometria = new THREE.BufferGeometry();
  private pos: Float32Array;
  private ny = 60; private na = 28;
  constructor() {
    const { ny, na } = this, w = na + 5, idx: number[] = [];
    this.pos = new Float32Array((ny + 1) * w * 3);
    for (let i = 0; i < ny; i++) for (let j = 0; j < w; j++) {
      const a = i * w + j, b = i * w + ((j + 1) % w), c = a + w, d = b + w; idx.push(a, c, b, b, c, d);
    }
    for (let j = 1; j < w - 1; j++) { const o = ny * w; idx.push(o, o + j + 1, o + j); }
    this.geometria.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); this.geometria.setIndex(idx);
    this.nivel(0);
  }
  nivel(k: number) {
    const { ny, na } = this, w = na + 5, y1 = L(RAIZ.fundoPreparo + 0.02, RAIZ.topo + 0.12, k);
    for (let i = 0; i <= ny; i++) {
      const y = L(RAIZ.fundoPreparo, y1, i / ny), r = raioCanal(Math.min(y, RAIZ.topo)) * 0.992, ex = eixoRaiz(y);
      for (let j = 0; j < w; j++) {
        let x: number, z: number;
        if (j <= na) { const a = Math.PI + (j / na) * Math.PI; x = Math.cos(a) * r; z = Math.sin(a) * r; }
        else { const t = (j - na) / 5; x = r * (1 - 2 * t); z = 0.09 * Math.sin(t * Math.PI); }
        const o = (i * w + j) * 3;
        const men = i === ny ? 0.16 * Math.pow(Math.hypot(x, z) / r, 2) - 0.08 : 0;
        this.pos[o] = ex + x; this.pos[o + 1] = y + men; this.pos[o + 2] = z;
      }
    }
    this.geometria.attributes.position.needsUpdate = true; this.geometria.computeVertexNormals(); this.geometria.computeBoundingSphere();
  }
}

/** Excesso irregular que extravasa ao redor do pino. */
export function criarExcesso(M: Materiais) {
  const g = new THREE.TorusGeometry(1.35, 0.42, 26, 90), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(y, x), k = 1 + 0.16 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 7) + 0.05 * Math.sin(a * 13);
    p.setXYZ(i, x * (0.94 + 0.06 * k), y * (0.94 + 0.06 * k), z * k * 0.8);
  }
  const m = mergeVertices(g.deleteAttribute('uv').deleteAttribute('normal')); m.computeVertexNormals();
  const o = malha(m, M.resina.clone()); o.rotation.x = -Math.PI / 2; return o;
}

export function criarBaseDente(M: Materiais, r = 2.0, h = 1.5) {
  const g = new THREE.Group();
  g.add(malha(torno([[0, 0], [r, 0, 0.12], [r, h * 0.5, 0.1], [r * 0.82, h * 0.62, 0.12], [r * 0.78, h, 0.12], [r * 0.5, h, 0.05], [r * 0.48, h - 0.12], [0, h - 0.12]], 96), M.base));
  const a = malha(new THREE.TorusGeometry(r * 0.8, 0.045, 12, 96), M.aco); a.rotation.x = Math.PI / 2; a.position.y = h * 0.66; g.add(a);
  return g;
}

/** Mancha de contato: escurece o apoio sem custo de oclusão em tela. */
export function contato(w: number, d: number, forca = 0.34, redondo = true) {
  const tex = rotuloTextura(128, 128, (c) => {
    const im = c.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
      const u = Math.abs(x - 63.5) / 64, v = Math.abs(y - 63.5) / 64;
      const r = redondo ? Math.hypot(u, v) : Math.pow(u ** 5 + v ** 5, 0.2);
      im.data[(y * 128 + x) * 4 + 3] = 255 * Math.pow(Math.max(0, 1 - r), redondo ? 1.3 : 0.8);
    }
    c.putImageData(im, 0, 0);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: tex, color: '#22403a', transparent: true, opacity: forca, depthWrite: false, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.006; m.renderOrder = -1;
  return m;
}
