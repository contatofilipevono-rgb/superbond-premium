import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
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

function malha(g: THREE.BufferGeometry, m: THREE.Material, sombra = true) {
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

function tubo(pts: [number, number, number][], raio: number | ((t: number) => number), mat: THREE.Material, seg = 80, lados = 20) {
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

const fis = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);

export function criarMateriais() {
  return {
    ambar: fis({ color: '#6b2408', roughness: 0.09, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.93, envMapIntensity: 1.25 }),
    liquidoAmbar: fis({ color: '#2f0d02', roughness: 0.35 }),
    azulTampa: fis({ color: '#7dbbe6', roughness: 0.42, sheen: 0.3 }),
    azulPrimer: fis({ color: '#1f63b8', roughness: 0.38 }),
    marinho: fis({ color: '#101f3d', roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05 }),
    lilas: fis({ color: '#a78cc9', roughness: 0.42 }),
    branco: fis({ color: '#f4f4f1', roughness: 0.36, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    menta: fis({ color: '#a9dcc3', roughness: 0.4, transparent: true, opacity: 0.94, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
    creme: fis({ color: '#efe5c4', roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
    suporte: fis({ color: '#a3adb0', roughness: 0.52 }),
    casulo: fis({ color: '#434b50', roughness: 0.48, side: THREE.DoubleSide }),
    aco: fis({ color: '#d3d7da', metalness: 1, roughness: 0.2 }),
    acoFosco: fis({ color: '#b3babf', metalness: 1, roughness: 0.38 }),
    preto: fis({ color: '#17191b', roughness: 0.5 }),
    borracha: fis({ color: '#26302f', roughness: 0.72 }),
    base: fis({ color: '#1d3a36', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    tampo: fis({ color: '#f1f5f3', roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
    pontaAzul: fis({ color: '#3d8fd6', roughness: 0.35 }),
    pontaVerde: fis({ color: '#46b48c', roughness: 0.4 }),
    cerdas: fis({ color: '#efe9dc', roughness: 0.8 }),
    po: fis({ color: '#fbfaf5', roughness: 1, sheen: 0.6, sheenRoughness: 0.9 }),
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

const FONTE = '"Host Grotesk Variable", system-ui, sans-serif';

function rotuloTextura(w: number, h: number, desenha: (c: CanvasRenderingContext2D) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  desenha(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function rotulo(cor: string, linhas: [string, string], volume: string, prop: number, fundo = '#fbfbf8') {
  const W = Math.round(620 * prop);
  return rotuloTextura(W, 620, (c) => {
    c.fillStyle = fundo; c.fillRect(0, 0, W, 620);
    c.fillStyle = cor; c.fillRect(0, 0, W, 26);
    const x = W / 2 - 230;
    c.fillStyle = cor; c.font = `italic 600 64px ${FONTE}`; c.fillText('Super-Bond', x, 128);
    c.fillStyle = '#1a2322'; c.font = `700 92px ${FONTE}`;
    c.fillText(linhas[0], x, 250); c.fillText(linhas[1], x, 342);
    c.fillStyle = cor; c.fillRect(x, 384, 330, 58);
    c.fillStyle = '#fff'; c.font = `600 38px ${FONTE}`; c.fillText(volume, x + 18, 426);
    c.fillStyle = '#5d6a68'; c.font = `500 30px ${FONTE}`;
    c.fillText('4-META / MMA-TBB', x, 506); c.fillText('Uso odontológico', x, 550);
  });
}

function faixa(r: number, h: number, tex: THREE.Texture, volta = Math.PI * 1.5) {
  const g = new THREE.CylinderGeometry(r, r, h, 64, 1, true, -volta / 2, volta);
  return malha(g, fis({ map: tex, roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.4 }), false);
}

/* ------------------------------------------------------ frascos e pontas
 * Convenção: a origem de cada ferramenta é a sua ponta útil.
 * Frascos crescem para -y (em pé); instrumentos crescem para +y.          */

function frasco(M: Materiais, o: {
  r: number; h: number; vidro: THREE.Material; bico: THREE.Material; tampa: THREE.Material;
  rotulo: THREE.Texture; altRotulo: number; rTampa: number; hTampa: number;
}) {
  const g = new THREE.Group();
  const bicoH = 0.95, pescoco = 0.55;
  const topo = -bicoH - pescoco, base = topo - o.h;
  g.add(malha(torno([[0, base], [o.r, base, 0.16], [o.r, topo - 0.32, 0.5], [o.rTampa * 0.86, topo, 0.1], [o.rTampa * 0.82, topo + pescoco, 0.04], [0, topo + pescoco]]), o.vidro));
  g.add(malha(torno([[o.rTampa * 0.7, topo + pescoco - 0.05], [o.rTampa * 0.6, topo + pescoco + 0.12, 0.05], [0.2, topo + pescoco + 0.22, 0.08], [0.115, -0.02, 0.03], [0.045, 0], [0.045, -0.2]], 40), o.bico));
  // rosca do gargalo
  for (let i = 0; i < 3; i++) {
    const a = malha(new THREE.TorusGeometry(o.rTampa * 0.85, 0.035, 8, 48), o.vidro);
    a.rotation.x = Math.PI / 2; a.position.y = topo + 0.14 + i * 0.13; g.add(a);
  }
  const lab = faixa(o.r + 0.008, o.altRotulo, o.rotulo);
  lab.position.y = base + 0.32 + o.altRotulo / 2; g.add(lab);

  const tampa = new THREE.Group();
  const saia = canelada(o.rTampa, o.rTampa * 0.96, o.hTampa * 0.56, 30, 0.045, o.tampa); saia.position.y = topo + 0.06 + o.hTampa * 0.28;
  const cone = malha(torno([[o.rTampa * 0.95, topo + 0.06 + o.hTampa * 0.555], [o.rTampa * 0.9, topo + 0.1 + o.hTampa * 0.56, 0.06], [o.rTampa * 0.62, topo + 0.1 + o.hTampa * 0.6, 0.12], [o.rTampa * 0.46, topo + 0.06 + o.hTampa, 0.13], [0, topo + 0.06 + o.hTampa]]), o.tampa);
  tampa.add(saia, cone); tampa.name = 'tampa'; g.add(tampa);
  g.userData = { altura: -base, tampa };
  return g;
}

export const criarMonomero = (M: Materiais) => frasco(M, {
  r: 1.12, h: 3.5, vidro: M.ambar, bico: M.liquidoAmbar, tampa: M.azulTampa,
  rotulo: rotulo('#1c78b4', ['QUICK', 'MONOMER'], '10 mL', (1.12 * Math.PI * 1.5) / 2.35), altRotulo: 2.35, rTampa: 0.86, hTampa: 1.75,
});
export const criarPolimero = (M: Materiais) => frasco(M, {
  r: 0.98, h: 3.2, vidro: M.branco, bico: M.branco, tampa: M.lilas,
  rotulo: rotulo('#7f5fb0', ['POLYMER', 'Brush-dip'], '3 g', (0.98 * Math.PI * 1.5) / 2.1), altRotulo: 2.1, rTampa: 0.8, hTampa: 1.9,
});
export function criarPrimerFrasco(M: Materiais) {
  const g = frasco(M, {
    r: 0.82, h: 1.9, vidro: M.marinho, bico: M.branco, tampa: M.azulPrimer,
    rotulo: rotulo('#1f63b8', ['TEETH', 'PRIMER'], '3 mL', (0.82 * Math.PI * 1.5) / 1.35), altRotulo: 1.35, rTampa: 0.66, hTampa: 1.5,
  });
  return g;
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
  const corpo = new THREE.Group();
  corpo.add(malha(torno([[0, 0], [0.2, 0, 0.05], [0.27, 0.25, 0.1], [0.4, 0.55, 0.15], [0.42, 1.2, 0.1], [0.3, 1.45, 0.15], [0.33, 3.1, 0.2], [0.24, 3.4, 0.08], [0, 3.4]], 48), M.acoFosco));
  for (const s of [-1, 1]) {
    const b = malha(torno([[0, 0], [0.13, 0, 0.02], [0.13, 0.14, 0.05], [0, 0.14]], 24), s < 0 ? M.pontaAzul : M.pontaVerde);
    b.rotation.z = -Math.PI / 2; b.position.set(0.36, 0.88 + s * 0.17, 0); corpo.add(b);
  }
  corpo.position.set(2.25, 3.15, 0); corpo.rotation.z = -Math.PI / 4; g.add(corpo);
  return g;
}

/** Seringa metálica dosadora com rosca. */
export function criarCatalisador(M: Materiais) {
  const g = new THREE.Group();
  g.add(malha(torno([[0.03, 0], [0.055, 0, 0.01], [0.06, 0.62, 0.02], [0.17, 0.72, 0.04], [0.2, 1.0, 0.04], [0, 1.0]], 32), M.acoFosco));
  g.add(malha(torno([[0, 0.98], [0.27, 0.98, 0.05], [0.29, 1.25, 0.04], [0.36, 1.32, 0.04], [0.36, 3.95, 0.05], [0.3, 4.0], [0, 4.0]], 56), M.aco));
  const tex = rotuloTextura(1024, 256, (c) => {
    c.fillStyle = '#131617'; c.fillRect(0, 0, 1024, 256);
    c.fillStyle = '#fff'; c.font = `700 118px ${FONTE}`; c.fillText('CATALYST V', 60, 168);
    c.font = `500 60px ${FONTE}`; c.fillStyle = '#b9c4c2'; c.fillText('0,7 mL', 780, 160);
  });
  tex.center.set(0.5, 0.5); tex.rotation = Math.PI / 2;
  const lab = faixa(0.366, 2.1, tex, Math.PI * 0.78); lab.position.y = 2.62; g.add(lab);
  const flange = malha(new RoundedBoxGeometry(1.25, 0.13, 0.5, 4, 0.06), M.aco); flange.position.y = 4.02; g.add(flange);
  // êmbolo roscado com botão recartilhado
  const emb = new THREE.Group();
  const nr = 150, gr = new THREE.CylinderGeometry(0.12, 0.12, 2.1, 24, nr, true), p = gr.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + 0.16 * Math.sin(y * 48 + a);
    p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k);
  }
  gr.computeVertexNormals();
  const haste = malha(gr, M.aco); haste.position.y = 5.05; emb.add(haste);
  const bot = canelada(0.4, 0.4, 0.3, 26, 0.04, M.acoFosco); bot.position.y = 6.2; emb.add(bot);
  for (const s of [-1, 1]) { const d = malha(new THREE.CircleGeometry(0.385, 40), M.aco); d.rotation.x = -s * Math.PI / 2; d.position.y = 6.2 + s * 0.148; emb.add(d); }
  g.add(emb);
  const tampa = malha(torno([[0, -0.08], [0.2, -0.08, 0.04], [0.31, 0.3, 0.06], [0.31, 1.2, 0.04], [0, 1.2]], 32), M.preto); tampa.name = 'tampa'; g.add(tampa);
  g.userData = { embolo: emb, tampa };
  return g;
}

/** Cabo angulado com ponta de pincel descartável, como no kit. */
export function criarPincel(M: Materiais) {
  const g = new THREE.Group();
  const cerdas = malha(torno([[0, 0], [0.035, 0.03, 0.02], [0.085, 0.24, 0.08], [0.1, 0.5, 0.05], [0.085, 0.56], [0, 0.56]], 32), M.cerdas); g.add(cerdas);
  g.add(malha(torno([[0, 0.5], [0.105, 0.5, 0.02], [0.135, 0.62, 0.03], [0.15, 1.08, 0.03], [0.11, 1.14, 0.02], [0, 1.14]], 32), M.pontaAzul));
  g.add(tubo([[0, 1.08, 0], [0.02, 1.5, 0], [0.32, 2.05, 0], [1.05, 2.75, 0], [2.0, 3.75, 0]], (t) => 0.095 + 0.06 * t, M.aco));
  const cabo = new THREE.Group();
  cabo.add(malha(torno([[0, 0], [0.15, 0, 0.04], [0.21, 0.35, 0.1], [0.21, 3.7, 0.06], [0.17, 3.9, 0.08], [0, 3.92]], 48), M.aco));
  const rec = canelada(0.235, 0.235, 1.5, 28, 0.03, M.acoFosco); rec.position.y = 1.35; cabo.add(rec);
  cabo.position.set(1.93, 3.67, 0); cabo.rotation.z = -0.76; g.add(cabo);
  const perola = malha(new THREE.IcosahedronGeometry(0.2, 5), M.resina.clone());
  perola.position.y = 0.05; perola.visible = false; g.add(perola);
  g.userData = { cerdas, perola };
  return g;
}

/** Colher dosadora dupla. Origem no centro da concha pequena. */
export function criarColher(M: Materiais) {
  const g = new THREE.Group();
  const concha = (r: number) => malha(torno([[0, -r * 0.8], [r * 0.8, -r * 0.8, r * 0.4], [r, 0, 0.02], [r * 1.12, 0.03, 0.02], [r * 1.1, -0.03], [r * 0.88, -r * 0.92, r * 0.42], [0, -r * 0.92]], 40), M.creme);
  M.creme.side = THREE.DoubleSide;
  const a = concha(0.36); g.add(a);
  const f = new THREE.Shape(); f.moveTo(0.36, -0.14); f.quadraticCurveTo(1.4, -0.2, 2.6, -0.16); f.lineTo(4.4, -0.22); f.lineTo(4.4, 0.22); f.lineTo(2.6, 0.16); f.quadraticCurveTo(1.4, 0.2, 0.36, 0.14);
  const cabo = malha(new THREE.ExtrudeGeometry(f, { depth: 0.06, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), M.creme);
  cabo.rotation.x = Math.PI / 2; cabo.position.y = 0.03; g.add(cabo);
  const b = concha(0.52); b.position.x = 4.8; g.add(b);
  const po = malha(monte(0.33, 0.06), M.po); po.position.y = -0.03; po.visible = false; g.add(po);
  g.userData = { po };
  return g;
}

/** Seringa Centrix com ponta agulhada curva. */
export function criarCentrix(M: Materiais) {
  const g = new THREE.Group();
  g.add(tubo([[0, 0, 0], [0, 4.1, 0], [0.05, 4.9, 0], [0.28, 5.5, 0], [0.6, 5.95, 0]], (t) => 0.085 + 0.06 * t, M.plastico));
  const conteudo = tubo([[0, 0.02, 0], [0, 4.1, 0], [0.05, 4.9, 0], [0.28, 5.5, 0], [0.6, 5.95, 0]], (t) => 0.05 + 0.04 * t, M.resina); conteudo.visible = false; g.add(conteudo);
  const c = new THREE.Group(); c.position.set(0.55, 5.88, 0); c.rotation.z = -0.72;
  c.add(malha(torno([[0.1, -0.05], [0.16, 0, 0.03], [0.3, 0.3, 0.1], [0.3, 0.95, 0.03], [0.36, 1.0, 0.03], [0.36, 1.12, 0.03], [0, 1.12]], 40), M.pontaAzul));
  c.add(malha(torno([[0, 1.05], [0.4, 1.05, 0.06], [0.42, 1.5, 0.06], [0.33, 1.62, 0.08], [0.33, 4.3, 0.06], [0.4, 4.4, 0.04], [0.4, 4.6, 0.05], [0, 4.6]], 56), M.aco));
  for (const s of [-1, 1]) {
    const an = malha(new THREE.TorusGeometry(0.42, 0.085, 14, 48), M.aco); an.position.set(s * 0.78, 4.42, 0); c.add(an);
  }
  const emb = new THREE.Group();
  emb.add(malha(new THREE.CylinderGeometry(0.11, 0.11, 2.1, 24), M.aco));
  const an = malha(new THREE.TorusGeometry(0.44, 0.09, 14, 48), M.aco); an.position.y = 1.48; emb.add(an);
  emb.position.y = 5.5; c.add(emb); g.add(c);
  g.userData = { embolo: emb, conteudo };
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
  g.deleteAttribute('uv'); g.deleteAttribute('normal'); g.setIndex(idx); g.computeVertexNormals();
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

export function criarSuporte(M: Materiais) {
  const g = new THREE.Group();
  const W = 7.6, D = 4.7, f = new THREE.Shape(), r = 0.55, x = W / 2, y = D / 2;
  f.moveTo(-x + r, -y); f.lineTo(x - r, -y); f.quadraticCurveTo(x, -y, x, -y + r); f.lineTo(x - 0.35, y - r); f.quadraticCurveTo(x - 0.35, y, x - 0.35 - r, y);
  f.lineTo(-x + 0.35 + r, y); f.quadraticCurveTo(-x + 0.35, y, -x + 0.35, y - r); f.lineTo(-x, -y + r); f.quadraticCurveTo(-x, -y, -x + r, -y);
  const pocos: P2[] = [[-2.05, 0.35], [2.05, 0.35], [0, -0.95]];
  for (const [px, py] of pocos) { const h = new THREE.Path(); h.absarc(px, py, 1.15, 0, Math.PI * 2, true); f.holes.push(h); }
  const geo = new THREE.ExtrudeGeometry(f, { depth: 1.25, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.1, bevelSegments: 5, curveSegments: 56 });
  const c = malha(geo, M.suporte); c.rotation.x = -Math.PI / 2; c.position.y = 0.1; g.add(c);
  const fundo = malha(new THREE.PlaneGeometry(W - 0.8, D - 0.6), M.preto, false); fundo.rotation.x = -Math.PI / 2; fundo.position.y = 0.02; g.add(fundo);
  g.userData = { topo: 1.45, pocos: pocos.map(([px, py]) => new THREE.Vector3(px, 1.45, -py)) };
  return g;
}

export function criarPote(M: Materiais) {
  const g = new THREE.Group();
  g.add(malha(torno([[0, 0], [1.35, 0, 0.18], [1.38, 1.15, 0.05], [1.22, 1.22, 0.03], [1.22, 1.5, 0.03], [1.13, 1.5, 0.02], [1.13, 0.2, 0.15], [0, 0.18]], 90), M.menta));
  const po = malha(monte(1.12, 0.28), M.po); po.position.y = 0.98; g.add(po);
  const tampa = new THREE.Group();
  const saia = canelada(1.42, 1.42, 0.78, 60, 0.035, M.menta); saia.position.y = 0.39; tampa.add(saia);
  tampa.add(malha(torno([[1.4, 0.76], [1.38, 0.84, 0.06], [1.2, 0.86, 0.03], [0, 0.84]], 90), M.menta));
  const tex = rotuloTextura(768, 768, (c) => {
    c.fillStyle = '#fbfcfa'; c.beginPath(); c.arc(384, 384, 380, 0, 7); c.fill();
    c.strokeStyle = '#4fae88'; c.lineWidth = 12; c.beginPath(); c.arc(384, 384, 356, 0, 7); c.stroke();
    c.textAlign = 'center'; c.fillStyle = '#2f8b67'; c.font = `italic 600 66px ${FONTE}`; c.fillText('Super-Bond', 384, 236);
    c.fillStyle = '#17211f'; c.font = `700 88px ${FONTE}`; c.fillText('POLYMER', 384, 368);
    c.fillStyle = '#4fae88'; c.fillRect(174, 410, 420, 70); c.fillStyle = '#fff'; c.font = `600 44px ${FONTE}`; c.fillText('Radiopaque', 384, 460);
    c.fillStyle = '#5d6a68'; c.font = `500 40px ${FONTE}`; c.fillText('3 g', 384, 556);
  });
  const lab = malha(new THREE.CircleGeometry(1.08, 72), fis({ map: tex, roughness: 0.5, transparent: true }), false);
  lab.rotation.x = -Math.PI / 2; lab.position.y = 0.868; tampa.add(lab);
  g.add(tampa); g.userData = { tampa, po };
  return g;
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

export function criarRaiz(M: Materiais, molhado: { value: number }) {
  const g = new THREE.Group();
  const cemento = fis({ color: '#d9bd8c', roughness: 0.62 }), esmalte = fis({ color: '#f1ece0', roughness: 0.22, clearcoat: 0.7 });
  g.add(malha(meiaCasca(RAIZ.apice, 0, raioRaiz, false), cemento), malha(meiaCasca(0, RAIZ.topo, raioRaiz, false, 20), esmalte));
  const parede = fis({ color: '#cfae76', roughness: 0.6, side: THREE.DoubleSide });
  g.add(malha(meiaCasca(RAIZ.fundoPreparo, RAIZ.topo, raioCanal, true), parede));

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
